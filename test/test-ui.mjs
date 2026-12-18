import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const playwrightCore =
  process.env.PLAYWRIGHT_CORE || "/Users/cat/Movies/TV/rea/node_modules/playwright-core/index.mjs";
const { chromium } = await import(playwrightCore);

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const fixtures = path.join(here, "fixtures");
const artifacts = path.join(here, "artifacts");
fs.mkdirSync(artifacts, { recursive: true });

const wrapperSource = fs.readFileSync(path.join(root, "scripts", "civitai-direct.js"), "utf8");
const executablePath =
  process.env.CHROMIUM_EXECUTABLE ||
  "/Users/cat/Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell";

// Run the real built Loon http-response script against a captured Civitai HTML
// page. This is the same transformation Loon performs on-device.
function applyLoonResponse(url, html) {
  let outcome = null;
  const context = {
    $request: { url, method: "GET", headers: {} },
    $response: { status: 200, headers: { "content-type": "text/html; charset=utf-8" }, body: html },
    $done(value) {
      outcome = value;
    }
  };
  vm.runInNewContext(wrapperSource, context, { filename: "civitai-direct.js", timeout: 3000 });
  assert.ok(outcome && typeof outcome.body === "string", "wrapper should return injected HTML");
  return outcome;
}

const fixture = (name) => fs.readFileSync(path.join(fixtures, name), "utf8");
const docs = {
  "/models/4384/dreamshaper": "page-4384.html",
  "/models/3086915/chinese-red-paper-cutting-style-jianzhi-world-morph-sdxl": "page-3086915.html",
  "/model-versions/3522156": "page-3522156.html"
};
const apiFixtures = {
  "/api/v1/models/4384": "model-4384.json",
  "/api/v1/models/3086915": "model-3086915.json",
  "/api/v1/model-versions/3522156": "version-3522156.json"
};

let model4384Error = false;

async function installRoutes(context) {
  await context.route("https://civitai.com/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const type = request.resourceType();

    if (Object.hasOwn(docs, pathname)) {
      const injected = applyLoonResponse("https://civitai.com" + pathname + url.search, fixture(docs[pathname]));
      return route.fulfill({
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
        body: injected.body
      });
    }
    if (pathname === "/models") {
      return route.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: "<!doctype html><html><head><title>Models</title></head><body><h1>Models</h1></body></html>"
      });
    }
    if (Object.hasOwn(apiFixtures, pathname)) {
      if (pathname === "/api/v1/models/4384" && model4384Error) {
        return route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"test"}' });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json; charset=utf-8",
        body: fixture(apiFixtures[pathname])
      });
    }
    if (type === "document") {
      return route.fulfill({ status: 404, contentType: "text/plain", body: "not found" });
    }
    // Keep the captured page's CSS and images, but drop its Next.js hydration
    // bundles and unrelated API calls so the offline fixture stays deterministic.
    // The injected bootstrap is inline and does not depend on the site bundles.
    if (["stylesheet", "image", "font"].includes(type)) return route.continue();
    return route.abort();
  });
}

const browser = await chromium.launch({ headless: true, executablePath });

const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  permissions: ["clipboard-read", "clipboard-write"]
});
await installRoutes(mobile);
const page = await mobile.newPage();
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(String(error)));

async function openModel(pathname) {
  const response = await page.goto("https://civitai.com" + pathname, {
    waitUntil: "domcontentloaded",
    timeout: 60000
  });
  assert.ok(response && response.status() === 200, `unexpected HTTP status for ${pathname}`);
  await page.locator(".cv-fab").waitFor({ state: "visible", timeout: 10000 });
}

// ---- Public model: FAB, panel, real direct link, copy, version switching ----
await openModel("/models/4384/dreamshaper");
assert.equal(await page.locator(".cv-fab").isVisible(), true);
await page.locator(".cv-fab").click();
await page.locator(".cv-model-name").waitFor({ state: "visible", timeout: 25000 });
assert.match(await page.locator(".cv-model-name").innerText(), /DreamShaper/);
assert.equal(await page.locator(".cv-wrap.cv-open").count(), 1);
assert.equal(await page.locator(".cv-notice.cv-ok").count(), 1);
assert.equal(await page.evaluate(() => !!document.getElementById("loon-civitai-clean")), true);
await page.waitForTimeout(400);

