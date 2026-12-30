// Edit the source pages listed in README.md, then run this before staging.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
process.chdir(path.resolve(__dirname, '..'));
const check = process.argv.includes('--check');
const read = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const pages = fs.readdirSync('pages').filter(f => f.endsWith('.html')).sort().map(f => 'pages/' + f);
const files = ['index.html', 'about.html', 'contact.html', 'privacy.html', 'terms.html', ...pages];
const pending = new Map();
const versions = new Map();

function version(match, attr, prefix, file) {
  if (!versions.has(file)) {
    versions.set(file, createHash('sha256').update(read(file)).digest('hex').slice(0, 12));
  }
  return attr + '="' + prefix + file + '?v=' + versions.get(file) + '"';
}

const nav = /<nav class="navbar">[^]*?<\/nav>/;
const footer = /<footer class="footer"[^>]*>[^]*?<\/footer>/;
const head = /<!-- shared:head -->[^]*?<!-- end:head -->/;
function block(file, html, pattern) {
  const matches = html.match(new RegExp(pattern.source, 'g'));
  if (matches?.length !== 1) throw Error(file + ': expected one ' + pattern);
  return matches[0];
}

const template = name => read('templates/' + name + '.inc').trimEnd();
const commonHead = template('head');
const compact = template('navbar-info');
const home = template('navbar');
const menu = home
  .replace('src="favicon.png"', 'src="../favicon.png"')
  .replace(' class="active"', '').replaceAll('href="pages/', 'href="')
  .replaceAll('href="/"', 'href="../"');
const footerLinks = template('footer-links');
const footerCopy = template('footer-copy');
function renderFooter(name, links = footerLinks) {
  return template(name).replace('{{links}}', links).replace('{{copy}}', footerCopy);
}
const siteFooter = renderFooter('footer');
const errorFooter = renderFooter('footer-error');
const homeFooter = renderFooter('footer-home', footerLinks.replace(/\n +<a href="\/">Home<\/a>/, ''));

function toolMenu(slug) {
  let selected = false;
  const result = menu.replace(/<li class="dropdown">[^]*?<\/li>/g, group => {
    const start = group.indexOf('<div class="dropdown__menu">');
    const item = '<a href="' + (slug === 'hash' ? 'hash#tab-hmac' : slug) + '"';
    const links = group.slice(start);
    // Image to PDF appears in two categories; select the first only.
    if (selected || !links.includes(item)) return group;
    selected = true;
    return group.slice(0, start).replace(/<a href="[^"]+"/, '$& class="active"')
      + links.replace(item, item + ' class="active"');
  });
  if (!selected) throw Error('Missing homepage menu link for ' + slug);
  return result;
}

const directory = [];
const redirects = [];
const names = new Map();
const origin = 'https://cryptowaveapp.com';
const jsonLD = /<script type="application\/ld\+json">([^]*?)<\/script>/;
const serialize = data => JSON.stringify(data, null, 2).replaceAll('<', '\\u003c');
function plain(html) {
  return html.replace(/<[^>]*>/g, '').replaceAll('&amp;', '&').replaceAll('&#39;', "'")
    .replaceAll('&quot;', '"').replace(/\s+/g, ' ').trim();
}

// Only expandable FAQ entries are questions. HowTo steps share the same text classes.
function toolSchema(html, route) {
  const schema = JSON.parse(block(route, html, jsonLD).match(jsonLD)[1]);
  const graph = schema['@graph'] || [];
  const app = graph.find(node => node['@type'] === 'WebApplication') || schema;
  if (app['@type'] !== 'WebApplication') throw Error('Missing application: ' + route);
  if (!schema['@graph']) {
    const application = { ...app };
    delete application['@context'];
    graph.push(application);
  }
  const questions = [...html.matchAll(/<details class="faq-item">([^]*?)<\/details>/g)].map(([, item]) => ({
    '@type': 'Question',
    name: plain(block(route, item, /<summary class="faq-item__q">[^]*?<\/summary>/)),
    acceptedAnswer: {
      '@type': 'Answer',
      text: plain(block(route, item, /<div class="faq-item__a">[^]*?<\/div>/)),
    },
  }));
  if (!questions.length) throw Error('Missing visible FAQ: ' + route);
  if (!graph.some(node => node['@type'] === 'BreadcrumbList')) {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: origin + '/' },
      { '@type': 'ListItem', position: 2, name: app.name, item: origin + route },
    ] });
  }
  const faq = graph.find(node => node['@type'] === 'FAQPage');
  if (faq) faq.mainEntity = questions;
  else graph.push({ '@type': 'FAQPage', mainEntity: questions });
  const data = schema['@graph'] ? schema : { '@context': schema['@context'], '@graph': graph };
  return html.replace(jsonLD, () => '<script type="application/ld+json">\n' + serialize(data) + '\n</script>');
}

