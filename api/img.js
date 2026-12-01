const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';

module.exports = async (req, res) => {
  const p = String((req.query && req.query.p) || '');
  if (!/^\/items\/(mini|thumb)\/[\w.\-]+\.webp$/.test(p)) return res.status(400).end('bad path');
  try {
    const r = await fetch('https://www.ybavalues.com' + p, {
      headers: { 'User-Agent': UA, 'Referer': 'https://www.ybavalues.com/values' },
      signal: AbortSignal.timeout(10000)
    });
    if (!r.ok) return res.status(404).end();
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', r.headers.get('content-type') || 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, immutable');
    res.status(200).send(buf);
  } catch {
    res.status(502).end();
  }
};
