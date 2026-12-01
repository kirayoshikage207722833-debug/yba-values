const SRC = 'https://www.ybavalues.com';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const DEMANDS = ['Very Demanded', 'Good', 'Above Average', 'Average', 'Below Average', 'Bad', 'Horrible'];
const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&nbsp;': ' ', '&#39;': "'", '&#x27;': "'" };
const dec = s => s.replace(/&(amp|lt|gt|quot|apos|nbsp|#39|#x27);/g, m => ENT[m]);
const isNum = s => /^[\d,]+(\.\d+)?$/.test(s);
const imgUrl = p => '/api/img?p=' + encodeURIComponent(p);

function parseRow(t) {
  const d = t.findIndex(x => DEMANDS.includes(x));
  if (d < 2) return null;
  let v = -1;
  for (let i = d - 1; i >= 0; i--) if (isNum(t[i])) { v = i; break; }
  if (v < 1) return null;
  const rest = t.slice(d + 1);
  const ch = rest.find(x => /^[+\-−]\d+(\.\d+)?%/.test(x));
  return {
    name: t[0],
    short: v >= 3 ? t.slice(1, v - 1).join(' ') : '',
    stand: v >= 2 ? t[v - 1] : '',
    value: parseFloat(t[v].replace(/,/g, '')),
    valueMod: t.slice(v + 1, d).join(''),
    demand: t[d],
    trend: rest.find(x => x !== '—' && !/^[+\-−]$/.test(x) && !/%/.test(x)) || '',
    change: ch ? ch.match(/^[+\-−]\d+(\.\d+)?%/)[0].replace('−', '-') : null
  };
}

function parseHtml(html) {
  const out = [], seen = new Set();
  let tier = '';
  const re = /<h2[^>]*>([\s\S]*?)<\/h2>|<a\b[^>]*?href="(?:https?:\/\/[^"\/]+)?\/values\/([a-z0-9-]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) {
    if (m[1] !== undefined) {
      const h = dec(m[1].replace(/<[^>]+>/g, ' ')).trim();
      tier = /testing/i.test(h) ? 'Testing' : ((h.match(/^([A-Z][+\-−]?)\s*tier/i) || [])[1] || '').toUpperCase();
      continue;
    }
    const slug = m[2];
    if (seen.has(slug)) continue;
    let inner = m[3];
    try { inner = decodeURIComponent(inner); } catch {}
    const im = inner.match(/\/items\/mini\/[\w.\-]+?\.webp/);
    if (!im) continue;
    const tokens = m[3].replace(/<img[^>]*>/gi, '').replace(/<[^>]+>/g, '|')
      .split('|').map(s => dec(s).trim()).filter(Boolean);
    const row = parseRow(tokens);
    if (!row) continue;
    seen.add(slug);
    out.push({ slug, tier, img: imgUrl(im[0]), ...row });
  }
  return out;
}

function parseScripts(html, have) {
  const out = [];
  const text = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)]
    .map(m => { try { return JSON.parse(m[1]); } catch { return ''; } }).join('');
  for (const m of text.matchAll(/\{[^{}]*"slug":"([^"]+)"[^{}]*\}/g)) {
    if (have.has(m[1])) continue;
    let o; try { o = JSON.parse(m[0]); } catch { continue; }
    const value = Number(o.value ?? o.currentValue);
    const name = o.name || o.title;
    if (!name || !isFinite(value)) continue;
    const f = Object.values(o).find(x => typeof x === 'string' && /\.webp$/.test(x));
    const path = f ? (f.includes('/items/') ? f.replace(/\?.*$/, '') : '/items/mini/' + f) : null;
    have.add(m[1]);
    out.push({
      slug: m[1], tier: String(o.tier || ''), img: path ? imgUrl(path) : null,
      name: String(name), short: String(o.short || o.abbr || ''), stand: String(o.stand || o.base || ''),
      value, valueMod: '', demand: String(o.demand || ''), trend: String(o.status || o.stability || ''), change: null
    });
  }
  return out;
}

module.exports = async (req, res) => {
  try {
    const r = await fetch(SRC + '/values', {
      headers: { 'User-Agent': UA, 'Accept': 'text/html', 'Accept-Language': 'en-US,en;q=0.9' },
      signal: AbortSignal.timeout(12000)
    });
    if (!r.ok) throw new Error('Источник ответил ' + r.status);
    const html = await r.text();
    const main = parseHtml(html);
    const extra = parseScripts(html, new Set(main.map(i => i.slug)));
    const items = main.concat(extra);

    if (req.query && req.query.debug) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        htmlLength: html.length, fromHtml: main.length, fromScripts: extra.length,
        hasNextF: html.includes('__next_f'),
        miniImages: (html.match(/items\/mini\//g) || []).length,
        sample: items.slice(0, 3)
      });
    }
    if (!items.length) throw new Error('Не удалось разобрать страницу (разметка могла измениться)');

    res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=3600');
    res.status(200).json({ updatedAt: new Date().toISOString(), count: items.length, items });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e.message || e) });
  }
};