for (const file of [...files, '404.html']) {
  let html = read(file);
  const tool = file.startsWith('pages/');
  const route = file === 'index.html' ? '/' : '/' + file.slice(0, -5);
  if (file !== '404.html') {
    if (!html.includes('rel="canonical" href="https://cryptowaveapp.com' + route + '"')) {
      throw Error('Unexpected canonical for ' + file);
    }
    redirects.push('/' + file + ' ' + route + ' 301');
  }
  if (tool) {
    const title = block(file, html, /<h1\b[^>]*>[^]*?<\/h1>/)
      .replace(/<[^>]+>/g, '').trim().replace(/\s+/g, ' ');
    directory.push('- [' + title + '](https://cryptowaveapp.com' + route + ')');
    names.set(route, plain(title));
    html = toolSchema(html, route);
  }
  const error = file === '404.html';
  const index = file === 'index.html';
  let navbar = compact;
  if (tool) navbar = toolMenu(file.slice(6, -5));
  if (index) navbar = home;
  if (error) navbar = template('navbar-error');
  if (file === 'privacy.html') navbar = compact.replace('href="privacy"', 'href="privacy" class="active"');
  const bottom = index ? homeFooter : error ? errorFooter : siteFooter;
  const prefix = tool ? '../' : error ? '/' : '';
  const sharedHead = commonHead.split('\n')
    .filter(line => !error || !line.includes('analytics-loader.js'))
    .join('\n').replaceAll('{{root}}', prefix);
  html = html.replace(block(file, html, head), () => '<!-- shared:head -->\n' + sharedHead + '\n  <!-- end:head -->')
    .replace(block(file, html, nav), () => navbar)
    .replace(block(file, html, footer), () => bottom)
    .replace(/\b(src|href)="(\.\.\/|\/?)((?:css|js)\/[\w./-]+\.(?:css|js))(?:\?v=[^"]*)?"/g, version);
  pending.set(file, html);
}
const indexPage = pending.get('index.html');
const cards = new Set([...indexPage.matchAll(/href="(pages\/[\w-]+)(?:#[^"]*)?" class="tool-card"/g)]
  .map(([, href]) => '/' + href));
if (cards.size !== names.size || [...cards].some(route => !names.has(route))) {
  throw Error('Homepage cards and tool routes differ');
}
pending.set('index.html', indexPage.replace(jsonLD, (_, source) => {
  const schema = JSON.parse(source);
  const list = schema['@graph'].find(entry => entry['@type'] === 'ItemList');
  list.itemListElement = [...cards].map((route, i) => ({
    '@type': 'ListItem', position: i + 1, name: names.get(route), url: origin + route,
  }));
  return '<script type="application/ld+json">\n' + serialize(schema) + '\n</script>';
}));
require('./i18n/index.cjs').generate(pending, redirects);
pending.set('_redirects', redirects.join('\n') + '\n');
const docs = read('README.md');
const list = block('README.md', docs, /<!-- tools:start -->[^]*?<!-- tools:end -->/);
pending.set('README.md', docs.replace(list, () => ['<!-- tools:start -->', ...directory, '<!-- tools:end -->'].join('\n')));

const stale = [...pending].filter(([file, content]) => !fs.existsSync(file) || content !== read(file));
if (check && stale.length) {
  console.error('Out of sync:', stale.map(([file]) => file).join(', '));
  process.exitCode = 1;
} else if (!check) {
  for (const [file, content] of stale) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
}
console.log(pages.length + ' tools, ' + redirects.length + ' redirects, ' + stale.length + ' differences');
