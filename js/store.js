/* =========================================================
   Leafora – data layer (front-end demo, saved in localStorage)
   NOTE: accounts/passwords here are NOT secure. For a real shop
   move users, orders and payments to a server.
   ========================================================= */
(function () {
  'use strict';
  var L = window.LF = {};
  var DB_KEY = 'leafora_db_v3', ST_KEY = 'leafora_state_v3';

  /* ---------- constants ---------- */
  L.VARIANTS = [{ k: 'Single', m: 1, u: 1 }, { k: 'Pack of 2', m: 1.9, u: 2 }, { k: 'Pack of 5', m: 4.5, u: 5 }];
  L.STEPS = ['Confirmed', 'Packed', 'Out for delivery', 'Delivered'];
  L.SLOTS = ['Morning 8–11 AM', 'Afternoon 12–3 PM', 'Evening 5–8 PM'];
  L.VAT = 0.05; L.DEF_SHIP = 3.99; L.DEF_FREE = 30; L.MAX_QTY = 20;
  L.CATS = ['vegetables', 'fruits', 'meat', 'fish', 'drinks', 'spices', 'nuts', 'dairy', 'packaged'];
  L.DESC = {
    vegetables: 'Grown without synthetic pesticides and picked at peak ripeness. Rinse and enjoy raw, steamed or roasted.',
    fruits: 'Naturally sweet and spray-free, harvested in season from partner orchards.',
    meat: 'Ethically raised, hormone-free and chilled from farm to your door.',
    fish: 'Responsibly caught and delivered on ice the same day.',
    drinks: 'Cold-pressed with no added sugar or preservatives. Shake well and serve chilled.',
    spices: 'Sun-dried and stone-ground in small batches to keep every bit of aroma.',
    nuts: 'Fresh, lightly roasted and packed in resealable pouches to stay crunchy.',
    dairy: 'From pasture-fed animals, delivered chilled. Keep refrigerated.',
    packaged: 'Minimally processed pantry staples with no artificial additives.'
  };

  /* ---------- tiny helpers ---------- */
  L.r2 = function (n) { return Math.round(n * 100) / 100; };
  L.money = function (n) { return '$' + L.r2(n).toFixed(2); };
  L.esc = function (t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  L.uid = function (p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  L.hash = function (str) {                       // cyrb53 – demo only, not secure
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57, ch;
    for (var i = 0; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };
  L.pw = function (email, pw) { return L.hash('leafora|' + String(email).toLowerCase() + '|' + pw); };
  L.toast = function (msg, kind) {
    var $t = $('#appToast');
    $t.removeClass('text-bg-success text-bg-danger text-bg-dark').addClass(kind || 'text-bg-success');
    $('#toastMsg').text(msg);
    bootstrap.Toast.getOrCreateInstance($t[0], { delay: 2600 }).show();
  };
  L.fmtDate = function (iso) {
    return new Date(iso).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  };

  /* ---------- seed data ---------- */
  // id, name, cat, emoji, price, old, best, stock
  var P = [
    [1, 'Farm fresh organic fruites 250g', 'vegetables', '🍅', 7.99, 9.99, 1, 40], [2, 'Farmfresh organic meat 1 kg', 'meat', '🥩', 11.00, 13.50, 1, 25],
    [3, 'Farm fresh organic home 500g', 'vegetables', '🍅', 10.00, 12.00, 1, 30], [4, 'Full fresh organic orange 500g', 'fruits', '🍊', 8.50, 10.00, 1, 35],
    [5, 'Fresh organic strawberry 250g', 'fruits', '🍓', 6.49, 7.99, 1, 18], [6, 'Organic carrots bunch 500g', 'vegetables', '🥕', 3.20, 4.00, 1, 60],
    [7, 'Fresh organic garlic 250g', 'vegetables', '🧄', 7.99, 9.50, 1, 22], [8, 'Farm fresh juice orange 1L', 'drinks', '🧃', 5.99, 7.20, 1, 45],
    [9, 'Organic mixed berries 300g', 'fruits', '🫐', 9.25, 11.00, 0, 0], [10, 'Farm fresh free-range chicken', 'meat', '🍗', 12.75, 15.00, 0, 14],
    [11, 'Fresh avocado pack of 3', 'fruits', '🥑', 6.80, 8.00, 0, 26], [12, 'Cold pressed green juice 500ml', 'drinks', '🥤', 4.99, 6.00, 0, 33],
    [13, 'Organic broccoli crown 400g', 'vegetables', '🥦', 3.99, 4.80, 0, 28], [14, 'Sweet organic corn 2 pcs', 'vegetables', '🌽', 2.99, 3.50, 0, 3],
    [15, 'Fresh roasted almonds 250g', 'nuts', '🥜', 8.90, 10.50, 0, 40], [16, 'Red chilli spice powder 100g', 'spices', '🌶️', 2.50, 3.00, 0, 70],
    [17, 'Organic turmeric powder 100g', 'spices', '🧂', 3.10, 3.80, 0, 55], [18, 'Raw cashew nuts 250g', 'nuts', '🌰', 9.40, 11.20, 0, 24],
    [19, 'Fresh organic whole milk 1L', 'dairy', '🥛', 2.60, 3.10, 0, 50], [20, 'Free-range organic eggs 12 pcs', 'dairy', '🥚', 4.20, 5.00, 0, 36],
    [21, 'Aged organic cheddar 200g', 'dairy', '🧀', 5.80, 7.00, 0, 4], [22, 'Wild forest honey jar 500g', 'packaged', '🍯', 9.99, 12.00, 0, 20],
    [23, 'Whole grain oats 750g', 'packaged', '🥣', 3.60, 4.30, 0, 48], [24, 'Multigrain bread loaf', 'packaged', '🍞', 2.80, 3.30, 0, 15],
    [25, 'Fresh river fish 500g', 'fish', '🐟', 9.20, 11.00, 0, 12]
  ];
  function seed() {
    var db = {
      v: 3, migrated: false,
      products: P.map(function (a) { return { id: a[0], name: a[1], cat: a[2], emoji: a[3], price: a[4], old: a[5], best: !!a[6], stock: a[7], img: '', desc: '' }; }),
      users: [
        { id: 'u_demo', name: 'Abdus Rahman', email: 'demo@leafora.com', phone: '01712345678', pass: L.pw('demo@leafora.com', 'Demo@123'), role: 'customer', photo: 'images/profile.jpg', created: new Date().toISOString(),
          addresses: [{ id: 'a1', label: 'Home', name: 'Abdus Rahman', phone: '01712345678', addr: 'House 5, Road 3, Khulna', pin: '9000' }] },
        { id: 'u_admin', name: 'Store Admin', email: 'admin@leafora.com', phone: '', pass: L.pw('admin@leafora.com', 'Admin@123'), role: 'admin', photo: '', created: new Date().toISOString(), addresses: [] }
      ],
      orders: [], reviews: {}, notes: [], notify: [],
      coupons: {
        LEAF20: { pct: 0.20, label: '20% off', min: 0, active: true },
        FRESH10: { pct: 0.10, label: '10% off (min $15)', min: 15, active: true },
        WELCOME5: { pct: 0.05, label: '5% off', min: 0, active: true }
      },
      zones: [
        { id: 'z1', name: 'City Centre', pins: ['9000', '7000', '1100'], fee: 2.99, freeOver: 30, eta: 0 },
        { id: 'z2', name: 'Suburbs', pins: ['9100', '9200', '7001', '4000'], fee: 4.99, freeOver: 50, eta: 1 },
        { id: 'z3', name: 'Outer areas', pins: ['9300', '9400', '5600'], fee: 6.99, freeOver: 80, eta: 2 }
      ]
    };
    return db;
  }

  /* ---------- load / save ---------- */
  L.prod = function (id) { return L.db.products.filter(function (p) { return p.id === +id; })[0]; };
  function normalizeOrder(o) {
    if (!o || !o.no) { return null; }
    if (!o.lines) {
      o.lines = (o.items || []).map(function (c) { var p = L.prod(c.id); return p ? { pid: p.id, name: p.name, emoji: p.emoji, v: 0, vname: 'Single', price: p.price, qty: c.qty } : null; }).filter(Boolean);
    }
    var sub = o.lines.reduce(function (s, l) { return s + l.price * l.qty; }, 0);
    if (o.sub == null) { o.sub = L.r2(sub); }
    if (o.total == null) { o.total = L.r2(sub); }
    o.disc = o.disc || 0; o.ship = o.ship || 0;
    o.adj = L.r2(o.total - (o.sub - o.disc + o.ship));
    o.total = parseFloat(o.total) || 0; o.sub = parseFloat(o.sub) || 0;
    if (isNaN(new Date(o.at).getTime())) { o.at = new Date().toISOString(); }
    o.status = o.status || 'Confirmed';
    o.history = o.history || [{ s: 'Confirmed', at: o.at }];
    o.pay = o.pay || 'Cash on delivery'; o.payStatus = o.payStatus || 'Pending';
    return o;
  }
  L.save = function () {
    try { localStorage.setItem(DB_KEY, JSON.stringify(L.db)); return true; }
    catch (e) { L.toast('Storage is full – could not save', 'text-bg-danger'); return false; }
  };
  L.saveState = function () { try { localStorage.setItem(ST_KEY, JSON.stringify(L.state)); } catch (e) { /* ignore */ } };

  try { L.db = JSON.parse(localStorage.getItem(DB_KEY)); } catch (e) { L.db = null; }
  if (!L.db || !Array.isArray(L.db.products)) { L.db = seed(); }
  // repair databases saved by older/partial versions so no screen crashes on missing fields
  (function (fresh) {
    ['users', 'orders', 'notes', 'notify', 'zones'].forEach(function (k) { if (!Array.isArray(L.db[k])) { L.db[k] = fresh[k].slice(); } });
    if (!L.db.reviews || typeof L.db.reviews !== 'object' || Array.isArray(L.db.reviews)) { L.db.reviews = {}; }
    if (!L.db.coupons || typeof L.db.coupons !== 'object' || Array.isArray(L.db.coupons)) { L.db.coupons = fresh.coupons; }
    if (!L.db.users.some(function (u) { return u.role === 'admin'; })) { L.db.users.push(fresh.users[1]); }
    L.db.products = L.db.products.filter(function (p) { return p && p.id != null; }).map(function (p) {
      p.name = p.name || 'Unnamed product'; p.cat = p.cat || 'packaged'; p.emoji = p.emoji || '🛒';
      p.price = parseFloat(p.price) || 0; p.old = parseFloat(p.old) || p.price; p.stock = Math.max(0, parseInt(p.stock, 10) || 0);
      p.img = p.img || ''; p.desc = p.desc || ''; p.best = !!p.best; return p;
    });
    L.db.users.forEach(function (u) { u.addresses = u.addresses || []; u.created = u.created || new Date().toISOString(); u.phone = u.phone || ''; });
  })(seed());
  try { L.state = JSON.parse(localStorage.getItem(ST_KEY)); } catch (e) { L.state = null; }
  L.state = $.extend({ cart: [], wish: [], coupon: null, pin: '', zoneId: '', recent: [], compare: [], uid: '' }, L.state || {});

  // migrate orders + cart saved by earlier versions
  if (!L.db.migrated) {
    try {
      var old = JSON.parse(localStorage.getItem('leafora_orders')) || [];
      old.forEach(function (o) { if (!L.db.orders.some(function (x) { return x.no === o.no; })) { L.db.orders.push(o); } });
      var v2 = JSON.parse(localStorage.getItem('leafora_shop_v2'));
      if (v2) {
        L.state.cart = (v2.cart || []).map(function (c) { return { id: c.id, qty: c.qty, v: 0 }; });
        L.state.wish = v2.wish || []; L.state.coupon = v2.coupon || null;
      }
    } catch (e) { /* ignore */ }
    L.db.migrated = true;
  }
  L.db.orders = L.db.orders.map(normalizeOrder).filter(Boolean);
  L.save(); L.saveState();

  /* ---------- products ---------- */
  L.unit = function (p, v) { return L.r2(p.price * (L.VARIANTS[v || 0] || L.VARIANTS[0]).m); };
  L.off = function (p) { return p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0; };
  L.desc = function (p) { return p.desc || L.DESC[p.cat] || ''; };
  L.rating = function (p) {
    var bc = 10 + (p.id * 13) % 90, base = 4 + ((p.id * 7) % 10) / 10, rv = L.db.reviews[p.id] || [], s = base * bc;
    rv.forEach(function (r) { s += r.rating; });
    return { avg: s / (bc + rv.length), count: bc + rv.length, own: rv.length };
  };
  L.stars = function (avg) {
    var h = '';
    for (var i = 1; i <= 5; i++) { h += '<i class="bi ' + (avg >= i - 0.25 ? 'bi-star-fill' : avg >= i - 0.75 ? 'bi-star-half' : 'bi-star') + '"></i>'; }
    return h;
  };
  L.visual = function (p) { return p.img ? '<img src="' + L.esc(p.img) + '" alt="' + L.esc(p.name) + '" loading="lazy">' : p.emoji; };
  L.inCart = function (pid) {
    return L.state.cart.reduce(function (s, c) { return c.id === pid ? s + c.qty * L.VARIANTS[c.v || 0].u : s; }, 0);
  };
  L.available = function (pid) { var p = L.prod(pid); return p ? Math.max(0, p.stock - L.inCart(pid)) : 0; };

  /* ---------- delivery zones ---------- */
  L.zoneFor = function (pin) {
    pin = String(pin || '').replace(/\s/g, '');
    if (pin.length < 4) { return null; }
    return L.db.zones.filter(function (z) { return z.pins.some(function (x) { return x && pin.indexOf(x) === 0; }); })[0] || null;
  };
  L.zone = function () { return L.db.zones.filter(function (z) { return z.id === L.state.zoneId; })[0] || null; };
  L.setPin = function (pin) {
    var z = L.zoneFor(pin);
    L.state.pin = String(pin || ''); L.state.zoneId = z ? z.id : ''; L.saveState();
    return z;
  };
  L.etaDate = function (zone, offset) {
    var d = new Date(); d.setDate(d.getDate() + ((zone ? zone.eta : 1) + (offset || 0)));
    return d;
  };
  L.dayLabel = function (d) { return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };

  /* ---------- totals ---------- */
  L.totals = function (cart, code, zone) {
    var count = 0, sub = 0;
    (cart || L.state.cart).forEach(function (c) { var p = L.prod(c.id); if (p) { count += c.qty; sub += c.qty * L.unit(p, c.v); } });
    sub = L.r2(sub);
    code = code === undefined ? L.state.coupon : code;
    zone = zone === undefined ? L.zone() : zone;
    var cp = code && L.db.coupons[code] && L.db.coupons[code].active ? L.db.coupons[code] : null, below = false;
    if (cp && sub < (cp.min || 0)) { cp = null; below = true; }
    var disc = cp ? L.r2(sub * cp.pct) : 0, after = L.r2(sub - disc);
    var fee = zone ? zone.fee : L.DEF_SHIP, free = zone ? zone.freeOver : L.DEF_FREE;
    var ship = (count === 0 || after >= free) ? 0 : fee;
    return { count: count, sub: sub, disc: disc, after: after, ship: ship, free: free, total: L.r2(after + ship), coupon: cp ? code : null, couponBelowMin: below };
  };

  /* ---------- accounts ---------- */
  L.user = function () { return L.state.uid ? (L.db.users.filter(function (u) { return u.id === L.state.uid; })[0] || null) : null; };
  L.isAdmin = function () { var u = L.user(); return !!u && u.role === 'admin'; };
  L.login = function (email, pw) {
    email = $.trim(email).toLowerCase();
    var u = L.db.users.filter(function (x) { return x.email === email && x.pass === L.pw(email, pw); })[0];
    if (!u) { return null; }
    L.state.uid = u.id; L.saveState(); return u;
  };
  L.signup = function (f) {
    var email = $.trim(f.email).toLowerCase();
    if (L.db.users.some(function (x) { return x.email === email; })) { return { error: 'An account with this email already exists.' }; }
    var u = { id: L.uid('u_'), name: $.trim(f.name), email: email, phone: $.trim(f.phone), pass: L.pw(email, f.password), role: 'customer', photo: '', created: new Date().toISOString(), addresses: [] };
    L.db.users.push(u); L.save(); L.state.uid = u.id; L.saveState();
    return { user: u };
  };
  L.logout = function () { L.state.uid = ''; L.saveState(); };

  /* ---------- orders ---------- */
  L.findOrder = function (no) {
    no = $.trim(no).toUpperCase();
    return L.db.orders.filter(function (o) { return o.no.toUpperCase() === no; })[0];
  };
  L.myOrders = function () {
    var u = L.user(); if (!u) { return []; }
    return L.db.orders.filter(function (o) { return o.uid === u.id || (!o.uid && o.email && o.email.toLowerCase() === u.email); }).slice().reverse();
  };
  L.notify = function (to, msg, silent) {
    L.db.notes.unshift({ id: L.uid('n'), to: to, msg: msg, at: new Date().toISOString() });
    L.db.notes = L.db.notes.slice(0, 100); L.save();
    if (!silent) { L.toast('📧 ' + msg + ' (simulated email/SMS)', 'text-bg-dark'); }
  };
  L.setStatus = function (o, s, silent) {
    if (o.status === s) { return; }
    o.status = s; o.history.push({ s: s, at: new Date().toISOString() });
    if (s === 'Delivered' && o.pay !== 'Card' && o.pay !== 'UPI') { o.payStatus = 'Paid'; }
    L.save();
    L.notify(o.uid || o.email, 'Order ' + o.no + ' is now ' + s, silent);
  };
  L.canCancel = function (o) { return o.status === 'Confirmed' || o.status === 'Packed'; };
  L.cancelOrder = function (o) {
    if (!L.canCancel(o)) { return false; }
    o.lines.forEach(function (l) { var p = L.prod(l.pid); if (p) { p.stock += l.qty * L.VARIANTS[l.v || 0].u; } });
    if (o.payStatus === 'Paid') { o.payStatus = 'Refund pending'; }
    L.setStatus(o, 'Cancelled'); return true;
  };
  L.createOrder = function (d) {      // d: customer/delivery/payment fields
    var t = L.totals(L.state.cart, L.state.coupon, d.zone);
    var lines = L.state.cart.map(function (c) {
      var p = L.prod(c.id), v = L.VARIANTS[c.v || 0];
      return { pid: p.id, name: p.name, emoji: p.emoji, img: p.img, v: c.v || 0, vname: v.k, price: L.unit(p, c.v), qty: c.qty };
    });
    var o = {
      no: 'LF-' + Date.now().toString(36).toUpperCase().slice(-6), uid: L.state.uid || '', at: new Date().toISOString(),
      name: d.name, phone: d.phone, email: d.email, addr: d.addr, pin: d.pin, zoneName: d.zone.name, delDate: d.delDate, slot: d.slot,
      pay: d.pay, payStatus: d.payStatus, payRef: d.payRef || '', coupon: t.coupon, lines: lines,
      sub: t.sub, disc: t.disc, ship: t.ship, total: t.total, status: 'Confirmed', history: [{ s: 'Confirmed', at: new Date().toISOString() }]
    };
    lines.forEach(function (l) { var p = L.prod(l.pid); p.stock = Math.max(0, p.stock - l.qty * L.VARIANTS[l.v].u); });
    L.db.orders.push(normalizeOrder(o));
    L.save();
    L.notify(o.uid || o.email, 'Order ' + o.no + ' confirmed – total ' + L.money(o.total), true);
    return o;
  };
})();
