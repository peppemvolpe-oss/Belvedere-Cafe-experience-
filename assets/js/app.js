let siteLang = 'it';
let CONFIG = null;
let MENU = [];
let activeCat = 'Tutto';
let cart = {};
try { cart = JSON.parse(localStorage.getItem('belvedere-cart') || '{}'); } catch (e) { cart = {}; }

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const eur = n => {
  const v = Number(n);
  if (siteLang === 'en') return '€' + v.toFixed(2);
  if (siteLang === 'fr' || siteLang === 'de') return v.toFixed(2).replace('.', ',') + ' €';
  return '€ ' + v.toFixed(2).replace('.', ',');
};
const waLink = (phone, text) => 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text);
const SITE_URL = 'https://peppemvolpe-oss.github.io/Belvedere-Cafe-experience-/';

function tr(value) {
  if (siteLang === 'it' || !value) return value;
  const i = { en: 0, fr: 1, de: 2 }[siteLang];
  return (OFFLINE_TRANSLATIONS[value] || [])[i] || (categoryTranslations[value] || [])[i] || value;
}
function trMenu(value) {
  if (siteLang === 'it' || !value) return value;
  const i = { en: 0, fr: 1, de: 2 }[siteLang];
  if (OFFLINE_TRANSLATIONS[value]) return OFFLINE_TRANSLATIONS[value][i] || value;
  // I nomi dei piatti e degli ingredienti restano in italiano in tutte le lingue:
  // le descrizioni del menu non vengono tradotte parola per parola.
  return value;
}
function priceNum(p) { return parseFloat(String(p).replace(',', '.')); }
function priceDisplay(p) { return eur(priceNum(p)); }

