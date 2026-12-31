// Offline smoke test: serve local assets only, never send usage events.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
process.chdir(path.resolve(__dirname, '..'));
for (const script of ['sync-site', 'sitemap']) {
  execFileSync(process.execPath, ['scripts/' + script + '.cjs', '--check'], { stdio: 'inherit' });
}

const origin = 'https://cryptowaveapp.com';
const { localized } = require('./i18n/index.cjs');
const routes = new Map([['/404', '404.html']]);
for (const line of fs.readFileSync('_redirects', 'utf8').trim().split(/\r?\n/)) {
  const [source, target] = line.split(' ');
  routes.set(target, source.slice(1));
}
const sprite = fs.readFileSync('css/fluent.svg', 'utf8');
const errors = new Set();
const trackedButtons = new Set();
async function run(browser) {
  const page = await browser.newPage({ hasTouch: true, isMobile: true });
  page.setDefaultTimeout(4000);
  page.on('pageerror', error => errors.add(page.url() + ': ' + error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || url.pathname.startsWith('/api/')) return route.abort();
    const file = routes.get(url.pathname) || url.pathname.slice(1);
    if (fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ path: file, headers: {
      'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp',
    } });
    errors.add('Missing asset: ' + url.pathname);
    return route.abort();
  });
  for (const width of [375, 1366]) {
    await page.setViewportSize({ width, height: 768 });
    for (const route of routes.keys()) {
      await page.goto(origin + route);
      const variant = localized.find(v => v.url === route);
      const base = variant?.route || route;
      if (width === 375 && (base === '/' || base.startsWith('/pages/'))) {
        const tags = await page.locator('link[hreflang]').evaluateAll(nodes => nodes.map(n => [n.hreflang, n.href]));
        const expected = localized.filter(v => v.route === base).map(v => [v.lang, origin + v.url]);
        if (expected.length) expected.push(['x-default', origin + base]);
        assert.deepEqual(tags, expected, route);
        assert.equal(await page.locator('html').getAttribute('lang'), variant?.lang || 'en');
        assert.equal(await page.textContent('.footer__brand'), 'CryptoWave');
        const { graph, visible, groups } = await page.evaluate(() => {
          const clean = el => el.textContent.replace(/\s+/g, ' ').trim();
          return {
            graph: [...document.querySelectorAll('script[type="application/ld+json"]')]
              .flatMap(el => JSON.parse(el.textContent)['@graph']),
            visible: [...document.querySelectorAll('details.faq-item')].map(el => [
              clean(el.querySelector('summary')), clean(el.querySelector('.faq-item__a')),
            ]),
            groups: document.querySelectorAll('.tool-faq .btn-group, .related-tools, .tool-related').length,
          };
        });
        const get = type => {
          const matches = graph.filter(node => node['@type'] === type);
          assert.equal(matches.length, 1, route + ': ' + type);
          return matches[0];
        };
        if (base === '/') {
          const list = get('ItemList').itemListElement;
          assert.deepEqual(list.map(item => item.position), list.map((_, i) => i + 1));
          const tools = [...routes.keys()].filter(url => url.startsWith('/pages/'));
          assert.deepEqual(list.map(item => item.url).sort(), tools.map(url =>
            origin + (localized.find(v => v.route === url && v.lang === variant?.lang)?.url || url)).sort());
        } else {
          get('WebApplication');
          get('BreadcrumbList');
          const faq = get('FAQPage').mainEntity;
          assert.deepEqual(faq.map(q => [q.name, q.acceptedAnswer.text]), visible, route);
          assert.ok(groups <= 1, route + ': duplicated related tools');
        }
      }
      const state = await page.evaluate(() => ({
        buttons: [...document.querySelectorAll('button[id]:is(.btn--primary,.btn--ghost):not(.btn--sm,.btn--icon)')]
          .map(button => button.dataset.countId || button.id),
        footer: [...document.querySelectorAll('footer a')].map(a => a.getAttribute('href')),
        canonical: document.querySelector('link[rel="canonical"]')?.href,
        metadata: Boolean(document.title && document.querySelector('meta[name="description"]')?.content),
        theme: document.documentElement.dataset.theme,
        overflow: document.documentElement.scrollWidth > innerWidth,
        logo: document.querySelector('.navbar__brand-icon img')?.naturalWidth,
        active: [...document.querySelectorAll('.dropdown__menu a.active')].map(a => a.pathname),
        icons: [...document.querySelectorAll('.navbar__nav a, .dropdown__col-head, .related-tools__item')]
          .map(el => el.querySelector('use')?.getAttribute('href')?.split('#')[1]),
        links: [...document.links].filter(a => a.origin === location.origin).map(a => a.pathname),
        styles: [...document.styleSheets].some(sheet => sheet.href?.includes('/css/styles.css')),
      }));
      const key = width + ' ' + route;
      state.buttons.forEach(id => trackedButtons.add(id));
      const footer = ['/about', '/contact', '/privacy', '/terms'];
      if (base !== '/') footer.unshift(localized.find(v => v.lang === variant?.lang && v.route === '/')?.url || '/');
      assert.deepEqual(state.footer, footer, key + ': footer links');
      if (route !== '/404' && (!state.metadata || state.canonical !== origin + route)) {
        errors.add(key + ': invalid page metadata');
      }
      if (!state.theme) errors.add(key + ': missing theme');
      if (state.overflow || !state.logo || !state.styles) errors.add(key + ': layout or asset failure');
      if (base.startsWith('/pages/') && !state.active.includes(route)) errors.add(key + ': inactive menu');
      for (const icon of state.icons) {
        if (!icon || !sprite.includes('<symbol id="' + icon + '"')) errors.add(key + ': invalid icon ' + icon);
      }
      for (const link of state.links) {
        if (!routes.has(link) && !fs.existsSync(link.slice(1))) errors.add(key + ': missing link ' + link);
      }
    }
    console.log(routes.size + ' pages at ' + width + 'px');
  }
  assert.deepEqual([...errors], []);
  assert.deepEqual([...trackedButtons].sort(), require('../worker/src/button-ids.json'),
    'Review the Worker allowlist when tracked buttons change');
  await page.setViewportSize({ width: 375, height: 750 });
  await page.goto(origin);
  await page.locator('.hamburger').tap();
  await page.locator('.dropdown > a[href="pages/password"]').tap();
  await page.locator('nav a[href="pages/word-count"]').tap();
  await page.waitForURL(origin + '/pages/word-count');
  await page.fill('#wc-input', 'one two three');
  assert.equal(await page.textContent('#wc-words'), '3');
  await page.locator('#wc-clear-btn').tap();
  assert.equal(await page.textContent('#wc-words'), '0');
  assert.deepEqual([...errors], []);
  console.log('Mobile navigation and word counter passed');
  await testSpanish(page);
  await testAnalytics(page);
  assert.deepEqual([...errors], []);
}

