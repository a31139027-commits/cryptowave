// Dedicated converters share the batch runner and the main audio/video engines.
(() => {
  const input = document.getElementById('pair-input');
  const drop = document.getElementById('pair-drop');
  const selection = document.getElementById('pair-selection');
  const button = document.querySelector('[data-output]');
  const status = document.getElementById('pair-status');
  const results = document.getElementById('pair-results');
  const setting = document.getElementById('pair-setting');
  const format = button.dataset.output;
  const extension = input.accept.split(',')[0];
  let files = [];

  if (typeof SharedArrayBuffer === 'undefined') {
    status.className = 'alert alert--warning';
    status.textContent = 'Conversion is unavailable in this browser. Try a recent desktop browser.';
    input.disabled = true;
  }

  function select(list) {
    if (input.disabled || button.closest('.studio-workspace').inert) return;
    files = Array.from(list);
    input.value = '';
    results.querySelectorAll('a[download]').forEach(link => URL.revokeObjectURL(link.href));
    results.replaceChildren();
    status.className = 'hidden';
    button.disabled = true;
    if (!files.length || files.some(file => !file.name.toLowerCase().endsWith(extension) || !file.size)) {
      selection.textContent = 'Choose non-empty ' + extension + ' files only.';
      files = [];
      return;
    }
    selection.textContent = files.map(file => file.name + ' (' + Utils.formatBytes(file.size) + ')').join(', ');
    document.querySelector('.progress-bar__fill').style.width = '0%';
    button.disabled = false;
  }

  input.addEventListener('change', () => select(input.files));
  drop.addEventListener('dragover', e => e.preventDefault());
  drop.addEventListener('drop', e => {
    e.preventDefault();
    select(e.dataTransfer.files);
  });
  button.addEventListener('click', () => {
    const video = format === 'mp4';
    const options = video ? { noAudio: true } : { sampleRate: '', channels: '' };
    options[setting.name] = setting.value;
    const bar = document.querySelector('.progress-bar__fill');
    const convert = video ? VideoModule.convertVideo : AudioModule.convertAudio;
    MediaBatch.run({
      files, format, options, button, status, results,
      async convert(file, output, settings) {
        try {
          return await convert(file, output, settings);
        } catch (error) {
          if (output === 'wav' && /^(No output file|Empty output)/.test(error.message)) {
            throw new Error('No audio was extracted. Check that the MP4 has a playable audio track.');
          }
          throw error;
        }
      },
      operation: button.id,
      progress: pct => { bar.style.width = pct + '%'; }
    });
  });
})();
