import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendText(res, statusCode, message, method) {
  res.writeHead(statusCode, { 'Content-Type': 'text/plain; charset=utf-8' });
  if (method === 'HEAD') {
    res.end();
    return;
  }
  res.end(message);
}

const server = http.createServer((req, res) => {
  const method = req.method || 'GET';

  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendText(res, 405, '405 Method Not Allowed', method);
    return;
  }

  let pathname;
  try {
    const rawUrl = (req.url || '/').split('?')[0];
    pathname = decodeURIComponent(rawUrl);
  } catch {
    sendText(res, 400, '400 Bad Request', method);
    return;
  }

  if (pathname === '/') {
    pathname = '/index.html';
  }

  // Strip leading slashes so path.resolve stays anchored to PUBLIC_DIR
  const safeRelative = pathname.replace(/^\/+/, '');
  const resolvedPath = path.resolve(PUBLIC_DIR, safeRelative);

  if (
    resolvedPath !== PUBLIC_DIR &&
    !resolvedPath.startsWith(PUBLIC_DIR + path.sep)
  ) {
    sendText(res, 403, '403 Forbidden', method);
    return;
  }

  fs.stat(resolvedPath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      sendText(res, 404, '404 Not Found', method);
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
    });

    if (method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(resolvedPath);
    stream.on('error', () => {
      if (!res.headersSent) {
        sendText(res, 500, '500 Internal Server Error', method);
      } else {
        res.destroy();
      }
    });
    stream.pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`BillSplit running at http://localhost:${PORT}`);
});