async function testAnalytics(page) {
  const events = () => page.evaluate(() => window.dataLayer
    .filter(row => row[0] === 'event').map(row => [row[1], row[2]]));
  await page.goto(origin + '/es/');
  await page.fill('#cw-tool-search', 'secret-query-883');
  await page.press('#cw-tool-search', 'Enter');
  await page.fill('#cw-tool-search', 'PDF');
  await page.waitForFunction(() => dataLayer.filter(row => row[1] === 'site_search').length === 2);
  const searches = await events();
  assert.deepEqual(searches.map(([key]) => key), ['site_search', 'search_no_result', 'site_search']);
  assert.ok(searches[2][1].result_count > 0);
  assert.ok(!JSON.stringify(searches).includes('secret-query'));

  await page.goto(origin + '/pt-br/pages/pdf-compress');
  await page.evaluate(() => {
    let attempts = 0;
    Utils.loadPdfLibScript = async () => ({
      PDFDocument: { load: async () => ({
        context: { enumerateIndirectObjects: () => [] }, getPageCount: () => 1,
        save: () => {
          if (++attempts === 1) throw Error('secret-error');
          return new Uint8Array(attempts === 2 ? 100 : 1);
        },
      }) },
    });
  });
  await page.setInputFiles('#compress-file', { name:'secret-file.pdf', mimeType:'application/pdf', buffer:Buffer.alloc(50) });
  for (let i = 1; i <= 4; i++) {
    await page.click('#pdf-compress-btn');
    await page.waitForFunction(n => dataLayer.filter(row => row[1] === 'conversion_result').length === n, i);
  }
  await page.evaluate(() => {
    const a = document.querySelector('#compress-result');
    a.onclick = e => e.preventDefault();
    a.click();
    a.click();
  });
  const results = await events();
  const byName = name => results.filter(([key]) => key === name).map(([,fields]) => fields);
  assert.equal(byName('tool_open').length, 1);
  assert.equal(byName('tool_used').length, 4);
  assert.deepEqual(byName('conversion_result').map(r => r.outcome), ['failed','no_reduction','success','success']);
  assert.equal(byName('tool_success').length, 2);
  assert.equal(byName('tool_error').length, 1);
  assert.equal(byName('conversion_download').length, 1);
  assert.ok(results.every(([,fields]) => fields.site_language === 'pt-BR' && fields.tool_page === 'pdf-compress'));
  assert.ok(!JSON.stringify(results).includes('secret-'));
  await page.goto(origin + '/pages/pdf-merge');
  await page.evaluate(() => {
    window.PDFLib = { PDFDocument: {
      create: () => ({ copyPages: () => [], save: () => new Uint8Array(1) }),
      load: () => ({ getPageIndices: () => [] }),
    } };
    document.addEventListener('click', e => {
      if (e.target.matches('a[download]')) e.preventDefault();
    });
  });
  const pdf = { name:'secret-file.pdf', mimeType:'application/pdf', buffer:Buffer.alloc(40) };
  await page.setInputFiles('#pdf-file-input', [pdf, { ...pdf, name:'second.pdf' }]);
  await page.click('#pdf-merge-btn');
  await page.waitForFunction(() => dataLayer.some(row => row[1] === 'conversion_download'));
  const merged = await events();
  assert.equal(merged.find(([key]) => key === 'conversion_download')[1].download_type, 'automatic');
  assert.ok(!JSON.stringify(merged).includes('secret-'));
  console.log('Analytics search, conversion outcomes, download deduplication and payload checks passed');
}

