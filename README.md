# Civitai 去广告 + 直链下载（Loon）

一个插件同时做两件事：去掉 Civitai 网页（Safari）与 App 内的广告、推广和统计遥测；在模型页注入「直链下载」悬浮面板，选版本、下载原文件、复制完整直链。界面与说明全中文，适配 **Loon 3.5.1(983)+**（iOS / iPadOS / macOS）。

原来独立的 `loon-civitai-download` 已合并到这里，现在只维护 `Plugins/Civitai.lpx` 一个插件。

![Loon 实际运行时的模型页直链面板](docs/live-preview.png)

## 安装

Loon → 配置 → 插件 → 右上角 **+** → 填入订阅地址：

```text
https://raw.githubusercontent.com/imthnio/loon-civitai/main/Plugins/Civitai.lpx
```

或一键导入：[点此导入 Loon](https://www.nsloon.com/openloon/import?plugin=https://raw.githubusercontent.com/imthnio/loon-civitai/main/Plugins/Civitai.lpx)

然后：

1. 在 Loon 中打开 **MITM**，安装并信任 Loon 的证书（设置 → 通用 → 关于本机 → 证书信任设置）。
2. 确认插件已启用。若之前装过独立的「Civitai 直链下载」插件，停用或删除它，只保留本插件。
3. 彻底关闭 Civitai 的 Safari 标签页或 App 再重新打开；之前缓存过的页面刷新一次。
4. 打开任意模型页，右下角（手机端在底部导航上方）出现「直链下载」。

## 功能

### 去广告与隐私（原 `loon-civitai`）

- **联盟广告**：拦截 Sparteo / Actirise（`flashb.id`、`hbdbrk`）的加载、配置、竞价、曝光与素材请求；加载器返回合法空壳 JS，避免站点进入“广告被拦截”的推广占位状态。
- **站内广告与推广**：隐藏信息流里的会员推广卡、“Support Civitai creators” 占位图、Sparteo 广告位和 `advertising.civitai.com` 自营广告节点。
- **统计与遥测**：拦截 Google Analytics / Google Tag Manager、Cloudflare RUM（含第一方 `/cdn-cgi/rum`）、Grafana Faro，以及 Google Funding Choices 同意弹窗。
- **范围克制**：`image.civitai.com`、`blobs-b2.civitai.com` 等图片/媒体 CDN 不解密；只改 HTML 文档，站点 API JSON 保持原样。

### 直链下载（原 `loon-civitai-download`）

- **模型页 / 版本页悬浮按钮**：`/models/{id}`、`/models/{id}/{slug}`、`/model-versions/{id}`。站内 SPA 切换模型或版本会跟着刷新，离开模型页自动隐藏。
- **版本下拉与文件列表**：读取 Civitai 公开接口 `GET /api/v1/models/{id}`，列出全部版本和文件；付费/早鸟版本在选项末尾标「需 Buzz」。
- **默认选可直下的版本**：从模型页进入（URL 未指定版本）时，自动选中最新一个不在 Buzz 权益期、且有文件的版本，避免最新版要 Buzz、旧版免费时一点下载就跳去充值弹窗；URL 显式带 `?modelVersionId=` 或从 `/model-versions/{id}` 进入时仍以指定版本为准。
- **一键主文件**：默认选中 `primary` 文件，点击走官方下载端点 `GET /api/download/models/{versionId}?fileId={fileId}`，由 Civitai 307 到签名 R2 地址，交给系统下载。
- **每个文件独立下载**：显示文件名、类型、精度/量化、大小；每行都有下载按钮和复制直链按钮。
- **状态提示**：读取版本的 `paidAccess` / `earlyAccessDeadline`，仍在 Buzz 权益期时显示「Buzz 权益版本」并附「打开官方解锁页」入口；自动跳过了需 Buzz 的新版本时，会说明已选中的可直下版本。
- **移动端适配**：320px 小屏无横向溢出；适配刘海安全区；支持 Esc / 点击遮罩关闭。
- **Shadow DOM 隔离**：面板的 HTML/CSS 不污染 Civitai 页面，也不受站点样式影响。

![Buzz 权益版本提示](docs/mobile-buzz-version.png)

## 关于 Blue / Green Buzz

**Blue / Green Buzz 的付费/早鸟门槛由 Civitai 服务端校验，纯 Loon 侧脚本过不了。** 这不是脚本写法问题：

1. `GET /api/download/models/[modelVersionId]` 在返回文件地址前调用 [`getFileForModelVersion`](https://github.com/civitai/civitai/blob/86d2a9b156f86fd2a533c9a7a971380364218a5b/src/server/services/file.service.ts#L518)，其中 [`resolveVersionDownloadAccess`](https://github.com/civitai/civitai/blob/86d2a9b156f86fd2a533c9a7a971380364218a5b/src/server/services/file.service.ts#L401) 检查版本的早鸟状态和当前账号是否持有 `EarlyAccessDownload` 权益。
2. 没有权益且不是作者/版主时返回 `early-access` 或 `no-access`（[下载路由处理](https://github.com/civitai/civitai/blob/86d2a9b156f86fd2a533c9a7a971380364218a5b/src/pages/api/download/models/%5BmodelVersionId%5D.ts#L372)）。全部检查通过后才签发短时效 R2 地址。
3. 只改页面 `paidAccess` / `canDownload` 的脚本最多让按钮变样；服务端数据库里的购买记录和 R2 签名不由客户端决定。

所以插件的实际行为：

- **公开/免费版本**：真正可用。已实测 `307 → R2 签名地址 → Range GET 206`，能取到文件字节。
- **Buzz 权益版本**：明确提示，不伪造「已解锁」；仍保留官方直链，作者本人或已购账号可直接下载。
- 同模型有旧版免费时，面板默认就会选可直下的那个；也可以在版本下拉里手动切换。只有全部版本都在 Buzz 权益期时才需要正常解锁目标版本。

## 工作方式

- **`[Rule]`**：拦截广告联盟、竞价/身份同步、统计回传域名；对需要 MITM 的主站和 `www.flashb.id` 拒绝 UDP 443，让 Safari 从 HTTP/3 回落到可解密的 TCP。
- **`[Rewrite]`**：只负责两件事：给 `www.flashb.id/universal/*.js` 返回 200 空壳 JS；拒绝 `/cdn-cgi/rum` 和 Sparteo 主包/竞价路径。
- **`[Script]`（统一响应脚本）**：`scripts/civitai-direct.js` 通过 `response if ... then script(...) with requires_body=true` 只对 Civitai 主站的 `text/html` 响应执行：
  1. 在 `</head>` 前注入 `<style id="loon-civitai-clean">`，完成全部去广告/推广隐藏；
  2. 模型页/版本页再在 `</body>` 前注入直链面板；脚本内部检查 `__NEXT_DATA__`，非模型页不加载面板；
  3. 改写正文时移除旧的 `Content-Length` / `Content-Encoding` / `Transfer-Encoding`；注入面板的页面额外移除 CSP 头；API、JSON 和其他响应一律 `$done({})` 原样放行。
- 之所以把去广告 CSS 也放进 `[Script]`，是因为实测同一个 HTML 响应上同时存在响应 `[Rewrite]` 和 `[Script]` 时，Loon 只执行了 Rewrite，脚本拿不到改写机会；统一由一个脚本处理更可控，也避免重复注入。
- **`[MITM]`**：只解密 Civitai 主站、`www.flashb.id` 和所需别名；图片 CDN 与 R2 存储域名不经过解密。

第三方域名规则在插件启用期间全局生效；停用本插件即全部恢复。直链面板依赖本仓库的 `scripts/civitai-direct.js`，导入插件后请保持 GitHub Raw 可访问。

## 文件

```text
Plugins/Civitai.lpx          唯一插件本体：规则 + 复写 + 脚本引用 + MITM
scripts/civitai-direct.js    构建产物：单文件响应脚本（去广告 CSS + 直链面板）
App-Icons/civitai.png        插件图标
src/
  Civitai.lpx.tpl            插件模板
  adblock.css                原去广告插件的清理样式（逐字保留）
  loon-wrapper.js            响应脚本包装：HTML 判定 → 注入 CSS/面板 → $done
  page.js                    Shadow DOM 直链面板
build.py                     一次生成脚本和插件
test/
  test-wrapper.mjs           响应脚本单元测试（7 组）
  test-ui.mjs                Chromium UI + 真实直链验证
  fixtures/                  公开页面/接口快照
docs/                        README 预览图
```

## 构建与更新

```bash
python3 build.py
python3 build.py --js-only
python3 build.py --script-url 'https://your.host/civitai-direct.js'
```

默认脚本地址是 `https://raw.githubusercontent.com/imthnio/loon-civitai/main/scripts/civitai-direct.js`。更新 `src/page.js`、`src/adblock.css`、`src/loon-wrapper.js` 后重新运行 `python3 build.py`，提交并推送 `Plugins/Civitai.lpx` 与 `scripts/civitai-direct.js`。如果更新后 Loon 仍读到旧脚本，可以用 `--script-url` 指向带提交哈希的 Raw 地址重新生成插件，或在 Loon 中刷新脚本缓存。

## 测试

```bash
NODE=/Users/cat/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node

$NODE test/test-wrapper.mjs
$NODE --use-system-ca test/test-ui.mjs
```

- `test-wrapper.mjs`：校验模型页同时注入去广告 CSS 和面板、非模型页只注入 CSS、无 Next 数据时不加载面板、别名/版本页、CSP 与长度/编码头处理、幂等与部分注入、非 HTML/外站/空 body 原样放行。
- `test-ui.mjs`：用构建出的真实响应脚本处理抓取的 Civitai 页面；Chromium 按 iPhone 390×844、320×568 和桌面 1280×900 运行，覆盖面板、版本切换、SPA 切换模型、复制直链、错误重试、Esc、非模型页隐藏、横向溢出；还实际请求公开模型直链验证 `307 → R2 → 206`，并确认匿名访问 Buzz 权益版本会被送到 `/login`。
- 合并后的插件已在 **Loon 0.6.0(1030)** 中实际加载验证：模型页得到一份去广告样式 + 一份直链面板，首页只有去广告样式，API JSON 无改动；通过 Loon 在浏览器打开模型页时悬浮按钮自动出现，面板正常读取 DreamShaper 文件列表。

测试依赖 `playwright-core`，可用环境变量 `PLAYWRIGHT_CORE` 指定模块入口、`CHROMIUM_EXECUTABLE` 指定 Chromium 可执行文件。

## Contributors

- [imthnio](https://github.com/imthnio)