const DAY_KEYS = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const DAY_LABELS = {
  it: { lun: 'Lunedì', mar: 'Martedì', mer: 'Mercoledì', gio: 'Giovedì', ven: 'Venerdì', sab: 'Sabato', dom: 'Domenica' },
  en: { lun: 'Monday', mar: 'Tuesday', mer: 'Wednesday', gio: 'Thursday', ven: 'Friday', sab: 'Saturday', dom: 'Sunday' },
  fr: { lun: 'Lundi', mar: 'Mardi', mer: 'Mercredi', gio: 'Jeudi', ven: 'Vendredi', sab: 'Samedi', dom: 'Dimanche' },
  de: { lun: 'Montag', mar: 'Dienstag', mer: 'Mittwoch', gio: 'Donnerstag', ven: 'Freitag', sab: 'Samstag', dom: 'Sonntag' }
};
const LANG_LOCALE = { it: 'it-IT', en: 'en-GB', fr: 'fr-FR', de: 'de-DE' };
function dayLabel(k) { return (DAY_LABELS[siteLang] || DAY_LABELS.it)[k]; }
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
      return { open: false, opens: o, opensDay: d === 0 ? null : dayLabel(DAY_KEYS[date.getDay()]) };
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
    return '<tr class="' + (k === todayKey ? 'today' : '') + '"><td>' + dayLabel(k) + '</td><td>' + tr(v) + '</td></tr>';
  }).join('');
}
function renderOpenBadge() {
  const badge = $('#openBadge'), txt = $('#openBadgeText');
  if (!badge || !txt || !CONFIG) return;
  const st = isOpenAt(new Date());
  if (!st) { txt.textContent = tr('Orari indicativi'); return; }
  if (st.open) {
    badge.classList.remove('closed');
    txt.textContent = tr('Aperto ora') + ' · ' + tr('chiude alle') + ' ' + st.closes.replace(' (+1g)', '');
  } else {
    badge.classList.add('closed');
    txt.textContent = tr('Chiuso ora') + (st.opens ? ' · ' + tr('apre') + ' ' + (st.opensDay ? st.opensDay + ' ' : '') + tr('alle') + ' ' + st.opens : '');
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
  el.textContent = tr('Prossima serata rustica:') + ' ' + d.toLocaleDateString(LANG_LOCALE[siteLang] || 'it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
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
  const dUnit = days === 1 ? tr('giorno') : tr('giorni');
  const hUnit = hours === 1 ? tr('ora') : tr('ore');
  el.innerHTML = days + '<small> ' + dUnit + ' </small>' + pad(hours) + '<small> ' + hUnit + ' </small>' + pad(mins) + '<small> ' + tr('min') + ' </small>' + pad(secs) + '<small> ' + tr('sec') + '</small>';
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
        (qty ? '<button type="button" class="qty-btn" data-dec="' + escapeAttr(key) + '" aria-label="' + tr('Rimuovi uno') + '">−</button><span class="qty">' + qty + '</span><button type="button" class="qty-btn" data-inc="' + escapeAttr(key) + '" aria-label="' + tr('Aggiungi uno') + '">+</button>' : '') +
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
  const totalRow = $('#cartTotalRow'); if (totalRow) totalRow.hidden = n === 0;
  const next = $('#toStep2'); if (next) next.hidden = n === 0;
  const body = $('#cartBody'); if (!body) return;
  const entries = Object.entries(cart);
  if (!entries.length) {
    body.innerHTML = '<p style="font-size:18px;font-weight:800">' + tr('Il carrello è vuoto.') + '</p><p class="muted">' + tr('Sfoglia il menu e aggiungi i piatti che ti piacciono.') + '</p><p><button type="button" class="btn" data-goto-menu>' + tr('Vai al menu ↓') + '</button></p>';
    if (orderStep !== 1) showStep(1);
    return;
  }
  body.innerHTML = entries.map(([key, it]) =>
    '<div class="cart-item"><div class="cart-item-top"><div><strong>' + escapeHtml(it.name) + '</strong><br><span class="muted">' + eur(it.price) + ' ' + tr('cad.') + '</span></div>' +
    '<span class="cart-line-price">' + eur(it.price * it.qty) + '</span></div>' +
    '<div class="cart-controls"><button type="button" class="qty-btn" data-cdec="' + escapeAttr(key) + '" aria-label="' + tr('Rimuovi uno') + '">−</button><span class="qty">' + it.qty + '</span><button type="button" class="qty-btn" data-cinc="' + escapeAttr(key) + '" aria-label="' + tr('Aggiungi uno') + '">+</button>' +
    '<span class="cart-item-sub">' + it.qty + ' × ' + eur(it.price) + ' = ' + eur(it.price * it.qty) + '</span>' +
    '<button type="button" class="remove-btn" data-cremove="' + escapeAttr(key) + '" aria-label="' + tr('Rimuovi dal carrello') + '">' + tr('✕ Rimuovi') + '</button></div></div>'
  ).join('');
  $$('[data-cinc]', body).forEach(b => b.addEventListener('click', () => changeQty(b.dataset.cinc, 1)));
  $$('[data-cdec]', body).forEach(b => b.addEventListener('click', () => changeQty(b.dataset.cdec, -1)));
  $$('[data-cremove]', body).forEach(b => b.addEventListener('click', () => removeItem(b.dataset.cremove)));
}
function removeItem(key) {
  if (!cart[key]) return;
  const name = cart[key].name;
  delete cart[key];
  saveCart(); renderMenu();
  toast(name + ' ' + tr('rimosso'));
}
function openCart() { $('#cartDrawer').classList.add('open'); $('#overlay').classList.add('open'); buildTimeSlots(); showStep(1); }
function closeCart() { $('#cartDrawer').classList.remove('open'); $('#overlay').classList.remove('open'); }
let toastTimer = null;
function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = '✓ ' + msg;
  t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}
let orderStep = 1;
function showStep(n) {
  orderStep = n;
  [1, 2, 3].forEach(i => { const el = $('#step' + i); if (el) el.hidden = i !== n; });
  const sent = $('#stepSent'); if (sent) sent.hidden = true;
  $$('#orderSteps li').forEach(li => {
    const s = Number(li.dataset.step);
    li.classList.toggle('active', s === n);
    li.classList.toggle('done', s < n);
  });
  if (n === 2) buildTimeSlots();
  if (n === 3) renderPreview();
}
function showSent() {
  [1, 2, 3].forEach(i => { const el = $('#step' + i); if (el) el.hidden = true; });
  const sent = $('#stepSent'); if (sent) sent.hidden = false;
  $$('#orderSteps li').forEach(li => { li.classList.remove('active'); li.classList.add('done'); });
}
function buildOrderText() {
  const entries = Object.entries(cart);
  const lines = entries.map(([, it]) => '• ' + it.qty + ' × ' + it.name + ' — ' + eur(it.price * it.qty));
  const name = ($('#orderName').value || '').trim();
  const timeSel = $('#orderTime');
  let timeVal = timeSel ? (timeSel.value || 'Il prima possibile') : 'Il prima possibile';
  if (timeVal === 'Il prima possibile') timeVal = tr('Il prima possibile');
  return [tr('Ciao Belvedere Café! Vorrei ordinare:'), '', ...lines, '',
    tr('Totale:') + ' ' + eur(cartTotal()),
    tr('Nome:') + ' ' + name,
    tr('Modalità:') + ' ' + tr($('#orderMode').value),
    tr('Ora desiderata:') + ' ' + timeVal,
    tr('Dettagli:') + ' ' + (($('#orderNotes').value || '').trim() || '—')].join('\n');
}
function renderPreview() {
  const prev = $('#orderPreview'); if (!prev) return;
  prev.textContent = buildOrderText();
}
function validateName() {
  const nameInput = $('#orderName');
  const name = (nameInput.value || '').trim();
  const err = $('#nameError');
  if (!name) {
    nameInput.classList.add('invalid');
    if (err) err.hidden = false;
    nameInput.focus();
    return false;
  }
  nameInput.classList.remove('invalid');
  if (err) err.hidden = true;
  return true;
}
function sendOrder() {
  const entries = Object.entries(cart);
  if (!entries.length) { toast(tr('Il carrello è vuoto')); showStep(1); return; }
  if (!validateName()) return;
  window.open(waLink(CONFIG.venue.whatsapp, buildOrderText()), '_blank', 'noopener');
  showSent();
}
function clearCartAfterSend() {
  cart = {};
  saveCart(); renderMenu();
  showStep(1); closeCart();
  toast(tr('Grazie! Ordine inviato'));
}
function slotLabel(d, withDay) {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return withDay ? dayLabel(DAY_KEYS[d.getDay()]) + ' ' + hh + ':' + mm : hh + ':' + mm;
}
function buildTimeSlots() {
  const sel = $('#orderTime'); if (!sel || !CONFIG) return;
  const note = $('#closedNote');
  const now = new Date();
  const week = CONFIG.hours.week;
  const st = isOpenAt(now);
  const isOpen = !!(st && st.open);
  let winOpen = null, winClose = null, withDay = false;
  for (let d = 0; d < 8 && !winOpen; d++) {
    const date = new Date(now); date.setDate(date.getDate() + d);
    const iv = week[DAY_KEYS[date.getDay()]];
    if (!iv) continue;
    for (const [o, c] of iv) {
      const [oh, om] = o.split(':').map(Number);
      const [ch, cm] = c.split(':').map(Number);
      const open = new Date(date); open.setHours(oh, om, 0, 0);
      const close = new Date(date); close.setHours(ch, cm, 0, 0);
      if (close <= open) close.setDate(close.getDate() + 1);
      if (close > now) { winOpen = open; winClose = close; withDay = d > 0; break; }
    }
  }
  if (note) note.hidden = isOpen;
  sel.innerHTML = '';
  if (!winOpen) {
    sel.innerHTML = '<option value="Il prima possibile">' + tr('Il prima possibile') + '</option>';
    return;
  }
  const opts = [];
  if (isOpen) opts.push({ value: 'Il prima possibile', label: tr('Il prima possibile'), disabled: false });
  const t = new Date(winOpen);
  while (t < winClose) {
    const past = t <= now;
    opts.push({ value: slotLabel(t, withDay), label: slotLabel(t, withDay), disabled: past });
    t.setMinutes(t.getMinutes() + 30);
  }
  sel.innerHTML = opts.map(o => '<option value="' + o.value + '"' + (o.disabled ? ' disabled' : '') + '>' + o.label + '</option>').join('');
  const firstEnabled = opts.find(o => !o.disabled);
  if (firstEnabled) sel.value = isOpen ? 'Il prima possibile' : firstEnabled.value;
}

const origTexts = new WeakMap();
const SKIP_I18N = '#menuContent,#filters,#hoursTable,#cartBody,#cartTotalRow,#orderPreview,#countdown,#nextThursday,#openBadgeText,#toast,#cartCount,#cartCountMobile,#siteLanguage';
function translateTextNode(node) {
  const parent = node.parentElement;
  if (!parent) return;
  if (parent.closest('script,style')) return;
  if (parent.closest(SKIP_I18N)) return;
  const raw = node.nodeValue;
  if (!raw || !raw.trim()) return;
  if (!origTexts.has(node)) origTexts.set(node, raw);
  const orig = origTexts.get(node);
  const key = orig.trim();
  const t = tr(key);
  const lead = orig.slice(0, orig.length - orig.trimStart().length);
  const trail = orig.slice(orig.trimEnd().length);
  const next = lead + t + trail;
  if (node.nodeValue === next) return;
  node.nodeValue = next;
}
function translateAttr(el, attr) {
  const dk = 'data-orig-' + attr;
  if (!el.hasAttribute(dk)) el.setAttribute(dk, el.getAttribute(attr));
  const orig = el.getAttribute(dk);
  const t = tr(orig);
  if (t !== orig) el.setAttribute(attr, t);
}
function applyLanguage(lang) {
  if (!['it', 'en', 'fr', 'de'].includes(lang)) lang = 'it';
  siteLang = lang; document.documentElement.lang = lang;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(translateTextNode);
  $$('[placeholder]').forEach(el => translateAttr(el, 'placeholder'));
  $$('[aria-label]').forEach(el => translateAttr(el, 'aria-label'));
  $$('img[alt]').forEach(el => translateAttr(el, 'alt'));
  $$('iframe[title]').forEach(el => translateAttr(el, 'title'));
  const md = document.querySelector('meta[name="description"]');
  if (md) { if (!md.dataset.orig) md.dataset.orig = md.getAttribute('content'); md.setAttribute('content', tr(md.dataset.orig)); }
  const ogd = document.querySelector('meta[property="og:description"]');
  if (ogd) { if (!ogd.dataset.orig) ogd.dataset.orig = ogd.getAttribute('content'); ogd.setAttribute('content', tr(ogd.dataset.orig)); }
  const search = $('#search');
  if (search) search.placeholder = tr('🔎 Cerca burger, gin, cocktail...');
  renderFilters(); renderMenu(); renderHours(); renderNextThursday(); renderCountdown(); renderOpenBadge(); updateCartUI();
  if (orderStep === 3) renderPreview();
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
  try { await navigator.clipboard.writeText(SITE_URL); toast(tr('Link copiato')); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = SITE_URL; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(tr('Link copiato')); } catch (e2) { toast(SITE_URL); }
    ta.remove();
  }
}
async function shareSite() {
  const data = { title: 'Belvedere Café — Grotte', text: tr('Vieni affamato, esci felice. Burger, cocktail, gin e feste private a Grotte.'), url: SITE_URL };
  if (navigator.share) { try { await navigator.share(data); } catch (e) {} }
  else { copySiteLink(); }
}

