/* PDF to Images — pdf.js */
(function () {
  'use strict';

  const dropZone   = document.getElementById('pi-drop-zone');
  const fileInput  = document.getElementById('pi-file-input');
  const controlsEl = document.getElementById('pi-controls');
  const fileNameEl = document.getElementById('pi-filename');
  const pageCount  = document.getElementById('pi-page-count');
  const scaleSelect= document.getElementById('pi-scale');
  const fmtSelect  = document.getElementById('pi-format');
  const renderBtn  = document.getElementById('pi-render-btn');
  const dlAllBtn   = document.getElementById('pi-dl-all-btn');
  const gallery    = document.getElementById('pi-gallery');
  const statusEl   = document.getElementById('pi-status');
  const progressEl = document.getElementById('pi-progress');
  const progressBar= document.getElementById('pi-progress-bar');

  let pdfDoc = null;
  const renderedPages = [];
  let busy = false;
  let currentFileName = 'document';

  controlsEl.before(statusEl);
  if (!window.pdfjsLib) {
    setStatus('PDF reader could not load. Check your connection and reload this page.', 'error');
    dropZone.replaceWith(statusEl);
    return;
  }

  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  function setStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.className = 'pi-status pi-status--' + (type || 'idle');
  }

  function setProgress(pct) {
    progressEl.style.display = pct >= 0 && pct < 100 ? 'block' : 'none';
    progressBar.style.width = pct + '%';
  }

  // Drop zone
  dropZone.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      dropZone.click();
    }
  });
  dropZone.addEventListener('click', () => fileInput.click());
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drop-zone--over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drop-zone--over'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drop-zone--over');
    const f = e.dataTransfer.files[0];
    if (f) loadPDF(f);
  });
  fileInput.addEventListener('change', () => { if (fileInput.files[0]) loadPDF(fileInput.files[0]); });

  async function run(action) {
    if (busy) return;
    busy = true;
    renderBtn.disabled = dlAllBtn.disabled = true;
    dropZone.inert = scaleSelect.disabled = fmtSelect.disabled = true;
    try {
      await action();
    } catch (err) {
      setStatus('Could not process the PDF. ' + err.message, 'error');
    } finally {
      setProgress(100);
      dropZone.inert = scaleSelect.disabled = fmtSelect.disabled = false;
      renderBtn.disabled = !pdfDoc;
      dlAllBtn.disabled = !renderedPages.length || !window.JSZip;
      busy = false;
    }
  }

  function clearPages() {
    gallery.replaceChildren();
    renderedPages.length = 0;
    dlAllBtn.disabled = true;
  }

  function loadPDF(file) {
    fileInput.value = '';
    run(async () => {
      controlsEl.classList.add('hidden');
      clearPages();
      const previous = pdfDoc;
      pdfDoc = null;
      if (previous) await previous.destroy();
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setStatus('Please select a PDF file.', 'error');
        return;
      }
      setStatus('Loading PDF...', 'working');
      const task = pdfjsLib.getDocument({ data: await file.arrayBuffer() });
      try {
        pdfDoc = await task.promise;
      } catch (error) {
        await task.destroy();
        throw error;
      }
      currentFileName = file.name.replace(/\.pdf$/i, '') || 'document';
      fileNameEl.textContent = file.name;
      pageCount.textContent = pdfDoc.numPages + (pdfDoc.numPages === 1 ? ' page' : ' pages');
      controlsEl.classList.remove('hidden');
      setStatus('Ready to convert.', 'idle');
    });
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  renderBtn.addEventListener('click', () => run(async () => {
    if (!pdfDoc) return;
    clearPages();
    const scale = Number(scaleSelect.value);
    const fmt = fmtSelect.value;
    const ext = fmt === 'image/jpeg' ? 'jpg' : 'png';
    const n = pdfDoc.numPages;
    setProgress(0);
    for (let i = 1; i <= n; i++) {
      setStatus(`Rendering page ${i} of ${n}...`, 'working');
      const page = await pdfDoc.getPage(i);
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      const thumb = document.createElement('canvas');
      let blob;
      try {
        canvas.width = Math.ceil(vp.width);
        canvas.height = Math.ceil(vp.height);
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        // Retain encoded files and small thumbnails, not full-size page bitmaps.
        blob = await new Promise(resolve => canvas.toBlob(resolve, fmt, 0.92));
        if (!blob?.size) throw new Error('Try a lower resolution.');
        const ratio = Math.min(1, 240 / canvas.width, 320 / canvas.height);
        thumb.width = Math.max(1, Math.round(canvas.width * ratio));
        thumb.height = Math.max(1, Math.round(canvas.height * ratio));
        thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height);
      } finally {
        canvas.width = canvas.height = 0;
        page.cleanup();
      }
      const name = currentFileName + '_page' + i + '.' + ext;
      renderedPages.push({ blob, name });
      thumb.className = 'pi-thumb';
      const card = document.createElement('div');
      card.className = 'pi-card';
      const label = document.createElement('div');
      label.className = 'pi-card__label';
      label.textContent = 'Page ' + i;
      const btn = document.createElement('button');
      btn.className = 'btn btn--ghost btn--sm';
      btn.textContent = '⬇ Download';
      btn.addEventListener('click', () => download(blob, name));
      card.appendChild(thumb);
      card.appendChild(label);
      card.appendChild(btn);
      gallery.appendChild(card);

      setProgress(Math.round((i / n) * 100));
    }

    setStatus(`${n} ${ext.toUpperCase()} image(s) ready.`, 'done');
  }));

  dlAllBtn.addEventListener('click', () => run(async () => {
    setStatus('Zipping all pages...', 'working');
    const zip = new JSZip();
    for (const { blob, name } of renderedPages) zip.file(name, blob);
    download(await zip.generateAsync({ type: 'blob' }), currentFileName + '_pages.zip');
    setStatus('ZIP downloaded.', 'done');
  }));
})();
