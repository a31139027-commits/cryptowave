/* Video Trimmer — ffmpeg.wasm */
(function () {
  'use strict';

  const dropZone   = document.getElementById('vt-drop-zone');
  const fileInput  = document.getElementById('vt-file-input');
  const controlsEl = document.getElementById('vt-controls');
  const videoEl    = document.getElementById('vt-preview');
  const fileNameEl = document.getElementById('vt-filename');
  const fileSizeEl = document.getElementById('vt-filesize');
  const durationEl = document.getElementById('vt-duration');
  const startInput = document.getElementById('vt-start');
  const endInput   = document.getElementById('vt-end');
  const setStartBtn= document.getElementById('vt-set-start');
  const setEndBtn  = document.getElementById('vt-set-end');
  const trimBtn    = document.getElementById('vt-trim-btn');
  const statusEl   = document.getElementById('vt-status');
  const progressEl = document.getElementById('vt-progress');
  const progressBar= document.getElementById('vt-progress-bar');
  const logEl      = document.getElementById('vt-log');

  const editor = createVideoEditor({ setStatus, setProgress, logEl });
  let currentFile = null;

  function setStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.className = 'vt-status vt-status--' + (type || 'idle');
  }

  function setProgress(pct) {
    progressEl.style.display = pct >= 0 && pct < 100 ? 'block' : 'none';
    progressBar.style.width = pct + '%';
  }

  function toHMS(s) {
    s = Math.max(0, parseFloat(s) || 0);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = (s % 60).toFixed(3).padStart(6, '0');
    return String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + sec;
  }

  function fmtDisp(s) {
    s = parseFloat(s) || 0;
    const m = Math.floor(s / 60);
    const sec = (s % 60).toFixed(1).padStart(4,'0');
    return m + ':' + sec;
  }

  // Drop zone
  dropZone.addEventListener('click', () => fileInput.click());
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drop-zone--over'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drop-zone--over'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drop-zone--over');
    const f = e.dataTransfer.files[0];
    if (f) loadFile(f);
  });
  fileInput.addEventListener('change', () => { if (fileInput.files[0]) loadFile(fileInput.files[0]); });

  function loadFile(file) {
    if (editor.busy) return;
    if (!file.type.startsWith('video/')) { Utils.showToast('Please select a video file.'); return; }
    currentFile = file;
    fileInput.value = '';
    controlsEl.classList.add('hidden');
    editor.preview(videoEl, file, () => {
      currentFile = null;
      controlsEl.classList.add('hidden');
    });
    videoEl.onloadedmetadata = () => {
      const dur = videoEl.duration;
      fileNameEl.textContent = file.name;
      fileSizeEl.textContent = (file.size / 1024 / 1024).toFixed(1) + ' MB';
      durationEl.textContent = fmtDisp(dur);
      startInput.value = '0';
      startInput.max = dur.toFixed(2);
      endInput.value = dur.toFixed(2);
      endInput.max = dur.toFixed(2);
      controlsEl.classList.remove('hidden');
      setStatus('Video loaded. Set start/end times, then click Trim.', 'idle');
    };
  }

  setStartBtn.addEventListener('click', () => {
    startInput.value = videoEl.currentTime.toFixed(2);
  });
  setEndBtn.addEventListener('click', () => {
    endInput.value = videoEl.currentTime.toFixed(2);
  });

  trimBtn.addEventListener('click', async () => {
    if (!currentFile) return;
    const dur = videoEl.duration;
    let start = Math.max(0, parseFloat(startInput.value) || 0);
    let end   = Math.min(dur, parseFloat(endInput.value) || dur);
    if (end <= start) { setStatus('End time must be after start time.', 'error'); return; }

    const ext  = currentFile.name.split('.').pop().toLowerCase() || 'mp4';
    const inputName  = 'input.' + ext;
    const outputName = 'output.' + ext;
    const duration   = (end - start).toFixed(3);

    setStatus('Trimming…', 'working');
    setProgress(0);

    await editor.run(trimBtn, async ({ write, convert, fetchFile }) => {
      write(inputName, await fetchFile(currentFile));
      // -ss before -i for fast seek; -t for duration; -c copy for speed (keyframe-accurate)
      const data = await convert(outputName,
        '-ss', toHMS(start),
        '-i', inputName,
        '-t', duration,
        '-c', 'copy',
        '-avoid_negative_ts', 'make_zero'
      );
      const blob = new Blob([data], { type: currentFile.type || 'video/mp4' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      const baseName = currentFile.name.replace(/\.[^.]+$/, '');
      a.href = url;
      a.download = baseName + '_trimmed.' + ext;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setStatus('Downloaded: ' + a.download, 'done');
    });
  });

  setStatus('Upload a video to get started.', 'idle');
})();