async function testSpanish(page) {
  const clicks = [];
  await page.route('**/api/counts', r => r.fulfill({ json: [{button_id:'video-convert-btn',count:150}] }));
  await page.route('**/api/increment', r => {
    clicks.push(r.request().postDataJSON().button_id);
    return r.fulfill({ body:'OK' });
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { value: [sessionStorage.getItem('test-language') || 'es-MX', 'en'] });
    // Exercise the UI, not the external codec or the production counter.
    window.FFmpeg = {
      fetchFile: async () => new Uint8Array([1]),
      createFFmpeg: () => ({
        load: async () => {}, run: async () => {},
        FS: action => action === 'readFile' ? new Uint8Array([1]) : undefined,
      }),
    };
  });
  await page.goto(origin);
  await page.tap('h1');
  await page.tap('.cw-language-notice button');
  await page.reload();
  await page.tap('h1');
  assert.equal(await page.locator('.cw-language-notice').count(), 0);
  await page.selectOption('.cw-language', '/es/');
  await page.waitForURL(origin + '/es/');
  await page.fill('#cw-tool-search', 'xxxunknown');
  assert.match(await page.textContent('#cw-search-empty'), /No hay resultados/);
  await page.fill('#cw-tool-search', 'vídeo');
  await page.tap('section[data-category] .tool-card[href="/es/pages/video"]');
  await page.waitForURL(origin + '/es/pages/video');
  for (const width of [320, 1081, 1200, 1271, 1331, 375]) {
    await page.setViewportSize({width, height:750});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, 'Video width ' + width);
  }
  await page.waitForSelector('.tool-usage');
  assert.match(await page.textContent('.tool-usage'), /150 usos/);
  assert.equal(await page.locator('.related-tools a[href="/pages/video-trim"]').count(), 1);
  await page.setInputFiles('#video-file-input', { name:'clip.mp4', mimeType:'video/mp4', buffer:Buffer.from([1]) });
  assert.match(await page.textContent('#video-size-hint'), /Conversión local/);
  await page.tap('#video-convert-btn');
  await page.waitForSelector('#video-result-list a[download]');
  assert.match(await page.textContent('#video-result-list'), /Descargar/);
  assert.match(await page.textContent('#video-status'), /Conversiones realizadas: 1 de 1/);
  await page.getByText('151 usos', {exact:true}).waitFor();
  assert.deepEqual(clicks, ['video-convert-btn']);
  const messages = await page.evaluate(async () => {
    const results = document.querySelector('#video-result-list');
    const engine = { FS(action, filename) {
      if (action !== 'readFile') return;
      if (filename === 'missing') throw new Error('File not found');
      return new Uint8Array(0);
    } };
    await MediaBatch.run({
      files: ['missing', 'empty', 'format', 'native', 'untranslated'].map(name => ({name, size:1})),
      button: document.querySelector('#video-convert-btn'), results,
      status: document.querySelector('#video-status'), progress() {},
      convert(file) {
        if (file.name === 'format') return VideoModule.convertVideo(file, 'xyz');
        if (file.name === 'native') throw new Error('Native FFmpeg failure');
        if (file.name === 'untranslated') throw Utils.localizedError('Missing translation');
        return MediaBatch.withFiles(engine, file, 'input', file.name, async () => {});
      },
    });
    return [...results.querySelectorAll('.convert-result__meta')].map(el => el.textContent);
  });
  assert.equal(messages.length, 5);
  assert.match(messages[0], /^No se generó el archivo/);
  assert.match(messages[1], /^El resultado está vacío/);
  assert.equal(messages[2], 'Formato de salida no compatible: xyz');
  assert.match(messages[3], /^No se pudo convertir/);
  assert.equal(messages[4], messages[3]);
  await page.reload();
  await page.evaluate(() => {
    window.FFmpeg.createFFmpeg = () => ({ load: async () => { throw new Error('Offline'); } });
  });
  await page.setInputFiles('#video-file-input', { name:'offline.mp4', mimeType:'video/mp4', buffer:Buffer.from([1]) });
  await page.tap('#video-convert-btn');
  const engineError = await page.textContent('#video-result-list .convert-result__meta');
  assert.match(engineError, /^Motor de vídeo no disponible. Comprueba tu conexión/);
  console.log('Translated media errors and native error fallback passed');
  await page.selectOption('.cw-language', '/pages/video');
  await page.waitForURL(origin + '/pages/video');
  await page.goto(origin + '/es/');
  assert.equal(await page.locator('#cw-recent-grid a[href="/es/pages/video"]').count(), 1);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('cw-recent2'))
    .filter(entry => entry.href === 'pages/video').length), 1);
  console.log('Spanish navigation, recent tools, search, batch UI and counter passed');
  await testLocalizedFiles(page, clicks, 'es');
  await page.evaluate(() => {
    localStorage.removeItem('cw-language');
    sessionStorage.setItem('test-language', 'pt');
  });
  await page.goto(origin + '/pages/video');
  await page.tap('h1');
  await page.tap('.cw-language-notice a[lang="pt-BR"]');
  await page.waitForURL(origin + '/pt-br/pages/video');
  await page.setInputFiles('#video-file-input', { name:'clip.mp4', mimeType:'video/mp4', buffer:Buffer.from([1]) });
  await page.tap('#video-convert-btn');
  assert.match(await page.textContent('#video-result-list a[download]'), /Baixar/);
  await page.getByText('151 usos', {exact:true}).waitFor();
  assert.equal(clicks.at(-1), 'video-convert-btn');
  await page.goto(origin + '/pt-br/');
  assert.equal(await page.locator('#cw-recent-grid a[href="/pt-br/pages/video"]').count(), 1);
  await page.fill('#cw-tool-search', 'xxxunknown');
  assert.match(await page.textContent('#cw-search-empty'), /Nenhum resultado/);
  await testLocalizedFiles(page, clicks, 'pt-br');
}

