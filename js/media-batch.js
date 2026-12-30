// Both converters process files sequentially in a single FFmpeg instance.
window.MediaBatch = (() => {
  async function withFiles(engine, file, input, output, run, extra = []) {
    try {
      engine.FS('writeFile', input, await window._fetchFile(file));
      await run();
      let bytes;
      try {
        bytes = engine.FS('readFile', output);
      } catch (_) {
        throw Utils.localizedError('No output file. Check that the source plays or try another format.');
      }
      if (!bytes.byteLength) throw Utils.localizedError('Empty output. Try a shorter clip or another format.');
      return bytes.buffer;
    } finally {
      for (const name of [input, output, ...extra]) {
        try { engine.FS('unlink', name); } catch (_) { /* File may not have been created. */ }
      }
    }
  }

  function resultRow(file, result, format, error) {
    const item = document.createElement('div');
    item.className = 'convert-result fade-in';
    item.innerHTML = '<span class="convert-result__icon"></span>' +
      '<div class="convert-result__info"><div class="convert-result__name"></div>' +
      '<div class="convert-result__meta"></div></div>';
    const name = item.querySelector('.convert-result__name');
    const meta = item.querySelector('.convert-result__meta');
    item.firstElementChild.textContent = result ? '✓' : '✗';
    if (!result) {
      item.style.borderColor = 'var(--red-border)';
      item.firstElementChild.style.color = 'var(--red)';
      name.textContent = file.name;
      const fallback = 'Conversion failed. Check the file or try another format.';
      const showMessage = document.documentElement.lang === 'en' || error?.localized === true;
      meta.textContent = (showMessage && error?.message) || Utils.t(fallback);
      return item;
    }
    name.textContent = file.name.replace(/\.[^.]+$/, '') + '.' + result.ext;
    meta.textContent = Utils.formatBytes(result.data.byteLength) + ' · ' + format.toUpperCase();
    const link = document.createElement('a');
    link.className = 'btn btn--success btn--sm';
    link.textContent = Utils.t('⬇ Download');
    link.download = name.textContent;
    link.href = URL.createObjectURL(new Blob([result.data], { type: result.mime }));
    item.append(link);
    return item;
  }

  async function run({ files, format, options, convert, operation, button, results, status, progress }) {
    const workspace = button.closest('.studio-workspace');
    if (!files.length || button.disabled) return;
    const batch = files.slice();
    let failed = 0;
    Utils.setLoading(button, true);
    workspace.inert = true;
    try {
      // A result stays downloadable until the next batch replaces it.
      results.querySelectorAll('a[download]').forEach(link => URL.revokeObjectURL(link.href));
      results.replaceChildren();
      status.className = 'alert alert--info';
      for (const [index, file] of batch.entries()) {
        const finish = window.startConversionMetrics?.(operation, file.size);
        progress(0);
        status.textContent = Utils.t('Converting {index}/{total}: {name}', { index: index + 1, total: batch.length, name: file.name });
        try {
          const result = await convert(file, format, options);
          const item = resultRow(file, result, format);
          results.append(item);
          finish?.(item);
        } catch (error) {
          failed++;
          finish?.();
          results.append(resultRow(file, null, format, error));
        }
      }
      progress(100);
      status.className = failed ? 'alert alert--warning' : 'alert alert--success';
      status.textContent = Utils.t('{done} of {total} converted.', { done: batch.length - failed, total: batch.length }) +
        (failed ? ' ' + Utils.t('{failed} failed. See results below.', { failed }) : '');
    } finally {
      workspace.inert = false;
      Utils.setLoading(button, false);
    }
  }

  return { withFiles, run };
})();
