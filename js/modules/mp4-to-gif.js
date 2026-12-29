(() => {
  'use strict';
  const el = id => document.getElementById('gif-' + id);
  const video = el('video');
  const form = el('form');
  const start = el('start');
  const duration = el('duration');
  const output = el('output');
  const download = output.querySelector('a');
  const status = message => { el('status').textContent = message; };
  let file;
  let busy = false;

  function clearOutput() {
    if (download.hasAttribute('href')) URL.revokeObjectURL(download.href);
    download.removeAttribute('href');
    output.querySelector('img').removeAttribute('src');
    output.hidden = true;
  }

  function reset() {
    clearOutput();
    file = null;
    if (video.src) URL.revokeObjectURL(video.src);
    video.removeAttribute('src');
    video.load();
    el('file').value = '';
    el('drop').hidden = false;
    el('source').hidden = true;
    el('create').disabled = true;
    status('');
  }

  function open(source) {
    if (busy || !source) return;
    reset();
    if (!/\.mp4$/i.test(source.name)) return status('Choose an MP4 video.');
    file = source;
    status('Reading video...');
    video.src = URL.createObjectURL(file);
  }

  function limitClip() {
    const remaining = Math.floor((video.duration - start.valueAsNumber) * 1000) / 1000;
    if (!Number.isFinite(remaining) || remaining < 0.2) return;
    duration.max = Math.min(15, remaining);
    if (duration.valueAsNumber > Number(duration.max)) duration.value = duration.max;
  }

  video.onloadedmetadata = () => {
    if (!file) return;
    if (!Number.isFinite(video.duration) || video.duration < 0.2 || !video.videoWidth) {
      reset();
      return status('Choose a playable MP4 at least 0.2 seconds long.');
    }
    start.max = Math.floor((video.duration - 0.2) * 1000) / 1000;
    start.value = 0;
    duration.value = 3;
    limitClip();
    el('drop').hidden = true;
    el('source').hidden = false;
    el('create').disabled = false;
    status(file.name + ' · ' + video.duration.toFixed(2) + ' s');
  };
  video.onerror = () => {
    if (!file || busy) return;
    reset();
    status('Cannot preview this file. Try an MP4 encoded with H.264.');
  };
  el('file').onchange = e => open(e.target.files[0]);
  el('drop').ondragover = e => e.preventDefault();
  el('drop').ondrop = e => {
    e.preventDefault();
    open(e.dataTransfer.files[0]);
  };
  el('replace').onclick = reset;
  el('mark').onclick = () => {
    start.value = Math.min(Number(start.max), Number(video.currentTime.toFixed(3)));
    limitClip();
  };
  start.oninput = () => {
    if (file && start.validity.valid) limitClip();
  };
  start.onchange = () => {
    if (!file || !start.validity.valid) return;
    video.currentTime = start.valueAsNumber;
  };

  form.onsubmit = async event => {
    event.preventDefault();
    if (!file || busy) return;
    const clip = { start: start.valueAsNumber, duration: duration.valueAsNumber, width: Number(el('width').value) };
    const finish = window.startConversionMetrics?.('mp4_to_gif', file.size);
    busy = true;
    video.pause();
    clearOutput();
    const controls = [...form.elements, el('mark'), el('replace')];
    controls.forEach(control => { control.disabled = true; });
    status('Preparing GIF locally. The first conversion loads the video engine.');
    try {
      const result = await VideoModule.convertVideo(file, 'gif', { clip, fps: el('fps').value });
      const url = URL.createObjectURL(new Blob([result.data], { type: result.mime }));
      download.href = url;
      download.download = file.name.slice(0, -4) + '.gif';
      const image = output.querySelector('img');
      image.src = url;
      await image.decode();
      output.hidden = false;
      status('GIF ready · ' + Utils.formatBytes(result.data.byteLength));
      finish?.(output);
      output.scrollIntoView({ block: 'nearest' });
    } catch (error) {
      clearOutput();
      finish?.();
      status('Conversion failed. Try a shorter clip or reload the page to retry.');
    } finally {
      controls.forEach(control => { control.disabled = false; });
      busy = false;
    }
  };
})();
