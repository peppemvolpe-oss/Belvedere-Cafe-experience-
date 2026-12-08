let siteLang = 'it';
let CONFIG = null;
let MENU = [];
let activeCat = 'Tutto';
let cart = {};
try { cart = JSON.parse(localStorage.getItem('belvedere-cart') || '{}'); } catch (e) { cart = {}; }

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const eur = n => '€ ' + Number(n).toFixed(2).replace('.', ',');
const waLink = (phone, text) => 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text);
const SITE_URL = 'https://peppemvolpe-oss.github.io/Belvedere-Cafe-experience-/';

function tr(value) {
  if (siteLang === 'it' || !value) return value;
  const i = { en: 0, fr: 1, el: 2 }[siteLang];
  return (OFFLINE_TRANSLATIONS[value] || [])[i] || (categoryTranslations[value] || [])[i] || value;
}
function trMenu(value) {
  if (siteLang === 'it' || !value) return value;
  const i = { en: 0, fr: 1, el: 2 }[siteLang];
  if (OFFLINE_TRANSLATIONS[value]) return OFFLINE_TRANSLATIONS[value][i] || value;
  let out = value;
  Object.keys(foodTerms).sort((a, b) => b.length - a.length).forEach(k => { out = out.split(k).join(foodTerms[k][i]); });
  return out;
}
function priceNum(p) { return parseFloat(String(p).replace(',', '.')); }
function priceDisplay(p) { return eur(priceNum(p)); }

const DAY_KEYS = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const DAY_LABELS = { lun: 'Lunedì', mar: 'Martedì', mer: 'Mercoledì', gio: 'Giovedì', ven: 'Venerdì', sab: 'Sabato', dom: 'Domenica' };
function toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
function isOpenAt(now) {
  if (!CONFIG) return null;
  const week = CONFIG.hours.week;
  const check = (date, dayKey) => {
    const intervals = week[dayKey];
    if (!intervals) return null;
    const mins = date.getHours() * 60 + date.getMinutes();
    for (const [o, c] of intervals) {
      const om = toMin(o), cm = toMin(c);
      if (cm > om) { if (mins >= om && mins < cm) return { open: true, closes: c }; }
      else { if (mins >= om) return { open: true, closes: c + ' (+1g)' }; }
    }
    return null;
  };
  const today = check(now, DAY_KEYS[now.getDay()]);
  if (today) return today;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  const intervals = week[DAY_KEYS[y.getDay()]];
  if (intervals) {
    const mins = now.getHours() * 60 + now.getMinutes();
    for (const [o, c] of intervals) {
      if (toMin(c) <= toMin(o) && mins < toMin(c)) return { open: true, closes: c };
    }
  }
  const nowMins = now.getHours() * 60 + now.getMinutes();
  for (let d = 0; d < 7; d++) {
    const date = new Date(now); date.setDate(date.getDate() + d);
    const iv = week[DAY_KEYS[date.getDay()]];
    if (!iv) continue;
    for (const [o] of iv) {
      if (d === 0 && toMin(o) <= nowMins) continue;
      return { open: false, opens: o, opensDay: d === 0 ? null : DAY_LABELS[DAY_KEYS[date.getDay()]] };
    }
  }
  return { open: false };
}
function renderHours() {
  const table = $('#hoursTable'); if (!table || !CONFIG) return;
  const todayKey = DAY_KEYS[new Date().getDay()];
  const order = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];
  table.innerHTML = order.map(k => {
    const v = CONFIG.hours.display[k] || '—';
    return '<tr class="' + (k === todayKey ? 'today' : '') + '"><td>' + DAY_LABELS[k] + '</td><td>' + v + '</td></tr>';
  }).join('');
}
function renderOpenBadge() {
  const badge = $('#openBadge'), txt = $('#openBadgeText');
  if (!badge || !txt || !CONFIG) return;
  const st = isOpenAt(new Date());
  if (!st) { txt.textContent = 'Orari indicativi'; return; }
  if (st.open) {
    badge.classList.remove('closed');
    txt.textContent = 'Aperto ora · chiude alle ' + st.closes.replace(' (+1g)', '');
  } else {
    badge.classList.add('closed');
    txt.textContent = 'Chiuso ora' + (st.opens ? ' · apre ' + (st.opensDay ? st.opensDay + ' ' : '') + 'alle ' + st.opens : '');
  }
}
function nextThursdayDate() {
  const d = new Date();
  const add = (4 - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + add);
  d.setHours(0, 0, 0, 0);
  return d;
}
function renderNextThursday() {
  const el = $('#nextThursday'); if (!el) return;
  const d = nextThursdayDate();
  el.textContent = 'Prossima serata rustica: giovedì ' + d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
}
function renderCountdown() {
  const el = $('#countdown'); if (!el) return;
  const target = nextThursdayDate();
  let diff = target - new Date();
  if (diff < 0) diff = 0;
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor(diff / 3600000) % 24;
  const mins = Math.floor(diff / 60000) % 60;
  const secs = Math.floor(diff / 1000) % 60;
  const pad = n => String(n).padStart(2, '0');
  el.innerHTML = days + '<small> giorni </small>' + pad(hours) + '<small> ore </small>' + pad(mins) + '<small> min </small>' + pad(secs) + '<small> sec</small>';
}

