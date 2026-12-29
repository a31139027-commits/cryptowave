(() => {
  const el = id => document.getElementById('mov-' + id);
  const input = el('file');
  const drop = el('drop');
  const button = el('convert');
  const result = el('result');
  const preview = result.querySelector('video');
  const status = text => { el('status').textContent = text; };
  let file;
  let url;

  function clearResult() {
    if (!url) return;
    preview.onerror = null;
    preview.removeAttribute('src');
    preview.load();
    URL.revokeObjectURL(url);
    url = null;
    result.hidden = true;
  }

  function choose(files) {
    if (input.disabled || !files.length) return;
    clearResult();
    file = files.length === 1 && /\.mov$/i.test(files[0].name) && files[0].size ? files[0] : null;
    input.value = '';
    button.disabled = !file;
    el('name').textContent = file ? file.name : 'Choose or drop a MOV file';
    el('size').textContent = file ? ' · ' + Utils.formatBytes(file.size) + ' · Change file' : '';
    status(file ? '' : 'Select one non-empty MOV file.');
  }
  input.onchange = () => choose(input.files);
  drop.ondragover = e => e.preventDefault();
  drop.ondrop = e => {
    e.preventDefault();
    choose(e.dataTransfer.files);
  };
  button.onclick = async () => {
    if (!file || input.disabled) return;
    clearResult();
    const compatible = el('compatible').checked;
    const finish = window.startConversionMetrics?.('mov_to_mp4', file.size);
    input.disabled = el('controls').disabled = true;
    Utils.setLoading(button, true);
    status(compatible ? 'Encoding MP4 locally...' : 'Trying fast conversion...');
    try {
      const { blob, copied } = await VideoModule.convertMov(file, compatible, () => {
        status('Fast conversion unavailable. Encoding H.264 instead...');
      });
      url = URL.createObjectURL(blob);
      // Each conversion has its own download metric listener.
      const oldLink = result.querySelector('a');
      const link = oldLink.cloneNode(false);
      link.textContent = 'Download MP4 · ' + Utils.formatBytes(blob.size);
      link.href = url;
      link.download = file.name.slice(0, -4) + '.mp4';
      oldLink.replaceWith(link);
      preview.onerror = () => status(copied
        ? 'Preview unavailable. Try Compatibility mode for this player.'
        : 'Preview unavailable. Check the downloaded file in another player.');
      preview.src = url;
      result.hidden = false;
      status(copied ? 'MP4 ready. Original tracks copied.' : 'MP4 ready. Video encoded as H.264.');
      finish?.(result);
      result.scrollIntoView({ block: 'nearest' });
    } catch (error) {
      finish?.();
      status('Conversion failed. Check that the MOV plays correctly and try a smaller file.');
    } finally {
      input.disabled = el('controls').disabled = false;
      Utils.setLoading(button, false);
    }
  };
})();
