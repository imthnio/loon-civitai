import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const source = fs.readFileSync(path.join(root, "scripts", "civitai-direct.js"), "utf8");
const pageSource = fs.readFileSync(path.join(root, "src", "page.js"), "utf8");
const adblockCss = fs.readFileSync(path.join(root, "src", "adblock.css"), "utf8").trim();

function runWrapper({ url, status = 200, headers = {}, body }) {
  let outcome = null;
  let calls = 0;
  const context = {
    $request: { url, method: "GET", headers: {} },
    $response: { status, headers, body },
    $done(value) {
      calls += 1;
      outcome = value;
    }
  };
  vm.runInNewContext(source, context, { filename: "civitai-direct.js", timeout: 3000 });
  assert.equal(calls, 1, "$done must be called exactly once");
  return outcome;
}

const flat = (value) => JSON.parse(JSON.stringify(value));
const htmlHeaders = {
  "Content-Type": "text/html; charset=utf-8",
  "Content-Length": "999999",
  "Content-Encoding": "gzip",
  "Transfer-Encoding": "chunked",
  "Content-Security-Policy": "script-src 'none'",
  "Content-Security-Policy-Report-Only": "script-src 'none'",
  "Set-Cookie": "keep=me"
};
const modelHtml =
  '<!doctype html><html><head><title>DreamShaper</title><script id="__NEXT_DATA__" type="application/json">{}</script></head>' +
  '<body><div id="__next">model</div><script src="/app.js"></script></body></html>';

// 1. Model page: CSS into <head>, panel bootstrap before </body>, exactly once.
const out = runWrapper({
  url: "https://civitai.com/models/4384/dreamshaper?modelVersionId=128713",
  headers: htmlHeaders,
  body: modelHtml
});
assert.equal(out.status, 200);
assert.equal(out.headers["Set-Cookie"], "keep=me");
assert.equal(out.headers["Content-Type"], "text/html; charset=utf-8");
for (const dropped of [
  "Content-Length",
  "Content-Encoding",
  "Transfer-Encoding",
  "Content-Security-Policy",
  "Content-Security-Policy-Report-Only"
]) {
  assert.equal(Object.hasOwn(out.headers, dropped), false, `${dropped} should be dropped/recomputed`);
}
assert.equal(out.body.split('id="loon-civitai-clean"').length - 1, 1);
assert.equal(out.body.split("cv-direct-dl-bootstrap").length - 1, 1);
assert.ok(out.body.indexOf('id="loon-civitai-clean"') < out.body.indexOf("</head>"));
assert.ok(out.body.lastIndexOf("cv-direct-dl-bootstrap") < out.body.lastIndexOf("</body>"));

const styleMatch = out.body.match(/<style id="loon-civitai-clean">([\s\S]*?)<\/style>/);
assert.ok(styleMatch, "injected ad-block style should be extractable");
assert.equal(styleMatch[1], adblockCss);
assert.match(styleMatch[1], /advertising\.civitai\.com\/api\/v1\/engagement/);

const scriptMatch = out.body.match(/<script id="cv-direct-dl-bootstrap">([\s\S]*?)<\/script><\/body>/);
assert.ok(scriptMatch, "bootstrap script should be extractable");
assert.equal(scriptMatch[1], pageSource);
new vm.Script(scriptMatch[1], { filename: "injected-page.js" });

// 2. Non-model HTML page: ad-block CSS everywhere, no panel bootstrap, CSP kept.
const home = runWrapper({
  url: "https://civitai.com/",
  headers: htmlHeaders,
  body: "<!doctype html><html><head><title>Civitai</title></head><body><h1>Home</h1></body></html>"
});
assert.equal(home.status, 200);
assert.equal(home.body.split('id="loon-civitai-clean"').length - 1, 1);
assert.equal(home.body.includes("cv-direct-dl-bootstrap"), false);
assert.equal(home.headers["Content-Security-Policy"], "script-src 'none'");
assert.equal(Object.hasOwn(home.headers, "Content-Length"), false);
assert.equal(Object.hasOwn(home.headers, "Content-Encoding"), false);
assert.equal(Object.hasOwn(home.headers, "Transfer-Encoding"), false);

