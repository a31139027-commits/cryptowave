(function () {
  'use strict';
  if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') return;

  var googleAdsId = 'AW-18036940841';
  var googleAnalyticsId = 'G-DMKQ5TY77T';
  var googleTagSrc = 'https://www.googletagmanager.com/gtag/js?id=' + googleAdsId;
  var loaded = false;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () {
    window.dataLayer.push(arguments);
  };
  // Queue configuration before DOMContentLoaded events, but defer the network request.
  window.gtag('js', new Date());
  window.gtag('config', googleAdsId);
  window.gtag('config', googleAnalyticsId);
  window.cwTrack = function (event, fields) {
    try {
      window.gtag('event', event, {
        ...fields, send_to: googleAnalyticsId, site_language: document.documentElement.lang
      });
    } catch (_) {
      // Telemetry must not interrupt the tool or its independent usage counter.
    }
  };

  function appendScript(src) {
    if (document.querySelector('script[src="' + src + '"]')) {
      return;
    }

    var script = document.createElement('script');
    script.src = src;

    script.async = true;
    document.head.appendChild(script);
  }

  function loadAnalytics() {
    if (loaded) {
      return;
    }

    loaded = true;
    appendScript(googleTagSrc);
    removeListeners();
  }

  function scheduleLoad() {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(loadAnalytics, { timeout: 3000 });
      return;
    }

    window.setTimeout(loadAnalytics, 2500);
  }

  function removeListeners() {
    events.forEach(function (eventName) {
      window.removeEventListener(eventName, loadAnalytics, listenerOptions);
    });
    document.removeEventListener('visibilitychange', loadOnHide);
  }

  function loadOnHide() {
    if (document.visibilityState === 'hidden') {
      loadAnalytics();
    }
  }

  var events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
  var listenerOptions = { once: true, passive: true };

  events.forEach(function (eventName) {
    window.addEventListener(eventName, loadAnalytics, listenerOptions);
  });
  document.addEventListener('visibilitychange', loadOnHide);

  scheduleLoad();
})();
