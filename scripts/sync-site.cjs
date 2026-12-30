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
const theme = /<script>\s*\(function\(\)\{\s*var t = localStorage\.getItem\('cw-theme'\);[^]*?<\/script>/;
function block(file, html, pattern) {
  const matches = html.match(new RegExp(pattern.source, 'g'));
  if (matches?.length !== 1) throw Error(file + ': expected one ' + pattern);
  return matches[0];
}

const home = read('index.html');
const bootstrap = block('index.html', home, theme);
const compact = block('about.html', read('about.html'), nav);
const menu = block('index.html', home, nav)
  .replace('src="favicon.png"', 'src="../favicon.png"')
  .replace(' class="active"', '').replaceAll('href="pages/', 'href="')
  .replaceAll('href="/"', 'href="../"').replaceAll('href="css/', 'href="../css/');
const toolFooter = block('pages/aes.html', read('pages/aes.html'), footer);
const rootFooter = toolFooter.replaceAll('href="../', 'href="/')
  .replace(/href="(?!\/)/g, 'href="pages/');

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
  }
  html = html.replace(block(file, html, theme), () => bootstrap);
  if (file !== 'index.html' && file !== '404.html') {
    const navbar = tool ? toolMenu(file.slice(6, -5)) : file === 'privacy.html'
      ? compact.replace('href="privacy"', 'href="privacy" class="active"') : compact;
    html = html.replace(block(file, html, nav), () => navbar)
      .replace(block(file, html, footer), () => tool ? toolFooter : rootFooter);
  }
  if (file === '404.html') {
    html = html.replace(/(src|href)="(?=favicon|pages\/|css\/|js\/|og-image)/g, '$1="/');
  }
  html = html.replaceAll('https://cryptowaveapp.com/og-image2-removebg-preview.png', 'https://cryptowaveapp.com/social-card.jpg')
    .replaceAll('og-image2-removebg-preview.png', 'favicon.png')
    .replace(/\b(src|href)="(\.\.\/|\/?)((?:css|js)\/[\w./-]+\.(?:css|js))(?:\?v=[^"]*)?"/g, version);
  pending.set(file, html);
}
pending.set('_redirects', redirects.join('\n') + '\n');
const docs = read('README.md');
const list = block('README.md', docs, /<!-- tools:start -->[^]*?<!-- tools:end -->/);
pending.set('README.md', docs.replace(list, () => ['<!-- tools:start -->', ...directory, '<!-- tools:end -->'].join('\n')));

const stale = [...pending].filter(([file, content]) => content !== read(file));
if (check && stale.length) {
  console.error('Out of sync:', stale.map(([file]) => file).join(', '));
  process.exitCode = 1;
} else if (!check) {
  for (const [file, content] of stale) fs.writeFileSync(file, content);
}
console.log(pages.length + ' tools, ' + redirects.length + ' redirects, ' + stale.length + ' differences');
