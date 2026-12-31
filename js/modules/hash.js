/**
 * modules/hash.js — Hashing Module
 * Uses: Web Crypto API (SHA family, HMAC) + CryptoJS (MD5) + bcryptjs
 * Supports: MD5, SHA-1, SHA-256, SHA-384, SHA-512, HMAC, Bcrypt
 */

'use strict';

const HashModule = (() => {

  /* ── Web Crypto SHA ───────────────────────────────────── */

  async function sha(text, algorithm = 'SHA-256') {
    const enc  = new TextEncoder();
    const buf  = await crypto.subtle.digest(algorithm, enc.encode(text));
    return Utils.bufToHex(buf);
  }

  /* ── HMAC ─────────────────────────────────────────────── */

  async function hmac(text, secret, algorithm = 'SHA-256') {
    const enc    = new TextEncoder();
    const rawKey = await crypto.subtle.importKey(
      'raw', enc.encode(secret),
      { name: 'HMAC', hash: algorithm }, false, ['sign']
    );
    const sig = await crypto.subtle.sign('HMAC', rawKey, enc.encode(text));
    return Utils.bufToHex(sig);
  }

  /* ── MD5 (via CryptoJS) ───────────────────────────────── */

  function md5(text) {
    if (!window.CryptoJS) throw new Error('CryptoJS not loaded');
    return window.CryptoJS.MD5(text).toString();
  }

  /* ── Bcrypt (via bcryptjs) ────────────────────────────── */

  async function bcryptHash(text, rounds = 10) {
    if (!window.dcodeIO?.bcrypt && !window.bcrypt) throw new Error('bcryptjs not loaded');
    const lib = window.dcodeIO?.bcrypt || window.bcrypt;
    const salt = await lib.genSalt(rounds);
    return lib.hash(text, salt);
  }

  async function bcryptVerify(text, hash) {
    if (!window.dcodeIO?.bcrypt && !window.bcrypt) throw new Error('bcryptjs not loaded');
    const lib = window.dcodeIO?.bcrypt || window.bcrypt;
    return lib.compare(text, hash);
  }

  /* ── UI Init ──────────────────────────────────────────── */

  // Incremental reads keep memory bounded and let the browser handle cancellation.
  async function hashFile(file, algorithm, progress, cancelled) {
    if (!window.CryptoJS) throw new Error('Hash library unavailable. Reload the page and try again.');
    const digest = CryptoJS.algo[algorithm.replace('-', '')].create();
    const chunkSize = 256 * 1024;
    for (let offset = 0; offset < file.size; offset += chunkSize) {
      const bytes = await file.slice(offset, offset + chunkSize).arrayBuffer();
      if (cancelled()) return;
      digest.update(CryptoJS.lib.WordArray.create(new Uint8Array(bytes)));
      progress.value = (offset + bytes.byteLength) / file.size;
    }
    return digest.finalize().toString();
  }

  function init() {
    const hashBtn = document.getElementById('hash-btn');

    const inputEl  = document.getElementById('hash-input');
    const algoEl   = document.getElementById('hash-algo');
    const outBox   = document.getElementById('hash-output');
    const copyBtn  = document.getElementById('hash-copy');
    const clearBtn = document.getElementById('hash-clear');

    // HMAC section
    const hmacBtn  = document.getElementById('hmac-btn');
    const hmacIn   = document.getElementById('hmac-input');
    const hmacKey  = document.getElementById('hmac-key');
    const hmacAlgo = document.getElementById('hmac-algo');
    const hmacOut  = document.getElementById('hmac-output');

    // Bcrypt section
    const bcryptBtn    = document.getElementById('bcrypt-btn');
    const bcryptVerBtn = document.getElementById('bcrypt-verify-btn');
    const bcryptIn     = document.getElementById('bcrypt-input');
    const bcryptRounds = document.getElementById('bcrypt-rounds');
    const bcryptHash_  = document.getElementById('bcrypt-hash-field');
    const bcryptOut    = document.getElementById('bcrypt-output');

    Utils.initTabs(document.querySelector('.tabs-container') || document.body);

    const source = document.getElementById('hash-source');
    const fileInput = document.getElementById('hash-file');
    const progress = document.getElementById('hash-progress');
    const expected = document.getElementById('hash-expected');
    const verification = document.getElementById('hash-verification');
    let revision = 0;
    const placeholder = outBox?.firstElementChild;
    function resetHash() {
      revision++;
      copyBtn.disabled = true;
      progress.hidden = true;
      verification.textContent = '';
      Utils.setOutput(outBox, '');
      outBox.append(placeholder);
    }
    function compare() {
      const value = expected.value.trim().toLowerCase();
      verification.textContent = '';
      if (!value || copyBtn.disabled) return;
      const result = outBox.textContent;
      if (!/^[a-f0-9]+$/.test(value) || value.length !== result.length) {
        verification.textContent = 'Expected ' + result.length + ' hexadecimal characters for ' + algoEl.value + '.';
      } else {
        verification.textContent = value === result ? 'Checksums match.' : 'Checksums do not match.';
      }
    }
    source?.addEventListener('change', () => {
      const useFile = source.value === 'file';
      inputEl.closest('.form-group').classList.toggle('hidden', useFile);
      fileInput.closest('.form-group').classList.toggle('hidden', !useFile);
      resetHash();
    });
    expected?.addEventListener('input', compare);
    fileInput?.addEventListener('change', resetHash);
    inputEl?.addEventListener('input', resetHash);
    algoEl?.addEventListener('change', resetHash);

    hashBtn?.addEventListener('click', async () => {
      resetHash();
      const useFile = source.value === 'file';
      const file = fileInput.files[0];
      if (useFile && !file) return Utils.showToast('Choose a file first.');
      if (!useFile && !Utils.requireField(inputEl, 'Input text')) return;
      const request = revision;
      Utils.setLoading(hashBtn, true);
      try {
        const algo = algoEl.value;
        let result;
        if (useFile) {
          progress.value = 0;
          progress.hidden = false;
          result = await hashFile(file, algo, progress, () => revision !== request);
        } else {
          result = algo === 'MD5' ? md5(inputEl.value) : await sha(inputEl.value, algo);
        }
        if (request !== revision) return;
        Utils.setOutput(outBox, result, 'success');
        copyBtn.disabled = false;
        compare();
      } catch (err) {
        if (request === revision) Utils.setOutput(outBox, `Error: ${err.message}`, 'error');
      } finally {
        progress.hidden = true;
        Utils.setLoading(hashBtn, false);
      }
    });

    if (hmacBtn) {
      hmacBtn.addEventListener('click', async () => {
        if (!Utils.requireField(hmacIn, 'Message')) return;
        if (!Utils.requireField(hmacKey, 'Secret key')) return;
        Utils.setLoading(hmacBtn, true);
        try {
          const result = await hmac(hmacIn.value, hmacKey.value, hmacAlgo.value);
          Utils.setOutput(hmacOut, result, 'success');
        } catch (err) {
          Utils.setOutput(hmacOut, `Error: ${err.message}`, 'error');
        }
        Utils.setLoading(hmacBtn, false);
      });
    }

    if (bcryptBtn) {
      bcryptBtn.addEventListener('click', async () => {
        if (!Utils.requireField(bcryptIn, 'Input text')) return;
        Utils.setLoading(bcryptBtn, true);
        try {
          const rounds = parseInt(bcryptRounds?.value) || 10;
          const result = await bcryptHash(bcryptIn.value, rounds);
          bcryptHash_.value = result;
          Utils.setOutput(bcryptOut, result, 'success');
        } catch (err) {
          Utils.setOutput(bcryptOut, `Error: ${err.message}`, 'error');
        }
        Utils.setLoading(bcryptBtn, false);
      });
    }

    if (bcryptVerBtn) {
      bcryptVerBtn.addEventListener('click', async () => {
        if (!Utils.requireField(bcryptIn, 'Input text')) return;
        if (!bcryptHash_.value.trim()) { Utils.showToast('⚠ Hash is required'); return; }
        Utils.setLoading(bcryptVerBtn, true);
        try {
          const match = await bcryptVerify(bcryptIn.value, bcryptHash_.value.trim());
          // A mismatch is a completed check. Never report the match result.
          Utils.setOutput(bcryptOut, match ? '✓ Hash matches — verified!' : '✗ Hash does not match', match ? 'success' : 'error', 'success');
        } catch (err) {
          Utils.setOutput(bcryptOut, `Error: ${err.message}`, 'error');
        }
        Utils.setLoading(bcryptVerBtn, false);
      });
    }

    if (copyBtn) copyBtn.addEventListener('click', () => Utils.copyToClipboard(outBox.textContent, 'Hash copied'));
    if (clearBtn) clearBtn.addEventListener('click', () => {
      inputEl.value = '';
      fileInput.value = '';
      expected.value = '';
      resetHash();
    });
  }

  return { init, sha, hmac, md5, bcryptHash, bcryptVerify };

})();

document.addEventListener('DOMContentLoaded', () => { HashModule.init(); Utils.initNavbar(); });
window.HashModule = HashModule;
