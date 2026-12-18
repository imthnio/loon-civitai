# Loon Civitai 去广告

去除 Civitai 网页（Safari）与 App 内广告、站内推广和统计遥测的 Loon 插件，界面与说明全中文。只适配 **Loon 3.5.1(983)+**（含 iOS / iPadOS / macOS）。当前仓库只维护这一个插件：`Plugins/Civitai.lpx`。

## 功能

- **联盟广告**：拦截 Civitai 当前使用的 Sparteo / Actirise（`flashb.id`、`hbdbrk`）广告加载、配置、竞价、曝光与素材请求，广告位直接折叠，不留大块空白。
- **站内广告卡片**：隐藏信息流 masonry 中插入的 “Become a Member to turn off ads today.” 推广卡，以及广告被拦截时替换出来的 “Support Civitai creators” 站内推广图。
- **自营广告**：拦截 Civitai Direct（`advertising.civitai.com`）的投放、曝光、点击接口，并隐藏活动素材；覆盖绿色主站与红色线路。
- **统计与隐私**：拦截 Google Analytics / Google Tag Manager、Cloudflare Web Analytics（含第一方 `/cdn-cgi/rum`）、Grafana Faro 遥测；同时拦掉 Google Funding Choices 广告同意弹窗及其回传。
- **不影响正常使用**：不解密 `image.civitai.com`、`blobs-b2.civitai.com` 等图片/媒体 CDN，不改站点接口响应，模型预览、下载、生成、登录均保持原样。

## 安装

Loon → 配置 → 插件 → 右上角 **+** → 填入订阅地址：

```
https://raw.githubusercontent.com/imthnio/loon-civitai/main/Plugins/Civitai.lpx
```

或一键导入：[点此导入 Loon](https://www.nsloon.com/openloon/import?plugin=https://raw.githubusercontent.com/imthnio/loon-civitai/main/Plugins/Civitai.lpx)

然后：

1. 在 Loon 中打开 **MITM**。
2. 安装并信任 Loon 的证书（设置 → 通用 → 关于本机 → 证书信任设置）。
3. 彻底关闭 Civitai 的 Safari 标签页或 App 再重新打开；若之前缓存过页面，刷新一次即可。

## 工作方式

- **`[Rule]`**：对广告联盟、广告竞价与身份同步、统计回传域名直接 `REJECT`；仅对需要 MITM 的主站与加载器域名拒绝 UDP 443，让 QUIC 立即回落 TCP。
- **`[Rewrite]` 空壳加载器**：Civitai 的 React 广告组件通过 `<script onLoad>` 判断是否被 adblock。直接拒绝 Sparteo 加载器会触发它的兜底逻辑（展示站内推广图、保留占位）。插件对 `www.flashb.id/universal/*.js` 返回 200 的合法空壳 JS，使页面按正常状态渲染，而广告 SDK 主包根本没有下发；再对 Sparteo 的主包、样式、竞价路径返回 404。
- **`[Rewrite]` 注入清理样式**：只向 `text/html` 文档的 `</head>` 前注入一段 `<style id="loon-civitai-clean">`，隐藏广告占位、联盟 iframe、信息流推广卡和自营广告节点；不改站点 JS 与接口 JSON。
- **`[Mitm]`**：只解密需要复写的主站页面域名与 `www.flashb.id`，图片 CDN 不经过解密，避免拖慢图片加载。

第三方域名规则在插件启用期间全局生效（例如其他站点的 Google Analytics 也会被拦截）；停用本插件即全部恢复。

## 文件

```
Plugins/Civitai.lpx    插件本体（规则 + 复写 + MITM，无外部脚本依赖）
App-Icons/civitai.png  插件图标（来自 Civitai 官方 apple-touch-icon）
```

## Contributors

- [imthnio](https://github.com/imthnio)