function renderFilters() {
  const box = $('#filters'); if (!box) return;
  const cats = ['Tutto', ...MENU.map(c => c.category)];
  box.innerHTML = cats.map(c =>
    '<button type="button" role="tab" data-filter="' + c.replace(/"/g, '') + '" class="' + (c === activeCat ? 'active' : '') + '">' + tr(c) + '</button>'
  ).join('');
  $$('button', box).forEach(b => b.addEventListener('click', () => {
    activeCat = b.dataset.filter;
    $$('button', box).forEach(x => x.classList.toggle('active', x === b));
    renderMenu();
  }));
}
function dishKey(cat, name) { return cat + '||' + name; }
function renderMenu() {
  const content = $('#menuContent'); if (!content) return;
  const q = ($('#search').value || '').toLowerCase().trim();
  const cats = MENU.filter(c => (activeCat === 'Tutto' || activeCat === c.category) &&
    c.items.some(it => (it.name + ' ' + it.description + ' ' + c.category).toLowerCase().includes(q)));
  if (!cats.length) {
    content.innerHTML = '<p class="noresult">' + tr('Nessun risultato. Prova un altro termine.') + '</p>';
    return;
  }
  content.innerHTML = cats.map(c => {
    const matches = c.items.filter(it => (it.name + ' ' + it.description + ' ' + c.category).toLowerCase().includes(q));
    return '<h3 class="menu-category">' + tr(c.category) + '</h3><div class="menu-grid">' + matches.map(it => {
      const key = dishKey(c.category, it.name);
      const qty = (cart[key] || {}).qty || 0;
      return '<div class="dish"><div><strong>' + escapeHtml(it.name) + '</strong>' +
        (it.description ? '<small>' + escapeHtml(trMenu(it.description)) + '</small>' : '') +
        '<div class="add"><button type="button" class="add-btn" data-add="' + escapeAttr(key) + '">+ ' + tr('Aggiungi') + '</button>' +
        (qty ? '<button type="button" class="qty-btn" data-dec="' + escapeAttr(key) + '" aria-label="Rimuovi uno">−</button><span class="qty">' + qty + '</span><button type="button" class="qty-btn" data-inc="' + escapeAttr(key) + '" aria-label="Aggiungi uno">+</button>' : '') +
        '</div></div><span class="price">' + priceDisplay(it.price) + '</span></div>';
    }).join('') + '</div>';
  }).join('');
}
function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function escapeAttr(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }

function saveCart() { try { localStorage.setItem('belvedere-cart', JSON.stringify(cart)); } catch (e) {} updateCartUI(); }
function cartTotal() { return Object.values(cart).reduce((s, it) => s + it.price * it.qty, 0); }
function cartCount() { return Object.values(cart).reduce((s, it) => s + it.qty, 0); }
function changeQty(key, delta) {
  const [cat, name] = key.split('||');
  let item = null;
  MENU.forEach(c => { if (c.category === cat) c.items.forEach(it => { if (it.name === name) item = it; }); });
  if (!item) return;
  if (!cart[key]) cart[key] = { name, cat, price: priceNum(item.price), qty: 0 };
  cart[key].qty += delta;
  if (cart[key].qty <= 0) delete cart[key];
  saveCart(); renderMenu();
}
function updateCartUI() {
  const n = cartCount();
  const badge = $('#cartCount'); if (badge) { badge.hidden = n === 0; badge.textContent = n; }
  const mob = $('#cartCountMobile'); if (mob) mob.textContent = n;
  const total = $('#cartTotal'); if (total) total.textContent = eur(cartTotal());
  const body = $('#cartBody'); if (!body) return;
  const entries = Object.entries(cart);
  if (!entries.length) {
    body.innerHTML = '<p class="muted">Il carrello è vuoto. Sfoglia il menu e aggiungi i piatti che ti piacciono.</p>';
    return;
  }
  body.innerHTML = entries.map(([key, it]) =>
    '<div class="cart-item"><div><strong>' + escapeHtml(it.name) + '</strong><br><span class="muted">' + eur(it.price) + ' × ' + it.qty + '</span></div>' +
    '<div style="display:flex;align-items:center;gap:8px"><button type="button" class="qty-btn" data-cdec="' + escapeAttr(key) + '">−</button><span class="qty">' + it.qty + '</span><button type="button" class="qty-btn" data-cinc="' + escapeAttr(key) + '">+</button><strong>' + eur(it.price * it.qty) + '</strong></div></div>'
  ).join('');
  $$('[data-cinc]', body).forEach(b => b.addEventListener('click', () => changeQty(b.dataset.cinc, 1)));
  $$('[data-cdec]', body).forEach(b => b.addEventListener('click', () => changeQty(b.dataset.cdec, -1)));
}
function openCart() { $('#cartDrawer').classList.add('open'); $('#overlay').classList.add('open'); }
function closeCart() { $('#cartDrawer').classList.remove('open'); $('#overlay').classList.remove('open'); }
let toastTimer = null;
function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = '✓ ' + msg;
  t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}
