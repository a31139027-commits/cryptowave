// One attempt per file, starting when it leaves the batch queue.
window.startConversionMetrics = function (operation, bytes) {
  const start = performance.now();
  const mb = bytes / 1048576;
  const fields = {
    operation,
    size_band: mb < 1 ? 'under_1' : mb < 10 ? '1_10' : mb < 100 ? '10_100' : '100_plus'
  };
  function send(event, extra) {
    try {
      window.gtag?.('event', event, { ...fields, ...extra });
    } catch (_) {
      // Analytics must never interrupt conversion or download.
    }
  }
  send('conversion_started');
  return function finish(item) {
    send('conversion_result', {
      outcome: item ? 'success' : 'failed',
      duration_ms: Math.round(performance.now() - start)
    });
    item?.querySelector('a[download]')?.addEventListener('click', () => {
      send('conversion_download');
    }, { once: true });
  };
};
