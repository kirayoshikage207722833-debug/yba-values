const $ = s => document.querySelector(s);
const list = $('#list'), q = $('#q'), sortSel = $('#sort'), favBtn = $('#favOnly'), refBtn = $('#refresh'), info = $('#info'), chips = $('#chips'), hdr = $('#hdr'), sheet = $('#sheet'), legend = $('#legend');
let items = [], updated = null, onlyFav = false, tierSel = '', favs = new Set();
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }
};
try { favs = new Set(JSON.parse(store.get('yba_fav') || '[]')); } catch {}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sorts = {
  'v-desc': (a, b) => (b.value ?? -1) - (a.value ?? -1),
  'v-asc': (a, b) => (a.value ?? Infinity) - (b.value ?? Infinity),
  'name': (a, b) => a.name.localeCompare(b.name)
};

// Тема
const MQ = matchMedia('(prefers-color-scheme: light)');
function applyTheme() {
  const m = store.get('yba_theme') || 'dark';
  const t = m === 'auto' ? (MQ.matches ? 'light' : 'dark') : m;
  document.documentElement.dataset.theme = t;
  $('meta[name=theme-color]').content = t === 'light' ? '#f1eef8' : '#0e0818';
  document.querySelectorAll('[data-theme-set]').forEach(b => b.classList.toggle('on', b.dataset.themeSet === m));
}

// Тиры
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

// Редкость: цвет текста на карточке (названия, которых нет в списке, получают цвет автоматически)
const RC = { common: '#9ca3af', uncommon: '#22c55e', rare: '#3b82f6', epic: '#a855f7', legendary: '#f59e0b', mythic: '#ef4444', exclusive: '#ec4899', limited: '#14b8a6' };
function rarColor(r) {
  const k = String(r || '').trim().toLowerCase();
  if (!k) return '';
  if (RC[k]) return RC[k];
  let h = 0;
  for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 70% 55%)`;
}

// Легенда в настройках: цвета обводки по тирам
function renderLegend() {
  const lbl = legend.previousElementSibling;
  if (lbl) lbl.textContent = 'Цвет обводки = тир';
  const ks = [...new Set(items.map(i => i._t))].sort((a, b) => tierRank(a) - tierRank(b));
  legend.innerHTML = ks.length
    ? ks.map(k => `<span class="lg" style="--c:${tierColor(k)}">${esc(k === 'TESTING' ? 'Testing' : k)}</span>`).join('')
    : '<span class="mut">Нет данных</span>';
}

const eventOf = i => EVENTS.find(e => e.re.test(i.name + ' ' + i.short)) || null;
const prep = () => items.forEach(i => { i._t = tierOf(i); i._e = eventOf(i); });

// Плавное появление карточек при прокрутке
const IO = ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  ? new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); IO.unobserve(e.target); }
    }), { rootMargin: '0px 0px -6% 0px', threshold: 0.05 })
  : null;
function reveal() {
  if (!IO) return;
  list.querySelectorAll('.card').forEach(c => { c.classList.add('pre'); IO.observe(c); });
}

function card(i) {
  const up = i.change ? i.change[0] === '+' : /rising|doing well/i.test(i.trend);
  const down = i.change ? i.change[0] === '-' : /struggling|dropping/i.test(i.trend);
  const label = i.change || (i.trend === 'Unknown' ? '' : i.trend);
  const tr = (up ? '▲ ' : down ? '▼ ' : '') + label;
  const dcls = 'd-' + i.demand.toLowerCase().replace(/\s+/g, '-');
  const meta = [i.short, i.stand].filter(Boolean).join(' · ');
  const e = i._e;
  const rar = i.rarity ? `<div style="font-size:10px;margin-top:2px;color:${rarColor(i.rarity)};text-transform:capitalize">${esc(i.rarity)}</div>` : '';
  return `<div class="card" style="--rc:${tierColor(i._t)}">
    ${e ? `<span class="ev" title="${esc(e.label)}">${e.icon}</span>` : ''}
    <button class="star${favs.has(i.slug) ? ' on' : ''}" data-s="${esc(i.slug)}">${favs.has(i.slug) ? '★' : '☆'}</button>
    <div class="img">${i.img ? `<img loading="lazy" decoding="async" alt="" src="${esc(i.img)}">` : ''}</div>
    <div class="name">${esc(i.name)}</div>
    <div class="meta">${esc(meta)}</div>
    ${rar}
    <div class="val">${i.value == null ? '—' : i.value.toLocaleString('en-US')}${i.valueMod ? `<sup>${esc(i.valueMod)}</sup>` : ''}</div>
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
    const v = g.map(i => i.value).filter(x => x != null), lo = Math.min(...v), hi = Math.max(...v);
    const rng = !v.length ? '—' : lo === hi ? lo : lo + '–' + hi;
    return `<section><h2 class="th" style="--tc:${tierColor(k)}">${esc(tierTitle(k))}<small>${g.length} · ${rng}</small></h2><div class="grid">${g.map(card).join('')}</div></section>`;
  }).join('') : '<div class="empty">Ничего не найдено</div>';
  reveal();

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
    store.set('yba_cache', JSON.stringify(d));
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
  store.set('yba_fav', JSON.stringify([...favs]));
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
$('#settings').addEventListener('click', () => { renderLegend(); sheet.hidden = false; });
$('#closeSheet').addEventListener('click', () => { sheet.hidden = true; });
sheet.addEventListener('click', e => {
  if (e.target === sheet) sheet.hidden = true;
  const b = e.target.closest('[data-theme-set]');
  if (b) { store.set('yba_theme', b.dataset.themeSet); applyTheme(); }
});
MQ.addEventListener('change', applyTheme);
q.addEventListener('input', render);
sortSel.addEventListener('change', render);
favBtn.addEventListener('click', () => { onlyFav = !onlyFav; favBtn.classList.toggle('on', onlyFav); render(); });
refBtn.addEventListener('click', () => load(true));
window.addEventListener('resize', () => document.documentElement.style.setProperty('--hh', hdr.offsetHeight + 'px'));