async function testLocalizedFiles(page, clicks, prefix) {
  const pt = prefix === 'pt-br';
  const open = slug => page.goto(origin + '/' + prefix + '/pages/' + slug);
  const pdf = { name:'sample.pdf', mimeType:'application/pdf', buffer:Buffer.from('sample') };
  await open('pdf-compress');
  assert.equal((await page.textContent('h1')).trim(), 'Comprimir PDF');
  await page.setInputFiles('#compress-file', { ...pdf, buffer:Buffer.alloc(0) });
  assert.match(await page.textContent('#compress-status'), pt ? /Escolha um único PDF/ : /Elige un solo PDF/);
  await page.selectOption('#compress-mode', 'original');
  assert.match(await page.textContent('#compress-status'), pt ? /recodificadas/ : /conservará/);
  await open('pdf-merge');
  await page.setInputFiles('#pdf-file-input', [pdf, { ...pdf, name:'second.pdf' }]);
  assert.equal(await page.textContent('#pdf-file-count'), pt ? 'Arquivos adicionados: 2' : 'Archivos añadidos: 2');
  await page.locator(pt ? '.pdf-move-btn[title="Mover para cima"]' : '.pdf-move-btn[title="Subir"]').last().click();
  assert.equal(await page.locator('.pdf-row__name').first().textContent(), 'second.pdf');
  await page.locator(pt ? '.pdf-remove-btn[title="Remover"]' : '.pdf-remove-btn[title="Quitar"]').first().click();
  assert.ok(await page.isDisabled('#pdf-merge-btn'));
  await open('image#convert');
  assert.ok(await page.isVisible('#tab-convert'));
  await page.click('[data-tab="tab-compress"]');
  await page.setInputFiles('#img-file-input', 'favicon.png');
  await page.click('#img-compress-btn');
  const download = page.locator('#img-results a[download]');
  assert.match(await download.textContent(), pt ? /Baixar/ : /Descargar/);
  assert.equal(await download.evaluate(async a => {
    const image = await createImageBitmap(await (await fetch(a.href)).blob());
    return image.width;
  }), 192);
  await open('mp4-to-mp3');
  assert.match(await page.textContent('#m2m-status'), pt ? /Tudo pronto/ : /Todo listo/);
  await page.setInputFiles('#m2m-file-input', {name:'audio.mp4', mimeType:'video/mp4', buffer:Buffer.from([1])});
  await page.click('#m2m-convert-btn');
  assert.match(await page.textContent('#m2m-result a[download]'), pt ? /Baixar MP3/ : /Descargar MP3/);
  assert.deepEqual(clicks.slice(-2), ['img-compress-btn','m2m-convert-btn']);
  console.log(prefix + ' PDF controls, image download and MP3 UI passed');
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
  try { await run(browser); } finally { await browser.close(); }
})();
