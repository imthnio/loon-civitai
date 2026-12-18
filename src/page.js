(function () {
  'use strict';

  if (window.__cvDirectDlLoaded) return;
  window.__cvDirectDlLoaded = true;

  var MODEL_PATH = /^\/models\/(\d+)(?:\/([^/]+))?\/?$/;
  var VERSION_PATH = /^\/model-versions\/(\d+)\/?$/;
  var DOWNLOAD_KEYS = ['type', 'format', 'size', 'fp', 'quantType', 'quantId'];

  var ICONS = {
    download:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"></path><path d="m7 10 5 5 5-5"></path><path d="M5 21h14"></path></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg>',
    copy:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>',
    file:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path></svg>',
    arrow:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"></path><path d="m13 6 6 6-6 6"></path></svg>',
    lock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>',
    check:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="m8.5 12.2 2.3 2.3 4.8-5"></path></svg>',
    alert:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7.5v5.5"></path><path d="M12 16.5h.01"></path></svg>',
    shield:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.4 2.8 7.7 7 10 4.2-2.3 7-5.6 7-10V6z"></path><path d="m9 12 2 2 4-4"></path></svg>'
  };

  var CSS = [
    ':host { all: initial; }',
    '*, *::before, *::after { box-sizing: border-box; }',
    '.cv-wrap {',
    '  --cv-text: #f4f6fa;',
    '  --cv-muted: #98a2b3;',
    '  --cv-line: rgba(255,255,255,.085);',
    '  --cv-yellow: #f6c945;',
    '  --cv-yellow-2: #ffd95a;',
    '  --cv-green: #6ee7a0;',
    '  position: fixed; inset: 0; pointer-events: none; color: var(--cv-text);',
    '  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", Arial, sans-serif;',
    '  font-size: 14px; line-height: 1.45; text-align: left; -webkit-font-smoothing: antialiased;',
    '}',
    '.cv-wrap button, .cv-wrap a, .cv-wrap select { font: inherit; color: inherit; -webkit-tap-highlight-color: transparent; }',
    '.cv-wrap a { text-decoration: none; }',
    '.cv-wrap button { -webkit-appearance: none; appearance: none; }',
    '@keyframes cv-spin { to { transform: rotate(360deg); } }',
    '@keyframes cv-pop { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }',
    '',
    '.cv-scrim { position: fixed; inset: 0; background: rgba(3,5,9,.64); -webkit-backdrop-filter: blur(5px); backdrop-filter: blur(5px); opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .22s ease, visibility .22s ease; }',
    '.cv-wrap.cv-open .cv-scrim { opacity: 1; visibility: visible; pointer-events: auto; }',
    '',
    '.cv-fab {',
    '  position: fixed; right: 16px; bottom: calc(84px + env(safe-area-inset-bottom, 0px)); pointer-events: auto;',
    '  display: flex; align-items: center; gap: 8px; height: 46px; padding: 0 16px 0 9px;',
    '  border-radius: 999px; border: 1px solid rgba(246,201,69,.42); color: #fff;',
    '  background: linear-gradient(180deg, #242832 0%, #121419 100%);',
    '  font-size: 14px; font-weight: 700; letter-spacing: .015em; white-space: nowrap; cursor: pointer;',
    '  box-shadow: 0 12px 32px rgba(0,0,0,.48), 0 2px 6px rgba(0,0,0,.32), inset 0 1px 0 rgba(255,255,255,.09);',
    '  transition: transform .18s ease, opacity .18s ease, box-shadow .18s ease; user-select: none; -webkit-user-select: none;',
    '}',
    '.cv-fab:hover { transform: translateY(-1px); box-shadow: 0 15px 36px rgba(0,0,0,.52), 0 2px 6px rgba(0,0,0,.32), inset 0 1px 0 rgba(255,255,255,.11); }',
    '.cv-fab:active { transform: scale(.97); }',
    '.cv-fab-badge { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(145deg, #ffe173, #e7ac07); color: #181408; box-shadow: inset 0 1px 0 rgba(255,255,255,.42), 0 3px 10px rgba(246,201,69,.2); }',
    '.cv-fab-badge svg { width: 16px; height: 16px; display: block; }',
    '.cv-wrap.cv-open .cv-fab { opacity: 0; transform: translateY(8px) scale(.94); pointer-events: none; }',
    '.cv-wrap.cv-disabled .cv-fab { display: none; }',
    '@media (min-width: 900px) { .cv-fab { right: 24px; bottom: 24px; } }',
    '',
    '.cv-sheet {',
    '  position: fixed; z-index: 2; left: 50%; bottom: 0; width: min(480px, calc(100vw - 20px)); max-height: min(82vh, 760px);',
    '  display: flex; flex-direction: column; overflow: hidden; outline: none; color: var(--cv-text);',
    '  background: linear-gradient(180deg, #1b1f27 0%, #12141a 100%);',
    '  border: 1px solid var(--cv-line); border-bottom: none; border-radius: 22px 22px 0 0;',
    '  box-shadow: 0 -18px 70px rgba(0,0,0,.52), inset 0 1px 0 rgba(255,255,255,.07);',
    '  opacity: 0; visibility: hidden; pointer-events: none; transform: translate(-50%, 26px);',
    '  transition: transform .26s cubic-bezier(.2,.8,.2,1), opacity .2s ease, visibility .2s ease;',
    '}',
    '.cv-wrap.cv-open .cv-sheet { opacity: 1; visibility: visible; pointer-events: auto; transform: translate(-50%, 0); }',
    '@media (min-width: 700px) {',
    '  .cv-sheet { bottom: 24px; border-bottom: 1px solid var(--cv-line); border-radius: 22px; max-height: min(78vh, 740px); transform: translate(-50%, 12px) scale(.985); }',
    '  .cv-wrap.cv-open .cv-sheet { transform: translate(-50%, 0) scale(1); }',
    '}',
    '',
    '.cv-head { position: relative; flex: 0 0 auto; display: flex; align-items: center; gap: 12px; padding: 17px 16px 13px 18px; border-bottom: 1px solid var(--cv-line); }',
    '@media (max-width: 699px) {',
    '  .cv-head { padding-top: 20px; }',
    '  .cv-head::before { content: ""; position: absolute; top: 8px; left: 50%; width: 36px; height: 4px; margin-left: -18px; border-radius: 999px; background: rgba(255,255,255,.18); }',
    '}',
    '.cv-logo { flex: 0 0 auto; width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; color: #181408; background: linear-gradient(145deg, #ffe173, #e4a806); box-shadow: 0 5px 16px rgba(246,201,69,.2), inset 0 1px 0 rgba(255,255,255,.42); }',
    '.cv-logo svg { width: 20px; height: 20px; display: block; }',
    '.cv-head-text { min-width: 0; }',
    '.cv-head h2 { margin: 0; color: #fff; font-size: 16px; line-height: 1.25; font-weight: 750; letter-spacing: .01em; }',
    '.cv-head p { margin: 3px 0 0; color: var(--cv-muted); font-size: 11px; line-height: 1.25; letter-spacing: .035em; }',
    '.cv-close { flex: 0 0 auto; margin-left: auto; width: 34px; height: 34px; border-radius: 50%; border: 1px solid transparent; background: rgba(255,255,255,.055); color: #cbd3df; display: grid; place-items: center; cursor: pointer; transition: background .15s ease, color .15s ease, transform .15s ease; }',
    '.cv-close:hover { background: rgba(255,255,255,.11); color: #fff; }',
    '.cv-close:active { transform: scale(.93); }',
    '.cv-close svg { width: 16px; height: 16px; display: block; }',
    '',
    '.cv-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; padding: 14px 16px calc(16px + env(safe-area-inset-bottom, 0px)); }',
    '@media (min-width: 700px) { .cv-body { padding-bottom: 16px; } }',
    '.cv-body::-webkit-scrollbar { width: 6px; }',
    '.cv-body::-webkit-scrollbar-thumb { background: rgba(255,255,255,.14); border-radius: 999px; }',
    '',
    '.cv-model-name { margin: 0 0 8px; color: #fff; font-size: 15px; font-weight: 700; line-height: 1.4; word-break: break-word; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }',
    '.cv-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 13px; }',
    '.cv-chip { display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,.055); background: rgba(255,255,255,.06); color: #cbd3df; font-size: 11px; font-weight: 650; letter-spacing: .01em; white-space: nowrap; }',
    '.cv-chip-yellow { border-color: var(--cv-yellow); background: var(--cv-yellow); color: #1a1608; }',
    '.cv-label { display: block; margin-bottom: 6px; color: var(--cv-muted); font-size: 11px; font-weight: 650; letter-spacing: .07em; text-transform: uppercase; }',
    '',
    '.cv-select-wrap { position: relative; margin-bottom: 12px; }',
    '.cv-select-wrap::after { content: ""; position: absolute; right: 15px; top: 50%; width: 7px; height: 7px; border-right: 1.8px solid #aab3c1; border-bottom: 1.8px solid #aab3c1; transform: translateY(-72%) rotate(45deg); pointer-events: none; }',
    '.cv-select { -webkit-appearance: none; appearance: none; width: 100%; height: 44px; padding: 0 38px 0 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,.11); background: #222731; color: #f2f4f7; font-size: 14px; font-weight: 650; outline: none; color-scheme: dark; text-overflow: ellipsis; }',
    '.cv-select:focus-visible { border-color: rgba(246,201,69,.7); box-shadow: 0 0 0 3px rgba(246,201,69,.14); }',
    '',
    '.cv-notice { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 12px; padding: 9px 11px; border-radius: 12px; border: 1px solid; font-size: 11.5px; line-height: 1.55; }',
    '.cv-notice svg { flex: 0 0 auto; width: 15px; height: 15px; margin-top: 1px; display: block; }',
    '.cv-notice strong { font-weight: 700; }',
    '.cv-notice.cv-warn { border-color: rgba(251,191,36,.22); background: rgba(251,191,36,.08); color: #f8d27a; }',
    '.cv-notice.cv-ok { border-color: rgba(110,231,160,.16); background: rgba(110,231,160,.06); color: #a5e9c0; }',
    '.cv-notice .cv-unlock { display: inline-block; margin-left: 6px; color: #ffe08a; font-weight: 700; text-decoration: underline; text-underline-offset: 2px; white-space: nowrap; }',
    '',
    '.cv-primary { display: flex; align-items: center; gap: 11px; width: 100%; margin-bottom: 16px; padding: 11px 12px; border-radius: 14px; border: 1px solid rgba(255,255,255,.3); background: linear-gradient(135deg, #ffe073 0%, #f0b70a 100%); color: #181407; box-shadow: 0 9px 26px rgba(240,183,10,.18), inset 0 1px 0 rgba(255,255,255,.5); transition: transform .15s ease, filter .15s ease; }',
    '.cv-primary:hover { filter: brightness(1.035); transform: translateY(-1px); }',
    '.cv-primary:active { transform: scale(.985); }',
    '.cv-primary-icon { flex: 0 0 auto; width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: rgba(24,20,7,.12); }',
    '.cv-primary-icon svg { width: 19px; height: 19px; display: block; }',
    '.cv-primary-text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 1px; }',
    '.cv-primary-text strong { font-size: 14px; line-height: 1.3; font-weight: 800; letter-spacing: .01em; }',
    '.cv-primary-text small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: rgba(24,20,7,.7); font-size: 11px; font-weight: 600; line-height: 1.35; }',
    '.cv-primary-arrow { flex: 0 0 auto; width: 19px; height: 19px; opacity: .72; }',
    '.cv-primary-arrow svg { width: 19px; height: 19px; display: block; }',
    '',
    '.cv-section-head { display: flex; align-items: center; justify-content: space-between; margin: 0 0 8px; }',
    '.cv-section-head h3 { margin: 0; color: #e4e8ef; font-size: 12px; font-weight: 750; letter-spacing: .025em; }',
    '.cv-count { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 20px; padding: 0 7px; border-radius: 999px; background: rgba(255,255,255,.07); color: var(--cv-muted); font-size: 10.5px; font-weight: 700; }',
    '.cv-files { display: flex; flex-direction: column; gap: 8px; }',
    '.cv-file { display: flex; align-items: stretch; gap: 4px; border-radius: 13px; border: 1px solid rgba(255,255,255,.065); background: rgba(255,255,255,.035); transition: background .15s ease, border-color .15s ease; }',
    '.cv-file:hover { border-color: rgba(246,201,69,.24); background: rgba(255,255,255,.055); }',
    '.cv-file-main { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 10px 2px 10px 10px; }',
    '.cv-file-icon { flex: 0 0 auto; width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; background: rgba(246,201,69,.09); color: var(--cv-yellow); }',
    '.cv-file-icon svg { width: 16px; height: 16px; display: block; }',
    '.cv-file-info { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 4px; }',
    '.cv-file-name { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: #f3f5f8; font-size: 12.5px; font-weight: 650; line-height: 1.38; word-break: break-all; }',
    '.cv-file-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 6px; color: var(--cv-muted); font-size: 10.5px; line-height: 1.35; }',
    '.cv-file-tags span { white-space: nowrap; }',
    '.cv-file-tags .cv-tag-primary { padding: 0 5px; border-radius: 4px; background: var(--cv-yellow); color: #181407; font-size: 10px; font-weight: 750; line-height: 16px; }',
    '.cv-dl { flex: 0 0 auto; width: 30px; height: 30px; margin-left: 2px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.06); color: #e6eaf0; transition: background .15s ease, color .15s ease; }',
    '.cv-dl svg { width: 14px; height: 14px; display: block; }',
    '.cv-file-main:hover .cv-dl { background: var(--cv-yellow); color: #181407; }',
    '.cv-copy { flex: 0 0 auto; align-self: center; width: 34px; height: 34px; margin-right: 5px; border-radius: 10px; border: 1px solid rgba(255,255,255,.07); background: rgba(255,255,255,.03); color: #aeb7c5; display: grid; place-items: center; cursor: pointer; transition: background .15s ease, color .15s ease; }',
    '.cv-copy:hover { background: rgba(255,255,255,.09); color: #fff; }',
    '.cv-copy:active { transform: scale(.93); }',
    '.cv-copy svg { width: 15px; height: 15px; display: block; }',
    '.cv-empty { padding: 22px 12px; border-radius: 12px; background: rgba(255,255,255,.03); color: var(--cv-muted); font-size: 12px; text-align: center; }',
    '.cv-foot { display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 13px; padding-top: 11px; border-top: 1px solid var(--cv-line); color: rgba(152,162,179,.78); font-size: 10.5px; letter-spacing: .02em; }',
    '.cv-foot svg { width: 12px; height: 12px; display: block; }',
    '',
    '.cv-state { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 9px; padding: 42px 18px 46px; text-align: center; }',
    '.cv-spinner { width: 30px; height: 30px; border-radius: 50%; border: 2.5px solid rgba(255,255,255,.12); border-top-color: var(--cv-yellow); animation: cv-spin .8s linear infinite; }',
    '.cv-state-icon { width: 42px; height: 42px; border-radius: 13px; display: grid; place-items: center; background: rgba(248,113,113,.1); color: #fca5a5; }',
    '.cv-state-icon svg { width: 22px; height: 22px; display: block; }',
    '.cv-state-title { margin: 2px 0 0; color: #f2f4f7; font-size: 14px; font-weight: 700; }',
    '.cv-state-desc { max-width: 300px; margin: 0; color: var(--cv-muted); font-size: 12px; line-height: 1.6; }',
    '.cv-retry { height: 36px; margin-top: 5px; padding: 0 19px; border-radius: 999px; border: 1px solid rgba(246,201,69,.35); background: rgba(246,201,69,.1); color: var(--cv-yellow-2); font-size: 12.5px; font-weight: 700; cursor: pointer; }',
    '.cv-retry:active { transform: scale(.96); }',
    '',
    '.cv-toast { position: fixed; z-index: 5; left: 50%; bottom: calc(34px + env(safe-area-inset-bottom, 0px)); max-width: calc(100vw - 32px); padding: 9px 15px; border-radius: 999px; border: 1px solid rgba(255,255,255,.13); background: rgba(15,17,22,.97); color: #fff; box-shadow: 0 12px 34px rgba(0,0,0,.46); font-size: 12.5px; font-weight: 650; white-space: nowrap; pointer-events: none; opacity: 0; transform: translate(-50%, 12px); transition: opacity .18s ease, transform .18s ease; }',
    '.cv-toast.cv-show { opacity: 1; transform: translate(-50%, 0); }',
    '',
    '@media (prefers-reduced-motion: reduce) {',
    '  .cv-fab, .cv-sheet, .cv-scrim, .cv-toast { transition: none !important; }',
    '  .cv-spinner { animation-duration: 1.6s; }',
    '}'
  ].join('\n');

  var state = {
    route: null,
    routeKey: '',
    lastQueryVersion: null,
    status: 'idle',
    error: '',
    model: null,
    selectedVersionId: null,
    open: false,
    loadSeq: 0
  };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function parseRoute() {
    var path = location.pathname || '/';
    var queryVersion = null;
    try {
      var raw = new URLSearchParams(location.search || '').get('modelVersionId');
      if (raw && /^\d+$/.test(raw)) queryVersion = Number(raw);
    } catch (e) {}

    var modelMatch = path.match(MODEL_PATH);
    if (modelMatch) {
      if (modelMatch[2] === 'wizard' || modelMatch[2] === 'create') return null;
      return {
        kind: 'model',
        key: 'm:' + modelMatch[1],
        modelId: Number(modelMatch[1]),
        versionId: queryVersion,
        queryVersion: queryVersion
      };
    }

    var versionMatch = path.match(VERSION_PATH);
    if (versionMatch) {
      return {
        kind: 'version',
        key: 'v:' + versionMatch[1],
        modelId: null,
        versionId: Number(versionMatch[1]),
        queryVersion: queryVersion
      };
    }
    return null;
  }

  function formatSize(sizeKB) {
    var kb = Number(sizeKB);
    if (!isFinite(kb) || kb <= 0) return '';
    if (kb >= 1024 * 1024) {
      return (kb / (1024 * 1024)).toFixed(2).replace(/\.?0+$/, '') + ' GB';
    }
    if (kb >= 1024) {
      return (kb / 1024).toFixed(1).replace(/\.0$/, '') + ' MB';
    }
    return Math.max(1, Math.round(kb)) + ' KB';
  }

  function isPaidActive(version) {
    if (!version) return false;
    var paid = version.paidAccess;
    if (paid) {
      if (paid.endsAt) {
        var ends = Date.parse(paid.endsAt);
        if (!isNaN(ends) && ends <= Date.now()) return false;
      }
      return true;
    }
    if (version.earlyAccessDeadline) {
      var deadline = Date.parse(version.earlyAccessDeadline);
      if (!isNaN(deadline) && deadline > Date.now()) return true;
    }
    return false;
  }

  // A version the official download endpoint will hand out without a Buzz
  // entitlement: not inside an active paid/early-access window, and has files.
  function isDirectlyDownloadable(version) {
    if (!version || isPaidActive(version)) return false;
    return Array.isArray(version.files) && version.files.length > 0;
  }

  function buildDownloadUrl(version, file) {
    if (!version || version.id == null) return '';
    var versionId = String(version.id).replace(/\D/g, '');
    if (!versionId) return '';

    var pairs = [];
    var hasQuant = false;
    var source = '';
    if (file && typeof file.downloadUrl === 'string') source = file.downloadUrl;
    else if (typeof version.downloadUrl === 'string') source = version.downloadUrl;

    try {
      var parsed = new URL(source || '/api/download/models/' + versionId, location.origin);
      if (parsed.pathname.indexOf('/api/download/') === 0) {
        for (var i = 0; i < DOWNLOAD_KEYS.length; i++) {
          var key = DOWNLOAD_KEYS[i];
          var value = parsed.searchParams.get(key);
          if (value != null && value !== '' && value.length <= 100) {
            pairs.push([key, value]);
            if (key === 'quantId') hasQuant = true;
          }
        }
      }
    } catch (e) {}

    if (!hasQuant && file && file.id != null) {
      var fileId = String(file.id).replace(/\D/g, '');
      if (fileId) pairs.push(['fileId', fileId]);
    }

    var query = pairs
      .map(function (pair) {
        return encodeURIComponent(pair[0]) + '=' + encodeURIComponent(pair[1]);
      })
      .join('&');
    return location.origin + '/api/download/models/' + versionId + (query ? '?' + query : '');
  }

  function getSelectedVersion() {
    var versions = state.model && Array.isArray(state.model.modelVersions) ? state.model.modelVersions : [];
    for (var i = 0; i < versions.length; i++) {
      if (String(versions[i].id) === String(state.selectedVersionId)) return versions[i];
    }
    return versions[0] || null;
  }

  function versionLabel(version, index) {
    var name = version && version.name ? String(version.name) : 'v' + (index + 1);
    var suffix = version && version.baseModel ? ' · ' + version.baseModel : '';
    var access = isPaidActive(version) ? ' · 需 Buzz' : '';
    var label = name + suffix + access;
    return label.length > 72 ? label.slice(0, 70) + '…' : label;
  }

  function fileTags(file) {
    var tags = [];
    if (file.primary) tags.push('<span class="cv-tag-primary">主文件</span>');
    var meta = file.metadata && typeof file.metadata === 'object' ? file.metadata : {};
    if (file.type) tags.push('<span>' + esc(file.type) + '</span>');
    if (meta.format) tags.push('<span>' + esc(meta.format) + '</span>');
    if (meta.fp) tags.push('<span>' + esc(meta.fp) + '</span>');
    if (meta.quantType) tags.push('<span>' + esc(meta.quantType) + '</span>');
    var size = formatSize(file.sizeKB);
    if (size) tags.push('<span>' + esc(size) + '</span>');
    return tags.join('');
  }

  function fetchJson(path) {
    return fetch(path, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    }).then(function (res) {
      if (!res.ok) {
        var err = new Error('HTTP_' + res.status);
        err.status = res.status;
        throw err;
      }
      return res.json();
    });
  }

  function humanizeError(err) {
    if (err && err.code === 'EMPTY_MODEL') return '这个模型暂时没有可下载的版本。';
    if (err && err.code === 'NO_MODEL_ID') return '无法从版本页解析所属模型，请回到模型主页重试。';
    if (err && err.status === 404) return '没有找到这个模型，可能已被删除或设为私有。';
    if (err && err.status === 401) return 'Civitai 要求登录后才能读取模型信息，请先在浏览器登录。';
    if (err && err.status === 403) return '当前账号没有读取该模型信息的权限。';
    if (err && err.status === 429) return '请求过于频繁，请稍后再试。';
    if (err && err.name === 'SyntaxError') return '接口返回了非预期内容，可能触发了 Civitai 风控，请稍后重试。';
    return '读取文件列表失败，请检查网络或稍后重试。';
  }

  var host = document.createElement('div');
  host.id = 'cv-direct-dl-host';
  host.style.cssText =
    'all: initial; position: fixed; inset: 0; z-index: 2147483000; pointer-events: none;';
  var shadow = host.attachShadow ? host.attachShadow({ mode: 'open' }) : null;
  if (!shadow) return;

  shadow.innerHTML =
    '<style>' + CSS + '</style>' +
    '<div class="cv-wrap cv-disabled">' +
      '<div class="cv-scrim" data-action="backdrop"></div>' +
      '<button class="cv-fab" type="button" data-action="toggle" aria-label="打开 Civitai 直链下载" aria-expanded="false">' +
        '<span class="cv-fab-badge">' + ICONS.download + '</span><span>直链下载</span>' +
      '</button>' +
      '<section class="cv-sheet" role="dialog" aria-modal="true" aria-label="Civitai 直链下载" tabindex="-1"></section>' +
      '<div class="cv-toast" role="status" aria-live="polite"></div>' +
    '</div>';

  var wrap = shadow.querySelector('.cv-wrap');
  var fab = shadow.querySelector('.cv-fab');
  var sheet = shadow.querySelector('.cv-sheet');
  var toast = shadow.querySelector('.cv-toast');
  var toastTimer = 0;

  document.documentElement.appendChild(host);

  function syncChrome() {
    if (state.open && state.route) wrap.classList.add('cv-open');
    else wrap.classList.remove('cv-open');
    if (state.route) wrap.classList.remove('cv-disabled');
    else wrap.classList.add('cv-disabled');
    fab.setAttribute('aria-expanded', state.open && state.route ? 'true' : 'false');
  }

  function renderHeader() {
    return (
      '<div class="cv-head">' +
        '<div class="cv-logo">' + ICONS.download + '</div>' +
        '<div class="cv-head-text"><h2>Civitai 直链下载</h2><p>Loon 插件 · 原文件直链</p></div>' +
        '<button type="button" class="cv-close" data-action="close" aria-label="关闭">' + ICONS.close + '</button>' +
      '</div>'
    );
  }

  function renderLoading() {
    return (
      '<div class="cv-state">' +
        '<div class="cv-spinner" aria-hidden="true"></div>' +
        '<p class="cv-state-title">正在读取模型文件…</p>' +
        '<p class="cv-state-desc">通过 Civitai 官方接口获取版本与文件直链</p>' +
      '</div>'
    );
  }

  function renderError() {
    return (
      '<div class="cv-state">' +
        '<div class="cv-state-icon">' + ICONS.alert + '</div>' +
        '<p class="cv-state-title">没有读到文件列表</p>' +
        '<p class="cv-state-desc">' + esc(state.error) + '</p>' +
        '<button type="button" class="cv-retry" data-action="retry">重新读取</button>' +
      '</div>'
    );
  }

  function renderIdle() {
    return (
      '<div class="cv-state">' +
        '<div class="cv-spinner" aria-hidden="true"></div>' +
        '<p class="cv-state-title">正在准备直链…</p>' +
      '</div>'
    );
  }

  function renderReady() {
    var model = state.model;
    var versions = Array.isArray(model.modelVersions) ? model.modelVersions : [];
    var version = getSelectedVersion();
    var files = version && Array.isArray(version.files) ? version.files : [];
    var html = '';

    html += '<div class="cv-model-name">' + esc(model.name || '未命名模型') + '</div>';

    var chips = [];
    if (model.type) chips.push('<span class="cv-chip cv-chip-yellow">' + esc(model.type) + '</span>');
    if (model.nsfw) chips.push('<span class="cv-chip">NSFW</span>');
    chips.push('<span class="cv-chip">' + versions.length + ' 个版本</span>');
    html += '<div class="cv-chips">' + chips.join('') + '</div>';

    html += '<span class="cv-label">选择版本</span>';
    html += '<div class="cv-select-wrap"><select class="cv-select" data-role="version" aria-label="选择模型版本">';
    for (var i = 0; i < versions.length; i++) {
      var optionVersion = versions[i];
      var selected = String(optionVersion.id) === String(state.selectedVersionId);
      html +=
        '<option value="' + esc(optionVersion.id) + '"' + (selected ? ' selected' : '') + '>' +
          esc(versionLabel(optionVersion, i)) +
        '</option>';
    }
    html += '</select></div>';

    if (version && isPaidActive(version)) {
      html +=
        '<div class="cv-notice cv-warn">' + ICONS.lock +
          '<div><strong>Buzz 权益版本</strong> · Civitai 服务端会校验 Blue / Green Buzz 权益；已解锁或创作者账号可直接下载。' +
          '<a class="cv-unlock" href="/model-versions/' + esc(version.id) + '" target="_blank" rel="noopener">打开官方解锁页</a></div>' +
        '</div>';
    } else {
      var newest = versions[0];
      var skippedGated =
        newest && String(newest.id) !== String(version.id) && isPaidActive(newest);
      html +=
        '<div class="cv-notice cv-ok">' + ICONS.check +
          '<div><strong>直链就绪</strong> · 由 Civitai 下发原文件；需要登录的版本沿用当前账号。' +
          (skippedGated
            ? '<br>最新版本 <strong>' + esc(newest.name || 'v1') + '</strong> 需 Buzz，已默认选中可直下的 <strong>' +
              esc(version.name || '当前版本') + '</strong>，可在上方切换。'
            : '') +
          '</div>' +
        '</div>';
    }

    var primary = null;
    for (var p = 0; p < files.length; p++) {
      if (files[p] && files[p].primary) {
        primary = files[p];
        break;
      }
    }
    if (!primary && files.length) primary = files[0];

    if (primary) {
      var primaryUrl = buildDownloadUrl(version, primary);
      var primaryName = primary.name || primary.overrideName || '主文件';
      var primarySize = formatSize(primary.sizeKB);
      html +=
        '<a class="cv-primary" href="' + esc(primaryUrl) + '" target="_blank" rel="noopener nofollow">' +
          '<span class="cv-primary-icon">' + ICONS.download + '</span>' +
          '<span class="cv-primary-text"><strong>直接下载主文件</strong><small>' +
            esc(primaryName) + (primarySize ? ' · ' + esc(primarySize) : '') +
          '</small></span>' +
          '<span class="cv-primary-arrow">' + ICONS.arrow + '</span>' +
        '</a>';
    }

    html +=
      '<div class="cv-section-head"><h3>全部文件</h3><span class="cv-count">' + files.length + '</span></div>';

    if (!files.length) {
      html += '<div class="cv-empty">这个版本暂时没有可下载的文件记录。</div>';
    } else {
      html += '<div class="cv-files">';
      for (var f = 0; f < files.length; f++) {
        var file = files[f] || {};
        var fileUrl = buildDownloadUrl(version, file);
        var fileName = file.name || file.overrideName || '未命名文件';
        html +=
          '<div class="cv-file">' +
            '<a class="cv-file-main" href="' + esc(fileUrl) + '" target="_blank" rel="noopener nofollow" aria-label="下载 ' + esc(fileName) + '">' +
              '<span class="cv-file-icon">' + ICONS.file + '</span>' +
              '<span class="cv-file-info">' +
                '<span class="cv-file-name">' + esc(fileName) + '</span>' +
                '<span class="cv-file-tags">' + fileTags(file) + '</span>' +
              '</span>' +
              '<span class="cv-dl">' + ICONS.download + '</span>' +
            '</a>' +
            '<button type="button" class="cv-copy" data-action="copy" data-url="' + esc(fileUrl) + '" aria-label="复制 ' + esc(fileName) + ' 的直链" title="复制直链">' +
              ICONS.copy +
            '</button>' +
          '</div>';
      }
      html += '</div>';
    }

    html +=
      '<div class="cv-foot">' + ICONS.shield + '<span>Loon 注入面板 · 文件由 Civitai 提供</span></div>';
    return html;
  }

  function renderSheet() {
    var html = renderHeader();
    if (state.status === 'ready' && state.model) {
      html += '<div class="cv-body">' + renderReady() + '</div>';
    } else if (state.status === 'error') {
      html += '<div class="cv-body">' + renderError() + '</div>';
    } else if (state.status === 'loading') {
      html += '<div class="cv-body">' + renderLoading() + '</div>';
    } else {
      html += '<div class="cv-body">' + renderIdle() + '</div>';
    }
    sheet.innerHTML = html;
  }

  function fetchModel(modelId) {
    return fetchJson('/api/v1/models/' + encodeURIComponent(String(modelId)));
  }

  function fetchVersion(versionId) {
    return fetchJson('/api/v1/model-versions/' + encodeURIComponent(String(versionId)));
  }

  function loadRoute(route) {
    if (!route) return;
    var seq = ++state.loadSeq;
    state.status = 'loading';
    state.error = '';
    state.model = null;
    renderSheet();

    var request;
    if (route.kind === 'model') {
      request = fetchModel(route.modelId);
    } else {
      request = fetchVersion(route.versionId).then(function (versionInfo) {
        if (!versionInfo || versionInfo.modelId == null) {
          var missing = new Error('NO_MODEL_ID');
          missing.code = 'NO_MODEL_ID';
          throw missing;
        }
        return fetchModel(versionInfo.modelId);
      });
    }

    request
      .then(function (model) {
        if (seq !== state.loadSeq || !state.route || state.route.key !== route.key) return;
        if (!model || !Array.isArray(model.modelVersions) || !model.modelVersions.length) {
          var empty = new Error('EMPTY_MODEL');
          empty.code = 'EMPTY_MODEL';
          throw empty;
        }
        state.model = model;
        state.status = 'ready';
        state.error = '';

        var preferred = route.versionId;
        var picked = null;
        if (preferred != null) {
          for (var i = 0; i < model.modelVersions.length; i++) {
            if (String(model.modelVersions[i].id) === String(preferred)) {
              picked = model.modelVersions[i];
              break;
            }
          }
        }
        if (!picked) {
          // No version pinned in the URL: prefer the newest version that the
          // official endpoint will serve without a Buzz entitlement, so the
          // panel does not default the user into a recharge prompt.
          for (var d = 0; d < model.modelVersions.length; d++) {
            if (isDirectlyDownloadable(model.modelVersions[d])) {
              picked = model.modelVersions[d];
              break;
            }
          }
        }
        if (!picked) picked = model.modelVersions[0];
        state.selectedVersionId = picked.id;
        renderSheet();
      })
      .catch(function (err) {
        if (seq !== state.loadSeq || !state.route || state.route.key !== route.key) return;
        state.status = 'error';
        state.error = humanizeError(err);
        state.model = null;
        renderSheet();
      });
  }

  function setOpen(nextOpen) {
    var canOpen = !!state.route;
    state.open = !!nextOpen && canOpen;
    syncChrome();
    if (!state.open) return;

    if (state.status === 'idle' || (state.status !== 'loading' && state.status !== 'error' && !state.model)) {
      loadRoute(state.route);
    } else {
      renderSheet();
    }
    try {
      sheet.focus({ preventScroll: true });
    } catch (e) {
      try { sheet.focus(); } catch (e2) {}
    }
  }

  function legacyCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;font-size:16px;';
    document.body.appendChild(area);
    area.focus();
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    if (area.parentNode) area.parentNode.removeChild(area);
    return ok;
  }

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('cv-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('cv-show');
    }, 1900);
  }

  function copyUrl(text) {
    function finish(ok) {
      showToast(ok ? '直链已复制' : '复制失败，请长按下载链接复制');
    }
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        function () { finish(true); },
        function () { finish(legacyCopy(text)); }
      );
    } else {
      finish(legacyCopy(text));
    }
  }

  function findAction(node) {
    var current = node;
    while (current && current !== shadow) {
      if (current.getAttribute && current.getAttribute('data-action')) return current;
      current = current.parentNode;
    }
    return null;
  }

  shadow.addEventListener('click', function (event) {
    var target = findAction(event.target);
    if (!target) return;
    var action = target.getAttribute('data-action');
    if (action === 'toggle') {
      event.preventDefault();
      setOpen(!state.open);
    } else if (action === 'close' || action === 'backdrop') {
      event.preventDefault();
      setOpen(false);
    } else if (action === 'retry') {
      event.preventDefault();
      if (state.route) loadRoute(state.route);
    } else if (action === 'copy') {
      event.preventDefault();
      event.stopPropagation();
      var url = target.getAttribute('data-url');
      if (url) copyUrl(url);
    }
  });

  shadow.addEventListener('change', function (event) {
    var target = event.target;
    if (!target || !target.getAttribute || target.getAttribute('data-role') !== 'version') return;
    var selected = Number(target.value);
    if (!isFinite(selected) || !selected) return;
    state.selectedVersionId = selected;
    renderSheet();
  });

  document.addEventListener(
    'keydown',
    function (event) {
      if ((event.key === 'Escape' || event.keyCode === 27) && state.open) {
        event.preventDefault();
        setOpen(false);
      }
    },
    true
  );

  function syncFromLocation() {
    var route = parseRoute();
    if (!route) {
      if (state.route) {
        state.route = null;
        state.routeKey = '';
        state.lastQueryVersion = null;
        state.status = 'idle';
        state.error = '';
        state.model = null;
        state.selectedVersionId = null;
        state.open = false;
        state.loadSeq++;
        syncChrome();
      }
      return;
    }

    if (!state.route || state.route.key !== route.key) {
      state.route = route;
      state.routeKey = route.key;
      state.lastQueryVersion = route.queryVersion;
      state.status = 'idle';
      state.error = '';
      state.model = null;
      state.selectedVersionId = route.versionId;
      state.loadSeq++;
      syncChrome();
      if (state.open) loadRoute(route);
      return;
    }

    state.route = route;
    if (route.queryVersion != null) {
      if (route.queryVersion !== state.lastQueryVersion) {
        state.lastQueryVersion = route.queryVersion;
        if (state.status === 'ready' && state.model) {
          var exists = false;
          for (var i = 0; i < state.model.modelVersions.length; i++) {
            if (String(state.model.modelVersions[i].id) === String(route.queryVersion)) {
              exists = true;
              break;
            }
          }
          if (exists && String(state.selectedVersionId) !== String(route.queryVersion)) {
            state.selectedVersionId = route.queryVersion;
            renderSheet();
          }
        } else {
          state.selectedVersionId = route.queryVersion;
        }
      }
    } else {
      state.lastQueryVersion = null;
    }
  }

  function scheduleSync() {
    setTimeout(syncFromLocation, 0);
  }

  function patchHistory(name) {
    var original = history[name];
    if (typeof original !== 'function' || original.__cvDirectPatched) return;
    var wrapped = function () {
      var result = original.apply(this, arguments);
      scheduleSync();
      return result;
    };
    wrapped.__cvDirectPatched = true;
    try { history[name] = wrapped; } catch (e) {}
  }

  patchHistory('pushState');
  patchHistory('replaceState');
  window.addEventListener('popstate', scheduleSync);
  window.addEventListener('hashchange', scheduleSync);
  setInterval(syncFromLocation, 800);

  syncChrome();
  syncFromLocation();
})();
