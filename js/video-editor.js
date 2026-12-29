// One editor per page. Keep the engine warm, but not the previous job's files.
window.createVideoEditor = function ({ setStatus, setProgress, logEl }) {
  let engine;
  let failed = false;
  let busy = false;

  async function load() {
    if (engine) return;
    setStatus('Loading FFmpeg engine…', 'working');
    const { createFFmpeg } = await Utils.loadFFmpegScript();
    const instance = createFFmpeg({
      log: false,
      corePath: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.11.0/dist/ffmpeg-core.js',
      progress: ({ ratio }) => {
        if (ratio > 0) setProgress(Math.min(99, Math.round(ratio * 100)));
      },
      logger: ({ message }) => {
        // The wrapper can resolve even when the encoder reports a failure.
        if (message.includes('Conversion failed!')) failed = true;
        if (logEl) logEl.textContent = message;
      }
    });
    await instance.load();
    engine = instance;
  }

  async function run(button, process, hint = '') {
    if (busy) return;
    busy = true;
    failed = false;
    const controls = button.closest('.tool-controls');
    controls.inert = true;
    button.disabled = true;
    const files = new Set();
    function write(name, data) {
      files.add(name);
      engine.FS('writeFile', name, data);
    }
    async function convert(output, ...args) {
      files.add(output);
      await engine.run(...args, output);
      if (failed) throw new Error('Video processing failed.');
      let data;
      try {
        data = engine.FS('readFile', output);
      } catch (_) {
        throw new Error('No output produced. Check the source video and settings.');
      }
      if (!data.byteLength) throw new Error('Empty video. Try a smaller clip or another format.');
      return data;
    }
    try {
      await load();
      await process({ write, convert, fetchFile: window.FFmpeg.fetchFile });
    } catch (error) {
      setStatus('Error: ' + error.message + hint, 'error');
    } finally {
      for (const name of files) {
        try { engine.FS('unlink', name); } catch (_) { /* A failed job may not create its output. */ }
      }
      setProgress(100);
      controls.inert = false;
      button.disabled = false;
      busy = false;
    }
  }

  function preview(video, file, onError) {
    if (video.src.startsWith('blob:')) URL.revokeObjectURL(video.src);
    video.onerror = () => {
      URL.revokeObjectURL(video.src);
      video.onerror = null;
      video.onloadedmetadata = null;
      video.removeAttribute('src');
      video.load();
      onError();
      Utils.showToast('Cannot preview this video. Choose a playable file.', 4000);
    };
    video.src = URL.createObjectURL(file);
  }

  return { run, preview, get busy() { return busy; } };
};
