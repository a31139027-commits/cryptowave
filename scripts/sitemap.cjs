// Run after staging page edits: node scripts/sitemap.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
process.chdir(path.resolve(__dirname, '..'));

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const translated = new Map(require('./i18n/index.cjs').localized.map(v => [v.file, v.url]));
const files = new Set([...git('ls-files', '--', '*.html').split(/\r?\n/), ...translated.keys()]);
const staged = new Set(git('diff', '--cached', '--name-only', '--', '*.html').split(/\r?\n/));
const modified = new Set(git('diff', '--cached', '--diff-filter=M', '--name-only', '--', '*.html').split(/\r?\n/));
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' }).format();
const previous = fs.readFileSync('sitemap.xml', 'utf8').replaceAll('\r', '');
const existing = new Map();
for (const [entry, url] of previous.matchAll(/  <url>\s*<loc>([^<]+)<\/loc>[^]*?<\/url>/g)) {
  existing.set(url, entry);
}

// Include page-specific metadata but ignore shared assets and navigation.
function pageContent(html) {
  return html.match(/<title>[^]*?<\/title>|<meta name="description"[^>]*>|<main\b[^]*?<\/main>/g)?.join('\n');
}

const pages = new Map();
for (const file of files) {
  if (!translated.has(file) && !/^(pages\/)?[\w-]+\.html$/.test(file)) continue;
  if (/^(404|google[a-f0-9]+)\.html$/.test(file)) continue;
  const html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  if (/<meta[^>]+name="robots"[^>]*noindex/i.test(html)) continue;
  const url = 'https://cryptowaveapp.com' + (translated.get(file) || '/' + file.slice(0, -5));
  if (!html.includes('rel="canonical" href="' + url + '"')) throw Error('Check canonical: ' + file);
  let entry = existing.get(url);
  if (!entry || staged.has(file)) {
    const date = staged.has(file) ? today : git('log', '-1', '--format=%cs', '--', file) || today;
    const main = pageContent(html);
    const oldMain = modified.has(file) && pageContent(git('show', 'HEAD:' + file).replace(/\r\n/g, '\n'));
    if (!entry) entry = '  <url>\n    <loc>' + url + '</loc>\n    <lastmod>' + date + '</lastmod>\n  </url>';
    else if (main !== oldMain) entry = entry.replace(/<lastmod>[^<]*<\/lastmod>/, '<lastmod>' + date + '</lastmod>');
  }
  pages.set(url, entry);
}

const ordered = [...new Set([...existing.keys(), ...pages.keys()])].filter(url => pages.has(url));
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + ordered.map(url => pages.get(url)).join('\n') + '\n</urlset>\n';
if (process.argv.includes('--check')) {
  if (previous !== xml) throw Error('Run node scripts/sitemap.cjs and stage sitemap.xml');
} else {
  fs.writeFileSync('sitemap.xml', xml);
}
console.log(pages.size + ' canonical pages');