// 3. Model URL without Next data (error / login / plain page): CSS only, no panel.
const plainModel = runWrapper({
  url: "https://civitai.com/models/4384/dreamshaper",
  headers: htmlHeaders,
  body: "<html><head><title>Sign in</title></head><body>login</body></html>"
});
assert.equal(plainModel.body.split('id="loon-civitai-clean"').length - 1, 1);
assert.equal(plainModel.body.includes("cv-direct-dl-bootstrap"), false);
assert.equal(plainModel.headers["Content-Security-Policy"], "script-src 'none'");

// 4. Aliases and version pages.
for (const url of [
  "https://www.civitai.com/",
  "https://civitai.red/",
  "https://civitai.green/",
  "https://civitared.com/"
]) {
  const result = runWrapper({ url, headers: { "content-type": "text/html" }, body: modelHtml });
  assert.ok(result.body.includes('id="loon-civitai-clean"'), url);
  assert.equal(result.body.includes("cv-direct-dl-bootstrap"), false, url);
}
for (const url of [
  "https://civitai.com/model-versions/3522156",
  "https://www.civitai.com/models/3086915/chinese-red-paper-cutting-style",
  "https://civitai.red/models/4384/dreamshaper",
  "https://civitai.green/models/4384/dreamshaper"
]) {
  const result = runWrapper({ url, headers: htmlHeaders, body: modelHtml });
  assert.ok(result.body.includes("cv-direct-dl-bootstrap"), url);
}

// 5. Idempotence: already-processed HTML passes through untouched.
assert.deepEqual(flat(runWrapper({ url: "https://civitai.com/models/4384/dreamshaper", headers: htmlHeaders, body: out.body })), {});
assert.deepEqual(flat(runWrapper({ url: "https://civitai.com/", headers: htmlHeaders, body: home.body })), {});

// Partial state: CSS already present but panel missing -> inject only the panel.
const withoutBootstrap = out.body.replace(/<script id="cv-direct-dl-bootstrap">[\s\S]*?<\/script><\/body>/, "</body>");
assert.equal(withoutBootstrap.includes("cv-direct-dl-bootstrap"), false);
const partial = runWrapper({
  url: "https://civitai.com/models/4384/dreamshaper",
  headers: htmlHeaders,
  body: withoutBootstrap
});
assert.equal(partial.body.split('id="loon-civitai-clean"').length - 1, 1);
assert.equal(partial.body.split("cv-direct-dl-bootstrap").length - 1, 1);
assert.equal(Object.hasOwn(partial.headers, "Content-Security-Policy"), false);

// 6. Passthrough: non-HTML, foreign domains, null body, no <head> on non-model pages.
const passthrough = [
  { url: "https://civitai.com/api/v1/models/4384", headers: { "content-type": "application/json" }, body: '{"id":4384}' },
  { url: "https://civitai.com/_next/static/chunks/app.js", headers: { "content-type": "application/javascript" }, body: "console.log(1)" },
  { url: "https://example.com/models/4384", headers: { "content-type": "text/html" }, body: modelHtml },
  { url: "https://civitai.com/", headers: { "content-type": "text/html" }, body: "<html><body>fragment without head</body></html>" },
  { url: "https://civitai.com/", headers: { "content-type": "text/html" }, body: null }
];
for (const input of passthrough) {
  assert.deepEqual(flat(runWrapper(input)), {}, `should pass through: ${input.url} ${input.headers["content-type"]}`);
}

// 7. Unterminated body still receives both injections.
const noBodyClose = runWrapper({
  url: "https://civitai.com/models/4384/dreamshaper",
  headers: { "content-type": "text/html; charset=utf-8" },
  body: '<html><head><script id="__NEXT_DATA__" type="application/json">{}</script></head><div>x</div>'
});
assert.equal(noBodyClose.body.split('id="loon-civitai-clean"').length - 1, 1);
assert.ok(noBodyClose.body.endsWith("</script>"));
assert.ok(noBodyClose.body.includes("cv-direct-dl-bootstrap"));

console.log("wrapper tests: 7 groups passed");
