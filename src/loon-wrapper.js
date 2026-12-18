// Loon http-response script for Civitai pages:
//   1. inject the ad-block CSS into every Civitai HTML document;
//   2. on model / model-version pages, also inject the direct-download panel.
// One script owns the whole HTML response so [Rewrite] and [Script] never
// compete for the same body. build.py injects the two source payloads below.
(function () {
  'use strict';

  var PAGE_SOURCE = __PAGE_SOURCE__;
  var ADBLOCK_CSS = __ADBLOCK_CSS__;
  var url = ($request && $request.url) || '';
  var response = $response || {};
  var headers = response.headers || {};

  if (
    !/^https?:\/\/(?:www\.)?(?:civitai\.(?:com|red|green)|civitared\.com)(?:\/|$)/i.test(url)
  ) {
    $done({});
    return;
  }

  var contentType = '';
  var headerName;
  for (headerName in headers) {
    if (
      Object.prototype.hasOwnProperty.call(headers, headerName) &&
      headerName.toLowerCase() === 'content-type'
    ) {
      contentType = String(headers[headerName] || '');
      break;
    }
  }
  if (contentType.toLowerCase().indexOf('text/html') === -1) {
    $done({});
    return;
  }

  var body = response.body;
  if (typeof body !== 'string' || !body) {
    $done({});
    return;
  }

  var changed = false;
  var bootstrapInjected = false;

  // Ad-block CSS is applied to every Civitai HTML document, including pages
  // that do not carry Next.js data.
  if (body.indexOf('id="loon-civitai-clean"') === -1) {
    var headClose = body.toLowerCase().indexOf('</head>');
    if (headClose !== -1) {
      body =
        body.slice(0, headClose) +
        '<style id="loon-civitai-clean">' +
        ADBLOCK_CSS +
        '</style>' +
        body.slice(headClose);
      changed = true;
    }
  }

  // The panel is only for model and model-version pages that actually carry
  // Next.js data (captured/injected copies are skipped).
  var isModelPage =
    /^https?:\/\/(?:www\.)?civitai\.(?:com|red|green)\/(?:models|model-versions)\/\d+/i.test(url);
  if (
    isModelPage &&
    body.indexOf('cv-direct-dl-bootstrap') === -1 &&
    body.indexOf('__NEXT_DATA__') !== -1
  ) {
    var scriptTag = '<script id="cv-direct-dl-bootstrap">' + PAGE_SOURCE + '<\/script>';
    var bodyClose = body.toLowerCase().lastIndexOf('</body>');
    if (bodyClose !== -1) {
      body = body.slice(0, bodyClose) + scriptTag + body.slice(bodyClose);
    } else {
      body += scriptTag;
    }
    changed = true;
    bootstrapInjected = true;
  }

  if (!changed) {
    $done({});
    return;
  }

  var outHeaders = {};
  var name;
  for (name in headers) {
    if (!Object.prototype.hasOwnProperty.call(headers, name)) continue;
    var lowerName = name.toLowerCase();
    if (
      lowerName === 'content-length' ||
      lowerName === 'content-encoding' ||
      lowerName === 'transfer-encoding'
    ) {
      continue;
    }
    if (
      bootstrapInjected &&
      (lowerName === 'content-security-policy' ||
        lowerName === 'content-security-policy-report-only')
    ) {
      continue;
    }
    outHeaders[name] = headers[name];
  }

  var status = Number(response.status);
  $done({
    status: status && status >= 100 && status <= 599 ? status : 200,
    headers: outHeaders,
    body: body
  });
})();
