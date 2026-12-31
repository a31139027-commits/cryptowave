(() => {
  'use strict';

  const get = id => document.getElementById('compress-' + id);
  const input = get('file');
  const drop = get('drop');
  const mode = get('mode');
  const status = get('status');
  const progress = get('progress');
  const result = get('result');
  const clear = get('clear');
  const button = document.getElementById('pdf-compress-btn');
  const hint = status.textContent;
  let file;

  function resetResult() {
    if (result.hasAttribute('href')) URL.revokeObjectURL(result.href);
    result.removeAttribute('href');
    result.hidden = true;
    status.textContent = mode.value === 'original' ? Utils.t('Images will not be re-encoded.') : hint;
  }

  function select(files) {
    if (input.disabled) return;
    resetResult();
    const candidate = files[0];
    file = null;
    if (files.length) {
      if (files.length !== 1 || !candidate.size || !/\.pdf$/i.test(candidate.name)) {
        status.textContent = Utils.t('Choose one non-empty PDF file.');
      } else {
        file = candidate;
      }
    }
    input.value = '';
    button.disabled = clear.disabled = !file;
    get('name').textContent = file ? file.name : Utils.t('Choose or drop a PDF');
    get('size').textContent = file ? Utils.formatBytes(file.size) : Utils.t('One file at a time');
  }

  input.addEventListener('change', () => select(input.files));
  drop.addEventListener('dragover', event => event.preventDefault());
  drop.addEventListener('drop', event => {
    event.preventDefault();
    select(event.dataTransfer.files);
  });
  clear.addEventListener('click', () => select([]));
  mode.addEventListener('change', resetResult);

  async function shrinkPhoto(stream, limit, quality) {
    const { PDFName, PDFRawStream, PDFNumber } = PDFLib;
    if (!(stream instanceof PDFRawStream)) return;
    const dict = stream.dict;
    const read = key => dict.lookup(PDFName.of(key));
    // Never resize a masked image or reinterpret non-RGB samples.
    if (String(read('Subtype')) !== '/Image' || String(read('Filter')) !== '/DCTDecode' ||
        String(read('ColorSpace')) !== '/DeviceRGB' || String(read('BitsPerComponent')) !== '8' ||
        ['Mask', 'SMask', 'ImageMask', 'Decode', 'DecodeParms', 'F', 'Alternates'].some(key => dict.has(PDFName.of(key)))) return;
    const bytes = stream.getContents();
    const w = Number(read('Width'));
    const h = Number(read('Height'));
    if (bytes.length < 16384 || !(w > 0 && h > 0 && w * h <= 32000000)) return;
    const scale = Math.min(1, limit / Math.max(w, h));
    const canvas = document.createElement('canvas');
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }), { imageOrientation: 'none' });
    try {
      if (bitmap.width !== w || bitmap.height !== h) return;
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (!blob?.size || blob.type !== 'image/jpeg' || blob.size >= bytes.length) return;
      const copy = dict.clone();
      copy.set(PDFName.of('Width'), PDFNumber.of(canvas.width));
      copy.set(PDFName.of('Height'), PDFNumber.of(canvas.height));
      return PDFRawStream.of(copy, new Uint8Array(await blob.arrayBuffer()));
    } finally {
      bitmap.close();
      canvas.width = canvas.height = 0;
    }
  }

  async function compress() {
    const { PDFDocument, PDFDict, PDFName, PDFRawStream } = await Utils.loadPdfLibScript();
    const options = { updateMetadata: false, throwOnInvalidObject: true };
    const doc = await PDFDocument.load(await file.arrayBuffer(), options);
    const objects = doc.context.enumerateIndirectObjects();
    if (objects.some(([, obj]) => obj instanceof PDFDict &&
        (obj.has(PDFName.of('ByteRange')) || String(obj.get(PDFName.of('Type'))) === '/Sig' ||
         (String(obj.get(PDFName.of('FT'))) === '/Sig' && obj.has(PDFName.of('V')))))) {
      throw Utils.localizedError('Signed PDFs are not supported. Choose an unsigned copy.');
    }
    const count = doc.getPageCount();
    if (!count) throw Utils.localizedError('No pages found.');
    let changed = 0;
    if (mode.value !== 'original' && window.createImageBitmap) {
      const small = mode.value === 'small';
      const streams = objects.filter(([, obj]) => obj instanceof PDFRawStream);
      progress.max = streams.length + 1;
      status.textContent = Utils.t('Optimizing embedded photos...');
      for (const [index, [ref, stream]] of streams.entries()) {
        // An unsupported JPEG should not prevent the rest of the PDF from being packed.
        const photo = await shrinkPhoto(stream, small ? 1200 : 2000, small ? 0.62 : 0.82).catch(() => null);
        if (photo) {
          doc.context.assign(ref, photo);
          changed++;
        }
        progress.value = index + 1;
      }
    }
    status.textContent = Utils.t('Saving PDF...');
    const bytes = await doc.save({ useObjectStreams: true, updateFieldAppearances: false });
    if (bytes.length >= file.size) {
      status.textContent = Utils.t('No size reduction at this setting. Keep your original PDF.');
      return;
    }
    const check = await PDFDocument.load(bytes, options);
    if (check.getPageCount() !== count) throw Utils.localizedError('Page count changed. Keep your original PDF.');
    const saved = (file.size - bytes.length) / file.size * 100;
    status.textContent = Utils.t('{before} to {after} ({percent}% smaller). Pages: {pages}. Photos optimized: {photos}.', {
      before: Utils.formatBytes(file.size), after: Utils.formatBytes(bytes.length),
      percent: saved < 0.1 ? '<0.1' : saved.toFixed(1), pages: count, photos: changed,
    });
    result.download = file.name.replace(/\.pdf$/i, '') + '-compressed.pdf';
    result.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    result.hidden = false;
  }

  button.addEventListener('click', async () => {
    if (!file || input.disabled) return;
    resetResult();
    input.disabled = clear.disabled = mode.disabled = true;
    Utils.setLoading(button, true);
    progress.removeAttribute('value');
    progress.hidden = false;
    status.textContent = Utils.t('Opening PDF...');
    const finish = window.startConversionMetrics?.('pdf_compress', file.size);
    try {
      await compress();
      if (result.hidden) finish?.(null, 'no_reduction');
      else finish?.(result);
    } catch (error) {
      finish?.();
      status.textContent = /encrypted/i.test(error.message)
        ? Utils.t('Password-protected PDFs are not supported.')
        : error.localized || /^(Signed PDFs|Page count|No pages)/.test(error.message) ? error.message
        : Utils.t('Could not compress this PDF. Check your connection and try a valid, unprotected PDF.');
    } finally {
      input.disabled = clear.disabled = mode.disabled = false;
      progress.hidden = true;
      Utils.setLoading(button, false);
    }
  });
})();