function sendOrder() {
  const entries = Object.entries(cart);
  if (!entries.length) { toast('Il carrello è vuoto'); return; }
  const name = ($('#orderName').value || '').trim();
  if (!name) { toast('Scrivi il tuo nome'); $('#orderName').focus(); return; }
  const lines = entries.map(([, it]) => '• ' + it.qty + ' × ' + it.name + ' — ' + eur(it.price * it.qty));
  const text = ['Ciao Belvedere Café! Vorrei ordinare:', '', ...lines, '',
    'Totale: ' + eur(cartTotal()),
    'Nome: ' + name,
    'Modalità: ' + $('#orderMode').value,
    'Ora desiderata: ' + ($('#orderTime').value || '—'),
    'Dettagli: ' + (($('#orderNotes').value || '').trim() || '—')].join('\n');
  window.open(waLink(CONFIG.venue.whatsapp, text), '_blank', 'noopener');
}

function applyLanguage(lang) {
  if (!['it', 'en', 'fr', 'el'].includes(lang)) lang = 'it';
  siteLang = lang; document.documentElement.lang = lang;
  $$('[data-i18n]').forEach(el => {
    if (!el.dataset.orig) el.dataset.orig = el.textContent.trim();
    const raw = el.dataset.orig;
    if (OFFLINE_TRANSLATIONS[raw] || raw === el.textContent.trim()) el.textContent = tr(raw);
  });
  const search = $('#search');
  if (search) search.placeholder = lang === 'it' ? '🔎 Cerca burger, gin, cocktail...' : lang === 'en' ? '🔎 Search burgers, gin, cocktails...' : lang === 'fr' ? '🔎 Rechercher burgers, gin, cocktails...' : '🔎 Αναζήτηση burger, gin, κοκτέιλ...';
  renderFilters(); renderMenu(); renderOpenBadge();
  try { localStorage.setItem('belvedere-language', lang); } catch (e) {}
  const picker = $('#siteLanguage'); if (picker) picker.value = lang;
}

function applyImages() {
  if (typeof IMAGES === 'undefined') return;
  document.querySelectorAll('img[data-img]').forEach(function (img) {
    var src = IMAGES[img.getAttribute('data-img')];
    if (src) img.src = src;
  });
}
async function copySiteLink() {
  try { await navigator.clipboard.writeText(SITE_URL); toast('Link copiato'); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = SITE_URL; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Link copiato'); } catch (e2) { toast(SITE_URL); }
    ta.remove();
  }
}
async function shareSite() {
  const data = { title: 'Belvedere Café — Grotte', text: 'Vieni affamato, esci felice. Burger, cocktail, gin e feste private a Grotte.', url: SITE_URL };
  if (navigator.share) { try { await navigator.share(data); } catch (e) {} }
  else { copySiteLink(); }
}