// Здоровье экономики
const eco = $('#eco');
const ecoColor = s => s < 40 ? '#f87171' : s < 55 ? '#fb923c' : s < 70 ? '#fbbf24' : s < 85 ? '#a3e635' : '#34d399';
const dCls = d => d > 0 ? ' up' : d < 0 ? ' down' : '';
const dTxt = (d, u = '') => d == null || d === 0 ? '' : (d > 0 ? '▲ ' : '▼ ') + Math.abs(d) + u;
function renderEco(d) {
  if (!d || !d.metrics) { eco.hidden = true; return; }
  const m = d.metrics, c = ecoColor(d.score);
  const cell = (name, val, dl, u) => val == null ? '' :
    `<div class="eco-m"><div class="eco-ml">${name}</div><div class="eco-mv">${esc(val)}</div><div class="tr${dCls(dl)}">${esc(dTxt(dl, u))}</div></div>`;
  eco.innerHTML = `<div class="eco-top"><div>
      <div class="eco-t">Здоровье экономики</div>
      <div class="eco-score" style="color:${c}">${d.score}<small> / 100</small></div>
      <div class="eco-lab" style="color:${c}">${esc(d.label)}</div>
    </div><div class="tr${dCls(d.delta)}">${esc(dTxt(d.delta))}</div></div>
    <div class="eco-bar"><i style="left:${Math.max(0, Math.min(100, d.score))}%"></i></div>
    <div class="eco-g">
      ${m.skin ? cell('Цены скинов', m.skin.v, m.skin.d, '%') : ''}
      ${m.demand ? cell('Спрос', m.demand.v, m.demand.d) : ''}
      ${m.stab ? cell('Стабильность', m.stab.v, m.stab.d) : ''}
      ${m.trades ? cell('Сделок за неделю', m.trades.v.toLocaleString('en-US'), m.trades.d, '%') : ''}
    </div>`;
  eco.hidden = false;
}
async function loadEco() {
  try {
    const r = await fetch('/api/economy');
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || r.status);
    store.set('yba_eco', JSON.stringify(d));
    renderEco(d);
  } catch {}
}
try { renderEco(JSON.parse(store.get('yba_eco') || 'null')); } catch {}
loadEco();
refBtn.addEventListener('click', loadEco);

applyTheme();
try {
  const c = JSON.parse(store.get('yba_cache') || 'null');
  if (c && c.items) { items = c.items; updated = c.updatedAt; prep(); render(); }
} catch {}
load(false);

// Автообновление: раз в 10 минут и при возвращении в приложение
setInterval(() => { if (!document.hidden) { loadEco(); load(false); } }, 600000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadEco(); load(false); } });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
