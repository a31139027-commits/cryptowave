// One attempt per file, or per combined output for a merge.
window.startConversionMetrics = function (operation, bytes) {
  const start = performance.now();
  const mb = bytes / 1048576;
  const fields = {
    operation,
    size_band: mb < 1 ? 'under_1' : mb < 10 ? '1_10' : mb < 100 ? '10_100' : '100_plus'
  };
  function send(event, extra) {
    Utils.trackEvent(event, { ...fields, ...extra });
  }
  send('conversion_started');
  let finished = false;
  return function finish(item, outcome = item ? 'success' : 'failed') {
    if (finished) return;
    finished = true;
    const result = { outcome, duration_ms: Math.round(performance.now() - start) };
    send('conversion_result', result);
    if (outcome !== 'no_reduction') {
      send(outcome === 'success' ? 'tool_success' : 'tool_error', result);
    }
    const link = item?.matches('a[download]') ? item : item?.querySelector('a[download]');
    if (!link) return;
    // Some tools reuse the same anchor for subsequent conversions.
    link.addEventListener('click', () => send('conversion_download', {
      download_type: link.dataset.autoDownload ? 'automatic' : 'manual'
    }), { once: true, signal: newDownloadSignal(link) });
  };
};

const downloadSignals = new WeakMap();
function newDownloadSignal(link) {
  downloadSignals.get(link)?.abort();
  const controller = new AbortController();
  downloadSignals.set(link, controller);
  return controller.signal;
}
