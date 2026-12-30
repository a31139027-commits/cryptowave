// Local static preview. Never proxy analytics or expose the repository root.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.resolve(__dirname, '..'));
const routes = new Map(fs.readFileSync('_redirects', 'utf8').trim().split(/\r?\n/).map(line => {
  const [source, route] = line.split(' ');
  return [route, source.slice(1)];
}));
const types = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml',
  '.png':'image/png', '.jpg':'image/jpeg', '.xml':'application/xml' };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost').pathname;
  const file = routes.get(url) || url.slice(1);
  if ((!routes.has(url) && !/^((css|js)\/[\w/-]+\.(css|js|svg)|favicon.png|social-card.jpg|sitemap.xml)$/.test(file))
      || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, {
    'Content-Type': types[path.extname(file)] + '; charset=utf-8',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(file).pipe(res);
}).listen(4174, '127.0.0.1', () => console.log('http://127.0.0.1:4174/es/'));
