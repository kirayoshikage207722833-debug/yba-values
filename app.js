const $ = s => document.querySelector(s);
const list = $('#list'), q = $('#q'), sortSel = $('#sort'), favBtn = $('#favOnly'), refBtn = $('#refresh'), info = $('#info'), chips = $('#chips'), hdr = $('#hdr');
let items = [], updated = null, onlyFav = false, tierSel = '', favs = new Set();
try { favs = new Set(JSON.parse(localStorage.getItem('yba_fav') || '[]')); } catch {}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const saveFavs = () => { try { localStorage.setItem('yba_fav', JSON.stringify([...favs])); } catch {} };
const sorts = {
  'v-desc': (a, b) => b.value - a.value,
  'v-asc': (a, b) => a.value - b.value,
  'name': (a, b) => a.name.localeCompare(b.name)
};

const ORDER = ['TESTING', 'S', 'A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'E', 'F'];
const COLORS = { TESTING: '#94a3b8', S: '#ef4444', A: '#f59e0b', B: '#22c55e', C: '#3b82f6', D: '#a855f7' };
function tierOf(i) {
  let t = String(i.tier || '').trim().toUpperCase().replace(/−/g, '-').replace(/_?PLUS$/, '+').replace(/_?MINUS$/, '-');
  if (!/^(TESTING|S|[A-F][+-]?)$/.test(t)) t = i.value >= 15 ? 'S' : i.value >= 5 ? 'A+' : i.value >= 1.5 ? 'A-' : 'B';
  return t;
}
const tierTitle = t => t === 'TESTING' ? 'Testing' : t + ' tier';
const tierColor = t => COLORS[t] || COLORS[t[0]] || '#8a8aa0';
const tierRank = t => { const k = ORDER.indexOf(t); return k < 0 ? 99 : k; };
const eventOf = i => EVENTS.find(e => e.re.test(i.name + ' ' + i.short)) || null;
const prep = () => items.forEach(i => { i._t = tierOf(i); i._e = eventOf(i); });

function card(i) {
  const up = i.change ? i.change[0] === '+' : /rising|doing well/i.test(i.trend);
  const down = i.change ? i.change[0] === '-' : /struggling|dropping/i.test(i.trend);
  const label = i.change || (i.trend === 'Unknown' ? '' : i.trend);
  const tr = (up ? '▲ ' : down ? '▼ ' : '') + label;
  const dcls = 'd-' + i.demand.toLowerCase().replace(/\s+/g, '-');
  const meta = [i.short, i.stand].filter(Boolean).join(' · ');
  const e = i._e;
  return `<div class="card">
    ${e ? `<span class="ev" title="${esc(e.label)}">${e.icon}</span>` : ''}
    <button class="star${favs.has(i.slug) ? ' on' : ''}" data-s="${esc(i.slug)}">${favs.has(i.slug) ? '★' : '☆'}</button>
    <div class="img">${i.img ? `<img loading="lazy" decoding="async" alt="" src="${esc(i.img)}">` : ''}</div>
    <div class="name">${esc(i.name)}</div>
    <div class="meta">${esc(meta)}</div>
    <div class="val">${i.value.toLocaleString('en-US')}${i.valueMod ? `<sup>${esc(i.valueMod)}</sup>` : ''}</div>
    <div class="row"><span class="pill ${dcls}">${esc(i.demand)}</span><span class="tr${up ? ' up' : down ? ' down' : ''}">${esc(tr)}</span></div>
  </div>`;
}

function render() {
  const t = q.value.trim().toLowerCase();
  const base = items.filter(i => (!onlyFav || favs.has(i.slug)) &&
    (!t || (i.name + ' ' + i.short + ' ' + i.stand).toLowerCase().includes(t)));
  const groups = {};
  base.forEach(i => (groups[i._t] ||= []).push(i));
  const keys = Object.keys(groups).sort((a, b) => tierRank(a) - tierRank(b));
  if (tierSel && !groups[tierSel]) tierSel = '';

  chips.innerHTML = [''].concat(keys).map(k =>
    `<button class="chip${k === tierSel ? ' on' : ''}" data-t="${esc(k)}">${k ? esc(k === 'TESTING' ? 'Testing' : k) : 'Все'}</button>`).join('');

  const shown = keys.filter(k => !tierSel || k === tierSel);
  let count = 0;
  list.innerHTML = shown.length ? shown.map(k => {
    const g = groups[k].sort(sorts[sortSel.value]);
    count += g.length;
    const v = g.map(i => i.value), lo = Math.min(...v), hi = Math.max(...v);
    return `<section><h2 class="th" style="--tc:${tierColor(k)}">${esc(tierTitle(k))}<small>${g.length} · ${lo === hi ? lo : lo + '–' + hi}</small></h2><div class="grid">${g.map(card).join('')}</div></section>`;
  }).join('') : '<div class="empty">Ничего не найдено</div>';

  const time = updated ? new Date(updated).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '—';
  info.textContent = `${count} из ${items.length} · данные от ${time}`;
  document.documentElement.style.setProperty('--hh', hdr.offsetHeight + 'px');
}

async function load(force) {
  refBtn.classList.add('spin');
  try {
    const r = await fetch('/api/prices' + (force ? '?r=' + Math.floor(Date.now() / 60000) : ''));
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || r.status);
    items = d.items; updated = d.updatedAt;
    try { localStorage.setItem('yba_cache', JSON.stringify(d)); } catch {}
    prep(); render();
  } catch (e) {
    info.textContent = 'Ошибка: ' + e.message + (items.length ? ' (показаны сохранённые данные)' : '');
  } finally {
    refBtn.classList.remove('spin');
  }
}

list.addEventListener('click', e => {
  const b = e.target.closest('.star');
  if (!b) return;
  const s = b.dataset.s;
  favs.has(s) ? favs.delete(s) : favs.add(s);
  saveFavs();
  if (onlyFav) render();
  else { b.classList.toggle('on'); b.textContent = favs.has(s) ? '★' : '☆'; }
});
chips.addEventListener('click', e => {
  const b = e.target.closest('.chip');
  if (!b) return;
  tierSel = b.dataset.t;
  render();
  window.scrollTo(0, 0);
});
q.addEventListener('input', render);
sortSel.addEventListener('change', render);
favBtn.addEventListener('click', () => { onlyFav = !onlyFav; favBtn.classList.toggle('on', onlyFav); render(); });
refBtn.addEventListener('click', () => load(true));
window.addEventListener('resize', () => document.documentElement.style.setProperty('--hh', hdr.offsetHeight + 'px'));

try {
  const c = JSON.parse(localStorage.getItem('yba_cache') || 'null');
  if (c && c.items) { items = c.items; updated = c.updatedAt; prep(); render(); }
} catch {}
load(false);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
