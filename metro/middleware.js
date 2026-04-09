/**
 * Metro middleware — dev-time structured metrics collector.
 *
 * Endpoints:
 *   POST /__dev_metrics              { name, ...payload } or { batch: [...] }
 *   POST /__dev_metrics/session/new  Rotate to a new session file
 *   POST /__dev_metrics/clear        Clear current session
 *   GET  /__dev_metrics/health       { ok, file, totalLines, totalBytes }
 */

const fs = require('fs');
const path = require('path');

const PREFIX = '/__dev_metrics';

const formatTs = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(
    d.getHours(),
  )}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

const createMiddleware = (options = {}) => {
  const outDir = options.outputDir || path.resolve(process.cwd(), 'tmp', 'dev-metrics');
  const latestLink = path.join(outDir, 'latest.jsonl');

  fs.mkdirSync(outDir, { recursive: true });

  let currentFile = path.join(outDir, `session_${formatTs()}.jsonl`);
  let totalLines = 0;
  let totalBytes = 0;

  const refreshLatestLink = () => {
    try { fs.unlinkSync(latestLink); } catch { /* not exist */ }
    try { fs.symlinkSync(path.basename(currentFile), latestLink); } catch { /* ignore */ }
  };

  const ensureFile = () => {
    if (!fs.existsSync(currentFile)) {
      fs.writeFileSync(currentFile, '');
      refreshLatestLink();
    }
  };

  ensureFile();

  const appendItems = (items) => {
    if (!Array.isArray(items) || items.length === 0) return 0;
    const recvTs = Date.now();
    const lines =
      items.map((item) => JSON.stringify({ recvTs, ...item })).join('\n') + '\n';
    ensureFile();
    fs.appendFileSync(currentFile, lines);
    totalLines += items.length;
    totalBytes += Buffer.byteLength(lines);
    return items.length;
  };

  const sendJson = (res, status, obj) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(obj));
  };

  const readBody = (req) =>
    new Promise((resolve, reject) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
        if (body.length > 5 * 1024 * 1024) { req.destroy(); reject(new Error('body too large')); }
      });
      req.on('end', () => resolve(body));
      req.on('error', reject);
    });

  const handle = async (req, res) => {
    const url = req.url || '';

    if (req.method === 'GET' && url === `${PREFIX}/health`) {
      sendJson(res, 200, { ok: true, file: currentFile, totalLines, totalBytes });
      return;
    }

    if (req.method === 'POST' && url === PREFIX) {
      const body = await readBody(req);
      try {
        const parsed = body ? JSON.parse(body) : {};
        const items = Array.isArray(parsed?.batch) ? parsed.batch
          : (parsed && typeof parsed === 'object') ? [parsed]
          : [];
        const n = appendItems(items);
        sendJson(res, 200, { ok: true, count: n });
      } catch (e) {
        sendJson(res, 400, { error: e.message });
      }
      return;
    }

    if (req.method === 'POST' && url === `${PREFIX}/session/new`) {
      currentFile = path.join(outDir, `session_${formatTs()}.jsonl`);
      totalLines = 0;
      totalBytes = 0;
      ensureFile();
      sendJson(res, 200, { ok: true, file: currentFile });
      return;
    }

    if (req.method === 'POST' && url === `${PREFIX}/clear`) {
      fs.writeFileSync(currentFile, '');
      totalLines = 0;
      totalBytes = 0;
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 404, { error: 'not found' });
  };

  return (req, res, next) => {
    if (req.url && req.url.startsWith(PREFIX)) {
      handle(req, res).catch((e) => sendJson(res, 500, { error: e.message }));
      return;
    }
    next();
  };
};

module.exports = { createMiddleware, PREFIX };
