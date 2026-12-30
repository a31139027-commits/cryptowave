  <meta charset="UTF-8" />
  <link rel="icon" type="image/png" href="{{root}}favicon.png" />
  <link rel="apple-touch-icon" href="{{root}}favicon.png" />
  <script>
    (function(){
      var t = localStorage.getItem('cw-theme');
      document.documentElement.setAttribute('data-theme', (['light','dark','ocean','ocean-light','forest','forest-light'].indexOf(t)>-1) ? t : 'light');
    })();
  </script>
  <script src="{{root}}js/analytics-loader.js" defer></script>
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
