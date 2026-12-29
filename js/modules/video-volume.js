/* Video Volume Changer — ffmpeg.wasm */
(function () {
  'use strict';

  const dropZone   = document.getElementById('vv-drop-zone');
  const fileInput  = document.getElementById('vv-file-input');
  const controlsEl = document.getElementById('vv-controls');
  const videoEl    = document.getElementById('vv-preview');
  const fileNameEl = document.getElementById('vv-filename');
  const fileSizeEl = document.getElementById('vv-filesize');
  const durationEl = document.getElementById('vv-duration');
  const volGrid    = document.getElementById('vv-vol-grid');
  const slider     = document.getElementById('vv-custom-slider');
  const sliderVal  = document.getElementById('vv-custom-val');
  const applyBtn   = document.getElementById('vv-apply-btn');
  const statusEl   = document.getElementById('vv-status');
  const progressEl = document.getElementById('vv-progress');
  const progressBar= document.getElementById('vv-progress-bar');
  const logEl      = document.getElementById('vv-log');

  const editor = createVideoEditor({ setStatus, setProgress, logEl });
  let currentFile = null;
  let selectedVol = 1;

  volGrid.addEventListener('click', e => {
    const btn = e.target.closest('.vv-vol-btn');
    if (!btn) return;
    setVol(parseFloat(btn.dataset.vol));
  });

  function setVol(v) {
    v = Math.max(0.05, Math.min(2, v));
    selectedVol = v;
    volGrid.querySelectorAll('.vv-vol-btn').forEach(b => {
      b.classList.toggle('selected', parseFloat(b.dataset.vol) === v);
    });
    slider.value = v;
    sliderVal.textContent = Math.round(v * 100) + '%';
  }

  slider.addEventListener('input', () => {
    const v = parseFloat(slider.value);
    selectedVol = v;
    sliderVal.textContent = Math.round(v * 100) + '%';
    volGrid.querySelectorAll('.vv-vol-btn').forEach(b => {
      b.classList.toggle('selected', parseFloat(b.dataset.vol) === v);
    });
  });

  function setStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.className = 'vv-status vv-status--' + (type || 'idle');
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
      fileSizeEl.textContent = (file.size / 1024 / 1024).toFixed(2) + ' MB';
      durationEl.textContent = fmtDur(videoEl.duration);
      controlsEl.classList.remove('hidden');
      setStatus('Video loaded. Choose a volume level and click Apply.', 'idle');
    };
  }

  applyBtn.addEventListener('click', async () => {
    if (!currentFile || applyBtn.disabled) return;
    const vol = Math.max(0.05, Math.min(2, parseFloat(slider.value) || selectedVol));

    const ext        = currentFile.name.split('.').pop().toLowerCase() || 'mp4';
    const inputName  = 'input.' + ext;
    const outputName = 'output.mp4';

    setProgress(0);
    setStatus('Writing file to FFmpeg…', 'working');

    await editor.run(applyBtn, async ({ write, convert, fetchFile }) => {
      write(inputName, await fetchFile(currentFile));

      setStatus('Adjusting volume to ' + Math.round(vol * 100) + '%…', 'working');

      const data = await convert(outputName,
        '-i', inputName,
        '-af', 'volume=' + vol.toFixed(4),
        '-c:v', 'copy',
        '-c:a', 'aac'
      );

      const blob = new Blob([data], { type: 'video/mp4' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      const base = currentFile.name.replace(/\.[^.]+$/, '');
      a.href     = url;
      a.download = base + '_vol' + Math.round(vol * 100) + '.mp4';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      setStatus('Downloaded: ' + a.download, 'done');
    });
  });

  setStatus('Upload a video file to get started.', 'idle');
})();
