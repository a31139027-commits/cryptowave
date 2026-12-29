/* Video Rotate/Flip — ffmpeg.wasm */
(function () {
  'use strict';

  const dropZone   = document.getElementById('vr-drop-zone');
  const fileInput  = document.getElementById('vr-file-input');
  const controlsEl = document.getElementById('vr-controls');
  const videoEl    = document.getElementById('vr-preview');
  const fileNameEl = document.getElementById('vr-filename');
  const fileSizeEl = document.getElementById('vr-filesize');
  const durationEl = document.getElementById('vr-duration');
  const applyBtn   = document.getElementById('vr-apply-btn');
  const statusEl   = document.getElementById('vr-status');
  const progressEl = document.getElementById('vr-progress');
  const progressBar= document.getElementById('vr-progress-bar');
  const logEl      = document.getElementById('vr-log');

  const editor = createVideoEditor({ setStatus, setProgress, logEl });
  let currentFile = null;
  let selectedRotation = 'none';
  let selectedFlip     = 'none';

  // — Option pickers —
  document.getElementById('vr-rotation-grid').addEventListener('click', e => {
    const opt = e.target.closest('.vr-option');
    if (!opt) return;
    document.querySelectorAll('#vr-rotation-grid .vr-option').forEach(o => o.classList.remove('selected'));
    opt.classList.add('selected');
    selectedRotation = opt.dataset.value;
  });

  document.getElementById('vr-flip-grid').addEventListener('click', e => {
    const opt = e.target.closest('.vr-option');
    if (!opt) return;
    document.querySelectorAll('#vr-flip-grid .vr-option').forEach(o => o.classList.remove('selected'));
    opt.classList.add('selected');
    selectedFlip = opt.dataset.value;
  });

  // — Status / progress helpers —
  function setStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.className = 'vr-status vr-status--' + (type || 'idle');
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
      controlsEl.classList.remove('hidden');
      setStatus('Video loaded. Choose a transform and click Apply.', 'idle');
    };
  }

  // — Build ffmpeg vf filter string —
  function buildFilter(rotation, flip) {
    const parts = [];

    // transpose: 1=CW90, 2=CCW90, clock+vflip=180
    if (rotation === 'cw90')  parts.push('transpose=1');
    if (rotation === 'ccw90') parts.push('transpose=2');
    if (rotation === '180')   parts.push('transpose=2,transpose=2');

    if (flip === 'hflip') parts.push('hflip');
    if (flip === 'vflip') parts.push('vflip');

    return parts.join(',');
  }

  // — Apply button —
  applyBtn.addEventListener('click', async () => {
    if (!currentFile) return;

    const filter = buildFilter(selectedRotation, selectedFlip);
    if (!filter) {
      setStatus('Please select at least one rotation or flip.', 'error');
      return;
    }

    const ext        = currentFile.name.split('.').pop().toLowerCase() || 'mp4';
    const inputName  = 'input.' + ext;
    const outputName = 'output.mp4';

    setProgress(0);
    setStatus('Writing file to FFmpeg…', 'working');

    await editor.run(applyBtn, async ({ write, convert, fetchFile }) => {
      write(inputName, await fetchFile(currentFile));
      setStatus('Processing…', 'working');

      const data = await convert(outputName,
        '-i', inputName,
        '-vf', filter,
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '23',
        '-c:a', 'aac'
      );

      const blob = new Blob([data], { type: 'video/mp4' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      const base = currentFile.name.replace(/\.[^.]+$/, '');
      a.href     = url;
      a.download = base + '_rotated.mp4';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);

      setStatus('Downloaded: ' + a.download, 'done');
    });
  });

  setStatus('Upload a video to get started.', 'idle');
})();