async function assertShadowLayout(target) {
  const report = await target.evaluate(() => {
    const shadow = document.querySelector("#cv-direct-dl-host")?.shadowRoot;
    const sheet = shadow?.querySelector(".cv-sheet")?.getBoundingClientRect();
    const bad = [];
    for (const el of shadow?.querySelectorAll(".cv-sheet *") || []) {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      if (rect.left < -0.5 || rect.right > window.innerWidth + 0.5) {
        bad.push({ cls: String(el.className || el.tagName).slice(0, 48), left: rect.left, right: rect.right });
      }
    }
    return { width: window.innerWidth, sheet, bad };
  });
  assert.ok(report.sheet.left >= 0 && report.sheet.right <= report.width + 0.5, "sheet inside viewport");
  assert.deepEqual(report.bad, [], "no visible panel element may overflow horizontally");
}
await assertShadowLayout(page);

const optionCount = await page.locator(".cv-select option").count();
assert.ok(optionCount > 1, "expected DreamShaper to expose multiple versions");
assert.equal(await page.locator(".cv-file").count(), await page.locator(".cv-copy").count());
assert.ok((await page.locator(".cv-file").count()) >= 1, "expected at least one file");
assert.equal(await page.locator(".cv-primary").count(), 1);

const firstHref = await page.locator(".cv-primary").getAttribute("href");
assert.match(firstHref, /^https:\/\/civitai\.com\/api\/download\/models\/\d+\?fileId=\d+$/);
const firstVersionId = firstHref.match(/models\/(\d+)/)[1];

// The link the panel exposes must be a real working Civitai download URL:
// 307 to a signed R2 object, then 206 on a small range GET.
const handoff = await fetch(firstHref, { redirect: "manual", headers: { "User-Agent": "Mozilla/5.0" } });
assert.equal(handoff.status, 307, "Civitai should hand off to signed storage URL");
const signed = handoff.headers.get("location");
assert.ok(signed && signed.includes(".r2.cloudflarestorage.com/"), "expected signed R2 location");
const ranged = await fetch(signed, { headers: { Range: "bytes=0-127", "User-Agent": "Mozilla/5.0" } });
assert.equal(ranged.status, 206, `expected 206 from R2, got ${ranged.status}`);
const head = new Uint8Array(await ranged.arrayBuffer());
assert.ok(head.length > 0 && head.length <= 128);
assert.ok(head.some((byte) => byte !== 0), "downloaded bytes should not be empty");

await page.screenshot({ path: path.join(artifacts, "mobile-public.png") });

// Copy-link button writes the same absolute URL to the clipboard and toasts.
await page.locator(".cv-copy").first().click();
await page.locator(".cv-toast.cv-show").waitFor({ state: "visible", timeout: 3000 });
assert.equal(await page.locator(".cv-toast").innerText(), "直链已复制");
const clip = await page.evaluate(() => navigator.clipboard.readText());
assert.equal(clip, await page.locator(".cv-copy").first().getAttribute("data-url"));

// Switching versions re-renders with a different download endpoint and survives
// the URL poller without snapping back.
const options = await page.locator(".cv-select option").evaluateAll((nodes) =>
  nodes.map((node) => ({ value: node.value, label: node.textContent }))
);
const alternative = options.find((option) => option.value !== firstVersionId);
assert.ok(alternative, "expected an alternative version");
await page.locator(".cv-select").selectOption(alternative.value);
await page.waitForFunction(
  (expected) => {
    const link = document.querySelector("#cv-direct-dl-host")?.shadowRoot?.querySelector(".cv-primary");
    return link && link.getAttribute("href").includes(`/models/${expected}?`);
  },
  alternative.value,
  { timeout: 5000 }
);
assert.equal(await page.locator(".cv-select").inputValue(), alternative.value);
await page.waitForTimeout(1100);
assert.equal(await page.locator(".cv-select").inputValue(), alternative.value, "poller must not reset panel selection");

// ---- SPA transition to a Buzz-gated model: panel reloads in place ----
await page.evaluate(() => {
  history.pushState({}, "", "/models/3086915/chinese-red-paper-cutting-style-jianzhi-world-morph-sdxl");
});
await page.waitForFunction(
  () => {
    const host = document.querySelector("#cv-direct-dl-host");
    return host?.shadowRoot?.querySelector(".cv-model-name")?.textContent.includes("Chinese Red Paper Cutting");
  },
  null,
  { timeout: 25000 }
);
assert.equal(await page.locator(".cv-notice.cv-warn").count(), 1);
assert.match(await page.locator(".cv-notice.cv-warn").innerText(), /Buzz 权益版本/);
const gatedHref = await page.locator(".cv-primary").getAttribute("href");
assert.match(gatedHref, /^https:\/\/civitai\.com\/api\/download\/models\/3522156\?fileId=3440720$/);
assert.match(await page.locator(".cv-primary-text small").innerText(), /papercut_style\.safetensors/);
await page.screenshot({ path: path.join(artifacts, "mobile-paid.png") });

