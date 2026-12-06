const SRC = 'https://www.ybavalues.com';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&nbsp;': ' ', '&#39;': "'", '&#x27;': "'" };
const dec = s => s.replace(/&(amp|lt|gt|quot|apos|nbsp|#39|#x27);/g, m => ENT[m]);
const flat = html => dec(html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const num = s => parseFloat(String(s).replace(/,/g, ''));
const delta = (arrow, v) => arrow && v != null ? (arrow === '▲' ? 1 : -1) * num(v) : null;

function segment(html) {
  const t = flat(html);
  const a = t.indexOf('Economy health');
  if (a < 0) return '';
  let seg = t.slice(a, a + 900);
  const e = seg.indexOf('Change over the last');
  return e > 0 ? seg.slice(0, e) : seg;
}

function parse(seg) {
  const sc = seg.match(/(\d{1,3})\s*\/\s*100\s+([A-Za-z ]+?)(?:\s*([▲▼])\s*([\d.]+))?\s+Skin values/);
  const sk = seg.match(/Skin values\s+([\d.,]+)(?:\s*([▲▼])\s*([\d.]+)%)?/);
  const de = seg.match(/Demand\s+(.+?)(?:\s*([▲▼])\s*([\d.]+))?\s+Stability/);
  const st = seg.match(/Stability\s+(.+?)(?:\s*([▲▼])\s*([\d.]+))?\s+Trades this week/);
  const tr = seg.match(/Trades this week\s+([\d,]+)(?:\s*([▲▼])\s*([\d.]+)%)?/);
  if (!sc) return null;
  return {
    score: num(sc[1]), label: sc[2].trim(), delta: delta(sc[3], sc[4]),
    metrics: {
      skin: sk ? { v: num(sk[1]), d: delta(sk[2], sk[3]) } : null,
      demand: de ? { v: de[1].trim(), d: delta(de[2], de[3]) } : null,
      stab: st ? { v: st[1].trim(), d: delta(st[2], st[3]) } : null,
      trades: tr ? { v: num(tr[1]), d: delta(tr[2], tr[3]) } : null
    }
  };
}

module.exports = async (req, res) => {
  try {
    const r = await fetch(SRC + '/values', {
      headers: { 'User-Agent': UA, 'Accept': 'text/html', 'Accept-Language': 'en-US,en;q=0.9' },
      signal: AbortSignal.timeout(12000)
    });
    if (!r.ok) throw new Error('Источник ответил ' + r.status);
    const html = await r.text();
    const seg = segment(html);
    if (req.query && req.query.debug) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ seg, parsed: parse(seg) });
    }
    const d = parse(seg);
    if (!d) throw new Error('Не удалось разобрать блок экономики');
    res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=3600');
    res.status(200).json({ updatedAt: new Date().toISOString(), ...d });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e.message || e) });
  }
};
