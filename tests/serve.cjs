// No build step or runtime dependencies. Serve only this game's public files.
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { join, extname } = require('node:path');
const types = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};
function serve(port = 0) {
  const server = createServer(async (req, res) => {
    const pathname = req.url.split('?')[0];
    const file = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (!/^(?:index\.html|src\/[\w-]+\.(?:js|css)|assets\/[\w-]+\.(?:svg|png))$/.test(file)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const data = await readFile(join(__dirname, '..', file));
      res.writeHead(200, { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-store' });
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}
module.exports = { serve };
if (require.main === module)
  serve(Number(process.argv[2] || 8080)).then((server) =>
    console.log('Play at http://127.0.0.1:' + server.address().port + '/')
  );