// Gated direct link is still a real unsigned attempt; without an entitlement
// Civitai answers by sending the browser to login/purchase rather than bytes.
const gated = await fetch(gatedHref, { redirect: "manual", headers: { "User-Agent": "Mozilla/5.0" } });
assert.equal(gated.status, 307);
assert.ok((gated.headers.get("location") || "").includes("/login"), "anonymous gated request should hit login");

// ---- Route to a non-model page hides the FAB ----
await page.evaluate(() => history.pushState({}, "", "/models"));
await page.waitForFunction(() => {
  const host = document.querySelector("#cv-direct-dl-host");
  return host?.shadowRoot?.querySelector(".cv-wrap").classList.contains("cv-disabled");
}, null, { timeout: 5000 });
assert.equal(await page.locator(".cv-fab").isVisible(), false);

// ---- Model-version entry route, plus Escape close ----
await openModel("/model-versions/3522156");
await page.locator(".cv-fab").click();
await page.locator(".cv-model-name").waitFor({ state: "visible", timeout: 25000 });
assert.equal(await page.locator(".cv-select").inputValue(), "3522156");
assert.match(await page.locator(".cv-primary").getAttribute("href"), /models\/3522156\?fileId=3440720/);
await page.keyboard.press("Escape");
await page.waitForFunction(() => {
  const host = document.querySelector("#cv-direct-dl-host");
  return !host?.shadowRoot?.querySelector(".cv-wrap").classList.contains("cv-open");
});

assert.deepEqual(pageErrors, [], "page script should not throw");
await mobile.close();

// ---- Error state + retry ----
const errorContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true
});
await installRoutes(errorContext);
model4384Error = true;
const errorPage = await errorContext.newPage();
await errorPage.goto("https://civitai.com/models/4384/dreamshaper", {
  waitUntil: "domcontentloaded",
  timeout: 60000
});
await errorPage.locator(".cv-fab").click();
await errorPage.locator(".cv-state-icon").waitFor({ state: "visible", timeout: 15000 });
assert.match(await errorPage.locator(".cv-state-desc").innerText(), /读取文件列表失败/);
model4384Error = false;
await errorPage.locator(".cv-retry").click();
await errorPage.locator(".cv-model-name").waitFor({ state: "visible", timeout: 25000 });
assert.match(await errorPage.locator(".cv-model-name").innerText(), /DreamShaper/);
await errorContext.close();

// ---- Desktop presentation ----
const desktop = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  deviceScaleFactor: 1
});
await installRoutes(desktop);
const desktopPage = await desktop.newPage();
await desktopPage.goto("https://civitai.com/models/4384/dreamshaper", {
  waitUntil: "domcontentloaded",
  timeout: 60000
});
await desktopPage.locator(".cv-fab").click();
await desktopPage.locator(".cv-model-name").waitFor({ state: "visible", timeout: 25000 });
await desktopPage.waitForTimeout(450); // let the sheet's open transition settle
const box = await desktopPage.locator(".cv-sheet").boundingBox();
assert.ok(box && Math.abs(box.width - 480) <= 1, `desktop sheet should be 480px wide, got ${JSON.stringify(box)}`);
await desktopPage.screenshot({ path: path.join(artifacts, "desktop-public.png") });
await desktop.close();

// ---- Small 320px phone: sheet and controls remain inside the viewport ----
const tiny = await browser.newContext({
  viewport: { width: 320, height: 568 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true
});
await installRoutes(tiny);
const tinyPage = await tiny.newPage();
await tinyPage.goto("https://civitai.com/models/4384/dreamshaper", {
  waitUntil: "domcontentloaded",
  timeout: 60000
});
await tinyPage.locator(".cv-fab").click();
await tinyPage.locator(".cv-model-name").waitFor({ state: "visible", timeout: 25000 });
await tinyPage.waitForTimeout(400);
await assertShadowLayout(tinyPage);
await tinyPage.screenshot({ path: path.join(artifacts, "mobile-320.png") });
await tiny.close();

await browser.close();
console.log("UI tests passed; screenshots in test/artifacts");