async function init() {
  try { const sv = localStorage.getItem('belvedere-language'); if (sv && ['it', 'en', 'fr', 'de'].includes(sv)) siteLang = sv; } catch (e) {}
  applyImages();
  try {
    const [cfgRes, menuRes] = await Promise.all([fetch('data/config.json'), fetch('data/menu.json')]);
    CONFIG = await cfgRes.json();
    MENU = await menuRes.json();
  } catch (e) {
    $('#menuContent').innerHTML = '<p class="noresult">' + tr('Il menu non si è caricato. Ricarica la pagina o contatta il locale al +39 329 081 0027.') + '</p>';
    return;
  }
  renderHours(); renderOpenBadge(); renderNextThursday(); renderCountdown();
  renderFilters(); renderMenu(); updateCartUI();
  $('#year').textContent = new Date().getFullYear();
  const search = $('#search'); if (search) search.addEventListener('input', renderMenu);
  document.addEventListener('click', e => {
    const goMenu = e.target.closest('[data-goto-menu]');
    if (goMenu) { closeCart(); const m = document.querySelector('#menu'); if (m) m.scrollIntoView({ behavior: 'smooth' }); return; }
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
  $('#toStep2').addEventListener('click', () => { if (!cartCount()) { toast(tr('Il carrello è vuoto')); return; } showStep(2); });
  $('#toStep3').addEventListener('click', () => { if (validateName()) showStep(3); });
  $('#backToStep1').addEventListener('click', () => showStep(1));
  $('#backToStep2').addEventListener('click', () => showStep(2));
  $('#confirmSent').addEventListener('click', clearCartAfterSend);
  $('#keepCart').addEventListener('click', () => showStep(1));
  $('#orderName').addEventListener('input', e => { e.target.classList.remove('invalid'); const err = $('#nameError'); if (err) err.hidden = true; });
  const copy1 = $('#copyLink'); if (copy1) copy1.addEventListener('click', copySiteLink);
  const copy2 = $('#copyLink2'); if (copy2) copy2.addEventListener('click', copySiteLink);
  const shareBtn = $('#shareBtn'); if (shareBtn) shareBtn.addEventListener('click', shareSite);
  $('#bookingForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const text = [tr('Ciao Belvedere Café! Vorrei prenotare un tavolo.'), '',
      tr('Nome:') + ' ' + (f.get('nome') || ''), tr('Data:') + ' ' + (f.get('data') || tr('Da definire')),
      tr('Ora:') + ' ' + (f.get('ora') || ''), tr('Persone:') + ' ' + (f.get('persone') || ''),
      tr('Telefono:') + ' ' + (f.get('telefono') || '—'), tr('Dettagli:') + ' ' + (f.get('dettagli') || '—')].join('\n');
    window.open(waLink(CONFIG.venue.whatsapp, text), '_blank', 'noopener');
  });
  $('#eventForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const text = [tr('Ciao Belvedere Café! Vorrei informazioni per organizzare un evento.'), '',
      tr('Nome:') + ' ' + (f.get('nome') || ''), tr('Tipo:') + ' ' + tr(f.get('tipo') || ''),
      tr('Data:') + ' ' + (f.get('data') || tr('Da definire')), tr('Invitati:') + ' ' + (f.get('ospiti') || tr('Da definire')),
      tr('Dettagli:') + ' ' + (f.get('dettagli') || tr('Nessun dettaglio aggiuntivo'))].join('\n');
    window.open(waLink(CONFIG.venue.whatsapp, text), '_blank', 'noopener');
  });
  const creator = $('#creatorContactForm');
  if (creator) creator.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const text = [tr('Ciao Peppe! Vorrei informazioni per la realizzazione di un sito web.'), '',
      tr('Nome:') + ' ' + (f.get('nome') || ''), tr('Attività:') + ' ' + (f.get('attivita') || tr('Non indicata')),
      tr('Richiesta:') + ' ' + tr(f.get('richiesta') || ''), tr('Dettagli:') + ' ' + (f.get('messaggio') || tr('Nessun dettaglio aggiuntivo'))].join('\n');
    window.open(waLink(CONFIG.creator.whatsapp, text), '_blank', 'noopener');
  });
  let saved = siteLang;
  $('#siteLanguage').addEventListener('change', e => applyLanguage(e.target.value));
  applyLanguage(saved);
  setInterval(renderOpenBadge, 60000);
  setInterval(renderCountdown, 1000);
}
document.addEventListener('DOMContentLoaded', init);
