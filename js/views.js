/* =========================================================
   MND Organic – pages & modals (hash-routed)
   #/product/ID · #/account[/orders|profile|addresses|alerts]
   #/track[/ORDERNO] · #/admin[/orders|products|coupons|zones|customers]
   Depends on store.js and main.js
   ========================================================= */
$(function () {
  'use strict';
  var state = LF.state, money = LF.money, esc = LF.esc, toast = LF.toast;
  var views = {}, verified = {}, adFilter = 'All', pendingAfterLogin = null;

  /* ---------- small helpers ---------- */
  function initials(n) { return (n || '?').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase(); }
  function avatar(u, cls) { return u.photo ? '<img class="avatar avatar-img ' + (cls || '') + '" src="' + esc(u.photo) + '" alt="' + esc(u.name) + '">' : '<span class="avatar ' + (cls || '') + '">' + esc(initials(u.name)) + '</span>'; }
  function pill(s) { var i = LF.STEPS.indexOf(s); return '<span class="status-pill ' + (s === 'Cancelled' ? 'sx' : 's' + i) + '">' + esc(s) + '</span>'; }
  function qtyUnits(o) { return o.lines.reduce(function (s, l) { return s + l.qty; }, 0); }
  function hide() { $('.offcanvas.show').each(function () { bootstrap.Offcanvas.getOrCreateInstance(this).hide(); }); }
  function download(name, text, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function resizeImage(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var s = 256, c = document.createElement('canvas'), m = Math.min(img.width, img.height); c.width = c.height = s;
        c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) * 0.25, m, m, 0, 0, s, s); cb(c.toDataURL('image/jpeg', 0.85));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function needLogin(after) { pendingAfterLogin = after || null; bootstrap.Modal.getOrCreateInstance('#authModal').show(); }

  /* =========================================================
     Header user menu + auth
     ========================================================= */
  function renderUserMenu() {
    var u = LF.user();
    $('.admin-only').toggleClass('d-none', !LF.isAdmin());   // dashboard links are for admins only
    $('.user-only').toggleClass('d-none', !u);               // e.g. Cities We Serve: any logged-in user
    if (!u) {
      $('#userMenu').html('<button class="btn btn-green btn-sm login-btn" type="button"><i class="bi bi-person"></i> <span class="d-none d-sm-inline">Login</span></button>');
      $('#mobileUser').html('<button class="btn btn-green w-100 mb-3 login-btn" type="button"><i class="bi bi-person"></i> Login / Sign up</button>');
      return;
    }
    $('#userMenu').html('<button class="user-chip" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Account menu">' + avatar(u) + (LF.unreadFor(u) ? '<span class="chip-dot" title="New notifications"></span>' : '') + '<span class="d-none d-xl-inline">' + esc(u.name) + '</span><i class="bi bi-chevron-down small"></i></button>' +
      '<ul class="dropdown-menu dropdown-menu-end shadow border-0"><li class="dropdown-header">' + esc(u.email) + '</li>' +
      '<li><a class="dropdown-item" href="#/account">My Account</a></li>' + ACC_TABS.map(function (t) { var un = t[0] === 'alerts' ? LF.unreadFor(u) : 0; return '<li><a class="dropdown-item ps-4" href="#/account/' + t[0] + '"><i class="bi ' + t[1] + '"></i> ' + t[2] + (un ? ' <span class="badge rounded-pill text-bg-danger">' + un + '</span>' : '') + '</a></li>'; }).join('') + '<li><a class="dropdown-item" href="#/track">Track an order</a></li>' +
      (u.role === 'admin' ? '<li><a class="dropdown-item text-success fw-semibold" href="#/admin"><i class="bi bi-speedometer2"></i> Dashboard</a></li>' : '') +
      '<li><hr class="dropdown-divider"></li><li><button class="dropdown-item text-danger logout-btn" type="button">Log out</button></li></ul>');
    $('#mobileUser').html('<a href="#/account" class="profile-card" data-bs-dismiss="offcanvas">' + avatar(u) + '<span><b>' + esc(u.name) + '</b><small>My account · orders &amp; bills</small></span><i class="bi bi-chevron-right ms-auto"></i></a>' +
      (u.role === 'admin' ? '<a href="#/admin" class="btn btn-outline-success w-100 mb-3" data-bs-dismiss="offcanvas"><i class="bi bi-speedometer2"></i> Dashboard</a>' : '') +
      '<button class="btn btn-link text-danger p-0 mb-3 logout-btn" type="button">Log out</button>');
  }
  LF.renderUserMenu = renderUserMenu;
  $(document).on('click', '.login-btn', function () { needLogin(); });
  $(document).on('click', '.logout-btn', function () {
    LF.logout(); renderUserMenu(); toast('Logged out', 'text-bg-dark'); hide();
    if (/^#\/(account|admin)/.test(location.hash)) { location.hash = '#home'; } else { route(); }
  });
  $('#loginForm').on('submit', function (e) {
    e.preventDefault();
    var u = LF.login($('#liEmail').val(), $('#liPass').val());
    if (!u) { return $('#liMsg').text('Wrong email or password.'); }
    afterAuth(u, 'Welcome back, ' + u.name.split(' ')[0] + '!');
  });
  $('#signupForm').on('submit', function (e) {
    e.preventDefault();
    var $f = $(this);
    if (!this.checkValidity()) { $f.addClass('was-validated'); return; }
    var r = LF.signup({ name: $('#suName').val(), email: $('#suEmail').val(), phone: $('#suPhone').val(), password: $('#suPass').val() });
    if (r.error) { return $('#suMsg').text(r.error); }
    afterAuth(r.user, 'Account created – welcome, ' + r.user.name.split(' ')[0] + '!');
  });
  function afterAuth(u, msg) {
    bootstrap.Modal.getOrCreateInstance('#authModal').hide();
    $('#loginForm, #signupForm').each(function () { this.reset(); $(this).removeClass('was-validated'); }); $('#liMsg, #suMsg').text('');
    renderUserMenu(); toast(msg); route();
    if (pendingAfterLogin) { var f = pendingAfterLogin; pendingAfterLogin = null; f(); }
  }
  $(document).on('click', '.demo-fill', function () {
    $('#liEmail').val($(this).data('email')); $('#liPass').val($(this).data('pass'));
  });

  /* =========================================================
     Bills
     ========================================================= */
  var INVOICE_CSS = '.invoice{font-size:14px}.inv-head{display:flex;justify-content:space-between;gap:16px;border-bottom:2px solid #2e9e4f;padding-bottom:12px;margin-bottom:14px}' +
    '.inv-brand{font-size:22px;font-weight:800;color:#0f5a37}.inv-brand small{color:#ff7a1a;font-size:11px;letter-spacing:.14em;text-transform:uppercase}.inv-title{font-size:20px;font-weight:800;color:#2e9e4f}' +
    '.inv-muted{color:#7a877f;font-size:12px}.r{text-align:right}.c{text-align:center}.inv-label{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:#7a877f;margin-bottom:2px}' +
    '.inv-cols{display:flex;gap:20px;flex-wrap:wrap;margin-bottom:14px}.inv-cols>div{flex:1 1 160px}' +
    '.inv-table{width:100%;border-collapse:collapse;margin-bottom:12px}.inv-table th{background:#e9f7ec;padding:8px;font-size:12px;text-align:left}.inv-table th.r{text-align:right}.inv-table th.c{text-align:center}.inv-table td{padding:8px;border-bottom:1px solid #e6ece7}' +
    '.inv-totals{margin:0 0 16px auto;max-width:300px}.inv-totals>div{display:flex;justify-content:space-between;padding:3px 0}.inv-totals dt,.inv-totals dd{margin:0;font-weight:500}.inv-totals .grand{border-top:2px solid #1c2b22;margin-top:4px;padding-top:6px;font-size:16px}.inv-totals .grand dt,.inv-totals .grand dd{font-weight:800}' +
    '.inv-track{list-style:none;display:flex;justify-content:space-between;padding:0;margin:0 0 14px;font-size:11px}.inv-track li{flex:1;text-align:center;color:#9aa6a0}.inv-track li span{display:block;width:14px;height:14px;border-radius:50%;background:#d7e0da;margin:0 auto 4px}.inv-track li.done{color:#0f5a37;font-weight:700}.inv-track li.done span{background:#2e9e4f}' +
    '.inv-cancel{background:#fdecea;color:#b3261e;padding:8px;text-align:center;border-radius:8px;margin-bottom:12px;font-weight:700}';
  function stepper(o, big) {
    if (o.status === 'Cancelled') { return '<div class="inv-cancel">Order cancelled' + (o.payStatus === 'Refund pending' ? ' – refund pending (3–5 business days)' : '') + '</div>'; }
    var idx = LF.STEPS.indexOf(o.status);
    return '<ol class="inv-track' + (big ? ' big' : '') + '">' + LF.STEPS.map(function (s, i) {
      var h = o.history.filter(function (x) { return x.s === s; })[0];
      return '<li class="' + (i <= idx ? 'done' : '') + '"><span></span>' + s + (big && h ? '<small class="d-block text-muted fw-normal">' + esc(LF.fmtDate(h.at)) + '</small>' : '') + '</li>';
    }).join('') + '</ol>';
  }
  function invoiceHtml(o) {
    var rows = o.lines.map(function (l) {
      return '<tr><td>' + l.emoji + ' ' + esc(l.name) + (l.vname && l.v ? ' <span class="inv-muted">(' + esc(l.vname) + ')</span>' : '') + '</td><td class="c">' + l.qty + '</td><td class="r">' + money(l.price) + '</td><td class="r">' + money(l.price * l.qty) + '</td></tr>';
    }).join('');
    var vat = o.total - o.total / (1 + LF.VAT);
    return '<div class="invoice">' +
      '<div class="inv-head"><div><div class="inv-brand">MND <small>Organic</small></div><div class="inv-muted">MND Organic, Ameerpet, Hyderabad, Telangana 500016<br>hello@mndorganic.com · +91 98765 43210</div></div>' +
      '<div class="r"><div class="inv-title">INVOICE</div><div><b>' + esc(o.no) + '</b></div><div class="inv-muted">' + esc(LF.fmtDate(o.at)) + '</div></div></div>' +
      '<div class="inv-cols"><div><div class="inv-label">Billed to</div><b>' + esc(o.name || '—') + '</b><br>' + esc(o.phone || '') + (o.email ? '<br>' + esc(o.email) : '') + '</div>' +
      '<div><div class="inv-label">Deliver to</div>' + esc(o.addr || '—') + (o.pin ? '<br>PIN ' + esc(o.pin) : '') + (o.delDate ? '<br><span class="inv-muted">' + esc(o.delDate) + ' · ' + esc(o.slot || '') + '</span>' : '') + '</div>' +
      '<div><div class="inv-label">Payment</div>' + esc(o.pay) + ' · <b>' + esc(o.payStatus) + '</b>' + (o.payRef ? '<br><span class="inv-muted">Ref ' + esc(o.payRef) + '</span>' : '') + '</div></div>' +
      '<table class="inv-table"><thead><tr><th>Item</th><th class="c">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<dl class="inv-totals"><div><dt>Subtotal</dt><dd>' + money(o.sub) + '</dd></div>' +
      (o.disc > 0 ? '<div><dt>Discount' + (o.coupon ? ' (' + esc(o.coupon) + ')' : '') + '</dt><dd>-' + money(o.disc) + '</dd></div>' : '') +
      (o.adj !== 0 ? '<div><dt>Delivery / discount (adjusted)</dt><dd>' + (o.adj < 0 ? '-' : '') + money(Math.abs(o.adj)) + '</dd></div>' : '<div><dt>Delivery' + (o.zoneName ? ' (' + esc(o.zoneName) + ')' : '') + '</dt><dd>' + (o.ship ? money(o.ship) : 'Free') + '</dd></div>') +
      '<div class="grand"><dt>Total</dt><dd>' + money(o.total) + '</dd></div><div class="inv-muted"><dt>Includes VAT (5%)</dt><dd>' + money(vat) + '</dd></div></dl>' +
      stepper(o, false) +
      '<p class="inv-muted text-center mb-0">Thank you for shopping organic! This is a demo store invoice.</p></div>';
  }
  LF.showBill = function (no) {
    var o = LF.findOrder(no); if (!o) { return toast('Order not found', 'text-bg-danger'); }
    $('#invoiceBody').html(invoiceHtml(o)).data('no', o.no); bootstrap.Modal.getOrCreateInstance('#billModal').show();
  };
  $(document).on('click', '.bill-btn', function () { LF.showBill($(this).data('no')); });
  $('#invPrint').on('click', function () { window.print(); });
  $('#invDownload').on('click', function () {
    var o = LF.findOrder($('#invoiceBody').data('no')); if (!o) { return; }
    var css = 'body{font-family:Arial,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;color:#1c2b22}' + INVOICE_CSS;
    download('MND-Organic-Invoice-' + o.no + '.html', '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice ' + o.no + '</title><style>' + css + '</style></head><body>' + invoiceHtml(o) + '</body></html>', 'text/html');
  });

  /* ---------- shared order actions ---------- */
  $(document).on('click', '.cancel-btn', function () {
    var o = LF.findOrder($(this).data('no'));
    if (o && confirm('Cancel order ' + o.no + '? Stock is released' + (o.payStatus === 'Paid' ? ' and a refund is started.' : '.'))) {
      LF.cancelOrder(o); toast('Order ' + o.no + ' cancelled', 'text-bg-dark'); LF.applyFilters(); route();
    }
  });
  $(document).on('click', '.reorder-btn', function () {
    var o = LF.findOrder($(this).data('no')); if (!o) { return; }
    var added = 0; o.lines.forEach(function (l) { if (LF.prod(l.pid) && LF.addToCart(l.pid, l.qty, l.v || 0, true)) { added++; } });
    toast(added ? added + ' item(s) added to your cart' : 'Those items are out of stock right now', added ? undefined : 'text-bg-danger');
    if (added) { bootstrap.Offcanvas.getOrCreateInstance('#cartCanvas').show(); }
  });
  function orderCard(o) {
    return '<div class="order-card"><div class="d-flex flex-wrap align-items-center gap-2 mb-2"><div class="me-auto"><b>' + esc(o.no) + '</b><small class="d-block text-muted">' + esc(LF.fmtDate(o.at)) + ' · ' + qtyUnits(o) + ' item(s)</small></div>' + pill(o.status) + '<b>' + money(o.total) + '</b></div>' +
      '<div class="order-items">' + o.lines.slice(0, 4).map(function (l) { return '<span title="' + esc(l.name) + '">' + l.emoji + '</span>'; }).join('') + (o.lines.length > 4 ? '<span>+' + (o.lines.length - 4) + '</span>' : '') + '</div>' +
      '<div class="d-flex gap-2 flex-wrap mt-2"><button class="btn btn-sm btn-green bill-btn" data-no="' + esc(o.no) + '"><i class="bi bi-receipt"></i> Bill</button>' +
      '<a class="btn btn-sm btn-outline-success" href="#/track/' + esc(o.no) + '"><i class="bi bi-truck"></i> Track</a>' +
      '<button class="btn btn-sm btn-outline-secondary reorder-btn" data-no="' + esc(o.no) + '"><i class="bi bi-arrow-repeat"></i> Reorder</button>' +
      (LF.canCancel(o) ? '<button class="btn btn-sm btn-outline-danger cancel-btn" data-no="' + esc(o.no) + '">Cancel</button>' : '') + '</div></div>';
  }

  /* =========================================================
     Product page
     ========================================================= */
  function pic(p, i) {
    if (p.img) { return '<img src="' + esc(p.img) + '" alt="' + esc(p.name) + '">'; }
    return ['<span class="pv-big">' + p.emoji + '</span>', '<span class="pv-grid">' + new Array(5).join('<i>' + p.emoji + '</i>') + '</span>',
      '<span class="pv-big">📦</span><span class="pv-over">' + p.emoji + '</span>', '<span class="pv-big">🌿</span><span class="pv-over">' + p.emoji + '</span>'][i];
  }
  views.product = function (id) {
    var p = LF.prod(id);
    if (!p) { return '<div class="container py-5 text-center"><h3>Product not found</h3><a class="btn btn-green mt-3" href="#popular">Back to shop</a></div>'; }
    LF.addRecent(p.id);
    var r = LF.rating(p), rv = (LF.db.reviews[p.id] || []).slice().reverse(), out = p.stock <= 0, u = LF.user();
    var related = LF.db.products.filter(function (x) { return x.cat === p.cat && x.id !== p.id; }).slice(0, 6);
    var recent = state.recent.filter(function (x) { return x !== p.id; }).map(LF.prod).filter(Boolean);
    var bought = u && LF.db.orders.some(function (o) { return (o.uid === u.id) && o.lines.some(function (l) { return l.pid === p.id; }); });
    var myRev = u && (LF.db.reviews[p.id] || []).filter(function (x) { return x.uid === u.id; })[0];
    return '<div class="container pv"><nav class="crumbs"><a href="#home">Home</a> / <a href="#popular" class="cat-link" data-cat="' + p.cat + '">' + LF.catName(p.cat) + '</a> / <span>' + esc(p.name) + '</span></nav>' +
      '<div class="row g-4 g-lg-5"><div class="col-md-6"><div class="pv-stage" id="pvStage">' + pic(p, 0) + '</div><div class="pv-thumbs">' +
      [0, 1, 2, 3].map(function (i) { return '<button class="pv-thumb' + (i === 0 ? ' active' : '') + '" data-i="' + i + '" aria-label="Photo ' + (i + 1) + '">' + pic(p, p.img ? 0 : i) + '</button>'; }).join('') + '</div></div>' +
      '<div class="col-md-6"><small class="p-cat">' + LF.catName(p.cat) + '</small><h1 class="pv-title">' + esc(p.name) + '</h1>' +
      '<a href="#" class="pv-rating" data-tab="reviews"><span class="p-stars">' + LF.stars(r.avg) + '</span> <b>' + r.avg.toFixed(1) + '</b> <span class="text-muted">(' + r.count + ' reviews)</span></a>' +
      '<div class="pv-price" id="pvPrice">' + money(p.price) + (p.old > p.price ? ' <del>' + money(p.old) + '</del> <span class="badge bg-warning text-dark">-' + LF.off(p) + '%</span>' : '') + '</div>' +
      '<div class="mb-2">' + (out ? '<span class="text-danger fw-semibold"><i class="bi bi-x-circle"></i> Out of stock</span>' : p.stock <= 5 ? '<span class="text-danger fw-semibold"><i class="bi bi-exclamation-circle"></i> Only ' + p.stock + ' left</span>' : '<span class="text-success fw-semibold"><i class="bi bi-check-circle"></i> In stock</span>') + '</div>' +
      '<p class="text-muted">' + esc(LF.desc(p)) + '</p>' +
      (out ? '<div class="notify-box"><b>Get notified when it’s back</b><form id="notifyForm" class="coupon mt-2" data-id="' + p.id + '" novalidate><input type="email" id="notifyEmail" placeholder="Your email" value="' + esc(u ? u.email : '') + '" aria-label="Email"><button type="submit">Notify me</button></form><small id="notifyMsg" class="d-block mt-1"></small></div>'
        : '<div class="pv-variants" role="radiogroup" aria-label="Pack size">' + LF.VARIANTS.map(function (v, i) {
          return '<label class="pv-variant"><input type="radio" name="pv" value="' + i + '"' + (i === 0 ? ' checked' : '') + (Math.floor(p.stock / v.u) < 1 ? ' disabled' : '') + '><span><b>' + v.k + '</b><small>' + money(LF.unit(p, i)) + '</small></span></label>';
        }).join('') + '</div>' +
        '<div class="d-flex align-items-center gap-3 flex-wrap mt-3"><div class="qty qty-lg" id="pvQtyBox" data-max="' + Math.min(LF.MAX_QTY, p.stock) + '"><button class="minus" aria-label="Decrease">−</button><input type="text" id="pvQty" value="1" readonly aria-label="Quantity"><button class="plus" aria-label="Increase">+</button></div>' +
        '<button class="btn btn-green btn-lg flex-grow-1" id="pvAdd" data-id="' + p.id + '"><i class="bi bi-cart-plus"></i> Add to cart</button><button class="btn btn-orange btn-lg" id="pvBuy" data-id="' + p.id + '">Buy now</button></div>') +
      '<div class="d-flex gap-2 mt-3 flex-wrap"><button class="btn btn-outline-secondary btn-sm pv-wish" data-id="' + p.id + '"><i class="bi bi-heart"></i> Wishlist</button>' +
      '<button class="btn btn-outline-secondary btn-sm pv-cmp" data-id="' + p.id + '"><i class="bi bi-arrow-left-right"></i> Compare</button></div>' +
      '<div class="pv-delivery mt-4"><b><i class="bi bi-truck"></i> Check delivery</b><form id="pvPinForm" class="coupon mt-2" novalidate><input type="text" id="pvPin" inputmode="numeric" placeholder="6-digit pincode" maxlength="6" value="' + esc(state.pin) + '" aria-label="Pincode"><button type="submit">Check</button></form><small id="pvPinMsg" class="d-block mt-1"></small></div></div></div>' +
      '<ul class="nav pv-tabs mt-5" id="pvTabs"><li><button class="active" data-tab="desc">Description</button></li><li><button data-tab="reviews">Reviews (' + r.count + ')</button></li><li><button data-tab="info">Delivery &amp; returns</button></li></ul>' +
      '<div class="pv-pane" data-pane="desc"><p>' + esc(LF.desc(p)) + '</p><ul class="qv-points"><li><i class="bi bi-patch-check"></i> Certified organic</li><li><i class="bi bi-truck"></i> Free delivery over your zone’s minimum</li><li><i class="bi bi-arrow-repeat"></i> 7-day freshness guarantee</li></ul></div>' +
      '<div class="pv-pane d-none" data-pane="reviews"><div class="row g-4"><div class="col-md-4"><div class="pv-score"><b>' + r.avg.toFixed(1) + '</b><span class="p-stars">' + LF.stars(r.avg) + '</span><small class="text-muted">' + r.count + ' reviews</small></div></div>' +
      '<div class="col-md-8">' + (rv.length ? rv.map(function (x) { return '<div class="review"><div class="d-flex gap-2 align-items-center"><b>' + esc(x.name) + '</b>' + (x.verified ? '<span class="badge text-bg-success">Verified buyer</span>' : '') + '<small class="text-muted ms-auto">' + esc(LF.fmtDate(x.at)) + '</small></div><div class="p-stars">' + LF.stars(x.rating) + '</div><p class="mb-0">' + esc(x.text) + '</p></div>'; }).join('') : '<p class="text-muted">No written reviews yet – be the first!</p>') +
      '<div class="review-form mt-3"><h6>' + (myRev ? 'Update your review' : 'Write a review') + '</h6>' +
      (u ? '<form id="reviewForm" data-id="' + p.id + '" data-verified="' + (bought ? 1 : 0) + '"><div class="star-pick" id="starPick" data-v="' + (myRev ? myRev.rating : 5) + '">' + [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" data-n="' + n + '" aria-label="' + n + ' stars"><i class="bi ' + (n <= (myRev ? myRev.rating : 5) ? 'bi-star-fill' : 'bi-star') + '"></i></button>'; }).join('') + '</div><textarea class="form-control my-2" id="rvText" rows="3" required minlength="5" placeholder="Share your experience">' + esc(myRev ? myRev.text : '') + '</textarea><button class="btn btn-green btn-sm" type="submit">Submit review</button></form>'
        : '<p class="text-muted small">Please log in to leave a review.</p><button class="btn btn-green btn-sm login-btn">Login</button>') + '</div></div></div></div>' +
      '<div class="pv-pane d-none" data-pane="info"><p><b>Delivery:</b> choose a delivery day and time slot at checkout. Fees depend on your pincode zone.</p><p><b>Returns:</b> fresh items – tell us within 24 hours of delivery; packaged goods – within 7 days if unopened.</p></div>' +
      (related.length ? '<h4 class="mt-5 mb-3">You may also like</h4><div class="h-track products-track">' + related.map(LF.cardHtml).join('') + '</div>' : '') +
      (recent.length ? '<h4 class="mt-4 mb-3">Recently viewed</h4><div class="h-track products-track">' + recent.map(LF.cardHtml).join('') + '</div>' : '') + '</div>';
  };
  $(document).on('click', '.pv-thumb', function () {
    var p = LF.prod(+location.hash.split('/')[2]); $('.pv-thumb').removeClass('active'); $(this).addClass('active');
    $('#pvStage').html(pic(p, p.img ? 0 : +$(this).data('i')));
  });
  $(document).on('click', '#pvTabs button, .pv-rating', function (e) {
    e.preventDefault(); var t = $(this).data('tab');
    $('#pvTabs button').removeClass('active').filter('[data-tab="' + t + '"]').addClass('active');
    $('.pv-pane').addClass('d-none').filter('[data-pane="' + t + '"]').removeClass('d-none');
    if ($(this).hasClass('pv-rating')) { $('html,body').animate({ scrollTop: $('#pvTabs').offset().top - 120 }, 300); }
  });
  $(document).on('change', 'input[name="pv"]', function () {
    var p = LF.prod(+location.hash.split('/')[2]), i = +this.value, v = LF.VARIANTS[i];
    $('#pvPrice').html(money(LF.unit(p, i)) + (i ? ' <small class="text-muted fs-6">(' + v.k + ')</small>' : '') + (!i && p.old > p.price ? ' <del>' + money(p.old) + '</del> <span class="badge bg-warning text-dark">-' + LF.off(p) + '%</span>' : ''));
    $('#pvQtyBox').attr('data-max', Math.min(LF.MAX_QTY, Math.floor(p.stock / v.u))).data('max', Math.min(LF.MAX_QTY, Math.floor(p.stock / v.u))); $('#pvQty').val(1);
  });
  function pvAdd() {
    var id = +$('#pvAdd').data('id'), v = +$('input[name="pv"]:checked').val() || 0;
    return LF.addToCart(id, parseInt($('#pvQty').val(), 10) || 1, v);
  }
  $(document).on('click', '#pvAdd', pvAdd);
  $(document).on('click', '#pvBuy', function () { if (pvAdd()) { $('#checkoutBtn').trigger('click'); } });
  $(document).on('click', '.pv-cmp', function () {
    var id = +$(this).data('id'), i = state.compare.indexOf(id);
    if (i > -1) { state.compare.splice(i, 1); } else if (state.compare.length >= 3) { return toast('You can compare up to 3 products', 'text-bg-dark'); } else { state.compare.push(id); }
    LF.saveState(); LF.updateCompare();
  });
  $(document).on('submit', '#pvPinForm', function (e) {
    e.preventDefault(); var pin = $.trim($('#pvPin').val()), z = LF.validPin(pin) ? LF.setPin(pin) : null;
    $('#pvPinMsg').attr('class', 'd-block mt-1 ' + (z ? 'text-success' : 'text-danger')).text(z ? '✓ ' + z.name + ': fee ' + money(z.fee) + ', free over ' + money(z.freeOver) + ' · ' + LF.etaText(z) : !LF.validPin(pin) ? 'Enter a valid 6-digit pincode.' : '✗ Sorry, we don’t deliver to ' + pin + ' yet.');
    LF.renderCart();
  });
  $(document).on('submit', '#notifyForm', function (e) {
    e.preventDefault(); var em = $.trim($('#notifyEmail').val()), id = +$(this).data('id');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { return $('#notifyMsg').attr('class', 'd-block mt-1 text-danger').text('Enter a valid email.'); }
    if (!LF.db.notify.some(function (n) { return n.pid === id && n.email === em; })) { LF.db.notify.push({ pid: id, email: em, at: new Date().toISOString() }); LF.save(); }
    $('#notifyMsg').attr('class', 'd-block mt-1 text-success').text('✓ We’ll email ' + em + ' as soon as it’s back in stock.');
  });
  $(document).on('click', '#starPick button', function () {
    var n = +$(this).data('n'); $('#starPick').attr('data-v', n);
    $('#starPick button').each(function () { $(this).find('i').attr('class', 'bi ' + (+$(this).data('n') <= n ? 'bi-star-fill' : 'bi-star')); });
  });
  $(document).on('submit', '#reviewForm', function (e) {
    e.preventDefault(); var u = LF.user(); if (!u) { return needLogin(); }
    var text = $.trim($('#rvText').val()); if (text.length < 5) { return toast('Please write a few words', 'text-bg-danger'); }
    var id = +$(this).data('id'), list = LF.db.reviews[id] = (LF.db.reviews[id] || []).filter(function (x) { return x.uid !== u.id; });
    list.push({ uid: u.id, name: u.name, rating: +$('#starPick').attr('data-v') || 5, text: text, at: new Date().toISOString(), verified: !!+$(this).data('verified') });
    LF.save(); toast('Thanks for your review!'); route(); LF.applyFilters();
    $('#pvTabs button[data-tab="reviews"]').trigger('click');
  });

  /* =========================================================
     Account
     ========================================================= */
  var ACC_TABS = [['orders', 'bi-receipt', 'My Orders'], ['profile', 'bi-person', 'Profile'], ['addresses', 'bi-geo-alt', 'Addresses'], ['alerts', 'bi-bell', 'Notifications']];
  views.account = function (tab) {
    var u = LF.user();
    if (!u) { setTimeout(function () { needLogin(); }, 50); return loginPrompt('Please log in to see your account, orders and bills.'); }
    tab = tab || 'orders'; var body = '';
    if (tab === 'orders') {
      var os = LF.myOrders();
      body = '<form class="coupon mb-3" id="findForm" novalidate><input type="text" id="findNo" placeholder="Find an order by number (e.g. LF-ABC123)" aria-label="Order number"><button type="submit">Find</button></form><small id="findMsg" class="d-block text-danger mb-2"></small>' +
        (os.length ? os.map(orderCard).join('') : '<div class="cart-empty"><span>🧾</span><p>No orders yet.<br>Orders you place while logged in appear here with their bill.</p><a class="btn btn-green btn-sm" href="#popular">Start shopping</a></div>');
    } else if (tab === 'profile') {
      body = '<div class="row g-4"><div class="col-md-4 text-center">' + avatar(u, 'avatar-xl') + '<div class="mt-3"><label class="btn btn-outline-success btn-sm"><i class="bi bi-camera"></i> Change photo<input type="file" id="photoInput" accept="image/*" hidden></label>' + (u.photo ? ' <button class="btn btn-link btn-sm text-danger" id="photoRemove">Remove</button>' : '') + '</div></div>' +
        '<div class="col-md-8"><form id="profileForm" class="row g-3" novalidate><div class="col-12"><label class="form-label" for="prName">Full name</label><input class="form-control" id="prName" value="' + esc(u.name) + '" required minlength="2"></div>' +
        '<div class="col-sm-6"><label class="form-label">Email</label><input class="form-control" value="' + esc(u.email) + '" disabled></div><div class="col-sm-6"><label class="form-label" for="prPhone">Phone</label><input class="form-control" id="prPhone" value="' + esc(u.phone) + '"></div>' +
        '<div class="col-12"><button class="btn btn-green" type="submit">Save profile</button></div></form><hr class="my-4"><h6>Change password</h6>' +
        '<form id="pwForm" class="row g-3" novalidate><div class="col-sm-6"><input type="password" class="form-control" id="pwOld" placeholder="Current password" required></div><div class="col-sm-6"><input type="password" class="form-control" id="pwNew" placeholder="New password (6+ chars)" minlength="6" required></div><div class="col-12"><button class="btn btn-outline-success btn-sm" type="submit">Update password</button> <small id="pwMsg" class="ms-2"></small></div></form></div></div>';
    } else if (tab === 'addresses') {
      body = '<div class="row g-3 mb-4">' + (u.addresses.length ? u.addresses.map(function (a) {
        return '<div class="col-md-6"><div class="addr-card"><b>' + esc(a.label) + '</b><div>' + esc(a.name) + ' · ' + esc(a.phone) + '</div><div class="text-muted small">' + esc(a.addr) + ' – PIN ' + esc(a.pin) + '</div><div class="mt-2"><button class="btn btn-sm btn-outline-secondary addr-edit" data-id="' + a.id + '">Edit</button> <button class="btn btn-sm btn-outline-danger addr-del" data-id="' + a.id + '">Delete</button></div></div></div>';
      }).join('') : '<p class="text-muted">No saved addresses yet.</p>') + '</div>' +
        '<form id="addrForm" class="row g-2 addr-form" novalidate><input type="hidden" id="adId"><h6 id="adTitle">Add an address</h6><div class="col-sm-4"><input class="form-control" id="adLabel" placeholder="Label (Home, Office)" required></div><div class="col-sm-4"><input class="form-control" id="adName" placeholder="Full name" required value="' + esc(u.name) + '"></div><div class="col-sm-4"><input class="form-control" id="adPhone" placeholder="Phone" required value="' + esc(u.phone) + '"></div>' +
        '<div class="col-sm-8"><input class="form-control" id="adAddr" placeholder="Street address" required minlength="6"></div><div class="col-sm-4"><input class="form-control" id="adPin" placeholder="6-digit pincode" required inputmode="numeric" maxlength="6" pattern="[1-9][0-9]{5}"></div><div class="col-12"><button class="btn btn-green btn-sm" type="submit">Save address</button></div></form>';
    } else {
      var ns = LF.notesFor(u);
      body = ns.length ? ns.map(function (n) {
        return '<div class="note' + (n.by && !n.read ? ' unread' : '') + '"><i class="bi ' + (n.by ? 'bi-megaphone' : 'bi-envelope') + '"></i><div>' + (n.title ? '<b class="d-block">' + esc(n.title) + '</b>' : '') + esc(n.msg) +
          '<small class="d-block text-muted">' + esc(LF.fmtDate(n.at)) + (n.by ? ' · from MND Organic' : ' · simulated email/SMS') + '</small></div></div>';
      }).join('') : '<p class="text-muted">No notifications yet.</p>';
      if (ns.some(function (n) { return n.by && !n.read; })) { ns.forEach(function (n) { n.read = true; }); LF.save(); setTimeout(renderUserMenu, 0); }
    }
    return '<div class="container acc"><div class="account-card"><span>' + avatar(u, 'avatar-lg') + '</span><div><h5 class="mb-0">' + esc(u.name) + '</h5><small class="text-muted">' + esc(u.email) + ' · ' + (u.role === 'admin' ? 'Administrator' : 'MND Organic member') + '</small></div>' +
      (u.role === 'admin' ? '<a href="#/admin" class="btn btn-sm btn-outline-success ms-auto"><i class="bi bi-speedometer2"></i> Dashboard</a>' : '') + '<div class="dropdown' + (u.role === 'admin' ? '' : ' ms-auto') + '"><button type="button" class="btn btn-sm btn-green dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Open account sub menu"><i class="bi bi-list"></i> Account menu</button><ul class="dropdown-menu dropdown-menu-end shadow border-0">' + ACC_TABS.map(function (t) { return '<li><a class="dropdown-item' + (t[0] === tab ? ' active' : '') + '" href="#/account/' + t[0] + '"><i class="bi ' + t[1] + '"></i> ' + t[2] + '</a></li>'; }).join('') + '</ul></div><button type="button" class="btn btn-sm btn-outline-danger logout-btn"><i class="bi bi-box-arrow-right"></i> Logout</button></div>' +
      '<ul class="nav acc-tabs">' + ACC_TABS.map(function (t) { return '<li><a href="#/account/' + t[0] + '" class="' + (t[0] === tab ? 'active' : '') + '"><i class="bi ' + t[1] + '"></i> ' + t[2] + '</a></li>'; }).join('') + '</ul><div class="acc-body">' + body + '</div></div>';
  };
  function adminLoginPage() {
    var u = LF.user();
    if (u) {   // a logged-in customer never sees the dashboard (or its login form)
      return '<div class="container py-5"><div class="admin-login mx-auto text-center">' +
        '<span class="al-icon text-danger bg-danger-subtle"><i class="bi bi-lock"></i></span><h3 class="mt-2 mb-1">Admins only</h3>' +
        '<p class="text-muted small mb-4">The dashboard is only for MND Organic store admins. You are signed in as <b>' + esc(u.email) + '</b>.</p>' +
        '<div class="d-grid gap-2"><a href="#home" class="btn btn-green">Continue shopping</a><a href="#/account/orders" class="btn btn-outline-success">My account</a></div></div></div>';
    }
    return '<div class="container py-5"><div class="admin-login mx-auto">' +
      '<div class="text-center mb-3"><span class="al-icon"><i class="bi bi-shield-lock"></i></span><h3 class="mt-2 mb-1">Admin login</h3><small class="text-muted">MND Organic store management</small></div>' +
      '<form id="adminLoginForm" novalidate><div class="mb-3"><label class="form-label" for="alEmail">Admin email</label><input class="form-control" id="alEmail" type="email" required autocomplete="username"></div>' +
      '<div class="mb-2"><label class="form-label" for="alPass">Password</label><div class="input-group"><input class="form-control" id="alPass" type="password" required autocomplete="current-password"><button class="btn btn-outline-secondary" type="button" id="alToggle" aria-label="Show or hide password"><i class="bi bi-eye"></i></button></div></div>' +
      '<small id="alMsg" class="text-danger d-block mb-2" role="alert"></small><button class="btn btn-green w-100" type="submit"><i class="bi bi-box-arrow-in-right"></i> Login to dashboard</button></form>' +
      '<div class="demo-box mt-3"><small class="text-muted d-block mb-1">Demo admin:</small><button type="button" class="btn btn-sm btn-outline-secondary" id="alFill">Fill admin details</button></div>' +
      '<p class="small text-muted mt-3 mb-0">Demo only: client-side login is not secure. Use a real backend for production.</p>' +
      '<div class="text-center mt-3"><a href="#home" class="small">&larr; Back to store</a></div></div></div>';
  }
  $(document).on('submit', '#adminLoginForm', function (e) {
    e.preventDefault();
    var em = $.trim($('#alEmail').val()), pw = $('#alPass').val();
    if (!em || !pw) { return $('#alMsg').text('Enter your email and password.'); }
    var u = LF.login(em, pw);
    if (!u) { return $('#alMsg').text('Wrong email or password.'); }
    if (u.role !== 'admin') { LF.logout(); renderUserMenu(); return $('#alMsg').text('This account is not an admin.'); }
    renderUserMenu(); toast('Welcome, ' + u.name.split(' ')[0] + '!'); route();
  });
  $(document).on('click', '#alFill', function () { $('#alEmail').val('admin@mndorganic.com'); $('#alPass').val('Admin@123'); });
  $(document).on('click', '#alToggle', function () {
    var $i = $('#alPass'), show = $i.attr('type') === 'password'; $i.attr('type', show ? 'text' : 'password');
    $(this).find('i').toggleClass('bi-eye', !show).toggleClass('bi-eye-slash', show);
  });
  function loginPrompt(msg) { return '<div class="container py-5 text-center"><div class="cart-empty"><span>🔒</span><p>' + msg + '</p><button class="btn btn-green login-btn">Login / Sign up</button></div></div>'; }
  $(document).on('submit', '#findForm', function (e) {
    e.preventDefault(); var o = LF.findOrder($('#findNo').val()), u = LF.user();
    if (o && u && (o.uid === u.id || u.role === 'admin' || (o.email && o.email.toLowerCase() === u.email))) { $('#findMsg').text(''); LF.showBill(o.no); }
    else { $('#findMsg').text('No order with that number on your account. Guests can use Track Order.'); }
  });
  $(document).on('submit', '#profileForm', function (e) {
    e.preventDefault(); var u = LF.user(), n = $.trim($('#prName').val()); if (n.length < 2) { return; }
    u.name = n; u.phone = $.trim($('#prPhone').val()); LF.save(); renderUserMenu(); toast('Profile saved'); route();
  });
  $(document).on('change', '#photoInput', function () {
    var f = this.files[0]; if (!f) { return; }
    resizeImage(f, function (data) { var u = LF.user(); u.photo = data; if (LF.save()) { renderUserMenu(); toast('Photo updated'); route(); } });
  });
  $(document).on('click', '#photoRemove', function () { var u = LF.user(); u.photo = ''; LF.save(); renderUserMenu(); route(); });
  $(document).on('submit', '#pwForm', function (e) {
    e.preventDefault(); var u = LF.user();
    if (u.pass !== LF.pw(u.email, $('#pwOld').val())) { return $('#pwMsg').attr('class', 'ms-2 text-danger').text('Current password is wrong.'); }
    if ($('#pwNew').val().length < 6) { return $('#pwMsg').attr('class', 'ms-2 text-danger').text('Use at least 6 characters.'); }
    u.pass = LF.pw(u.email, $('#pwNew').val()); LF.save(); this.reset(); $('#pwMsg').attr('class', 'ms-2 text-success').text('Password updated.');
  });
  $(document).on('submit', '#addrForm', function (e) {
    e.preventDefault(); if (!this.checkValidity()) { $(this).addClass('was-validated'); return; }
    var u = LF.user(), id = $('#adId').val(), a = u.addresses.filter(function (x) { return x.id === id; })[0];
    var d = { label: $.trim($('#adLabel').val()), name: $.trim($('#adName').val()), phone: $.trim($('#adPhone').val()), addr: $.trim($('#adAddr').val()), pin: $.trim($('#adPin').val()) };
    if (a) { $.extend(a, d); } else { u.addresses.push($.extend({ id: LF.uid('a') }, d)); }
    LF.save(); toast('Address saved'); route();
  });
  $(document).on('click', '.addr-edit', function () {
    var a = LF.user().addresses.filter(function (x) { return x.id === $(this).data('id'); }.bind(this))[0]; if (!a) { return; }
    $('#adId').val(a.id); $('#adLabel').val(a.label); $('#adName').val(a.name); $('#adPhone').val(a.phone); $('#adAddr').val(a.addr); $('#adPin').val(a.pin); $('#adTitle').text('Edit address');
    $('#addrForm')[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $(document).on('click', '.addr-del', function () {
    var u = LF.user(), id = $(this).data('id'); u.addresses = u.addresses.filter(function (x) { return x.id !== id; }); LF.save(); route();
  });

  /* =========================================================
     Track order
     ========================================================= */
  /* ---------- delivery map (Leaflet + OpenStreetMap) ----------
     No courier GPS in this demo: the vehicle position follows the order status, and the
     destination is the approximate centre of the delivery pincode (no address is sent anywhere). */
  var STORE_GEO = [17.4375, 78.4482];   // MND Organic, Ameerpet
  var PIN_GEO = {
    '500016': [17.4375, 78.4482], '500038': [17.4430, 78.4370], '500018': [17.4560, 78.4300], '500082': [17.4240, 78.4600], '500073': [17.4300, 78.4380],
    '500081': [17.4486, 78.3908], '500032': [17.4401, 78.3489], '500034': [17.4156, 78.4347], '500033': [17.4306, 78.4071], '500001': [17.3920, 78.4740],
    '500003': [17.4399, 78.4983], '500004': [17.4123, 78.4600], '500029': [17.4010, 78.4870], '500020': [17.4170, 78.4970], '500072': [17.4948, 78.3996],
    '500049': [17.4960, 78.3570], '500050': [17.4930, 78.3290], '500060': [17.3688, 78.5247], '500008': [17.3950, 78.4100], '500028': [17.3950, 78.4390],
    '500013': [17.3900, 78.5150], '500007': [17.4280, 78.5400], '500047': [17.4530, 78.5270], '500084': [17.4700, 78.3600], '500019': [17.4880, 78.3150]
  };
  function pinGeo(pin) {
    pin = String(pin || '');
    if (PIN_GEO[pin]) { return { at: PIN_GEO[pin], exact: true }; }
    if (!LF.validPin(pin)) { return null; }
    // unknown pincode: place it on a ring around the city centre (closer for 5000xx, further for greater Hyderabad)
    var n = +pin.slice(-3), a = (n * 137.5) * Math.PI / 180, r = pin.indexOf('5000') === 0 ? 0.05 : 0.14;
    return { at: [17.3850 + r * Math.sin(a), 78.4867 + r * Math.cos(a)], exact: false };
  }
  function kmBetween(a, b) {
    var R = 6371, t = Math.PI / 180, dLa = (b[0] - a[0]) * t, dLo = (b[1] - a[1]) * t;
    var h = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function curve(a, b) {   // gentle arc between store and home, as a list of points
    var mid = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * 0.18, (a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.18], pts = [];
    for (var i = 0; i <= 40; i++) { var t = i / 40; pts.push([(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * mid[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * mid[1] + t * t * b[1]]); }
    return pts;
  }
  function trackStage(o) {
    if (o.status === 'Cancelled') { return { at: null, text: 'This order was cancelled.', icon: 'bi-x-circle' }; }
    if (o.status === 'Delivered') { return { at: 1, text: 'Delivered to your address.', icon: 'bi-house-check' }; }
    if (o.status === 'Out for delivery') { return { at: 0.6, text: 'On the way from our Ameerpet store.', icon: 'bi-truck', moving: true }; }
    if (o.status === 'Packed') { return { at: 0, text: 'Packed and waiting for the delivery partner at our store.', icon: 'bi-box-seam' }; }
    return { at: 0, text: 'Order confirmed – we are preparing it at our Ameerpet store.', icon: 'bi-bag-check' };
  }
  function trackMapHtml(o) {
    var g = pinGeo(o.pin), st = trackStage(o), km = g ? kmBetween(STORE_GEO, g.at) * 1.3 : 0;   // ~30% extra for real roads
    return '<div class="trk-map-wrap mb-3"><div class="trk-map" id="trkMap" data-no="' + esc(o.no) + '" role="img" aria-label="Map of India showing the delivery route from our Ameerpet store to PIN ' + esc(o.pin || '') + '"></div>' +
      '<div class="trk-map-info"><span class="trk-map-stage"><i class="bi ' + st.icon + '"></i> ' + st.text + '</span>' +
      (g ? '<span><i class="bi bi-signpost-2"></i> About <b>' + Math.max(1, Math.round(km)) + ' km</b> by road from our store' + (g.exact ? '' : ' (approximate area)') + '</span>' : '<span class="text-muted">No delivery pincode on this order, so only the store is shown.</span>') +
      '<span class="ms-md-auto d-flex gap-1"><button type="button" class="btn btn-sm btn-light" id="trkFit"><i class="bi bi-geo-alt"></i> Route</button><button type="button" class="btn btn-sm btn-light" id="trkIndia"><i class="bi bi-globe-asia-australia"></i> India view</button></span></div>' +
      '<small class="text-muted d-block mt-1">Live position is shown from the order status (no GPS in this demo). Map data © OpenStreetMap contributors.</small></div>';
  }
  var trkMap = null, trkTimer = null, trkBounds = null;
  function initTrackMap() {
    if (trkTimer) { clearInterval(trkTimer); trkTimer = null; }
    if (trkMap) { trkMap.remove(); trkMap = null; }
    var el = document.getElementById('trkMap'); if (!el) { return; }
    if (!window.L) { el.innerHTML = '<div class="trk-map-off">Map could not load (offline?).</div>'; return; }
    var o = LF.findOrder($(el).data('no')); if (!o) { return; }
    var g = pinGeo(o.pin), st = trackStage(o);
    trkMap = L.map(el, { scrollWheelZoom: false, zoomControl: true, attributionControl: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(trkMap);
    var pin = function (cls, html) { return L.divIcon({ className: 'trk-pin ' + cls, html: html, iconSize: [38, 38], iconAnchor: [19, 19] }); };
    L.marker(STORE_GEO, { icon: pin('store', '<i class="bi bi-shop"></i>'), title: 'MND Organic, Ameerpet' }).addTo(trkMap).bindPopup('<b>MND Organic</b><br>Ameerpet, Hyderabad');
    if (!g) { trkBounds = L.latLngBounds([STORE_GEO, STORE_GEO]); trkMap.setView(STORE_GEO, 13); return; }
    var pts = curve(STORE_GEO, g.at);
    L.polyline(pts, { color: o.status === 'Cancelled' ? '#9aa5a0' : '#2e9e4f', weight: 4, opacity: .85, dashArray: o.status === 'Delivered' ? null : '8 8' }).addTo(trkMap);
    L.marker(g.at, { icon: pin('home', '<i class="bi bi-house-door"></i>'), title: 'Delivery area' }).addTo(trkMap).bindPopup('<b>Delivery area</b><br>PIN ' + esc(o.pin) + (g.exact ? '' : '<br><small>approximate</small>'));
    if (st.at !== null && st.at > 0 && st.at < 1) {
      var bike = L.marker(pts[Math.round(st.at * 40)], { icon: pin('bike', '🛵'), title: 'Delivery partner', zIndexOffset: 500 }).addTo(trkMap);
      if (st.moving) {   // gentle animation along the last part of the route
        var i = Math.round(st.at * 40);
        trkTimer = setInterval(function () { i = i >= 38 ? Math.round(st.at * 40) : i + 1; bike.setLatLng(pts[i]); }, 700);
      }
    }
    trkBounds = L.latLngBounds(pts);
    trkMap.fitBounds(trkBounds, { padding: [40, 40] });
  }
  LF.initTrackMap = initTrackMap;
  // animate the view, but jump straight there if the animation can't run (reduced motion, background tab)
  function trkGo(center, zoom) {
    if (!trkMap) { return; }
    var m = trkMap;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { return m.setView(center, zoom, { animate: false }); }
    m.flyTo(center, zoom, { duration: .8 });
    setTimeout(function () { if (trkMap === m && m.getZoom() !== zoom) { m.setView(center, zoom, { animate: false }); } }, 1200);
  }
  $(document).on('click', '#trkFit', function () { if (trkMap && trkBounds) { trkGo(trkBounds.getCenter(), trkMap.getBoundsZoom(trkBounds.pad(0.15))); } });
  $(document).on('click', '#trkIndia', function () { trkGo([22.6, 79.5], 4); });
  function trackResult(o) {
    var z = o.zoneName ? esc(o.zoneName) : '';
    return '<div class="track-card"><div class="d-flex flex-wrap align-items-center gap-2 mb-3"><div class="me-auto"><h5 class="mb-0">Order ' + esc(o.no) + '</h5><small class="text-muted">Placed ' + esc(LF.fmtDate(o.at)) + '</small></div>' + pill(o.status) + '</div>' +
      stepper(o, true) + trackMapHtml(o) +
      '<div class="row g-3 mb-3"><div class="col-md-6"><div class="inv-label">Delivery</div>' + esc(o.addr || '—') + (o.pin ? ' – PIN ' + esc(o.pin) : '') + (o.delDate ? '<br><b>' + esc(o.delDate) + '</b> · ' + esc(o.slot || '') : '') + (z ? '<br><small class="text-muted">Zone: ' + z + '</small>' : '') + '</div>' +
      '<div class="col-md-6"><div class="inv-label">Payment</div>' + esc(o.pay) + ' · <b>' + esc(o.payStatus) + '</b><br><b>' + money(o.total) + '</b> · ' + qtyUnits(o) + ' item(s)</div></div>' +
      '<div class="order-items mb-3">' + o.lines.map(function (l) { return '<span title="' + esc(l.name) + '">' + l.emoji + ' <small>×' + l.qty + '</small></span>'; }).join('') + '</div>' +
      '<div class="d-flex gap-2 flex-wrap"><button class="btn btn-sm btn-green bill-btn" data-no="' + esc(o.no) + '"><i class="bi bi-receipt"></i> View bill</button>' +
      '<button class="btn btn-sm btn-outline-secondary reorder-btn" data-no="' + esc(o.no) + '"><i class="bi bi-arrow-repeat"></i> Reorder</button>' +
      (LF.canCancel(o) ? '<button class="btn btn-sm btn-outline-danger cancel-btn" data-no="' + esc(o.no) + '">Cancel order</button>' : '') + '</div></div>';
  }
  function canSee(o) { var u = LF.user(); return verified[o.no] || (u && (u.role === 'admin' || o.uid === u.id || (o.email && o.email.toLowerCase() === u.email))); }
  views.track = function (no) {
    var o = no ? LF.findOrder(no) : null, res = '';
    if (no && !o) { res = '<div class="alert alert-danger">No order “' + esc(no) + '” found on this device.</div>'; }
    else if (o && canSee(o)) { res = trackResult(o); }
    else if (o) { res = '<div class="alert alert-warning">To see this order, confirm the phone number or email used at checkout.</div>'; }
    return '<div class="container trk"><h2 class="section-title mb-1">Track your order</h2><p class="text-muted">Enter your order number and the phone or email you used when ordering.</p>' +
      '<form id="trackForm2" class="row g-2 mb-4" novalidate><div class="col-md-4"><input class="form-control" id="tkNo" placeholder="Order number (LF-XXXXXX)" value="' + esc(no || '') + '" required></div>' +
      '<div class="col-md-5"><input class="form-control" id="tkVerify" placeholder="Phone or email used at checkout"' + (o && canSee(o) ? ' disabled' : '') + '></div><div class="col-md-3"><button class="btn btn-green w-100" type="submit">Track order</button></div></form>' +
      '<small id="tkMsg" class="d-block text-danger mb-2"></small>' + res +
      '<p class="text-muted small mt-4">Orders are stored in this browser for the demo. Status changes made in the dashboard show up here.</p></div>';
  };
  $(document).on('submit', '#trackForm2', function (e) {
    e.preventDefault(); var no = $.trim($('#tkNo').val()), o = LF.findOrder(no);
    if (!no) { return; }
    if (!o) { location.hash = '#/track/' + encodeURIComponent(no); return route(); }
    if (!canSee(o)) {
      var v = $.trim($('#tkVerify').val()).toLowerCase(), digits = v.replace(/\D/g, '');
      var ok = v && ((o.email && o.email.toLowerCase() === v) || (digits.length >= 4 && (o.phone || '').replace(/\D/g, '').slice(-digits.length) === digits.slice(-Math.min(digits.length, 11))));
      if (!ok) { return $('#tkMsg').text('Those details don’t match this order.'); }
      verified[o.no] = true;
    }
    if (location.hash === '#/track/' + o.no) { route(); } else { location.hash = '#/track/' + o.no; }
  });

  /* =========================================================
     Admin panel
     ========================================================= */
  var AD_TABS = [['dashboard', 'Dashboard', 'bi-speedometer2'], ['products', 'Products', 'bi-box-seam'], ['categories', 'Categories', 'bi-grid'], ['orders', 'Orders', 'bi-receipt'], ['coupons', 'Coupons', 'bi-ticket-perforated'], ['zones', 'Delivery zones', 'bi-geo-alt'], ['customers', 'Customers', 'bi-people'], ['logins', 'Logins', 'bi-clock-history']];
  var adLogin = { type: '', role: '' };
  var adProd = { q: '', cat: '', stock: '' };
  function live(o) { return o.status !== 'Cancelled'; }
  function soldMap() {
    var m = {}; LF.db.orders.filter(live).forEach(function (o) { o.lines.forEach(function (l) { m[l.pid] = (m[l.pid] || 0) + l.qty * ((LF.VARIANTS[l.v || 0] || LF.VARIANTS[0]).u); }); }); return m;
  }
  function stockBadge(p) {
    return p.stock <= 0 ? '<span class="badge text-bg-danger">Out of stock</span>' : p.stock <= 5 ? '<span class="badge text-bg-warning">Low · ' + p.stock + '</span>' : '<span class="badge text-bg-success">In stock · ' + p.stock + '</span>';
  }
  function prodFiltered() {
    var q = adProd.q.toLowerCase();
    return LF.db.products.filter(function (p) {
      return (!q || p.name.toLowerCase().indexOf(q) > -1 || String(p.id) === q) && (!adProd.cat || p.cat === adProd.cat) &&
        (!adProd.stock || (adProd.stock === 'in' && p.stock > 5) || (adProd.stock === 'low' && p.stock > 0 && p.stock <= 5) || (adProd.stock === 'out' && p.stock <= 0));
    });
  }
  function prodCount(list) { return list.length + ' of ' + LF.db.products.length + ' products'; }
  function prodRows() {
    var list = prodFiltered();
    $('#adProdCount').text(prodCount(list));
    return rowsHtml(list, 'No products match these filters.');
  }
  function rowsHtml(list, empty) {
    return list.length ? list.map(function (p) {
      return '<tr><td><span class="ad-thumb">' + LF.visual(p) + '</span></td><td><b>' + esc(p.name) + '</b><small class="d-block text-muted">ID #' + p.id + '</small></td><td class="text-capitalize">' + esc(LF.catName(p.cat)) + '</td>' +
        '<td><b>' + money(p.price) + '</b>' + (p.old > p.price ? '<small class="d-block text-muted"><del>' + money(p.old) + '</del> −' + LF.off(p) + '%</small>' : '') + '</td>' +
        '<td><input type="number" min="0" class="form-control form-control-sm ad-stock" data-id="' + p.id + '" value="' + p.stock + '" aria-label="Stock for ' + esc(p.name) + '"><div class="mt-1">' + stockBadge(p) + '</div></td>' +
        '<td><div class="form-check form-switch"><input class="form-check-input ad-best" type="checkbox" data-id="' + p.id + '"' + (p.best ? ' checked' : '') + ' aria-label="Best selling"></div></td>' +
        '<td class="text-nowrap text-end"><div class="btn-group btn-group-sm"><button class="btn btn-outline-success ad-view" data-id="' + p.id + '" title="View"><i class="bi bi-eye"></i><span class="d-none d-xl-inline"> View</span></button><button class="btn btn-outline-secondary ad-edit" data-id="' + p.id + '" title="Edit"><i class="bi bi-pencil"></i><span class="d-none d-xl-inline"> Edit</span></button><button class="btn btn-outline-danger ad-del" data-id="' + p.id + '" title="Delete"><i class="bi bi-trash"></i><span class="d-none d-xl-inline"> Delete</span></button></div></td></tr>';
    }).join('') : '<tr><td colspan="7" class="text-center text-muted py-4">' + empty + '</td></tr>';
  }
  function prodTable(bodyId, rows) {
    return '<div class="table-responsive"><table class="table ad-table align-middle mb-0"><thead><tr><th></th><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Best</th><th class="text-end">Actions</th></tr></thead><tbody id="' + bodyId + '">' + rows + '</tbody></table></div>';
  }

  /* =========================================================
     Cities We Serve (#/cities) – logged-in customers and admins only
     ========================================================= */
  var cityQ = '';
  function cityGroups(q) {
    var g = {}, list = (window.MND_CITIES || []).filter(function (c) { return !q || c.toLowerCase().indexOf(q) > -1; });
    list.forEach(function (c) { var k = /[a-z]/i.test(c.charAt(0)) ? c.charAt(0).toUpperCase() : '#'; (g[k] = g[k] || []).push(c); });
    return { g: g, n: list.length };
  }
  function cityListHtml() {
    var q = cityQ.toLowerCase(), r = cityGroups(q), keys = Object.keys(r.g).sort();
    $('#cityCount').text(q ? r.n + ' of ' + (window.MND_CITIES || []).length + ' cities match “' + cityQ + '”' : r.n + ' cities and districts');
    $('#cityLetters a').each(function () { $(this).toggleClass('disabled', !r.g[$(this).data('l')]); });
    if (!keys.length) { return '<p class="text-muted text-center py-4 mb-0">No city matches “' + esc(cityQ) + '”.</p>'; }
    return keys.map(function (k) {
      return '<div class="city-group" id="city-' + k + '"><h3>' + k + '</h3><ul>' + r.g[k].map(function (c) {
        var home = /^hyderabad/i.test(c);
        return '<li' + (home ? ' class="home"' : '') + '>' + esc(c) + (home ? ' <span class="badge text-bg-success">Our store</span>' : '') + '</li>';
      }).join('') + '</ul></div>';
    }).join('');
  }
  views.cities = function () {
    if (!LF.user()) {
      return '<div class="container py-5"><div class="admin-login mx-auto text-center"><span class="al-icon"><i class="bi bi-geo-alt"></i></span><h3 class="mt-2 mb-1">Cities We Serve</h3>' +
        '<p class="text-muted small mb-4">Please log in to see the list of cities we serve.</p><button type="button" class="btn btn-green w-100 login-btn"><i class="bi bi-person"></i> Login / Sign up</button></div></div>';
    }
    var letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    return '<div class="container cities-page"><div class="cities-hero"><div><span class="eyebrow">Delivery network</span><h1 class="section-title mb-1"><span>Cities</span> We Serve</h1>' +
      '<p class="text-muted mb-0">Our store is in Ameerpet, Hyderabad. Delivery to your address depends on its pincode – enter it in the cart or at checkout to see the fee and delivery day.</p></div>' +
      '<div class="ad-search cities-search"><i class="bi bi-search"></i><input type="search" class="form-control" id="cityQ" placeholder="Search your city or district" value="' + esc(cityQ) + '" aria-label="Search cities"></div></div>' +
      '<nav class="city-letters" id="cityLetters" aria-label="Jump to letter">' + letters.map(function (l) { return '<a href="#city-' + l + '" data-l="' + l + '">' + l + '</a>'; }).join('') + '</nav>' +
      '<small class="text-muted d-block mb-3" id="cityCount"></small><div id="cityList"></div></div>';
  };
  $(document).on('input', '#cityQ', function () { cityQ = $.trim(this.value); $('#cityList').html(cityListHtml()); });
  $(document).on('click', '#cityLetters a', function (e) {   // jump without changing the page hash
    e.preventDefault(); var $t = $('#city-' + $(this).data('l')); if ($t.length) { $('html, body').animate({ scrollTop: $t.offset().top - 130 }, 300); }
  });

  /* ---------- customer details (#/admin/customers/ID) ---------- */
  var custQ = '';
  var NOTE_TPL = {
    order: ['Update on your order', 'Hi {name}, your latest order {order} is now: {status}. Thank you for shopping with MND Organic!'],
    offer: ['A special offer for you', 'Hi {name}, enjoy 10% off your next order with code FRESH10. Fresh organic produce from Ameerpet, delivered to your door.'],
    stock: ['Back in stock', 'Hi {name}, good news – items you like are back in stock. Order now before they sell out!'],
    thanks: ['Thank you', 'Hi {name}, thank you for being an MND Organic customer. We hope you loved your groceries!'],
    custom: ['', '']
  };
  function custOrders(u) { return LF.db.orders.filter(function (o) { return o.uid === u.id || (!o.uid && o.email && o.email.toLowerCase() === u.email); }).slice().reverse(); }
  function fillTpl(t, u) {
    var o = custOrders(u)[0];
    return t.replace(/\{name\}/g, (u.name || '').split(' ')[0]).replace(/\{order\}/g, o ? o.no : '').replace(/\{status\}/g, o ? o.status : '');
  }
  function customerView(id) {
    var u = LF.db.users.filter(function (x) { return x.id === id; })[0];
    if (!u) { return '<a href="#/admin/customers" class="btn btn-sm btn-light mb-3"><i class="bi bi-arrow-left"></i> All customers</a><div class="alert alert-warning">Customer not found.</div>'; }
    var os = custOrders(u), liveOs = os.filter(live), spent = liveOs.reduce(function (t, o) { return t + o.total; }, 0), notes = LF.notesFor(u);
    var logins = LF.db.logins.filter(function (l) { return l.uid === u.id; }).slice(0, 5);
    return '<a href="#/admin/customers" class="btn btn-sm btn-light mb-3"><i class="bi bi-arrow-left"></i> All customers</a>' +
      '<div class="cust-head"><span>' + avatar(u, 'avatar-lg') + '</span><div class="me-auto"><h4 class="mb-0">' + esc(u.name) + ' ' + (u.role === 'admin' ? '<span class="badge text-bg-success">admin</span>' : '<span class="badge text-bg-light">customer</span>') + '</h4>' +
      '<div class="small text-muted"><i class="bi bi-envelope"></i> ' + esc(u.email) + (u.phone ? ' · <i class="bi bi-telephone"></i> ' + esc(u.phone) : '') + '</div>' +
      '<div class="small text-muted">Joined ' + esc(new Date(u.created).toLocaleDateString()) + (u.source ? ' · from ' + esc(u.source) : '') + ' · Last login ' + (u.lastLogin ? esc(LF.fmtDate(u.lastLogin)) : 'never') + '</div></div>' +
      '<a href="#custNotify" class="btn btn-green btn-sm" id="custNotifyJump"><i class="bi bi-megaphone"></i> Send notification</a></div>' +
      '<div class="row g-3 my-1">' + [['Orders', liveOs.length, 'bi-bag-check'], ['Total spent', money(spent), 'bi-cash-stack'], ['Avg. order', money(liveOs.length ? spent / liveOs.length : 0), 'bi-graph-up'], ['Addresses', u.addresses.length, 'bi-geo-alt'], ['Logins', u.loginCount || 0, 'bi-box-arrow-in-right'], ['Notifications', notes.length, 'bi-bell']].map(function (k) {
        return '<div class="col-6 col-md-4 col-xl-2"><div class="kpi"><i class="bi ' + k[2] + '"></i><b>' + k[1] + '</b><small>' + k[0] + '</small></div></div>';
      }).join('') + '</div>' +
      // orders
      '<div class="panel mt-3"><h6>Orders <small class="text-muted fw-normal">(' + os.length + ')</small></h6>' + (os.length ? '<div class="table-responsive"><table class="table ad-table align-middle mb-0"><thead><tr><th>Order</th><th>Items</th><th>Delivery</th><th>Payment</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>' + os.map(function (o) {
        return '<tr><td><b>' + esc(o.no) + '</b><small class="d-block text-muted">' + esc(LF.fmtDate(o.at)) + '</small></td><td class="cust-items">' + o.lines.map(function (l) { return '<span title="' + esc(l.name) + '">' + esc(l.emoji || '🛒') + '<small>×' + l.qty + '</small></span>'; }).join('') + '</td>' +
          '<td>' + esc(o.delDate || '—') + '<small class="d-block text-muted">' + esc(o.addr || '') + (o.pin ? ' – ' + esc(o.pin) : '') + '</small></td><td>' + esc(o.pay) + '<small class="d-block text-muted">' + esc(o.payStatus) + '</small></td><td><b>' + money(o.total) + '</b></td>' +
          '<td><select class="form-select form-select-sm ad-status" data-no="' + esc(o.no) + '"' + (o.status === 'Cancelled' ? ' disabled' : '') + ' aria-label="Order status">' + LF.STEPS.concat(['Cancelled']).map(function (s) { return '<option' + (s === o.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></td>' +
          '<td class="text-nowrap text-end"><a class="btn btn-sm btn-outline-success" href="#/track/' + encodeURIComponent(o.no) + '" title="Track on map"><i class="bi bi-geo-alt"></i></a> <button class="btn btn-sm btn-green bill-btn" data-no="' + esc(o.no) + '">Bill</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="text-muted small mb-0">This customer has not placed any orders yet.</p>') + '</div>' +
      '<div class="row g-3 mt-0">' +
      // addresses
      '<div class="col-lg-5"><div class="panel h-100"><h6>Saved addresses <small class="text-muted fw-normal">(' + u.addresses.length + ')</small></h6>' + (u.addresses.length ? u.addresses.map(function (a) {
        var z = LF.zoneFor(a.pin);
        return '<div class="addr-card mb-2"><b>' + esc(a.label) + '</b><div>' + esc(a.name) + (a.phone ? ' · ' + esc(a.phone) : '') + '</div><div class="text-muted small">' + esc(a.addr) + ' – PIN ' + esc(a.pin) + '</div>' +
          '<small class="' + (z ? 'text-success' : 'text-danger') + '"><i class="bi ' + (z ? 'bi-check-circle' : 'bi-x-circle') + '"></i> ' + (z ? esc(z.name) + ' · fee ' + money(z.fee) : 'Outside our delivery zones') + '</small></div>';
      }).join('') : '<p class="text-muted small mb-0">No saved addresses.</p>') +
      (logins.length ? '<h6 class="mt-3">Recent logins</h6>' + logins.map(function (l) { return '<div class="d-flex justify-content-between small py-1 border-bottom"><span>' + esc(l.type) + '</span><span class="text-muted">' + esc(LF.fmtDate(l.at)) + '</span></div>'; }).join('') : '') + '</div></div>' +
      // notifications
      '<div class="col-lg-7"><div class="panel h-100" id="custNotify"><h6><i class="bi bi-megaphone"></i> Send a notification</h6>' +
      '<form id="noteForm" class="row g-2" data-uid="' + u.id + '" novalidate><div class="col-sm-5"><select class="form-select form-select-sm" id="nTpl" aria-label="Template"><option value="custom">Custom message</option><option value="order"' + (os.length ? '' : ' disabled') + '>Order update</option><option value="offer">Special offer</option><option value="stock">Back in stock</option><option value="thanks">Thank you</option></select></div>' +
      '<div class="col-sm-7"><input class="form-control form-control-sm" id="nTitle" placeholder="Title" maxlength="60" required></div>' +
      '<div class="col-12"><textarea class="form-control form-control-sm" id="nMsg" rows="3" maxlength="500" placeholder="Write your message…" required></textarea><small class="text-muted"><span id="nLen">0</span>/500</small></div>' +
      '<div class="col-12 d-flex flex-wrap gap-3 align-items-center small"><span class="text-muted">Send via:</span>' +
      '<label class="form-check-label"><input class="form-check-input me-1 n-ch" type="checkbox" value="In-app" checked disabled> In-app</label>' +
      '<label class="form-check-label"><input class="form-check-input me-1 n-ch" type="checkbox" value="Email"' + (u.email ? ' checked' : ' disabled') + '> Email</label>' +
      '<label class="form-check-label"><input class="form-check-input me-1 n-ch" type="checkbox" value="SMS"' + (u.phone ? '' : ' disabled') + '> SMS' + (u.phone ? '' : ' (no phone)') + '</label>' +
      '<button class="btn btn-green btn-sm ms-auto" type="submit"><i class="bi bi-send"></i> Send</button></div>' +
      '<div class="col-12"><small class="text-muted"><i class="bi bi-info-circle"></i> In-app messages appear in the customer\'s Notifications. Email and SMS are simulated in this demo – nothing is actually sent.</small></div></form>' +
      '<h6 class="mt-4">Notification history <small class="text-muted fw-normal">(' + notes.length + ')</small></h6><div class="cust-notes">' + (notes.length ? notes.map(function (n) {
        return '<div class="note"><i class="bi ' + (n.by ? 'bi-megaphone' : 'bi-envelope') + '"></i><div class="flex-grow-1">' + (n.title ? '<b class="d-block">' + esc(n.title) + '</b>' : '') + esc(n.msg) +
          '<small class="d-block text-muted">' + esc(LF.fmtDate(n.at)) + ' · ' + (n.by ? 'sent by ' + esc(n.by) + ' via ' + esc((n.ch || ['In-app']).join(', ')) + ' · ' + (n.read ? '<span class="text-success">read</span>' : 'unread') : 'automatic') + '</small></div></div>';
      }).join('') : '<p class="text-muted small mb-0">No notifications yet.</p>') + '</div></div></div></div>';
  }
  $(document).on('input', '#custQ', function () {
    custQ = $.trim(this.value); var q = custQ.toLowerCase();
    $('#custBody .cust-row').each(function () { this.hidden = !!q && String($(this).data('q')).indexOf(q) < 0; });
  });
  $(document).on('click', '#custBody .cust-row', function (e) { if (!$(e.target).closest('a, button').length) { location.hash = '#/admin/customers/' + $(this).data('id'); } });
  $(document).on('click', '#custNotifyJump', function (e) { e.preventDefault(); $('html, body').animate({ scrollTop: $('#custNotify').offset().top - 120 }, 300); $('#nMsg').trigger('focus'); });
  $(document).on('change', '#nTpl', function () {
    var u = LF.db.users.filter(function (x) { return x.id === $('#noteForm').data('uid'); })[0], t = NOTE_TPL[this.value];
    $('#nTitle').val(t[0]); $('#nMsg').val(fillTpl(t[1], u)).trigger('input');
  });
  $(document).on('input', '#nMsg', function () { $('#nLen').text(this.value.length); });
  $(document).on('submit', '#noteForm', function (e) {
    e.preventDefault(); if (!this.checkValidity()) { $(this).addClass('was-validated'); return; }
    var u = LF.db.users.filter(function (x) { return x.id === $(this).data('uid'); }.bind(this))[0]; if (!u) { return; }
    var ch = $('.n-ch:checked').map(function () { return this.value; }).get();
    LF.sendNote(u, $.trim($('#nTitle').val()), $.trim($('#nMsg').val()), ch);
    toast('Notification sent to ' + u.name.split(' ')[0] + ' (' + ch.join(', ') + ')'); route();
  });

  /* ---------- login activity (stored as JSON with date-time) ---------- */
  var LOGIN_TYPES = { login: ['Login', 'text-bg-success', 'bi-box-arrow-in-right'], signup: ['Sign up', 'text-bg-primary', 'bi-person-plus'], logout: ['Logout', 'text-bg-secondary', 'bi-box-arrow-right'] };
  function loginsView() {
    var all = LF.db.logins, today = new Date().toDateString(), ins = all.filter(function (l) { return l.type !== 'logout'; });
    var todayIns = ins.filter(function (l) { return new Date(l.at).toDateString() === today; });
    var list = all.filter(function (l) { return (!adLogin.type || l.type === adLogin.type) && (!adLogin.role || l.role === adLogin.role); });
    var sel = function (id, cur, opts) { return '<select class="form-select form-select-sm" id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; };
    return '<div class="row g-3 mb-3">' + [['Logins today', todayIns.length, 'bi-box-arrow-in-right'], ['Users today', Object.keys(todayIns.reduce(function (m, l) { m[l.uid] = 1; return m; }, {})).length, 'bi-person-check'], ['Total logins', ins.length, 'bi-clock-history'], ['Accounts', LF.db.users.length, 'bi-people']].map(function (k) {
      return '<div class="col-6 col-lg-3"><div class="kpi"><i class="bi ' + k[2] + '"></i><b>' + k[1] + '</b><small>' + k[0] + '</small></div></div>';
    }).join('') + '</div><div class="panel"><div class="ad-toolbar">' +
      sel('adLoginType', adLogin.type, [['', 'All events'], ['login', 'Logins'], ['signup', 'Sign ups'], ['logout', 'Logouts']]) +
      sel('adLoginRole', adLogin.role, [['', 'All roles'], ['customer', 'Customers'], ['admin', 'Admins']]) +
      '<div class="ms-md-auto d-flex gap-2 flex-wrap"><button class="btn btn-sm btn-outline-success" id="exportLogins"><i class="bi bi-filetype-json"></i> Export logins JSON</button><button class="btn btn-sm btn-outline-success" id="exportUsers"><i class="bi bi-filetype-json"></i> Export users JSON</button></div></div>' +
      '<small class="text-muted d-block mb-2">' + list.length + ' record' + (list.length === 1 ? '' : 's') + ' · newest first · last 500 kept in this browser</small>' +
      '<div class="table-responsive"><table class="table ad-table align-middle mb-0"><thead><tr><th>Date &amp; time</th><th>User</th><th>Role</th><th>Event</th></tr></thead><tbody>' +
      (list.length ? list.map(function (l) {
        var t = LOGIN_TYPES[l.type] || [l.type, 'text-bg-light', 'bi-dot'];
        return '<tr><td><b>' + esc(LF.fmtDate(l.at)) + '</b><small class="d-block text-muted">' + esc(l.at) + '</small></td><td>' + esc(l.name) + '<small class="d-block text-muted">' + esc(l.email) + '</small></td><td>' + (l.role === 'admin' ? '<span class="badge text-bg-success">admin</span>' : 'customer') + '</td><td><span class="badge ' + t[1] + '"><i class="bi ' + t[2] + '"></i> ' + t[0] + '</span></td></tr>';
      }).join('') : '<tr><td colspan="4" class="text-center text-muted py-4">No login records yet.</td></tr>') + '</tbody></table></div></div>';
  }
  $(document).on('change', '#adLoginType, #adLoginRole', function () { adLogin[this.id === 'adLoginType' ? 'type' : 'role'] = this.value; route(); });
  $(document).on('click', '#exportLogins', function () {
    download('mnd-login-activity.json', JSON.stringify({ exported: new Date().toISOString(), logins: LF.db.logins }, null, 2), 'application/json');
  });
  $(document).on('click', '#exportUsers', function () {   // password hashes and photos are left out
    var users = LF.db.users.map(function (u) { return { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, created: u.created, lastLogin: u.lastLogin || null, loginCount: u.loginCount || 0, addresses: u.addresses }; });
    download('mnd-users.json', JSON.stringify({ exported: new Date().toISOString(), users: users }, null, 2), 'application/json');
  });

  /* ---------- categories: cards → product list ---------- */
  var CAT_INFO = {
    vegetables: ['🥦', '#e6f6e9'], fruits: ['🍎', '#fdeceb'], meat: ['🥩', '#fbe9e4'], fish: ['🐟', '#e6f1fb'], drinks: ['🧃', '#fff4dc'],
    spices: ['🌶️', '#fdefe2'], nuts: ['🥜', '#f6eee3'], dairy: ['🥛', '#eef3fa'], packaged: ['🍯', '#fbf3dc'], kitchen: ['🍳', '#e4ecf7'],
    staples: ['🌾', '#f7f0dc'], oils: ['🫙', '#fdf5d8'], sugarsalt: ['🧂', '#eef2f6'], snacks: ['🍪', '#fbeede'], personal: ['🧴', '#eaf3fb'],
    cleaning: ['🧽', '#e6f5f3'], baby: ['👶', '#fcecf3'], pooja: ['🪔', '#fff0dc'], dailyneeds: ['🔋', '#eef0f4'],
    canned: ['🥫', '#fdebe7'], sauces: ['🍯', '#fff3dc'], bakery: ['🥐', '#fbf0e0'], baking: ['🧁', '#fdeef4'], frozen: ['🧊', '#e6f3fb'], pets: ['🐾', '#f1ece6']
  };
  var adCatQ = '';
  var catName = LF.catName;
  function catInfo(c) { var x = LF.customCat(c); return x ? [esc(x.emoji), x.color] : CAT_INFO[c] || ['🛒', '#eef2ef']; }
  function catTools(c) {   // edit / delete buttons for categories made in the dashboard
    return LF.customCat(c) ? '<button type="button" class="btn btn-sm btn-outline-secondary cat-edit" data-key="' + c + '"><i class="bi bi-pencil"></i> Edit</button><button type="button" class="btn btn-sm btn-outline-danger cat-del" data-key="' + c + '"><i class="bi bi-trash"></i> Delete</button>' : '';
  }
  function catProducts(c) { return LF.db.products.filter(function (p) { return p.cat === c; }); }
  function catRows(c) {
    var q = adCatQ.toLowerCase(), all = catProducts(c), list = all.filter(function (p) { return !q || p.name.toLowerCase().indexOf(q) > -1 || String(p.id) === q; });
    $('#adCatCount').text(list.length + ' of ' + all.length + ' products');
    return rowsHtml(list, all.length ? 'No products match your search.' : 'No products in this category yet.');
  }
  function categoriesView(sub) {
    if (sub && LF.CATS.indexOf(sub) > -1) {
      var all = catProducts(sub), info = catInfo(sub);
      return '<a href="#/admin/categories" class="btn btn-sm btn-light mb-3"><i class="bi bi-arrow-left"></i> All categories</a>' +
        '<div class="adc-head" style="--cat-bg:' + info[1] + '"><span class="adc-icon">' + info[0] + '</span><div class="me-auto"><h4 class="mb-0">' + esc(catName(sub)) + '</h4>' + (LF.customCat(sub) ? '<span class="badge text-bg-light">Custom</span>' : '') + '<small class="text-muted">' + all.length + ' products · ' +
        all.filter(function (p) { return p.stock <= 0; }).length + ' out of stock · stock value ' + money(all.reduce(function (t, p) { return t + p.price * p.stock; }, 0)) + '</small></div>' +
        '<div class="d-flex gap-2 flex-wrap">' + catTools(sub) + '<button class="btn btn-green btn-sm" id="addProdCat" data-cat="' + sub + '"><i class="bi bi-plus-lg"></i> Add to ' + esc(catName(sub)) + '</button></div></div>' +
        '<div class="panel mt-3"><div class="ad-toolbar"><div class="ad-search"><i class="bi bi-search"></i><input type="search" class="form-control form-control-sm" id="adCatQ" data-cat="' + sub + '" placeholder="Search in ' + catName(sub) + '" value="' + esc(adCatQ) + '" aria-label="Search in category"></div></div>' +
        '<small class="text-muted d-block mb-2" id="adCatCount">' + all.length + ' of ' + all.length + ' products</small>' + prodTable('adCatBody', catRows(sub)) + '</div>';
    }
    adCatQ = '';
    return '<div class="d-flex align-items-center flex-wrap gap-2 mb-3"><p class="text-muted small mb-0 me-auto">Click a category to open its product list. ' + LF.CATS.length + ' categories (' + LF.db.cats.length + ' custom).</p><button class="btn btn-green btn-sm" id="newCat"><i class="bi bi-plus-lg"></i> New category</button></div><div class="row g-3">' + LF.CATS.map(function (c) {
      var ps = catProducts(c), info = catInfo(c), low = ps.filter(function (p) { return p.stock > 0 && p.stock <= 5; }).length, out = ps.filter(function (p) { return p.stock <= 0; }).length;
      return '<div class="col-6 col-md-4 col-xl-3"><div class="adc-wrap">' + (LF.customCat(c) ? '<div class="adc-tools">' + catTools(c) + '</div>' : '') + '<a class="adc-card" href="#/admin/categories/' + c + '" style="--cat-bg:' + info[1] + '"><span class="adc-icon">' + info[0] + '</span><b>' + esc(catName(c)) + (LF.customCat(c) ? ' <span class="badge text-bg-light fw-normal">Custom</span>' : '') + '</b><span class="adc-count">' + ps.length + ' product' + (ps.length === 1 ? '' : 's') + '</span>' +
        '<span class="adc-meta">' + (out ? '<span class="badge text-bg-danger">' + out + ' out</span>' : '') + (low ? '<span class="badge text-bg-warning">' + low + ' low</span>' : '') + (!out && !low && ps.length ? '<span class="badge text-bg-success">All in stock</span>' : '') + '</span>' +
        '<span class="adc-thumbs">' + ps.slice(0, 5).map(function (p) { return '<span>' + (p.img ? '<img src="' + esc(p.img) + '" alt="">' : p.emoji) + '</span>'; }).join('') + '</span><span class="adc-open">Open list <i class="bi bi-arrow-right"></i></span></a></div></div>';
    }).join('') + '<div class="col-6 col-md-4 col-xl-3"><button type="button" class="adc-new" id="newCat2"><i class="bi bi-plus-circle"></i><b>Create a category</b><small>Name, icon and colour</small></button></div></div>';
  }
  // create / edit / delete custom categories
  var catModal = bootstrap.Modal.getOrCreateInstance('#catModal'), catDelModal = bootstrap.Modal.getOrCreateInstance('#catDelModal');
  function catPreview() { $('#cPreview').css('--cat-bg', $('#cColor').val()).find('span').text($.trim($('#cEmoji').val()) || '🛒').end().find('b').text($.trim($('#cgName').val()) || 'Category name'); }
  function openCat(key) {
    var x = key ? LF.customCat(key) : null;
    $('#catTitle').text(x ? 'Edit category' : 'New category'); $('#cKey').val(x ? x.key : ''); $('#cgName').val(x ? x.name : ''); $('#cEmoji').val(x ? x.emoji : '🛒');
    $('#cColor').val(x ? x.color : '#e8f5e9'); $('#cDesc').val(x ? x.desc : ''); $('#cHome').prop('checked', x ? x.home : true); $('#cMsg').text(''); $('#catForm').removeClass('was-validated');
    catPreview(); catModal.show();
  }
  $(document).on('click', '#newCat, #newCat2', function () { openCat(); });
  $(document).on('click', '.cat-edit', function (e) { e.preventDefault(); openCat($(this).data('key')); });
  $('#cgName, #cEmoji, #cColor').on('input', catPreview);
  $(document).on('click', '.emoji-pick button', function () { $('#cEmoji').val($(this).text()); catPreview(); });
  $('#catForm').on('submit', function (e) {
    e.preventDefault(); if (!this.checkValidity()) { $(this).addClass('was-validated'); return; }
    var key = $('#cKey').val(), r = LF.saveCat({ name: $('#cgName').val(), emoji: $('#cEmoji').val(), color: $('#cColor').val(), desc: $('#cDesc').val(), home: $('#cHome').is(':checked') }, key);
    if (r.error) { return $('#cMsg').text(r.error); }
    catModal.hide(); toast(key ? 'Category updated' : 'Category “' + r.cat.name + '” created'); refreshShop();
    if (key) { route(); } else { location.hash = '#/admin/categories/' + r.cat.key; }
  });
  $(document).on('click', '.cat-del', function (e) {
    e.preventDefault(); var key = $(this).data('key'), x = LF.customCat(key), n = catProducts(key).length; if (!x) { return; }
    $('#cdMsg').html('Delete the category <b>' + esc(x.name) + '</b>?' + (n ? ' Its <b>' + n + '</b> product' + (n === 1 ? '' : 's') + ' will move to the category below.' : ' It has no products.'));
    $('#cdMoveWrap').toggleClass('d-none', !n);
    $('#cdMove').html(LF.CATS.filter(function (c) { return c !== key; }).map(function (c) { return '<option value="' + c + '"' + (c === 'packaged' ? ' selected' : '') + '>' + esc(LF.catName(c)) + '</option>'; }).join(''));
    $('#cdOk').data('key', key); catDelModal.show();
  });
  $('#cdOk').on('click', function () {
    var key = $(this).data('key'), x = LF.customCat(key); if (!x) { return catDelModal.hide(); }
    var n = LF.deleteCat(key, $('#cdMove').val()); catDelModal.hide();
    toast('Deleted “' + x.name + '”' + (n ? ' · ' + n + ' product(s) moved' : ''), 'text-bg-dark'); refreshShop();
    if (location.hash === '#/admin/categories') { route(); } else { location.hash = '#/admin/categories'; }
  });
  $(document).on('input', '#adCatQ', function () { adCatQ = $.trim(this.value); $('#adCatBody').html(catRows($(this).data('cat'))); });
  $(document).on('click', '#addProdCat', function () { openProd(null, $(this).data('cat')); });
  views.admin = function (tab) {
    if (!LF.isAdmin()) { return adminLoginPage(); }
    var parts = (tab || 'dashboard').split('/'), sub = parts[1] || ''; tab = parts[0]; var body = '', os = LF.db.orders;
    if (tab === 'dashboard') {
      var rev = os.filter(live).reduce(function (s, o) { return s + o.total; }, 0), n = os.filter(live).length;
      var open = os.filter(function (o) { return ['Confirmed', 'Packed', 'Out for delivery'].indexOf(o.status) > -1; }).length;
      var low = LF.db.products.filter(function (p) { return p.stock <= 5; });
      var days = [], max = 1;
      for (var i = 6; i >= 0; i--) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days.push({ d: d, t: 0 }); }
      os.filter(live).forEach(function (o) { var t = new Date(o.at); t.setHours(0, 0, 0, 0); days.forEach(function (x) { if (x.d.getTime() === t.getTime()) { x.t += o.total; } }); });
      days.forEach(function (x) { max = Math.max(max, x.t); });
      var sold = {}, soldName = {}; os.filter(live).forEach(function (o) { o.lines.forEach(function (l) { var k = l.pid != null ? l.pid : l.name; sold[k] = (sold[k] || 0) + l.qty; soldName[k] = l.name; }); });
      var top = Object.keys(sold).sort(function (a, b) { return sold[b] - sold[a]; }).slice(0, 5);
      // one clickable line: name opens the product's View popup, the icon opens its store page
      var quick = function (p, name, val, cls) {
        return '<div class="quick-row">' + (p ? '<button type="button" class="quick-name ad-view" data-id="' + p.id + '" title="View product">' + LF.visual(p) + ' <span>' + esc(p.name) + '</span></button><a class="quick-open" href="#/product/' + p.id + '" title="Open in store" aria-label="Open ' + esc(p.name) + ' in store"><i class="bi bi-box-arrow-up-right"></i></a>'
          : '<span class="quick-name text-muted">' + esc(name) + ' <small>(deleted)</small></span>') + '<b class="' + (cls || '') + '">' + val + '</b></div>';
      };
      body = '<div class="row g-3 mb-4">' + [['Revenue', money(rev), 'bi-cash-stack'], ['Orders', n, 'bi-bag-check', 'orders'], ['Avg. order', money(n ? rev / n : 0), 'bi-graph-up'], ['Open orders', open, 'bi-truck', 'orders'], ['Customers', LF.db.users.filter(function (u) { return u.role !== 'admin'; }).length, 'bi-people', 'customers'], ['Low stock', low.length, 'bi-exclamation-triangle', 'products']].map(function (k) {
        var inner = '<i class="bi ' + k[2] + '"></i><b>' + k[1] + '</b><small>' + k[0] + (k[3] ? ' <i class="bi bi-arrow-right-short"></i>' : '') + '</small>';
        return '<div class="col-6 col-lg-2">' + (k[3] ? '<a class="kpi kpi-link" href="#/admin/' + k[3] + '">' + inner + '</a>' : '<div class="kpi">' + inner + '</div>') + '</div>';
      }).join('') + '</div><div class="row g-4"><div class="col-lg-7"><div class="panel"><h6>Sales – last 7 days</h6><div class="bars">' + days.map(function (x) {
        return '<div class="bar"><span style="height:' + Math.round(x.t / max * 100) + '%" title="' + money(x.t) + '"></span><small>' + x.d.toLocaleDateString('en-US', { weekday: 'short' }) + '</small></div>';
      }).join('') + '</div></div></div><div class="col-lg-5"><div class="panel"><h6>Top products</h6>' + (top.length ? '<div class="quick-list">' + top.map(function (k) { return quick(LF.prod(k), soldName[k], sold[k]); }).join('') + '</div>' : '<small class="text-muted">No sales yet.</small>') +
        '<h6 class="mt-3">Low stock</h6>' + (low.length ? '<div class="quick-list">' + low.map(function (p) { return quick(p, p.name, p.stock ? p.stock : 'Out', p.stock ? 'text-warning' : 'text-danger'); }).join('') + '</div>' : '<small class="text-muted">All good.</small>') + '</div></div></div>' +
        '<div class="panel mt-4"><div class="d-flex align-items-center flex-wrap gap-2 mb-2"><h6 class="mb-0 me-auto">Recent orders <small class="text-muted fw-normal">(' + os.length + ')</small></h6><a href="#/admin/orders" class="btn btn-outline-success btn-sm">View all orders <i class="bi bi-arrow-right"></i></a></div>' +
        (os.length ? '<div class="table-responsive"><table class="table ad-table align-middle mb-0"><thead><tr><th>Order</th><th>Customer</th><th>Delivery</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>' + os.slice(-5).reverse().map(function (o) {
          return '<tr><td><b>' + esc(o.no) + '</b><small class="d-block text-muted">' + esc(LF.fmtDate(o.at)) + '</small></td><td>' + esc(o.name || '—') + '<small class="d-block text-muted">' + esc(o.phone || '') + '</small></td><td>' + esc(o.delDate || '—') + (o.pin ? '<small class="d-block text-muted">PIN ' + esc(o.pin) + '</small>' : '') + '</td><td><b>' + money(o.total) + '</b></td><td>' + pill(o.status) + '</td>' +
            '<td class="text-nowrap text-end"><a class="btn btn-sm btn-outline-success" href="#/track/' + encodeURIComponent(o.no) + '" title="Track on map"><i class="bi bi-geo-alt"></i></a> <button class="btn btn-sm btn-green bill-btn" data-no="' + esc(o.no) + '">Bill</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="text-muted small mb-0">No orders yet. Orders placed at checkout (in this browser) appear here and under <a href="#/admin/orders">Orders</a>.</p>') + '</div>' +
        '<div class="panel mt-4"><div class="d-flex align-items-center flex-wrap gap-2 mb-2"><h6 class="mb-0 me-auto">Products <small class="text-muted fw-normal">(' + LF.db.products.length + ')</small></h6><button class="btn btn-green btn-sm" id="addProd"><i class="bi bi-plus-lg"></i> Add product</button><a href="#/admin/products" class="btn btn-outline-success btn-sm">Manage all products <i class="bi bi-arrow-right"></i></a></div>' +
        '<div class="table-responsive"><table class="table ad-table align-middle mb-0"><thead><tr><th></th><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th class="text-end">Actions</th></tr></thead><tbody>' +
        (LF.db.products.length ? LF.db.products.slice().sort(function (a, b) { return b.id - a.id; }).slice(0, 8).map(function (p) {
          return '<tr><td><span class="ad-thumb">' + LF.visual(p) + '</span></td><td><b>' + esc(p.name) + '</b><small class="d-block text-muted">ID #' + p.id + '</small></td><td class="text-capitalize">' + esc(LF.catName(p.cat)) + '</td><td><b>' + money(p.price) + '</b></td><td>' + stockBadge(p) + '</td>' +
            '<td class="text-nowrap text-end"><div class="btn-group btn-group-sm"><button class="btn btn-outline-success ad-view" data-id="' + p.id + '" title="View"><i class="bi bi-eye"></i><span class="d-none d-xl-inline"> View</span></button><button class="btn btn-outline-secondary ad-edit" data-id="' + p.id + '" title="Edit"><i class="bi bi-pencil"></i><span class="d-none d-xl-inline"> Edit</span></button><button class="btn btn-outline-danger ad-del" data-id="' + p.id + '" title="Delete"><i class="bi bi-trash"></i><span class="d-none d-xl-inline"> Delete</span></button></div></td></tr>';
          }).join('') : '<tr><td colspan="6" class="text-center text-muted py-4">No products yet.</td></tr>') +
        '</tbody></table></div>' + (LF.db.products.length > 8 ? '<small class="text-muted d-block mt-2">Showing the 8 newest. <a href="#/admin/products">See all ' + LF.db.products.length + ' products</a></small>' : '') + '</div>' +
        '<div class="mt-4"><button class="btn btn-sm btn-outline-danger" id="resetDemo"><i class="bi bi-arrow-counterclockwise"></i> Reset demo data</button></div>';
    } else if (tab === 'logins') {
      body = loginsView();
    } else if (tab === 'categories') {
      body = categoriesView(sub);
    } else if (tab === 'orders') {
      var list = os.slice().reverse().filter(function (o) { return adFilter === 'All' || o.status === adFilter; });
      body = '<div class="d-flex gap-2 flex-wrap mb-3"><select class="form-select form-select-sm w-auto" id="adFilter">' + ['All'].concat(LF.STEPS, ['Cancelled']).map(function (s) { return '<option' + (s === adFilter ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select><button class="btn btn-sm btn-outline-success ms-auto" id="exportCsv"><i class="bi bi-download"></i> Export CSV</button></div>' +
        '<div class="table-responsive"><table class="table ad-table align-middle"><thead><tr><th>Order</th><th>Customer</th><th>Delivery</th><th>Payment</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>' + (list.length ? list.map(function (o) {
          return '<tr><td><b>' + esc(o.no) + '</b><small class="d-block text-muted">' + esc(LF.fmtDate(o.at)) + '</small></td><td>' + esc(o.name) + '<small class="d-block text-muted">' + esc(o.phone || '') + '</small></td><td>' + esc(o.delDate || '—') + '<small class="d-block text-muted">' + esc(o.slot || '') + '</small></td><td>' + esc(o.pay) + '<small class="d-block text-muted">' + esc(o.payStatus) + '</small></td><td><b>' + money(o.total) + '</b></td>' +
            '<td><select class="form-select form-select-sm ad-status" data-no="' + esc(o.no) + '"' + (o.status === 'Cancelled' ? ' disabled' : '') + '>' + LF.STEPS.concat(['Cancelled']).map(function (s) { return '<option' + (s === o.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></td><td><button class="btn btn-sm btn-green bill-btn" data-no="' + esc(o.no) + '">Bill</button></td></tr>';
        }).join('') : '<tr><td colspan="7" class="text-center text-muted py-4">No orders.</td></tr>') + '</tbody></table></div>';
    } else if (tab === 'products') {
      var ps = LF.db.products, inv = ps.reduce(function (s, p) { return s + p.price * p.stock; }, 0);
      body = '<div class="row g-3 mb-3">' + [['Total products', ps.length, 'bi-box-seam'], ['In stock', ps.filter(function (p) { return p.stock > 5; }).length, 'bi-check-circle'], ['Low stock', ps.filter(function (p) { return p.stock > 0 && p.stock <= 5; }).length, 'bi-exclamation-triangle'], ['Out of stock', ps.filter(function (p) { return p.stock <= 0; }).length, 'bi-x-circle'], ['Stock value', money(inv), 'bi-cash-stack'], ['Stock alerts', LF.db.notify.length, 'bi-bell']].map(function (k) {
        return '<div class="col-6 col-md-4 col-xl-2"><div class="kpi"><i class="bi ' + k[2] + '"></i><b>' + k[1] + '</b><small>' + k[0] + '</small></div></div>';
      }).join('') + '</div>' +
        '<div class="panel"><div class="ad-toolbar"><div class="ad-search"><i class="bi bi-search"></i><input type="search" class="form-control form-control-sm" id="adProdQ" placeholder="Search by name or ID" value="' + esc(adProd.q) + '" aria-label="Search products"></div>' +
        '<select class="form-select form-select-sm" id="adProdCat" aria-label="Filter by category"><option value="">All categories</option>' + LF.CATS.map(function (c) { return '<option value="' + c + '"' + (c === adProd.cat ? ' selected' : '') + '>' + LF.catName(c) + '</option>'; }).join('') + '</select>' +
        '<select class="form-select form-select-sm" id="adProdStock" aria-label="Filter by stock">' + [['', 'Any stock'], ['in', 'In stock'], ['low', 'Low stock'], ['out', 'Out of stock']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === adProd.stock ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
        '<button class="btn btn-green btn-sm ms-md-auto" id="addProd"><i class="bi bi-plus-lg"></i> Add product</button></div><small class="text-muted d-block mb-2" id="adProdCount">' + prodCount(prodFiltered()) + '</small>' +
        '<div class="table-responsive"><table class="table ad-table align-middle mb-0"><thead><tr><th></th><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Best</th><th class="text-end">Actions</th></tr></thead><tbody id="adProdBody">' + prodRows() + '</tbody></table></div></div>';
    } else if (tab === 'coupons') {
      body = '<form id="cpForm" class="row g-2 mb-4" novalidate><div class="col-sm-3"><input class="form-control" id="cpCode" placeholder="CODE" required pattern="[A-Za-z0-9]{3,12}"></div><div class="col-sm-2"><input class="form-control" id="cpPct" type="number" min="1" max="90" placeholder="% off" required></div><div class="col-sm-2"><input class="form-control" id="cpMin" type="number" min="0" placeholder="Min order $"></div><div class="col-sm-3"><input class="form-control" id="cpLabel" placeholder="Label (optional)"></div><div class="col-sm-2"><button class="btn btn-green w-100" type="submit">Add coupon</button></div></form>' +
        '<div class="table-responsive"><table class="table ad-table align-middle"><thead><tr><th>Code</th><th>Discount</th><th>Min order</th><th>Active</th><th></th></tr></thead><tbody>' + Object.keys(LF.db.coupons).map(function (k) {
          var c = LF.db.coupons[k]; return '<tr><td><b>' + esc(k) + '</b><small class="d-block text-muted">' + esc(c.label || '') + '</small></td><td>' + Math.round(c.pct * 100) + '%</td><td>' + money(c.min || 0) + '</td><td><div class="form-check form-switch"><input class="form-check-input cp-active" type="checkbox" data-code="' + esc(k) + '"' + (c.active ? ' checked' : '') + '></div></td><td><button class="btn btn-sm btn-outline-danger cp-del" data-code="' + esc(k) + '">Delete</button></td></tr>';
        }).join('') + '</tbody></table></div>';
    } else if (tab === 'zones') {
      body = '<p class="text-muted small">A pincode belongs to a zone when it starts with one of its prefixes (comma separated). Fee applies below the free-delivery amount. “Days” is the delivery time.</p>' + LF.db.zones.map(function (z) {
        return '<form class="zone-row row g-2 align-items-end" data-id="' + z.id + '"><div class="col-md-2"><label class="form-label small">Name</label><input class="form-control form-control-sm z-name" value="' + esc(z.name) + '"></div><div class="col-md-3"><label class="form-label small">Pincode prefixes</label><input class="form-control form-control-sm z-pins" value="' + esc(z.pins.join(', ')) + '"></div>' +
          '<div class="col-4 col-md-1"><label class="form-label small">Fee $</label><input type="number" step="0.01" min="0" class="form-control form-control-sm z-fee" value="' + z.fee + '"></div><div class="col-4 col-md-2"><label class="form-label small">Free over $</label><input type="number" min="0" class="form-control form-control-sm z-free" value="' + z.freeOver + '"></div><div class="col-4 col-md-1"><label class="form-label small">Days</label><input type="number" min="0" max="7" class="form-control form-control-sm z-eta" value="' + z.eta + '"></div>' +
          '<div class="col-md-3 text-nowrap"><button class="btn btn-sm btn-green" type="submit">Save</button> <button class="btn btn-sm btn-outline-danger z-del" type="button" data-id="' + z.id + '">Delete</button></div></form>';
      }).join('') + '<button class="btn btn-outline-success btn-sm mt-3" id="addZone"><i class="bi bi-plus-lg"></i> Add zone</button>';
    } else {
      if (sub) { body = customerView(sub); } else {
      body = '<div class="ad-toolbar"><div class="ad-search"><i class="bi bi-search"></i><input type="search" class="form-control form-control-sm" id="custQ" placeholder="Search name, email or phone" value="' + esc(custQ) + '" aria-label="Search customers"></div><small class="text-muted align-self-center ms-md-auto">Click a customer to see their orders, addresses and notifications.</small></div>' +
        '<div class="table-responsive"><table class="table ad-table align-middle"><thead><tr><th>Customer</th><th>Contact</th><th>Orders</th><th>Spent</th><th>Joined</th><th>Last login</th><th>Logins</th><th></th></tr></thead><tbody id="custBody">' + LF.db.users.map(function (u) {
        var uo = os.filter(function (o) { return (o.uid === u.id) && live(o); });
        return '<tr class="cust-row" data-id="' + u.id + '" data-q="' + esc((u.name + ' ' + u.email + ' ' + u.phone).toLowerCase()) + '"' + (custQ && (u.name + ' ' + u.email + ' ' + u.phone).toLowerCase().indexOf(custQ.toLowerCase()) < 0 ? ' hidden' : '') + '><td>' + avatar(u, 'avatar-sm') + ' ' + esc(u.name) + (u.role === 'admin' ? ' <span class="badge text-bg-success">admin</span>' : '') + '</td><td>' + esc(u.email) + '<small class="d-block text-muted">' + esc(u.phone) + '</small></td><td>' + uo.length + '</td><td>' + money(uo.reduce(function (s, o) { return s + o.total; }, 0)) + '</td><td>' + esc(new Date(u.created).toLocaleDateString()) + (u.source ? '<small class="d-block text-muted">from ' + esc(u.source) + '</small>' : '') + '</td><td>' + (u.lastLogin ? esc(LF.fmtDate(u.lastLogin)) : '<span class="text-muted">Never</span>') + '</td><td>' + (u.loginCount || 0) + '</td><td class="text-end"><a class="btn btn-sm btn-outline-success" href="#/admin/customers/' + u.id + '"><i class="bi bi-person-lines-fill"></i> View</a></td></tr>';
      }).join('') + '</tbody></table></div>';
      }
    }
    var cur = AD_TABS.filter(function (t) { return t[0] === tab; })[0] || AD_TABS[0];
    return '<div class="container-fluid dash"><aside class="dash-side"><div class="dash-brand"><img class="brand-mark" src="images/logo/logo-mark.svg" alt="" width="38" height="38"><span>MND <small>Organic</small></span></div><nav><ul>' +
      AD_TABS.map(function (t) { return '<li><a href="#/admin/' + t[0] + '" class="' + (t[0] === cur[0] ? 'active' : '') + '"><i class="bi ' + t[2] + '"></i> ' + t[1] + '</a></li>'; }).join('') +
      '</ul></nav><div class="dash-side-foot"><a href="#home"><i class="bi bi-shop"></i> View store</a></div></aside>' +
      '<section class="dash-main"><div class="dash-top"><div class="me-auto"><small class="text-muted">Dashboard</small><h2 class="section-title mb-0"><i class="bi ' + cur[2] + '"></i> ' + cur[1] + '</h2></div><small class="text-muted d-none d-sm-inline"><i class="bi bi-person-circle"></i> ' + esc(LF.user().email) + '</small><button type="button" class="btn btn-sm btn-outline-danger logout-btn"><i class="bi bi-box-arrow-right"></i> Logout</button></div>' +
      '<div class="dash-body">' + body + '</div></section></div>';
  };
  views.dashboard = views.admin;
  function refreshShop() { LF.applyFilters(); LF.renderCart(); LF.renderRecent(); $('#bestTrack').html(LF.db.products.filter(function (p) { return p.best; }).map(LF.cardHtml).join('')); LF.refreshHearts(); }
  $(document).on('change', '#adFilter', function () { adFilter = this.value; route(); });
  $(document).on('change', '.ad-status', function () {
    var o = LF.findOrder($(this).data('no')), s = this.value;
    if (s === 'Cancelled') { if (!confirm('Cancel order ' + o.no + '?')) { return route(); } LF.cancelOrder(o); } else { LF.setStatus(o, s); }
    toast('Order ' + o.no + ' → ' + s); route(); refreshShop();
  });
  $(document).on('click', '#exportCsv', function () {
    var rows = [['Order', 'Date', 'Customer', 'Phone', 'Email', 'Pincode', 'Zone', 'Delivery', 'Payment', 'Pay status', 'Status', 'Subtotal', 'Discount', 'Delivery fee', 'Total']].concat(LF.db.orders.map(function (o) {
      return [o.no, o.at, o.name, o.phone, o.email, o.pin, o.zoneName, (o.delDate || '') + ' ' + (o.slot || ''), o.pay, o.payStatus, o.status, o.sub, o.disc, o.ship, o.total];
    }));
    download('mnd-organic-orders.csv', rows.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n'), 'text/csv');
  });
  $(document).on('change', '.ad-stock', function () {
    var p = LF.prod($(this).data('id')), was = p.stock; p.stock = Math.max(0, parseInt(this.value, 10) || 0); LF.save();
    if (was <= 0 && p.stock > 0) {
      var req = LF.db.notify.filter(function (n) { return n.pid === p.id; });
      if (req.length) { req.forEach(function (n) { LF.notify(n.email, p.name + ' is back in stock!', true); }); LF.db.notify = LF.db.notify.filter(function (n) { return n.pid !== p.id; }); LF.save(); toast('📧 ' + req.length + ' customer(s) notified (simulated)', 'text-bg-dark'); }
    }
    $('#adProdBody').html(prodRows()); if ($('#adCatQ').length) { $('#adCatBody').html(catRows($('#adCatQ').data('cat'))); } refreshShop();
  });
  $(document).on('change', '.ad-best', function () { LF.prod($(this).data('id')).best = this.checked; LF.save(); refreshShop(); });
  $(document).on('input', '#adProdQ', function () { adProd.q = $.trim(this.value); $('#adProdBody').html(prodRows()); });
  $(document).on('change', '#adProdCat, #adProdStock', function () { adProd[this.id === 'adProdCat' ? 'cat' : 'stock'] = this.value; $('#adProdBody').html(prodRows()); });

  // view
  var viewModal = bootstrap.Modal.getOrCreateInstance('#prodViewModal');
  $(document).on('click', '.ad-view', function () {
    var p = LF.prod($(this).data('id')); if (!p) { return; }
    var r = LF.rating(p), sold = soldMap()[p.id] || 0, alerts = LF.db.notify.filter(function (n) { return n.pid === p.id; }).length;
    $('#pvTitle').text(p.name);
    $('#pvBody').html('<div class="row g-3"><div class="col-sm-5"><div class="pvw-img">' + LF.visual(p) + '</div></div><div class="col-sm-7">' +
      '<div class="d-flex gap-2 flex-wrap mb-2"><span class="badge text-bg-light text-capitalize">' + esc(LF.catName(p.cat)) + '</span>' + stockBadge(p) + (p.best ? '<span class="badge text-bg-warning">Best selling</span>' : '') + '</div>' +
      '<div class="fs-4 fw-bold">' + money(p.price) + (p.old > p.price ? ' <small class="text-muted fs-6"><del>' + money(p.old) + '</del> −' + LF.off(p) + '%</small>' : '') + '</div>' +
      '<div class="text-warning small">' + LF.stars(r.avg) + ' <span class="text-muted">' + r.avg.toFixed(1) + ' (' + r.count + ' reviews)</span></div>' +
      '<dl class="pvw-dl mt-3"><div><dt>Product ID</dt><dd>#' + p.id + '</dd></div><div><dt>Stock</dt><dd>' + p.stock + ' units</dd></div><div><dt>Units sold</dt><dd>' + sold + '</dd></div><div><dt>Stock value</dt><dd>' + money(p.price * p.stock) + '</dd></div><div><dt>Back-in-stock alerts</dt><dd>' + alerts + '</dd></div></dl></div>' +
      '<div class="col-12"><h6 class="mb-1">Description</h6><p class="text-muted small mb-0">' + esc(LF.desc(p)) + '</p></div></div>');
    $('#pvEdit, #pvDelete').data('id', p.id); $('#pvStore').attr('href', '#/product/' + p.id);
    viewModal.show();
  });
  $('#pvEdit').on('click', function () { var id = $(this).data('id'); viewModal.hide(); openProd(LF.prod(id)); });
  $('#pvDelete').on('click', function () { var id = $(this).data('id'); viewModal.hide(); askDelete(id); });
  $('#pvStore').on('click', function () { viewModal.hide(); });

  // delete
  var delModal = bootstrap.Modal.getOrCreateInstance('#confirmModal');
  function askDelete(id) {
    var p = LF.prod(id); if (!p) { return; }
    $('#confirmMsg').html('Delete <b>' + esc(p.name) + '</b>? It will be removed from the store, carts and wishlists. Past orders keep their bills.');
    $('#confirmOk').data('id', p.id); delModal.show();
  }
  $(document).on('click', '.ad-del', function () { askDelete($(this).data('id')); });
  $('#confirmOk').on('click', function () {
    var id = +$(this).data('id'), p = LF.prod(id); if (!p) { return delModal.hide(); }
    LF.db.products = LF.db.products.filter(function (x) { return x.id !== id; });
    LF.db.notify = LF.db.notify.filter(function (n) { return n.pid !== id; });
    state.cart = state.cart.filter(function (c) { return c.id !== id; });
    ['wish', 'compare', 'recent'].forEach(function (k) { state[k] = state[k].filter(function (x) { return x !== id; }); });
    LF.save(); LF.saveState(); delModal.hide(); toast('Deleted “' + p.name + '”', 'text-bg-dark'); route(); refreshShop();
  });
  var prodModal = bootstrap.Modal.getOrCreateInstance('#prodModal');
  function fillCatSelect() { $('#pCat').html(LF.CATS.map(function (c) { return '<option value="' + c + '">' + esc(LF.catName(c)) + '</option>'; }).join('')); }
  function openProd(p, cat) {
    fillCatSelect();
    p = p || { id: '', name: '', cat: cat || 'vegetables', price: '', old: '', stock: 20, emoji: '🥬', img: '', desc: '', best: false };
    $('#prodTitle').text(p.id ? 'Edit product' : 'Add product'); $('#pId').val(p.id); $('#pName').val(p.name); $('#pCat').val(p.cat); $('#pPrice').val(p.price); $('#pOld').val(p.old); $('#pStock').val(p.stock);
    $('#pEmoji').val(p.emoji); $('#pImg').val(p.img); $('#pDesc').val(p.desc); $('#pBest').prop('checked', p.best); $('#pFile').val(''); $('#prodForm').removeClass('was-validated'); prodPreview(); prodModal.show();
  }
  function prodPreview() { var img = $.trim($('#pImg').val()); $('#pPreview').html(img ? '<img src="' + esc(img) + '" alt="">' : esc($.trim($('#pEmoji').val()) || '🛒')); }
  $('#pImg, #pEmoji').on('input', prodPreview);
  $('#pFile').on('change', function () {
    var f = this.files[0]; if (!f) { return; }
    if (!/^image\//.test(f.type)) { return toast('Please choose an image file', 'text-bg-danger'); }
    resizeImage(f, function (data) { $('#pImg').val(data); prodPreview(); });
  });
  $('#pClearImg').on('click', function () { $('#pImg').val(''); $('#pFile').val(''); prodPreview(); });
  $(document).on('click', '#addProd', function () { openProd(); });
  $(document).on('click', '.ad-edit', function () { openProd(LF.prod($(this).data('id'))); });
  $('#prodForm').on('submit', function (e) {
    e.preventDefault(); if (!this.checkValidity()) { $(this).addClass('was-validated'); return; }
    var id = +$('#pId').val(), price = parseFloat($('#pPrice').val()), old = parseFloat($('#pOld').val()) || price;
    var d = { name: $.trim($('#pName').val()), cat: $('#pCat').val(), price: price, old: Math.max(old, price), stock: Math.max(0, parseInt($('#pStock').val(), 10) || 0), emoji: $.trim($('#pEmoji').val()) || '🛒', img: $.trim($('#pImg').val()), desc: $.trim($('#pDesc').val()), best: $('#pBest').is(':checked') };
    var p = id && LF.prod(id);
    if (p) { $.extend(p, d); } else { d.id = LF.db.products.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1; LF.db.products.push(d); }
    LF.save(); prodModal.hide(); toast('Product saved'); route(); refreshShop();
  });
  $(document).on('submit', '#cpForm', function (e) {
    e.preventDefault(); if (!this.checkValidity()) { $(this).addClass('was-validated'); return; }
    var code = $('#cpCode').val().toUpperCase(), pct = +$('#cpPct').val();
    LF.db.coupons[code] = { pct: pct / 100, min: +$('#cpMin').val() || 0, label: $.trim($('#cpLabel').val()) || pct + '% off', active: true }; LF.save(); route();
  });
  $(document).on('change', '.cp-active', function () { LF.db.coupons[$(this).data('code')].active = this.checked; LF.save(); LF.renderCart(); });
  $(document).on('click', '.cp-del', function () { delete LF.db.coupons[$(this).data('code')]; LF.save(); route(); });
  $(document).on('submit', '.zone-row', function (e) {
    e.preventDefault(); var $r = $(this), z = LF.db.zones.filter(function (x) { return x.id === $r.data('id'); })[0];
    z.name = $.trim($r.find('.z-name').val()) || z.name; z.pins = $r.find('.z-pins').val().split(',').map(function (s) { return $.trim(s); }).filter(Boolean);
    z.fee = parseFloat($r.find('.z-fee').val()) || 0; z.freeOver = parseFloat($r.find('.z-free').val()) || 0; z.eta = parseInt($r.find('.z-eta').val(), 10) || 0;
    LF.save(); LF.setPin(state.pin); LF.renderCart(); toast('Zone saved');
  });
  $(document).on('click', '.z-del', function () {
    if (LF.db.zones.length < 2) { return toast('Keep at least one zone', 'text-bg-dark'); }
    var id = $(this).data('id'); LF.db.zones = LF.db.zones.filter(function (z) { return z.id !== id; }); LF.save(); LF.setPin(state.pin); route(); LF.renderCart();
  });
  $(document).on('click', '#addZone', function () { LF.db.zones.push({ id: LF.uid('z'), name: 'New zone', pins: [], fee: 5, freeOver: 50, eta: 1 }); LF.save(); route(); });
  $(document).on('click', '#resetDemo', function () {
    if (confirm('Erase ALL demo data (orders, users, products) in this browser and start fresh?')) {
      ['mnd_db_v1', 'mnd_state_v1', 'leafora_db_v3', 'leafora_state_v3', 'leafora_orders', 'leafora_shop_v2'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }); location.href = location.pathname;
    }
  });

  /* =========================================================
     Info pages, misc links
     ========================================================= */
  var INFO = {
    payment: { t: 'Payment & Tax', h: '<h6>Payment methods</h6><p>Cash on delivery, card and UPI. Online payments in this demo are simulated – no real money moves. Test card: any valid number, e.g. 4242 4242 4242 4242 (a card ending 0002 is declined).</p><h6>Tax</h6><p>All prices include 5% VAT, shown at the bottom of every bill.</p><h6>Delivery fee</h6><p>Depends on your pincode zone. Orders above the zone’s free-delivery amount ship free.</p><h6>Refunds</h6><p>Approved refunds go back to the original payment method within 3–5 business days.</p>' },
    terms: { t: 'Terms of Service', h: '<p>By using MND Organic you agree to these terms.</p><h6>Orders</h6><p>An order is confirmed once you receive an order number. We may cancel orders if stock runs out and will refund you in full.</p><h6>Pricing</h6><p>Prices and offers can change without notice. Coupons cannot be combined and have no cash value.</p><p class="text-muted small">Demo store – replace these placeholder terms with your own.</p>' },
    returns: { t: 'Return Policy', h: '<h6>Fresh produce, meat, dairy</h6><p>If something arrives damaged or not fresh, tell us within 24 hours with a photo and we will replace it or refund you.</p><h6>Packaged goods &amp; drinks</h6><p>Unopened items can be returned within 7 days of delivery.</p><h6>Cancellations</h6><p>You can cancel an order from My Orders or Track Order until it is out for delivery.</p>' },
    privacy: { t: 'Privacy Policy', h: '<p>In this demo your account, cart, wishlist and orders are saved only in your own browser. Nothing is sent to a server. Clear your browser data and they are gone.</p>' },
    community: { t: 'Community Policy', h: '<p>Be kind and honest in reviews. No spam, hate speech or fake reviews. We may remove content that breaks these rules.</p>' },
    blog1: { t: 'What You Should Know About Detox', h: '<p>Your liver and kidneys already do the detoxing. Whole fruits, vegetables, fibre and water simply help them along.</p><p>Skip extreme cleanses – a balanced plate beats any juice-only plan.</p>' },
    blog2: { t: 'Pizza With Chicken, Tomatoes And Basil', h: '<p>Roll out a whole-grain base, spread crushed organic tomatoes, add shredded free-range chicken and bake at 230°C for 12 minutes. Finish with fresh basil.</p>' },
    blog3: { t: '5 Reasons You Must Eat Organic Everyday', h: '<ol><li>Fewer synthetic pesticide residues.</li><li>Fresher, seasonal produce.</li><li>Better for soil and pollinators.</li><li>Often richer flavour.</li><li>Supports small local farmers.</li></ol>' }
  };
  var infoModal = bootstrap.Modal.getOrCreateInstance('#infoModal');
  $(document).on('click', '[data-info]', function (e) {
    e.preventDefault(); var d = INFO[$(this).data('info')]; if (!d) { return; }
    $('#infoTitle').text(d.t); $('#infoBody').html(d.h); infoModal.show();
  });
  $(document).on('click', '.open-orders', function (e) { e.preventDefault(); hide(); location.hash = '#/account/orders'; });
  $(document).on('click', '.open-checkout', function (e) {
    e.preventDefault();
    if (!state.cart.length) { toast('Your cart is empty – add something first', 'text-bg-dark'); LF.goPopular(); return; }
    $('#checkoutBtn').trigger('click');
  });
  $(document).on('click', 'a[href="#"]', function (e) {
    e.preventDefault();
    if (!$(this).is('[data-info], .open-orders, .open-checkout, .pv-rating')) { toast('This link is coming soon', 'text-bg-dark'); }
  });

  /* =========================================================
     Router
     ========================================================= */
  var wasView = false;
  LF.inView = function () { return /^#\/(product|account|track|admin)/.test(location.hash); };
  function route() {
    var m = /^#\/(\w+)(?:\/([^?]*))?/.exec(location.hash);
    if (m && views[m[1]]) {
      $('main').hide(); $('#appView').removeClass('d-none').html(views[m[1]](decodeURIComponent(m[2] || '')));
      if (m[1] === 'cities' && $('#cityList').length) { $('#cityList').html(cityListHtml()); }
      if (!wasView || m[1] !== 'product') { window.scrollTo(0, 0); }
      wasView = true; $('.nav-list > li > a').removeClass('active').filter('[href="#/' + m[1] + '"], [href^="#/' + m[1] + '/"]').addClass('active');
    } else {
      $('#appView').addClass('d-none').empty(); $('main').show();
      var h = location.hash;
      if (/^#[\w-]+$/.test(h) && $(h).length) { setTimeout(function () { $('html, body').animate({ scrollTop: Math.max(0, $(h).offset().top - 110) }, 400); }, 30); }
      else if (wasView) { window.scrollTo(0, 0); }
      wasView = false;
    }
    initTrackMap();   // draws the delivery map when a tracked order is on screen (and always cleans up the old one)
    LF.refreshHearts(); LF.updateCompare();
  }
  $(window).on('hashchange', route);
  LF.onOrdersChanged = function () { renderUserMenu(); if (LF.inView()) { /* keep the order-success modal visible; refresh page behind it */ route(); } };
  renderUserMenu(); route();
  // load extra login accounts from data/users.json (needs the site to be served over http)
  if (window.fetch) {
    fetch('data/users.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && LF.importUsers(j.users) && /^#\/admin/.test(location.hash)) { route(); }
    }).catch(function () { /* opened as a file, or the JSON is missing – keep the built-in accounts */ });
  }
});
