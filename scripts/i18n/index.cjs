const { parse, serialize } = require('parse5');
const languages = require('../../locales/routes.json');
const origin = 'https://cryptowaveapp.com';
const fileFor = route => route.slice(1) + (route.endsWith('/') ? 'index.html' : '.html');
const localized = Object.entries(languages).flatMap(([lang, config]) =>
  config.routes.map(route => ({ lang, route, url: config.prefix + route, file: fileFor(config.prefix + route) })));
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const attr = (node, name) => node.attrs?.find(a => a.name === name)?.value;
const has = (node, cls) => attr(node, 'class')?.split(/\s+/).includes(cls);
const text = node => node.value ?? node.childNodes.map(text).join('').trim();
const common = lang => require('../../locales/' + lang + '/common.json');
const placeholders = value => (value.match(/\{\w+\}/g) || []).sort().join(',');

function translate(html, lang, route, url, page) {
  const doc = parse(html);
  const dictionary = { ...common(lang).text, ...page.text };
  const translateText = source => {
    const key = source.trim();
    if (!/[a-z]/i.test(key)) return source;
    if (!Object.hasOwn(dictionary, key)) throw Error(lang + ' missing: ' + key);
    return source.replace(key, () => dictionary[key]).replace(/^\s+([,.])/, '$1');
  };
  const link = path => languages[lang].routes.includes(path) ? languages[lang].prefix + path : path;
  const nodes = [];
  function walk(node) {
    if (node.tagName === 'style' || has(node, 'footer__brand')) return;
    if (node.nodeName === '#text') node.value = translateText(node.value);
    if (node.tagName) nodes.push(node);
    for (const a of node.attrs || []) {
      if (['aria-label', 'title', 'alt', 'placeholder'].includes(a.name)) a.value = translateText(a.value);
      if (['href','src'].includes(a.name) && !/^(?:#|[a-z]+:|\/\/)/i.test(a.value)) {
        const dest = new URL(a.value, origin + route);
        a.value = link(dest.pathname) + dest.search + dest.hash;
      }
      if (node.tagName === 'html' && a.name === 'lang') a.value = lang;
    }
    if (node.tagName !== 'script') node.childNodes?.forEach(walk);
  }
  walk(doc);
  const title = text(nodes.find(n => n.tagName === 'title'));
  const headings = nodes.filter(n => has(n, 'section-head__title') || has(n, 'tool-header__title'));
  if (headings.length !== page.headings.length) throw Error('Check headings: ' + route);
  headings.forEach((node, i) => {
    const span = node.childNodes.find(child => child.tagName === 'span');
    const [first, ...rest] = page.headings[i].split(' ');
    span.childNodes[0].value = first;
    const tail = rest.length ? ' ' + rest.join(' ') : '';
    if (node.childNodes.at(-1) === span) {
      node.childNodes.push({ nodeName: '#text', value: tail, parentNode: node });
    } else {
      node.childNodes.at(-1).value = tail;
    }
  });
  for (const node of nodes) {
    const meta = attr(node, 'property') || attr(node, 'name');
    if (node.tagName === 'meta') {
      const content = node.attrs.find(a => a.name === 'content');
      if (['description','og:description','twitter:description'].includes(meta)) content.value = page.description;
      if (['og:title','twitter:title'].includes(meta)) content.value = title;
      if (meta === 'og:url') content.value = origin + url;
      if (meta === 'keywords') node.parentNode.childNodes.splice(node.parentNode.childNodes.indexOf(node), 1);
    }
    if (attr(node, 'rel') === 'canonical') node.attrs.find(a => a.name === 'href').value = origin + url;
  }
  const cards = new Map();
  for (const node of nodes.filter(n => has(n, 'tool-card'))) {
    const path = attr(node, 'href').split('#')[0];
    if (!cards.has(path)) cards.set(path, text(node.childNodes.find(n => has(n, 'tool-card__name'))));
  }
  const name = page.headings[0];
  return serialize(doc).replace(/<script type="application\/ld\+json">([^]*?)<\/script>/, (_, raw) => {
    const schema = JSON.parse(raw);
    for (const item of schema['@graph']) {
      switch (item['@type']) {
        case 'WebSite':
          Object.assign(item, { url: origin + url, inLanguage: lang, description: page.description });
          break;
        case 'ItemList':
          item.name = page.list;
          for (const entry of item.itemListElement) {
            const path = link(new URL(entry.url).pathname);
            if (!cards.has(path)) throw Error('Missing card ' + path);
            entry.url = origin + path;
            entry.name = cards.get(path);
          }
          break;
        case 'WebApplication':
          Object.assign(item, { name, url: origin + url, inLanguage: lang, description: page.description, featureList: page.features });
          break;
        case 'BreadcrumbList':
          item.itemListElement[0].name = dictionary.Home;
          item.itemListElement[0].item = origin + link('/');
          Object.assign(item.itemListElement[1], { name, item: origin + url });
          break;
        case 'FAQPage':
          item.mainEntity = nodes.filter(n => has(n, 'faq-item') && n.tagName === 'details').map(n => ({
            '@type': 'Question', name: text(n.childNodes.find(c => has(c, 'faq-item__q'))),
            acceptedAnswer: { '@type': 'Answer', text: text(n.childNodes.find(c => has(c, 'faq-item__a'))) },
          }));
          break;
        case 'HowTo':
          item.name = name;
          item.description = page.description;
          item.step = page.steps.map(([name, text], i) => ({ '@type':'HowToStep', position:i+1, name, text }));
          break;
        default: throw Error('Untranslated schema ' + item['@type']);
      }
    }
    return '<script type="application/ld+json">' + json(schema) + '</script>';
  });
}

function generate(pending, redirects) {
  for (const { lang, route, url, file } of localized) {
    const source = fileFor(route);
    const page = require('../../locales/' + lang + '/' + source.replace('.html', '.json'));
    const variants = localized.filter(v => v.route === route);
    let html = pending.get(source).replace(/  <!-- locales -->[^]*?<!-- end locales -->\n/g, '')
      .replace(/<select class="cw-language"[^]*?<\/select>\s*/, '');
    if (lang !== 'en') {
      html = translate(html, lang, route, url, page).replace(/^[ \t]+$/gm, '');
      redirects.push('/' + file + ' ' + url + ' 301');
    }
    const alternates = [...variants, {lang:'x-default',url:route}].map(v =>
      '  <link rel="alternate" hreflang="' + v.lang + '" href="' + origin + v.url + '">');
    const options = variants.map(v => '<option lang="' + v.lang + '" value="' + v.url + '"' +
      (lang === v.lang ? ' selected' : '') + '>' + languages[v.lang].label + '</option>');
    const messages = {...common(lang).messages, ...page.messages};
    const english = require('../../locales/en/' + source.replace('.html', '.json'));
    for (const key of Object.keys({...common('en').messages, ...english.messages})) {
      if (!messages[key]) throw Error(lang + ' missing runtime message: ' + key);
      if (placeholders(key) !== placeholders(messages[key])) throw Error(lang + ' placeholder mismatch: ' + key);
    }
    const config = {
      variants: variants.map(v => ({lang:v.lang, prompt:common(v.lang).prompt, url:v.url})),
      close:common(lang).close, messages: lang === 'en' ? {} : messages,
    };
    const block = ['  <!-- locales -->', ...alternates,
      '  <script type="application/json" id="cw-i18n">' + json(config) + '</script>',
      '  <!-- end locales -->',''].join('\n');
    const menu = '<select class="cw-language" aria-label="' + common(lang).messages.Language + '">' + options.join('') + '</select>';
    html = html.replace('</head>', () => block + '</head>')
      .replace('<button class="theme-toggle"', () => menu + '\n    <button class="theme-toggle"');
    pending.set(file, html);
  }
}
module.exports = { generate, localized };
