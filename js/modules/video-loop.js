/* Video Loop Maker — ffmpeg.wasm */
(function () {
  'use strict';

  const dropZone    = document.getElementById('vl-drop-zone');
  const fileInput   = document.getElementById('vl-file-input');
  const controlsEl  = document.getElementById('vl-controls');
  const videoEl     = document.getElementById('vl-preview');
  const fileNameEl  = document.getElementById('vl-filename');
  const fileSizeEl  = document.getElementById('vl-filesize');
  const durationEl  = document.getElementById('vl-duration');
  const loopGrid    = document.getElementById('vl-loop-grid');
  const customInput = document.getElementById('vl-custom-input');
  const totalDurEl  = document.getElementById('vl-total-dur');
  const estSizeEl   = document.getElementById('vl-est-size');
  const applyBtn    = document.getElementById('vl-apply-btn');
  const statusEl    = document.getElementById('vl-status');
  const progressEl  = document.getElementById('vl-progress');
  const progressBar = document.getElementById('vl-progress-bar');
  const logEl       = document.getElementById('vl-log');

  const editor = createVideoEditor({ setStatus, setProgress, logEl });
  let currentFile = null;
  let selectedLoops = 3;

  // — Preset loop buttons —
  loopGrid.addEventListener('click', e => {
    const btn = e.target.closest('.vl-loop-btn');
    if (!btn) return;
    setLoops(parseInt(btn.dataset.loops));
  });

  function setLoops(n) {
    n = Math.max(2, Math.min(20, n || 2));
    selectedLoops = n;
    loopGrid.querySelectorAll('.vl-loop-btn').forEach(b => {
      b.classList.toggle('selected', parseInt(b.dataset.loops) === n);
    });
    customInput.value = n;
    updateInfo();
  }

  customInput.addEventListener('input', () => {
    const n = parseInt(customInput.value);
    if (!isNaN(n) && n >= 2 && n <= 20) {
      selectedLoops = n;
      loopGrid.querySelectorAll('.vl-loop-btn').forEach(b => {
        b.classList.toggle('selected', parseInt(b.dataset.loops) === n);
      });
    }
    updateInfo();
  });

  customInput.addEventListener('blur', () => {
    let n = parseInt(customInput.value);
    if (isNaN(n) || n < 2) n = 2;
    if (n > 20) n = 20;
    setLoops(n);
  });

  function updateInfo() {
    if (!currentFile || !videoEl.duration) return;
    const n = parseInt(customInput.value) || selectedLoops;
    const totalSec = videoEl.duration * n;
    const m = Math.floor(totalSec / 60);
    const s = (totalSec % 60).toFixed(1).padStart(4, '0');
    totalDurEl.textContent = m + ':' + s;
    const estBytes = currentFile.size * n;
    estSizeEl.textContent = estBytes > 1048576
      ? (estBytes / 1048576).toFixed(1) + ' MB'
      : (estBytes / 1024).toFixed(0) + ' KB';
  }

  // — Helpers —
  function setStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.className = 'vl-status vl-status--' + (type || 'idle');
  }

  function setProgress(pct) {
    progressEl.style.display = pct >= 0 && pct < 100 ? 'block' : 'none';
    progressBar.style.width = pct + '%';
    progressEl.dataset.pct = Math.round(pct) + '%';
  }

  function fmtDur(s) {
    s = parseFloat(s) || 0;
    const m = Math.floor(s / 60);
    const sec = (s % 60).toFixed(1).padStart(4, '0');
    return m + ':' + sec;
  }

  // — Drop zone —
  dropZone.addEventListener('click', () => fileInput.click());
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drop-zone--over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drop-zone--over'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drop-zone--over');
    const f = e.dataTransfer.files[0];
    if (f) loadFile(f);
  });
  fileInput.addEventListener('change', () => { if (fileInput.files[0]) loadFile(fileInput.files[0]); fileInput.value = ''; });

  function loadFile(file) {
    if (editor.busy) return;
    if (!file.type.startsWith('video/')) { Utils.showToast('Please select a video file.'); return; }
    currentFile = file;
    controlsEl.classList.add('hidden');
    editor.preview(videoEl, file, () => {
      currentFile = null;
      controlsEl.classList.add('hidden');
    });
    videoEl.onloadedmetadata = () => {
      fileNameEl.textContent = file.name;
      fileSizeEl.textContent = (file.size / 1024 / 1024).toFixed(1) + ' MB';
      durationEl.textContent = fmtDur(videoEl.duration);
      updateInfo();
      controlsEl.classList.remove('hidden');
      setStatus('Video loaded. Choose loop count and click Create Loop.', 'idle');
    };
  }

  // — Apply button —
  applyBtn.addEventListener('click', async () => {
    if (!currentFile) return;
    const n = Math.max(2, Math.min(20, parseInt(customInput.value) || selectedLoops));

    const ext        = currentFile.name.split('.').pop().toLowerCase() || 'mp4';
    const inputName  = 'input.' + ext;
    const outputName = 'looped.mp4';

    setProgress(0);
    setStatus('Writing file to FFmpeg…', 'working');

    await editor.run(applyBtn, async ({ write, convert, fetchFile }) => {
      write(inputName, await fetchFile(currentFile));

      // Build filelist.txt: repeat the same file N times
      const listContent = Array.from({ length: n }, () => `file '${inputName}'`).join('\n');
      write('filelist.txt', new TextEncoder().encode(listContent));

      setStatus(`Creating ${n}× loop… (stream copy)`, 'working');

      const data = await convert(outputName,
        '-f', 'concat',
        '-safe', '0',
        '-i', 'filelist.txt',
        '-c', 'copy'
      );

      const blob = new Blob([data], { type: 'video/mp4' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      const base = currentFile.name.replace(/\.[^.]+$/, '');
      a.href     = url;
      a.download = base + '_loop' + n + '.mp4';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);

      setStatus('Downloaded: ' + a.download, 'done');
    }, ' Try a smaller loop count or another format.');
  });

  setStatus('Upload a video to get started.', 'idle');
})();
