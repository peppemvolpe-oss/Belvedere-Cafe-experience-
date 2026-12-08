/* Belvedere Café — una vista alla volta, menu impaginato, carrello e prenotazione su WhatsApp. */
(function () {
  "use strict";
  var PAGE_SIZE = 12;
  var WA_VENUE = "393290810027";
  var WA_PEPPE = "393487817925";

  var lang = "it";
  try { lang = localStorage.getItem("belvedere-language") || "it"; } catch (e) {}
  if (LANGS.indexOf(lang) < 0) lang = "it";
  var langIdx = { en: 0, fr: 1, de: 2 };

  var menuData = [];
  var config = null;
  var cart = {}; /* chiave: categoria + " | " + nome -> {name, price, qty} */
  var currentCategory = null;
  var shown = PAGE_SIZE;
  var query = "";

  function t(key) {
    if (lang === "it") return key;
    var entry = TRANSLATIONS[key];
    return entry ? entry[langIdx[lang]] : key;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function priceNum(p) { return parseFloat(String(p).replace(",", ".")) || 0; }
  function fmt(n) { return "€ " + n.toFixed(2).replace(".", ","); }
  function saveLang() { try { localStorage.setItem("belvedere-language", lang); } catch (e) {} }

  /* ---------- Viste ---------- */
  function showView(name) {
    document.body.dataset.view = name;
    $all(".view").forEach(function (v) { v.classList.toggle("active", v.id === "view-" + name); });
    $all("nav.main button").forEach(function (b) {
      if (b.dataset.view === name) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
    if (name === "menu") renderMenu();
  }

  /* ---------- Lingua ---------- */
  function applyLang() {
    document.documentElement.lang = lang;
    $all("[data-i18n]").forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    $all("[data-i18n-ph]").forEach(function (el) { el.setAttribute("placeholder", t(el.dataset.i18nPh)); });
    $all(".langs button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.lang === lang ? "true" : "false"); });
    updateInaugurationBanner();
    renderToday();
    renderMenu();
    renderGalleryCaptions();
    renderCart();
  }

  /* ---------- Oggi / orari ---------- */
  var DAY_KEYS = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];
  /* Apertura speciale: martedì 8 dicembre 2026 sera il locale è aperto
     per l'inaugurazione del forno Cuppone, anche se il martedì di solito
     chiude alle 13:00. Nessun orario di chiusura preciso: fino a tardi,
     fino alla fine dell'inaugurazione. */
  function isInaugurationNight(now) {
    return now.getFullYear() === 2026 && now.getMonth() === 11 && now.getDate() === 8 &&
      now.getHours() >= 17;
  }
  function updateInaugurationBanner(now) {
    var d = now || new Date();
    var show = d.getFullYear() === 2026 && d.getMonth() === 11 && d.getDate() === 8;
    $all(".inauguration-banner").forEach(function (el) { el.hidden = !show; });
  }
  function renderToday() {
    var el = $("#today-line");
    if (!el || !config) return;
    var now = new Date();
    var key = DAY_KEYS[now.getDay()];
    var special = isInaugurationNight(now);
    var label = special ? t("Aperto stasera per l'inaugurazione")
      : (config.hours && config.hours.display ? config.hours.display[key] : "");
    var open = special ? true : isOpenNow(now, key);
    el.innerHTML = '<span class="dot' + (open ? "" : " closed") + '"></span>' +
      esc(t("Oggi")) + " · " + esc(label || t("Chiuso")) + " — " + esc(open ? t("Aperto ora") : t("Chiuso ora"));
    updateInaugurationBanner(now);
    var rows = $all("#hours-table tr");
    rows.forEach(function (tr) { tr.classList.toggle("today-row", tr.dataset.day === key); });
  }
  function isOpenNow(now, key) {
    if (!config || !config.hours || !config.hours.week) return false;
    var mins = now.getHours() * 60 + now.getMinutes();
    function inRanges(dayKey, m) {
      var ranges = config.hours.week[dayKey];
      if (!ranges) return false;
      return ranges.some(function (r) {
        var a = toMin(r[0]), b = toMin(r[1]);
        if (b <= a) return m >= a || m < b; /* chiude dopo mezzanotte */
        return m >= a && m < b;
      });
    }
    if (inRanges(key, mins)) return true;
    var prev = DAY_KEYS[(now.getDay() + 6) % 7]; /* fascia dopo mezzanotte del giorno prima */
    var prevRanges = config.hours.week[prev];
    if (!prevRanges) return false;
    return prevRanges.some(function (r) {
      var a = toMin(r[0]), b = toMin(r[1]);
      return b <= a && mins < b;
    });
  }
  function toMin(hhmm) { var p = hhmm.split(":"); return (+p[0]) * 60 + (+p[1]); }

  /* ---------- Menu ---------- */
  function allDishes() {
    var out = [];
    menuData.forEach(function (cat) {
      cat.items.forEach(function (it) { out.push({ category: cat.category, name: it.name, description: it.description || "", price: it.price }); });
    });
    return out;
  }
  function filteredDishes() {
    var q = query.trim().toLowerCase();
    if (q) {
      return allDishes().filter(function (d) {
        return (d.name + " " + d.description).toLowerCase().indexOf(q) >= 0;
      });
    }
    var cat = menuData.find(function (c) { return c.category === currentCategory; }) || menuData[0];
    if (!cat) return [];
    return cat.items.map(function (it) {
      return { category: cat.category, name: it.name, description: it.description || "", price: it.price };
    });
  }
  function renderChips() {
    var box = $("#chips");
    if (!box) return;
    box.innerHTML = "";
    menuData.forEach(function (cat) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = cat.category;
      b.setAttribute("aria-pressed", (!query && cat.category === currentCategory) ? "true" : "false");
      b.addEventListener("click", function () {
        query = "";
        var s = $("#menu-search"); if (s) s.value = "";
        currentCategory = cat.category;
        shown = PAGE_SIZE;
        renderMenu();
      });
      box.appendChild(b);
    });
  }
  function renderMenu() {
    var list = $("#dish-list");
    if (!list || !menuData.length) return;
    if (!currentCategory) currentCategory = menuData[0].category;
    renderChips();
    var dishes = filteredDishes();
    var total = allDishes().length;
    var countEl = $("#menu-count");
    if (countEl) {
      countEl.textContent = query
        ? t("Risultati per") + ' "' + query.trim() + '" — ' + dishes.length + " " + t("piatti")
        : total + " " + t("piatti") + " · " + menuData.length + " " + t("categorie");
    }
    list.innerHTML = "";
    if (!dishes.length) {
      var li = document.createElement("li");
      li.className = "empty";
      li.textContent = t("Nessun piatto trovato");
      list.appendChild(li);
    }
    dishes.slice(0, shown).forEach(function (d) {
      var li = document.createElement("li");
      li.className = "dish";
      li.innerHTML =
        '<div class="dish-text"><h3>' + esc(d.name) + "</h3>" +
        (d.description ? "<p>" + esc(d.description) + "</p>" : "") + "</div>" +
        '<div class="dish-side"><span class="price">' + esc(fmt(priceNum(d.price))) + "</span>" +
        '<button type="button" class="add-btn">+ ' + esc(t("Aggiungi")) + "</button></div>";
      li.querySelector(".add-btn").addEventListener("click", function () { addToCart(d); });
      list.appendChild(li);
    });
    var more = $("#show-more");
    if (more) more.hidden = dishes.length <= shown;
  }

  /* ---------- Carrello ---------- */
  function cartCount() {
    return Object.keys(cart).reduce(function (n, k) { return n + cart[k].qty; }, 0);
  }
  function cartTotal() {
    return Object.keys(cart).reduce(function (n, k) { return n + cart[k].qty * cart[k].price; }, 0);
  }
  function addToCart(d) {
    var key = d.category + " | " + d.name;
    if (!cart[key]) cart[key] = { name: d.name, price: priceNum(d.price), qty: 0 };
    cart[key].qty += 1;
    renderCart();
    openPanel("cart");
  }
  function renderCart() {
    var badge = $("#cart-count");
    if (badge) {
      var n = cartCount();
      badge.textContent = n;
      badge.hidden = n === 0;
    }
    var list = $("#cart-list");
    if (!list) return;
    list.innerHTML = "";
    var empty = $("#cart-empty");
    if (empty) empty.hidden = cartCount() !== 0;
    Object.keys(cart).forEach(function (key) {
      var it = cart[key];
      var li = document.createElement("li");
      li.className = "cart-item";
      li.innerHTML =
        '<div class="name"><strong>' + esc(it.name) + "</strong><span>" + esc(fmt(it.price)) + "</span></div>" +
        '<div class="qty"><button type="button" data-act="dec" aria-label="−">−</button><b>' + it.qty + '</b><button type="button" data-act="inc" aria-label="+">+</button></div>' +
        "<strong>" + esc(fmt(it.price * it.qty)) + "</strong>";
      li.querySelector('[data-act="inc"]').addEventListener("click", function () { it.qty += 1; renderCart(); });
      li.querySelector('[data-act="dec"]').addEventListener("click", function () {
        it.qty -= 1;
        if (it.qty <= 0) delete cart[key];
        renderCart();
      });
      list.appendChild(li);
    });
    var totalEl = $("#cart-total");
    if (totalEl) totalEl.textContent = fmt(cartTotal());
    var sendBtn = $("#send-order");
    if (sendBtn) sendBtn.disabled = cartCount() === 0;
    var clearBtn = $("#clear-cart");
    if (clearBtn) clearBtn.hidden = cartCount() === 0;
  }
  function sendOrder() {
    var name = ($("#order-name") || {}).value || "";
    name = name.trim();
    var err = $("#order-error");
    if (!name) {
      if (err) { err.textContent = t("Scrivi il tuo nome per inviare l'ordine"); err.hidden = false; }
      return;
    }
    if (err) err.hidden = true;
    var pickup = ($("#order-pickup") || {}).value || "";
    var notes = ($("#order-notes") || {}).value || "";
    var lines = ["Nuovo ordine — Belvedere Café", "Nome: " + name, "Ritiro: " + pickup, ""];
    Object.keys(cart).forEach(function (key) {
      var it = cart[key];
      lines.push(it.qty + " × " + it.name + " — " + fmt(it.price * it.qty));
    });
    lines.push("", "Totale: " + fmt(cartTotal()));
    if (notes.trim()) lines.push("Note: " + notes.trim());
    window.open("https://wa.me/" + WA_VENUE + "?text=" + encodeURIComponent(lines.join("\n")), "_blank");
  }

  /* ---------- Prenotazione ---------- */
  function sendBooking() {
    var name = ($("#book-name") || {}).value.trim();
    var date = ($("#book-date") || {}).value;
    var time = ($("#book-time") || {}).value;
    var guests = ($("#book-guests") || {}).value;
    var notes = ($("#book-notes") || {}).value.trim();
    var err = $("#book-error");
    if (!name || !date || !time || !guests) {
      if (err) { err.textContent = t("Compila nome, data, ora e persone"); err.hidden = false; }
      return;
    }
    if (err) err.hidden = true;
    var d = new Date(date + "T00:00:00");
    var dateStr = d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear();
    var lines = ["Nuova prenotazione — Belvedere Café", "Nome: " + name, "Data: " + dateStr, "Ora: " + time, "Persone: " + guests];
    if (notes) lines.push("Note: " + notes);
    window.open("https://wa.me/" + WA_VENUE + "?text=" + encodeURIComponent(lines.join("\n")), "_blank");
  }

  /* ---------- Pannelli ---------- */
  function openPanel(which) {
    closePanels();
    $("#overlay").classList.add("open");
    $("#panel-" + which).classList.add("open");
  }
  function closePanels() {
    $("#overlay").classList.remove("open");
    $all(".panel").forEach(function (p) { p.classList.remove("open"); });
  }

  /* ---------- Gallery ---------- */
  var GALLERY = [
    ["hero", "La terrazza"], ["burger", "Burger"], ["cocktail", "Cocktail"],
    ["sala", "La sala"], ["tagliere", "Tagliere"], ["forno", "Il forno"],
    ["pizze-sala", "La sala"], ["pizze-veranda", "La veranda"]
  ];
  function renderGalleryCaptions() {
    $all("#gallery-grid figcaption").forEach(function (cap, i) {
      if (GALLERY[i]) cap.textContent = t(GALLERY[i][1]);
    });
  }
  function buildGallery() {
    var grid = $("#gallery-grid");
    if (!grid) return;
    GALLERY.forEach(function (g) {
      var fig = document.createElement("figure");
      var img = document.createElement("img");
      img.src = IMAGES[g[0]];
      img.alt = g[1];
      img.loading = "lazy";
      var cap = document.createElement("figcaption");
      cap.textContent = t(g[1]);
      fig.appendChild(img);
      fig.appendChild(cap);
      grid.appendChild(fig);
    });
  }

  /* ---------- Foto ---------- */
  function setPhotos() {
    $all("[data-img]").forEach(function (img) {
      if (IMAGES[img.dataset.img]) img.src = IMAGES[img.dataset.img];
    });
  }

  /* La copertina è alta esattamente quanto resta dello schermo: misura la testata reale. */
  function fitCover() {
    var header = document.querySelector("header");
    if (header) document.documentElement.style.setProperty("--header-h", header.offsetHeight + "px");
  }

  /* ---------- Avvio ---------- */
  function init() {
    setPhotos();
    buildGallery();
    $all("nav.main button").forEach(function (b) {
      b.addEventListener("click", function () { showView(b.dataset.view); });
    });
    $all("[data-goto]").forEach(function (b) {
      b.addEventListener("click", function () { showView(b.dataset.goto); });
    });
    $all(".langs button").forEach(function (b) {
      b.addEventListener("click", function () { lang = b.dataset.lang; saveLang(); applyLang(); fitCover(); });
    });
    $("#menu-search").addEventListener("input", function (e) {
      query = e.target.value;
      shown = PAGE_SIZE;
      renderMenu();
    });
    $("#show-more").addEventListener("click", function () { shown += PAGE_SIZE; renderMenu(); });
    $("#cart-open").addEventListener("click", function () { renderCart(); openPanel("cart"); });
    $("#overlay").addEventListener("click", closePanels);
    $all(".panel-close").forEach(function (b) { b.addEventListener("click", closePanels); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePanels(); });
    $("#clear-cart").addEventListener("click", function () { cart = {}; renderCart(); });
    $("#send-order").addEventListener("click", sendOrder);
    $("#send-booking").addEventListener("click", sendBooking);
    document.addEventListener("click", function (e) {
      var el = e.target.closest("[data-panel]");
      if (el) openPanel(el.dataset.panel);
    });

    fetch("data/menu.json").then(function (r) { return r.json(); }).then(function (data) {
      menuData = data;
      renderMenu();
    }).catch(function () {
      var list = $("#dish-list");
      if (list) list.innerHTML = '<li class="empty">Menu non disponibile.</li>';
    });
    fetch("data/config.json").then(function (r) { return r.json(); }).then(function (data) {
      config = data;
      renderToday();
    }).catch(function () { renderToday(); });

    applyLang();
    showView("home");
    fitCover();
    window.addEventListener("resize", fitCover);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
