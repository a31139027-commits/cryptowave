'use strict';

(function () {

  let files = [];
  let idCounter = 0;

  /* ── Helpers ──────────────────────────────────────────── */

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function addFiles(newFiles) {
    let skipped = 0;
    for (const f of newFiles) {
      if (f.type === 'application/pdf') {
        files.push({ id: idCounter++, file: f });
      } else {
        skipped++;
      }
    }
    if (skipped) Utils.showToast(Utils.t('⚠ Skipped non-PDF files: {count}', { count: skipped }));
    renderList();
  }

  function removeFile(id) {
    files = files.filter(f => f.id !== id);
    renderList();
  }

  function moveFile(id, dir) {
    const idx = files.findIndex(f => f.id === id);
    const to = idx + dir;
    if (to < 0 || to >= files.length) return;
    [files[idx], files[to]] = [files[to], files[idx]];
    renderList();
  }

  function renderList() {
    document.getElementById('pdf-merge-error').classList.add('hidden');
    const listEl  = document.getElementById('pdf-file-list');
    const mergeBtn = document.getElementById('pdf-merge-btn');
    const counter  = document.getElementById('pdf-file-count');

    counter.textContent = files.length ? Utils.t('Files added: {count}', { count: files.length }) : '';

    if (files.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'placeholder-msg';
      empty.textContent = Utils.t('No PDF files added yet. Drop files above or click to browse.');
      listEl.replaceChildren(empty);
      mergeBtn.disabled = true;
      return;
    }

    mergeBtn.disabled = files.length < 2;
    mergeBtn.title = files.length === 1 ? Utils.t('Add at least 2 PDFs to merge') : '';

    listEl.innerHTML = files.map((item, idx) => `
      <div class="pdf-row">
        <div class="pdf-row__num">${idx + 1}</div>
        <div class="pdf-row__icon">📄</div>
        <div class="pdf-row__info">
          <div class="pdf-row__name">${escapeHtml(item.file.name)}</div>
          <div class="pdf-row__size">${formatSize(item.file.size)}</div>
        </div>
        <div class="pdf-row__actions">
          <button class="pdf-move-btn" onclick="window.__pdfMerge.move(${item.id},-1)" ${idx === 0 ? 'disabled' : ''} title="${Utils.t('Move up')}">↑</button>
          <button class="pdf-move-btn" onclick="window.__pdfMerge.move(${item.id},1)"  ${idx === files.length - 1 ? 'disabled' : ''} title="${Utils.t('Move down')}">↓</button>
          <button class="pdf-remove-btn" onclick="window.__pdfMerge.remove(${item.id})" title="${Utils.t('Remove')}">✕</button>
        </div>
      </div>
    `).join('');
  }

  async function merge() {
    if (files.length < 2) return;

    const mergeBtn = document.getElementById('pdf-merge-btn');
    const error = document.getElementById('pdf-merge-error');
    const controls = mergeBtn.closest('.tool-controls');
    const finish = window.startConversionMetrics?.('pdf_merge', files.reduce((n, item) => n + item.file.size, 0));
    error.classList.add('hidden');
    controls.inert = true;
    mergeBtn.disabled = true;
    mergeBtn.textContent = Utils.t('⏳ Merging…');

    try {
      await Utils.loadPdfLibScript();
      const { PDFDocument } = PDFLib;
      const merged = await PDFDocument.create();

      for (const item of files) {
        const buf = await item.file.arrayBuffer();
        let doc;
        try {
          doc = await PDFDocument.load(buf);
        } catch (err) {
          // The bundled pdf-lib build can return a plain Error for encrypted input.
          if (!/input document .* is encrypted/i.test(err.message)) throw err;
          error.textContent = Utils.t('{file} is encrypted. Replace it with an unencrypted copy you have permission to merge. No files were merged.', { file: item.file.name });
          error.classList.remove('hidden');
          finish?.();
          return;
        }
        const pages = await merged.copyPages(doc, doc.getPageIndices());
        pages.forEach(p => merged.addPage(p));
      }

      const bytes = await merged.save();
      const blob  = new Blob([bytes], { type: 'application/pdf' });
      const url   = URL.createObjectURL(blob);
      const a     = document.createElement('a');
      a.href     = url;
      a.download = 'merged.pdf';
      document.body.appendChild(a);
      a.dataset.autoDownload = 'true';
      finish?.(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      Utils.showToast(Utils.t('✅ PDF merged and downloaded!'));
    } catch (err) {
      finish?.();
      Utils.showToast('❌ ' + Utils.errorMessage(err, 'Could not merge the PDFs. Check your connection and the files.'));
      console.error(err);
    } finally {
      controls.inert = false;
      mergeBtn.disabled = files.length < 2;
      mergeBtn.textContent = Utils.t('Merge & Download PDF');
    }
  }

  /* ── Expose for inline onclick ─────────────────────────── */
  window.__pdfMerge = { move: moveFile, remove: removeFile };

  /* ── Init ─────────────────────────────────────────────── */

  document.addEventListener('DOMContentLoaded', () => {
    Utils.initNavbar();

    const dropZone  = document.getElementById('pdf-drop-zone');
    const fileInput = document.getElementById('pdf-file-input');
    const mergeBtn  = document.getElementById('pdf-merge-btn');
    const clearBtn  = document.getElementById('pdf-clear-btn');

    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', e => {
      e.preventDefault();
      dropZone.classList.add('drop-zone--active');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drop-zone--active'));
    dropZone.addEventListener('drop', e => {
      e.preventDefault();
      dropZone.classList.remove('drop-zone--active');
      addFiles([...e.dataTransfer.files]);
    });

    fileInput.addEventListener('change', () => {
      addFiles([...fileInput.files]);
      fileInput.value = '';
    });

    mergeBtn.addEventListener('click', merge);

    clearBtn.addEventListener('click', () => {
      files = [];
      renderList();
    });

    renderList();
  });

})();