async function init() {
  applyImages();
  try {
    const [cfgRes, menuRes] = await Promise.all([fetch('data/config.json'), fetch('data/menu.json')]);
    CONFIG = await cfgRes.json();
    MENU = await menuRes.json();
  } catch (e) {
    $('#menuContent').innerHTML = '<p class="noresult">Il menu non si è caricato. Ricarica la pagina o contatta il locale al +39 329 081 0027.</p>';
    return;
  }
  renderHours(); renderOpenBadge(); renderNextThursday(); renderCountdown();
  renderFilters(); renderMenu(); updateCartUI();
  $('#year').textContent = new Date().getFullYear();
  const search = $('#search'); if (search) search.addEventListener('input', renderMenu);
  document.addEventListener('click', e => {
    const addBtn = e.target.closest('[data-add]');
    if (addBtn) { changeQty(addBtn.dataset.add, 1); toast(addBtn.dataset.add.split('||')[1]); return; }
    const inc = e.target.closest('[data-inc]');
    if (inc) { changeQty(inc.dataset.inc, 1); return; }
    const dec = e.target.closest('[data-dec]');
    if (dec) { changeQty(dec.dataset.dec, -1); return; }
  });
  $('#cartOpen').addEventListener('click', openCart);
  const mob = $('#cartOpenMobile'); if (mob) mob.addEventListener('click', e => { e.preventDefault(); openCart(); });
  $('#cartClose').addEventListener('click', closeCart);
  $('#overlay').addEventListener('click', closeCart);
  $('#orderSend').addEventListener('click', sendOrder);
  const copy1 = $('#copyLink'); if (copy1) copy1.addEventListener('click', copySiteLink);
  const copy2 = $('#copyLink2'); if (copy2) copy2.addEventListener('click', copySiteLink);
  const shareBtn = $('#shareBtn'); if (shareBtn) shareBtn.addEventListener('click', shareSite);
  $('#bookingForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const text = ['Ciao Belvedere Café! Vorrei prenotare un tavolo.', '',
      'Nome: ' + (f.get('nome') || ''), 'Data: ' + (f.get('data') || 'Da definire'),
      'Ora: ' + (f.get('ora') || ''), 'Persone: ' + (f.get('persone') || ''),
      'Telefono: ' + (f.get('telefono') || '—'), 'Dettagli: ' + (f.get('dettagli') || '—')].join('\n');
    window.open(waLink(CONFIG.venue.whatsapp, text), '_blank', 'noopener');
  });
  $('#eventForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const text = ['Ciao Belvedere Café! Vorrei informazioni per organizzare un evento.', '',
      'Nome: ' + (f.get('nome') || ''), 'Tipo: ' + (f.get('tipo') || ''),
      'Data: ' + (f.get('data') || 'Da definire'), 'Invitati: ' + (f.get('ospiti') || 'Da definire'),
      'Dettagli: ' + (f.get('dettagli') || 'Nessun dettaglio aggiuntivo')].join('\n');
    window.open(waLink(CONFIG.venue.whatsapp, text), '_blank', 'noopener');
  });
  const creator = $('#creatorContactForm');
  if (creator) creator.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const text = ['Ciao Peppe! Vorrei informazioni per la realizzazione di un sito web.', '',
      'Nome: ' + (f.get('nome') || ''), 'Attività: ' + (f.get('attivita') || 'Non indicata'),
      'Richiesta: ' + (f.get('richiesta') || ''), 'Dettagli: ' + (f.get('messaggio') || 'Nessun dettaglio aggiuntivo')].join('\n');
    window.open(waLink(CONFIG.creator.whatsapp, text), '_blank', 'noopener');
  });
  let saved = 'it';
  try { saved = localStorage.getItem('belvedere-language') || 'it'; } catch (e) {}
  $('#siteLanguage').addEventListener('change', e => applyLanguage(e.target.value));
  applyLanguage(saved);
  setInterval(renderOpenBadge, 60000);
  setInterval(renderCountdown, 1000);
}
document.addEventListener('DOMContentLoaded', init);
