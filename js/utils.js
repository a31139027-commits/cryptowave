/**
 * utils.js — Shared Utility Functions
 * CryptoWave Tools Suite
 */

'use strict';

const Utils = (() => {
  const locale = JSON.parse(document.getElementById('cw-i18n')?.textContent || '{}');
  function t(key, values = {}) {
    const message = locale.messages?.[key] ?? key;
    return message.replace(/\{(\w+)\}/g, (token, name) => values[name] ?? token);
  }

  function localizedError(key, values) {
    const error = new Error(t(key, values));
    error.localized = Boolean(locale.messages?.[key]);
    return error;
  }

  function errorMessage(error, fallback) {
    const showMessage = document.documentElement.lang === 'en' || error?.localized === true;
    return (showMessage && error?.message) || t(fallback);
  }

  function initLanguage() {
    const select = document.querySelector('.cw-language');
    if (!select) return;
    const current = document.documentElement.lang;
    const remember = lang => {
      if (lang !== current) trackEvent('language_switch', { target_language: lang });
      try { localStorage.setItem('cw-language', lang); } catch {}
    };
    select.addEventListener('change', () => {
      remember(select.selectedOptions[0].lang);
      location.assign(select.value + location.search + location.hash);
    });
    let saved;
    try { saved = localStorage.getItem('cw-language'); } catch {}
    const choices = saved ? [saved] : navigator.languages;
    const match = choices.map(code => {
      const tag = code.toLowerCase();
      return locale.variants.find(v => v.lang.toLowerCase() === tag)
        || locale.variants.find(v => v.lang === tag.split('-')[0])
        || (tag === 'pt' && locale.variants.find(v => v.lang === 'pt-BR'));
    }).find(Boolean);
    if (!match || match.lang === current) return;
    window.addEventListener('click', event => {
      if (event.target.closest('.cw-language,.hamburger,.theme-toggle')) return;
      const notice = document.createElement('div');
      notice.className = 'cw-language-notice';
      const link = document.createElement('a');
      link.lang = match.lang;
      link.href = match.url + location.search + location.hash;
      link.textContent = match.prompt;
      link.onclick = () => remember(match.lang);
      const close = document.createElement('button');
      close.textContent = '×';
      close.setAttribute('aria-label', locale.close);
      close.onclick = () => { remember(current); notice.remove(); };
      notice.append(link, close);
      document.body.append(notice);
    }, { once: true });
  }

  /** Copy text to clipboard, show toast */
  async function copyToClipboard(text, label = t('Copied!')) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`✓ ${label}`);
    } catch (e) {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(`✓ ${label}`);
    }
  }

  /** Show a brief toast notification */
  function showToast(msg, duration = 2400) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), duration);
  }

  /** Format bytes to human-readable string */
  function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  let ffmpegScriptPromise = null;

  /** Load the FFmpeg browser wrapper only when a media tool needs it. */
  function loadFFmpegScript() {
    if (window.FFmpeg && window.FFmpeg.createFFmpeg) {
      return Promise.resolve(window.FFmpeg);
    }

    if (ffmpegScriptPromise) {
      return ffmpegScriptPromise;
    }

    ffmpegScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-ffmpeg-wrapper="true"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(window.FFmpeg), { once: true });
        existing.addEventListener('error', () => reject(new Error('FFmpeg wrapper failed to load.')), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://unpkg.com/@ffmpeg/ffmpeg@0.11.6/dist/ffmpeg.min.js';
      script.integrity = 'sha384-m5or9sW5FUT2WQbj3UthGceVpwo9zSgHKdCugYKHl19lyXPvwO/oQcmq8Fw0FfaA';
      script.crossOrigin = 'anonymous';
      script.async = true;
      script.dataset.ffmpegWrapper = 'true';
      function failed() {
        script.remove();
        ffmpegScriptPromise = null;
        reject(new Error('FFmpeg wrapper failed to load.'));
      }
      script.onload = () => window.FFmpeg?.createFFmpeg ? resolve(window.FFmpeg) : failed();
      script.onerror = failed;
      document.head.appendChild(script);
    });

    return ffmpegScriptPromise;
  }

  let pdfLibScriptPromise = null;

  /** Load pdf-lib only when a PDF tool needs to read or write a document. */
  function loadPdfLibScript() {
    if (window.PDFLib && window.PDFLib.PDFDocument) {
      return Promise.resolve(window.PDFLib);
    }

    if (pdfLibScriptPromise) {
      return pdfLibScriptPromise;
    }

    pdfLibScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-pdf-lib="true"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(window.PDFLib), { once: true });
        existing.addEventListener('error', () => reject(new Error('pdf-lib failed to load.')), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js';
      script.integrity = 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI';
      script.crossOrigin = 'anonymous';
      script.async = true;
      script.dataset.pdfLib = 'true';
      script.onload = () => resolve(window.PDFLib);
      script.onerror = () => {
        pdfLibScriptPromise = null;
        reject(new Error('pdf-lib failed to load.'));
      };
      document.head.appendChild(script);
    });

    return pdfLibScriptPromise;
  }

  /** Sanitize HTML to prevent XSS */
  function sanitize(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  /** Validate non-empty input, highlight field if empty */
  function requireField(inputEl, label) {
    const val = inputEl.value.trim();
    if (!val) {
      inputEl.style.borderColor = 'var(--orange)';
      setTimeout(() => inputEl.style.borderColor = '', 1500);
      showToast(`⚠ ${label} is required`);
      return false;
    }
    return true;
  }

  /** Set output box content with state */
  function setOutput(boxEl, content, state = 'default', outcome = state) {
    boxEl.classList.remove('output-box--success', 'output-box--error');
    if (state === 'success') boxEl.classList.add('output-box--success');
    if (state === 'error')   boxEl.classList.add('output-box--error');
    boxEl.textContent = content;
    if (outcome === 'success' || outcome === 'error') {
      trackEvent('tool_' + outcome, { operation: boxEl.id });
    }
  }

  /** Download text as file */
  function downloadText(content, filename, mime = 'text/plain') {
    const blob = new Blob([content], { type: mime });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url; a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  /** Download Uint8Array as file */
  function downloadBlob(data, filename, mime) {
    const blob = new Blob([data], { type: mime });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  /** Debounce wrapper */
  function debounce(fn, ms = 300) {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
  }

  /** Update character counter */
  function bindCharCounter(inputEl, counterEl, max = null) {
    const update = () => {
      const n = inputEl.value.length;
      counterEl.textContent = max ? `${n} / ${max}` : `${n} chars`;
    };
    inputEl.addEventListener('input', update);
    update();
  }

  /** Toggle button loading state */
  function setLoading(btnEl, loading, originalText) {
    if (loading) {
      btnEl.dataset.orig = btnEl.innerHTML;
      btnEl.innerHTML = '<span class="spinner"></span>';
      btnEl.append(' ' + t('Processing…'));
      btnEl.disabled = true;
    } else {
      btnEl.innerHTML = originalText || btnEl.dataset.orig || btnEl.innerHTML;
      btnEl.disabled = false;
    }
  }

  /** Initialize tabs */
  function initTabs(container) {
    const btns   = container.querySelectorAll('.tab-btn');
    const panels = container.querySelectorAll('.tab-panel');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        panels.forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        const target = container.querySelector(`#${btn.dataset.tab}`);
        if (target) target.classList.add('active');
      });
    });
    // Both short directory links (#pdf) and menu links (#tab-pdf) are public.
    function selectLinkedTab() {
      const key = location.hash.slice(1).replace(/^tab-/, '');
      const button = key
        ? Array.from(btns).find(btn => btn.dataset.tab === 'tab-' + key)
        : btns[0];
      if (button && !button.classList.contains('active')) button.click();
    }
    if (location.hash) selectLinkedTab();
    window.addEventListener('hashchange', selectLinkedTab);
  }

  /** Navbar hamburger toggle */
  function initNavbar() {
    const hamburger = document.querySelector('.hamburger');
    const nav       = document.querySelector('.navbar__nav');
    if (!nav || nav.dataset.initialized) return;
    nav.dataset.initialized = 'true';
    if (hamburger) {
      const mobile = matchMedia('(max-width: 1080px)');
      const triggers = nav.querySelectorAll('.dropdown > a');
      function expand(active) {
        triggers.forEach(link => {
          link.parentElement.classList.toggle('mobile-open', link === active);
          if (mobile.matches) link.setAttribute('aria-expanded', String(link === active));
          else link.removeAttribute('aria-expanded');
        });
      }
      function closeMenu() {
        nav.classList.remove('open');
        hamburger.setAttribute('aria-expanded', 'false');
        expand(null);
      }
      closeMenu();
      mobile.addEventListener('change', closeMenu);
      hamburger.addEventListener('click', () => {
        if (nav.classList.contains('open')) return closeMenu();
        nav.classList.add('open');
        nav.scrollTop = 0;
        hamburger.setAttribute('aria-expanded', 'true');
      });
      nav.addEventListener('click', e => {
        const link = e.target.closest('a');
        if (!link || !mobile.matches) return;
        if (!link.matches('.dropdown > a')) return closeMenu();
        e.preventDefault();
        expand(link.parentElement.classList.contains('mobile-open') ? null : link);
        link.scrollIntoView({ block: 'nearest' });
      });
      document.addEventListener('click', e => {
        if (nav.classList.contains('open') && !nav.contains(e.target) && !hamburger.contains(e.target)) closeMenu();
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && nav.classList.contains('open')) {
          closeMenu();
          hamburger.focus();
        }
      });
    }
    // Active link — normalize both sides (strip .html and #fragment)
    const current = (window.location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
    document.querySelectorAll('.navbar__nav a').forEach(a => {
      const href = a.getAttribute('href').split('#')[0].replace(/\.html$/, '');
      if (href === current) {
        a.classList.add('active');
      }
    });
    // If a dropdown item is active, also activate the parent dropdown trigger
    document.querySelectorAll('.navbar__nav .dropdown').forEach(li => {
      if (li.querySelector('.dropdown__menu a.active')) {
        const trigger = li.querySelector(':scope > a');
        if (trigger) trigger.classList.add('active');
      }
    });
    // Track recently used tool
    const activeToolLink = document.querySelector('.navbar__nav .dropdown__menu a.active');
    if (activeToolLink) {
      const href = activeToolLink.pathname.split('/').pop();
      try {
        const rootHref = 'pages/' + href;
        const entry = { href: rootHref, ts: Date.now() };
        const recent = JSON.parse(localStorage.getItem('cw-recent2') || '[]');
        const filtered = recent.filter(r => r.href?.split('/').pop() !== href);
        filtered.unshift(entry);
        localStorage.setItem('cw-recent2', JSON.stringify(filtered.slice(0, 6)));
      } catch (_) {}
    }
  }

  /** Back-to-top button */
  function initBackToTop() {
    const btn = document.createElement('button');
    btn.className = 'back-to-top';
    btn.setAttribute('aria-label', t('Back to top'));
    btn.innerHTML = '↑';
    document.body.appendChild(btn);
    window.addEventListener('scroll', function () {
      btn.classList.toggle('back-to-top--visible', window.scrollY > 400);
    }, { passive: true });
    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /** Generate cryptographically secure random bytes as hex */
  function randomHex(bytes = 16) {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /** Convert ArrayBuffer to hex string */
  function bufToHex(buf) {
    return Array.from(new Uint8Array(buf))
      .map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /** Convert hex string to Uint8Array */
  function hexToBuf(hex) {
    const bytes = [];
    for (let i = 0; i < hex.length; i += 2)
      bytes.push(parseInt(hex.slice(i, i + 2), 16));
    return new Uint8Array(bytes);
  }

  /** Convert ArrayBuffer to Base64 */
  function bufToBase64(buf) {
    const bytes = new Uint8Array(buf);
    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  /** Convert Base64 to ArrayBuffer */
  function base64ToBuf(b64) {
    try {
      const binary = atob(b64);
      const bytes  = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes.buffer;
    } catch {
      throw new Error('Invalid Base64 input');
    }
  }

  // Cloudflare Worker URL — update after deployment
  const COUNTS_API = 'https://cryptowaveapp.com/api';

  const toolPage = location.pathname.match(/\/pages\/([a-z0-9-]+)(?:\.html)?$/)?.[1];
  function trackEvent(eventName, params = {}) {
    window.cwTrack?.(eventName, toolPage ? { ...params, tool_page: toolPage } : params);
  }

  function usageLabel(count) {
    if (count < 1000) return String(count);
    return Number((count / 1000).toFixed(count < 10000 ? 1 : 0)) + 'K';
  }

  function initUsageLabels() {
    const buttons = document.querySelectorAll('main button[id]:is(.btn--primary,.btn--ghost):not(.btn--sm,.btn--icon,#tts-stop-btn,#tts-pause-btn,#tts-resume-btn)');
    const entries = new Map();
    const groups = new Map();
    for (const button of buttons) {
      const id = button.dataset.countId || button.id;
      const anchor = button.closest('.btn-group,.pi-btn-row,.tts-btn-row') || button;
      if (!groups.has(anchor)) groups.set(anchor, []);
      const entry = { name: button.textContent.trim().replace(/^[^a-zA-Z0-9]+/, ''), anchor, count: 0 };
      groups.get(anchor).push(entry);
      entries.set(id, entry);
    }
    if (!entries.size) return;

    function render(anchor) {
      const group = groups.get(anchor);
      const visible = group.filter(entry => entry.count >= 100 && entry.name);
      if (!visible.length) return;
      let label = anchor.nextElementSibling;
      if (!label?.classList.contains('tool-usage')) {
        label = document.createElement('div');
        label.className = 'tool-usage';
        label.style.cssText = 'margin-top:8px;font-size:0.8125rem;color:var(--text-secondary);line-height:1.6';
        anchor.after(label);
      }
      label.textContent = visible.map(entry =>
        (group.length > 1 ? entry.name + ': ' : '') + usageLabel(entry.count) + ' ' + t('uses')
      ).join(' · ');
    }

    let loading = false;
    let refresh = false;
    async function loadCounts() {
      loading = true;
      try {
        const response = await fetch(COUNTS_API + '/counts');
        if (!response.ok) return;
        for (const { button_id, count } of await response.json()) {
          const entry = entries.get(button_id);
          if (entry && Number.isSafeInteger(count) && count >= 0) entry.count = count;
        }
        groups.forEach((_, anchor) => render(anchor));
      } catch (_) {
        // Counts are optional; a failed request should not interrupt the tool.
      } finally {
        loading = false;
        if (refresh) {
          refresh = false;
          loadCounts();
        }
      }
    }
    loadCounts();

    return id => {
      const entry = entries.get(id);
      if (!entry) return;
      // An in-flight snapshot may already include this click.
      if (loading) {
        refresh = true;
        return;
      }
      entry.count++;
      render(entry.anchor);
    };
  }

  /** Increment button count on Worker */
  function incrementCount(button_id) {
    return fetch(`${COUNTS_API}/increment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ button_id }),
    }).catch(() => {});
  }

  /** Auto-track primary action button clicks across all tool pages */
  function initAnalytics() {
    if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') return;
    const updateLabel = initUsageLabels();
    if (toolPage) trackEvent('tool_open');
    document.querySelector('video[data-promo]')?.addEventListener('playing', () => {
      trackEvent('promo_video_play');
    }, { once: true });
    document.addEventListener('click', function (e) {
      const link = e.target.closest('.related-tools a, .tool-related a, .tool-faq .btn-group a');
      const target = link?.pathname.match(/\/pages\/([a-z0-9-]+)(?:\.html)?$/)?.[1];
      if (target && link.origin === location.origin) {
        trackEvent('related_tool_click', { target_tool: target });
      }
      const btn = e.target.closest('button[id]');
      if (!btn) return;
      const cls = btn.classList;
      if (!cls.contains('btn--primary') && !cls.contains('btn--ghost')) return;
      if (cls.contains('btn--sm') || cls.contains('btn--icon')) return; // 排除 Copy/Download 等小按鈕

      // GA4 event
      trackEvent('tool_used', { button_id: btn.id });

      // Global counter
      const id = btn.dataset.countId || btn.id;
      incrementCount(id).then(response => {
        if (response?.ok) updateLabel?.(id);
      });
    });
  }

  /** Inject related tools section before footer */
  function initRelatedTools() {
    var RELATED = {
      'aes':           [['DES Encryption','des'],['3DES Encryption','tripledes'],['RSA Encryption','rsa'],['Hash Generator','hash']],
      'des':           [['AES Encryption','aes'],['3DES Encryption','tripledes'],['RSA Encryption','rsa'],['Hash Generator','hash']],
      'tripledes':     [['AES Encryption','aes'],['DES Encryption','des'],['RSA Encryption','rsa'],['Hash Generator','hash']],
      'rsa':           [['AES Encryption','aes'],['DES Encryption','des'],['Hash Generator','hash'],['Password Gen','password']],
      'hash':          [['AES Encryption','aes'],['RSA Encryption','rsa'],['Encoding','encoding'],['Password Gen','password']],
      'sha256':        [['AES Encryption','aes'],['RSA Encryption','rsa'],['Bcrypt Hash','bcrypt'],['Password Gen','password']],
      'bcrypt':        [['SHA/MD5 Hash','sha256'],['AES Encryption','aes'],['Password Gen','password'],['Encoding','encoding']],
      'encoding':      [['Hash Generator','hash'],['AES Encryption','aes'],['Base Convert','base-convert'],['Password Gen','password']],
      'password':      [['AES Encryption','aes'],['Hash Generator','hash'],['QR Code','qrcode'],['RSA Encryption','rsa']],
      'qrcode':        [['Password Gen','password'],['Image Compress','image'],['Encoding','encoding']],
      'age':           [['Date Diff','date-diff'],['Word Count','word-count']],
      'date-diff':     [['Age Calc','age'],['Word Count','word-count']],
      'base-convert':  [['Encoding','encoding'],['Hash Generator','hash'],['AES Encryption','aes']],
      'color-convert': [['Image Compress','image'],['QR Code','qrcode'],['Encoding','encoding']],
      'word-count':    [['Encoding','encoding'],['Date Diff','date-diff'],['TTS','tts']],
      'image':         [['Image to WebP','image-webp'],['JPG to WebP','jpg-to-webp'],['WebP to PNG','webp-to-png'],['PDF Merge','pdf-merge'],['QR Code','qrcode']],
      'image-webp':    [['Image Compress','image'],['PDF Merge','pdf-merge'],['QR Code','qrcode']],
      'audio':         [['Audio Cutter','audio-cut'],['Audio Merge','audio-merge'],['MP4 to MP3','mp4-to-mp3'],['Volume Adjust','audio-volume'],['WAV to MP3','wav-to-mp3'],['MP4 to WAV','mp4-to-wav']],
      'audio-cut':     [['Audio Merge','audio-merge'],['Volume Adjust','audio-volume'],['Audio Reverse','audio-reverse'],['MP4 to MP3','mp4-to-mp3']],
      'audio-merge':   [['Audio Cutter','audio-cut'],['Volume Adjust','audio-volume'],['MP4 to MP3','mp4-to-mp3']],
      'audio-pitch':   [['Audio Cutter','audio-cut'],['Audio Reverse','audio-reverse'],['Volume Adjust','audio-volume']],
      'audio-reverse': [['Audio Cutter','audio-cut'],['Pitch Shift','audio-pitch'],['Volume Adjust','audio-volume']],
      'audio-volume':  [['Audio Cutter','audio-cut'],['Audio Merge','audio-merge'],['MP4 to MP3','mp4-to-mp3']],
      'mp4-to-mp3':    [['Audio Cutter','audio-cut'],['Volume Adjust','audio-volume'],['Video Converter','video']],
      'tts':           [['Audio Cutter','audio-cut'],['MP4 to MP3','mp4-to-mp3'],['Word Count','word-count']],
      'video':         [['Video Trim','video-trim'],['Video Rotate','video-rotate'],['Video Speed','video-speed'],['MP4 to MP3','mp4-to-mp3'],['MOV to MP4','mov-to-mp4'],['GIF to MP4','gif-to-mp4']],
      'video-trim':    [['Video Rotate','video-rotate'],['Video Speed','video-speed'],['Video Merge','video-merge'],['MP4 to MP3','mp4-to-mp3']],
      'video-rotate':  [['Video Trim','video-trim'],['Video Speed','video-speed'],['Video Crop','video-crop']],
      'video-merge':   [['Video Trim','video-trim'],['Video Speed','video-speed'],['Video Loop','video-loop']],
      'video-speed':   [['Video Trim','video-trim'],['Video Rotate','video-rotate'],['Video Loop','video-loop']],
      'video-loop':    [['Video Trim','video-trim'],['Video Merge','video-merge'],['Video Speed','video-speed']],
      'video-crop':    [['Video Rotate','video-rotate'],['Video Trim','video-trim'],['Image Compress','image']],
      'video-volume':  [['Video Trim','video-trim'],['Audio Volume','audio-volume'],['MP4 to MP3','mp4-to-mp3']],
      'pdf-merge':     [['PDF Split','pdf-split'],['PDF to Images','pdf-images'],['Image Compress','image'],['Compress PDF','pdf-compress']],
      'pdf-split':     [['PDF Merge','pdf-merge'],['PDF to Images','pdf-images'],['Image Compress','image']],
      'pdf-images':    [['PDF Merge','pdf-merge'],['PDF Split','pdf-split'],['Image Compress','image']],
    };
    var page = (window.location.pathname.split('/').pop() || '').replace(/\.html$/, '');
    // Conversion pages ship their links in HTML, including when scripts are disabled.
    const staticLinks = document.querySelectorAll('.tool-faq .btn-group a[href]');
    if (staticLinks.length) {
      RELATED[page] = Array.from(staticLinks, a => [a.textContent.trim(), a.getAttribute('href')]);
    }
    var tools = RELATED[page]?.map(([label, slug]) => {
      if (staticLinks.length) return [label, slug];
      const target = Array.from(document.querySelectorAll('.dropdown__menu a')).find(a => a.pathname.endsWith('/' + slug));
      return [t(label), target?.pathname || '/pages/' + slug];
    });
    if (!tools || !tools.length) return;
    const related = document.querySelector('.tool-related .btn-group, .tool-faq .btn-group');
    if (related) {
      const links = new Set(Array.from(related.querySelectorAll('a'), a => a.pathname));
      for (const [label, href] of tools) {
        if (links.has(new URL(href, location.href).pathname)) continue;
        const link = document.createElement('a');
        link.className = 'btn btn--ghost';
        link.href = href;
        link.textContent = label;
        related.append(link);
      }
      return;
    }
    var footer = document.querySelector('footer');
    if (!footer) return;
    var sec = document.createElement('section');
    sec.className = 'related-tools';
    var html = '<div class="container container--narrow"><p class="related-tools__label">Related Tools</p><div class="related-tools__grid">';
    html += '</div></div>';
    sec.innerHTML = html;
    sec.querySelector('.related-tools__label').textContent = t('Related Tools');
    for (const [label, href] of tools) {
      const link = document.createElement('a');
      link.className = 'related-tools__item';
      link.href = href;
      link.textContent = label;
      sec.querySelector('.related-tools__grid').append(link);
    }
    footer.before(sec);
  }

  // Shared menus and related links use the same symbols as the tool pages.
  function initToolIcons() {
    const sprite = new URL('../css/fluent.svg', document.querySelector('script[src*="js/utils.js"]').src);
    const icons = new Map();
    document.querySelectorAll('.dropdown__menu a[data-icon]').forEach(link => {
      if (!icons.has(link.pathname)) icons.set(link.pathname, link.dataset.icon);
    });
    document.querySelectorAll('.related-tools__item').forEach(link => {
      const id = icons.get(link.pathname);
      if (id) link.dataset.icon = id;
    });
    document.querySelectorAll('[data-icon]').forEach(link => {
      const id = link.dataset.icon;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'cw-icon');
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(svg.namespaceURI, 'use');
      use.setAttribute('href', sprite.href + '#' + id);
      svg.append(use);
      link.prepend(svg, ' ');
    });
  }

  // Init back-to-top on every page
  document.addEventListener('DOMContentLoaded', initNavbar);
  document.addEventListener('DOMContentLoaded', initLanguage);
  document.addEventListener('DOMContentLoaded', initBackToTop);
  document.addEventListener('DOMContentLoaded', initAnalytics);
  document.addEventListener('DOMContentLoaded', initRelatedTools);
  document.addEventListener('DOMContentLoaded', initToolIcons);

  return {
    t, localizedError, errorMessage, copyToClipboard, showToast, formatBytes, sanitize,
    requireField, setOutput, downloadText, downloadBlob, trackEvent,
    loadFFmpegScript, loadPdfLibScript,
    debounce, bindCharCounter, setLoading, initTabs, initNavbar,
    randomHex, bufToHex, hexToBuf, bufToBase64, base64ToBuf,
  };

})();

// Make globally available
window.Utils = Utils;
