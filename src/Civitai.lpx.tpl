#!name = Civitai 去广告 + 直链下载
#!desc = Civitai 一体化 Loon 插件：去除 Sparteo 联盟广告、站内推广卡片、Civitai Direct 自营广告与统计遥测；同时在模型页注入悬浮直链下载面板，支持切换版本、一键下载原文件、复制直链。需开启 MITM 并信任证书。
#!openUrl = https://github.com/imthnio/loon-civitai
#!author = imthnio
#!tag = Civitai, 去广告, 隐私, 下载
#!type = normal
#!loon_version = 3.5.1(983)
#!system = iOS,iPadOS,macOS
#!homepage = https://github.com/imthnio/loon-civitai
#!icon = https://raw.githubusercontent.com/imthnio/loon-civitai/main/App-Icons/civitai.png
#!date = 2026-12-18

[Rule]
# ── 0. 让需要复写的域名走 TCP ─────────────────────────────────────────────
# Safari / WKWebView 对 Cloudflare 站点常用 HTTP/3（QUIC/UDP 443），Loon 不解密 QUIC。
# 只拒绝这些主站域名和 Sparteo 加载脚本的 UDP 443，浏览器会自动回落 TCP，复写才能生效。
AND,((DOMAIN,civitai.com),(PROTOCOL,UDP),(DEST-PORT,443)),REJECT
AND,((DOMAIN,www.civitai.com),(PROTOCOL,UDP),(DEST-PORT,443)),REJECT
AND,((DOMAIN,civitai.red),(PROTOCOL,UDP),(DEST-PORT,443)),REJECT
AND,((DOMAIN,www.civitai.red),(PROTOCOL,UDP),(DEST-PORT,443)),REJECT
AND,((DOMAIN,civitai.green),(PROTOCOL,UDP),(DEST-PORT,443)),REJECT
AND,((DOMAIN,www.civitai.green),(PROTOCOL,UDP),(DEST-PORT,443)),REJECT
AND,((DOMAIN,civitared.com),(PROTOCOL,UDP),(DEST-PORT,443)),REJECT
AND,((DOMAIN,www.civitared.com),(PROTOCOL,UDP),(DEST-PORT,443)),REJECT
AND,((DOMAIN,www.flashb.id),(PROTOCOL,UDP),(DEST-PORT,443)),REJECT

# ── 1. Civitai Direct：站方自营广告投放、曝光与点击回传 ─────────────────────
# 对应 advertising.civitai.com/api/v1/serve、/view、/engagement 以及广告素材接口
DOMAIN,advertising.civitai.com,REJECT

# ── 2. Sparteo / Actirise / hbdbrk：Civitai 网页当前实际使用的联盟广告 ────────
# www.flashb.id/universal/*.js 加载器由 [Rewrite] 返回空壳；整域拦截会让页面进入“广告被拦截”占位状态
DOMAIN,srv.flashb.id,REJECT
DOMAIN,tn.flashb.id,REJECT
DOMAIN-SUFFIX,sparteo.com,REJECT
DOMAIN-SUFFIX,sparteo.io,REJECT
DOMAIN-SUFFIX,bricks-co.com,REJECT
DOMAIN-SUFFIX,actirise.com,REJECT
DOMAIN-SUFFIX,bidder.id,REJECT
DOMAIN-SUFFIX,tpdads.com,REJECT
DOMAIN-SUFFIX,4dex.io,REJECT

# ── 3. 联盟广告可能调用的竞价、身份同步与广告投放域名 ──────────────────────
DOMAIN-SUFFIX,amazon-adsystem.com,REJECT
DOMAIN-SUFFIX,doubleclick.net,REJECT
DOMAIN-SUFFIX,googlesyndication.com,REJECT
DOMAIN-SUFFIX,googletagservices.com,REJECT
DOMAIN,imasdk.googleapis.com,REJECT
DOMAIN,c2shb.ssp.yahoo.com,REJECT
DOMAIN-SUFFIX,id5-sync.com,REJECT
DOMAIN-SUFFIX,first-id.fr,REJECT
DOMAIN-SUFFIX,pubcid.org,REJECT
DOMAIN-SUFFIX,utiq-mtp.com,REJECT

# ── 4. 统计与遥测：广告归因、访问统计、前端性能上报 ────────────────────────
DOMAIN-SUFFIX,google-analytics.com,REJECT
DOMAIN-SUFFIX,googletagmanager.com,REJECT
DOMAIN-SUFFIX,cloudflareinsights.com,REJECT
DOMAIN,faro.civitai.com,REJECT
# Google Funding Choices 同意弹窗（广告同意管理框架）；不加载它也可避免同意弹窗
DOMAIN,fundingchoicesmessages.google.com,REJECT

[Rewrite]
# ── A. 给 Sparteo 加载器返回 200 空壳脚本 ──────────────────────────────────
# Civitai 的 React 广告组件用 <script onLoad> 判断广告是否被拦截。直接拒绝会让它认为广告被 block，
# 从而把广告位换成“Support Civitai creators”站内推广图并保留大块占位。返回合法 JS 空壳后 onLoad 正常触发，
# 广告 SDK 的主包从未被请求，广告位回到可被 CSS 折叠的普通占位 div。
response if ${url} ~= /^https:\/\/www\.flashb\.id\/universal\/[A-Za-z0-9._-]+\.js(?:[?#].*)?$/ then response.body.mock("javascript", `window._hbdbrk=window._hbdbrk||[];`, 200)

# 若页面、缓存或手动访问仍请求 Sparteo 主包、样式、竞价接口，一律拒绝，防止广告在 Safari 内渲染
request if ${url} ~= /^https:\/\/www\.flashb\.id\/(?:assets|bidder)\// then reject(404)

# ── B. Cloudflare Web Analytics 第一方回传端点；HTML 去广告样式与直链面板由 [Script] 统一注入 ──
request if ${url} ~= /^https:\/\/(?:www\.)?(?:civitai\.(?:com|red|green)|civitared\.com)\/cdn-cgi\/rum(?:[?#].*)?$/ then reject(204)

[Script]
# ── C. Civitai HTML：去广告清理样式 + 模型页直链下载面板 ─────────────────────
# 单个响应脚本同时完成两件事，避免 [Rewrite] 与 [Script] 抢同一个 HTML 响应：
# 1) 所有 Civitai HTML 文档注入 <style id="loon-civitai-clean">，隐藏广告、占位与推广卡片
# 2) 模型页/版本页再注入直链面板；脚本检查 __NEXT_DATA__，非模型页不加载面板
# 只处理 text/html；站点 API、JSON、图片/媒体 CDN 保持原样
response if ${url} ~= /^https:\/\/(?:www\.)?(?:civitai\.(?:com|red|green)|civitared\.com)\//i && ${response.header['Content-Type']} ~= /^text\/html(?:\s*;|$)/i then script("__SCRIPT_URL__") with tag="CivitaiPageAndDownload", timeout=15, requires_body=true

[Mitm]
# 只解密需要复写的域名；image.civitai.com、blobs-b2.civitai.com 等图片/媒体 CDN 不经过 MITM，不影响加载速度
hostname = civitai.com, www.civitai.com, civitai.red, www.civitai.red, civitai.green, www.civitai.green, civitared.com, www.civitared.com, www.flashb.id
