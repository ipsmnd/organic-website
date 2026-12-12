/* =========================================================
   Leafora – pages & modals (hash-routed)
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
    if (!u) {
      $('#userMenu').html('<button class="btn btn-green btn-sm login-btn" type="button"><i class="bi bi-person"></i> <span class="d-none d-sm-inline">Login</span></button>');
      $('#mobileUser').html('<button class="btn btn-green w-100 mb-3 login-btn" type="button"><i class="bi bi-person"></i> Login / Sign up</button>');
      return;
    }
    $('#userMenu').html('<button class="user-chip" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Account menu">' + avatar(u) + '<span class="d-none d-xl-inline">' + esc(u.name) + '</span><i class="bi bi-chevron-down small"></i></button>' +
      '<ul class="dropdown-menu dropdown-menu-end shadow border-0"><li class="dropdown-header">' + esc(u.email) + '</li>' +
      '<li><a class="dropdown-item" href="#/account">My Account</a></li>' + ACC_TABS.map(function (t) { return '<li><a class="dropdown-item ps-4" href="#/account/' + t[0] + '"><i class="bi ' + t[1] + '"></i> ' + t[2] + '</a></li>'; }).join('') + '<li><a class="dropdown-item" href="#/track">Track an order</a></li>' +
      (u.role === 'admin' ? '<li><a class="dropdown-item text-success fw-semibold" href="#/admin">Admin panel</a></li>' : '') +
      '<li><hr class="dropdown-divider"></li><li><button class="dropdown-item text-danger logout-btn" type="button">Log out</button></li></ul>');
    $('#mobileUser').html('<a href="#/account" class="profile-card" data-bs-dismiss="offcanvas">' + avatar(u) + '<span><b>' + esc(u.name) + '</b><small>My account · orders &amp; bills</small></span><i class="bi bi-chevron-right ms-auto"></i></a>' +
      (u.role === 'admin' ? '<a href="#/admin" class="btn btn-outline-success w-100 mb-3" data-bs-dismiss="offcanvas">Admin panel</a>' : '') +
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
      '<div class="inv-head"><div><div class="inv-brand">Leafora <small>Organic</small></div><div class="inv-muted">Qwerlad, 18 East 50th Street, New York, NY 10022<br>hello@leafora.com · +1 (033) 8800 0500</div></div>' +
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
    download('Leafora-Invoice-' + o.no + '.html', '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice ' + o.no + '</title><style>' + css + '</style></head><body>' + invoiceHtml(o) + '</body></html>', 'text/html');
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
    return '<div class="container pv"><nav class="crumbs"><a href="#home">Home</a> / <a href="#popular" class="cat-link" data-cat="' + p.cat + '">' + p.cat + '</a> / <span>' + esc(p.name) + '</span></nav>' +
      '<div class="row g-4 g-lg-5"><div class="col-md-6"><div class="pv-stage" id="pvStage">' + pic(p, 0) + '</div><div class="pv-thumbs">' +
      [0, 1, 2, 3].map(function (i) { return '<button class="pv-thumb' + (i === 0 ? ' active' : '') + '" data-i="' + i + '" aria-label="Photo ' + (i + 1) + '">' + pic(p, p.img ? 0 : i) + '</button>'; }).join('') + '</div></div>' +
      '<div class="col-md-6"><small class="p-cat">' + p.cat + '</small><h1 class="pv-title">' + esc(p.name) + '</h1>' +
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
      '<div class="pv-delivery mt-4"><b><i class="bi bi-truck"></i> Check delivery</b><form id="pvPinForm" class="coupon mt-2" novalidate><input type="text" id="pvPin" inputmode="numeric" placeholder="Enter pincode" value="' + esc(state.pin) + '" aria-label="Pincode"><button type="submit">Check</button></form><small id="pvPinMsg" class="d-block mt-1"></small></div></div></div>' +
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
    e.preventDefault(); var pin = $.trim($('#pvPin').val()), z = pin.length >= 4 ? LF.setPin(pin) : null;
    $('#pvPinMsg').attr('class', 'd-block mt-1 ' + (z ? 'text-success' : 'text-danger')).text(z ? '✓ ' + z.name + ': fee ' + money(z.fee) + ', free over ' + money(z.freeOver) + ' · ' + LF.etaText(z) : pin.length < 4 ? 'Enter a valid pincode.' : '✗ Sorry, we don’t deliver to ' + pin + ' yet.');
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
        '<div class="col-sm-8"><input class="form-control" id="adAddr" placeholder="Street address" required minlength="6"></div><div class="col-sm-4"><input class="form-control" id="adPin" placeholder="Pincode" required inputmode="numeric" pattern="[0-9]{4,8}"></div><div class="col-12"><button class="btn btn-green btn-sm" type="submit">Save address</button></div></form>';
    } else {
      var ns = LF.db.notes.filter(function (n) { return n.to === u.id || n.to === u.email; });
      body = ns.length ? ns.map(function (n) { return '<div class="note"><i class="bi bi-envelope"></i><div>' + esc(n.msg) + '<small class="d-block text-muted">' + esc(LF.fmtDate(n.at)) + ' · simulated email/SMS</small></div></div>'; }).join('') : '<p class="text-muted">No notifications yet.</p>';
    }
    return '<div class="container acc"><div class="account-card"><span>' + avatar(u, 'avatar-lg') + '</span><div><h5 class="mb-0">' + esc(u.name) + '</h5><small class="text-muted">' + esc(u.email) + ' · ' + (u.role === 'admin' ? 'Administrator' : 'Leafora member') + '</small></div>' +
      (u.role === 'admin' ? '<a href="#/admin" class="btn btn-sm btn-outline-success ms-auto">Admin panel</a>' : '') + '<div class="dropdown' + (u.role === 'admin' ? '' : ' ms-auto') + '"><button type="button" class="btn btn-sm btn-green dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Open account sub menu"><i class="bi bi-list"></i> Account menu</button><ul class="dropdown-menu dropdown-menu-end shadow border-0">' + ACC_TABS.map(function (t) { return '<li><a class="dropdown-item' + (t[0] === tab ? ' active' : '') + '" href="#/account/' + t[0] + '"><i class="bi ' + t[1] + '"></i> ' + t[2] + '</a></li>'; }).join('') + '</ul></div><button type="button" class="btn btn-sm btn-outline-danger logout-btn"><i class="bi bi-box-arrow-right"></i> Logout</button></div>' +
      '<ul class="nav acc-tabs">' + ACC_TABS.map(function (t) { return '<li><a href="#/account/' + t[0] + '" class="' + (t[0] === tab ? 'active' : '') + '"><i class="bi ' + t[1] + '"></i> ' + t[2] + '</a></li>'; }).join('') + '</ul><div class="acc-body">' + body + '</div></div>';
  };
  function adminLoginPage() {
    var u = LF.user(), note = u ? '<div class="alert alert-warning small py-2">You are signed in as <b>' + esc(u.email) + '</b>, which is not an admin account. Log in with an admin account below.</div>' : '';
    return '<div class="container py-5"><div class="admin-login mx-auto">' +
      '<div class="text-center mb-3"><span class="al-icon"><i class="bi bi-shield-lock"></i></span><h3 class="mt-2 mb-1">Admin login</h3><small class="text-muted">Leafora Organic store management</small></div>' + note +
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
  $(document).on('click', '#alFill', function () { $('#alEmail').val('admin@leafora.com'); $('#alPass').val('Admin@123'); });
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
  function trackResult(o) {
    var z = o.zoneName ? esc(o.zoneName) : '';
    return '<div class="track-card"><div class="d-flex flex-wrap align-items-center gap-2 mb-3"><div class="me-auto"><h5 class="mb-0">Order ' + esc(o.no) + '</h5><small class="text-muted">Placed ' + esc(LF.fmtDate(o.at)) + '</small></div>' + pill(o.status) + '</div>' +
      stepper(o, true) +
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
      '<p class="text-muted small mt-4">Orders are stored in this browser for the demo. Status changes made in the Admin panel show up here.</p></div>';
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
  var AD_TABS = [['dashboard', 'Dashboard'], ['orders', 'Orders'], ['products', 'Products'], ['coupons', 'Coupons'], ['zones', 'Delivery zones'], ['customers', 'Customers']];
  function live(o) { return o.status !== 'Cancelled'; }
  views.admin = function (tab) {
    if (!LF.isAdmin()) { return adminLoginPage(); }
    tab = tab || 'dashboard'; var body = '', os = LF.db.orders;
    if (tab === 'dashboard') {
      var rev = os.filter(live).reduce(function (s, o) { return s + o.total; }, 0), n = os.filter(live).length;
      var open = os.filter(function (o) { return ['Confirmed', 'Packed', 'Out for delivery'].indexOf(o.status) > -1; }).length;
      var low = LF.db.products.filter(function (p) { return p.stock <= 5; });
      var days = [], max = 1;
      for (var i = 6; i >= 0; i--) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days.push({ d: d, t: 0 }); }
      os.filter(live).forEach(function (o) { var t = new Date(o.at); t.setHours(0, 0, 0, 0); days.forEach(function (x) { if (x.d.getTime() === t.getTime()) { x.t += o.total; } }); });
      days.forEach(function (x) { max = Math.max(max, x.t); });
      var sold = {}; os.filter(live).forEach(function (o) { o.lines.forEach(function (l) { sold[l.name] = (sold[l.name] || 0) + l.qty; }); });
      var top = Object.keys(sold).sort(function (a, b) { return sold[b] - sold[a]; }).slice(0, 5);
      body = '<div class="row g-3 mb-4">' + [['Revenue', money(rev), 'bi-cash-stack'], ['Orders', n, 'bi-bag-check'], ['Avg. order', money(n ? rev / n : 0), 'bi-graph-up'], ['Open orders', open, 'bi-truck'], ['Customers', LF.db.users.filter(function (u) { return u.role !== 'admin'; }).length, 'bi-people'], ['Low stock', low.length, 'bi-exclamation-triangle']].map(function (k) {
        return '<div class="col-6 col-lg-2"><div class="kpi"><i class="bi ' + k[2] + '"></i><b>' + k[1] + '</b><small>' + k[0] + '</small></div></div>';
      }).join('') + '</div><div class="row g-4"><div class="col-lg-7"><div class="panel"><h6>Sales – last 7 days</h6><div class="bars">' + days.map(function (x) {
        return '<div class="bar"><span style="height:' + Math.round(x.t / max * 100) + '%" title="' + money(x.t) + '"></span><small>' + x.d.toLocaleDateString('en-US', { weekday: 'short' }) + '</small></div>';
      }).join('') + '</div></div></div><div class="col-lg-5"><div class="panel"><h6>Top products</h6>' + (top.length ? top.map(function (t) { return '<div class="d-flex justify-content-between small py-1 border-bottom"><span>' + esc(t) + '</span><b>' + sold[t] + '</b></div>'; }).join('') : '<small class="text-muted">No sales yet.</small>') +
        '<h6 class="mt-3">Low stock</h6>' + (low.length ? low.map(function (p) { return '<div class="d-flex justify-content-between small py-1 border-bottom"><span>' + p.emoji + ' ' + esc(p.name) + '</span><b class="' + (p.stock ? 'text-warning' : 'text-danger') + '">' + p.stock + '</b></div>'; }).join('') : '<small class="text-muted">All good.</small>') + '</div></div></div>' +
        '<div class="mt-4"><button class="btn btn-sm btn-outline-danger" id="resetDemo"><i class="bi bi-arrow-counterclockwise"></i> Reset demo data</button></div>';
    } else if (tab === 'orders') {
      var list = os.slice().reverse().filter(function (o) { return adFilter === 'All' || o.status === adFilter; });
      body = '<div class="d-flex gap-2 flex-wrap mb-3"><select class="form-select form-select-sm w-auto" id="adFilter">' + ['All'].concat(LF.STEPS, ['Cancelled']).map(function (s) { return '<option' + (s === adFilter ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select><button class="btn btn-sm btn-outline-success ms-auto" id="exportCsv"><i class="bi bi-download"></i> Export CSV</button></div>' +
        '<div class="table-responsive"><table class="table ad-table align-middle"><thead><tr><th>Order</th><th>Customer</th><th>Delivery</th><th>Payment</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>' + (list.length ? list.map(function (o) {
          return '<tr><td><b>' + esc(o.no) + '</b><small class="d-block text-muted">' + esc(LF.fmtDate(o.at)) + '</small></td><td>' + esc(o.name) + '<small class="d-block text-muted">' + esc(o.phone || '') + '</small></td><td>' + esc(o.delDate || '—') + '<small class="d-block text-muted">' + esc(o.slot || '') + '</small></td><td>' + esc(o.pay) + '<small class="d-block text-muted">' + esc(o.payStatus) + '</small></td><td><b>' + money(o.total) + '</b></td>' +
            '<td><select class="form-select form-select-sm ad-status" data-no="' + esc(o.no) + '"' + (o.status === 'Cancelled' ? ' disabled' : '') + '>' + LF.STEPS.concat(['Cancelled']).map(function (s) { return '<option' + (s === o.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></td><td><button class="btn btn-sm btn-green bill-btn" data-no="' + esc(o.no) + '">Bill</button></td></tr>';
        }).join('') : '<tr><td colspan="7" class="text-center text-muted py-4">No orders.</td></tr>') + '</tbody></table></div>';
    } else if (tab === 'products') {
      body = '<div class="d-flex mb-3"><button class="btn btn-green btn-sm" id="addProd"><i class="bi bi-plus-lg"></i> Add product</button><small class="text-muted ms-auto align-self-center">' + LF.db.notify.length + ' stock-alert request(s)</small></div>' +
        '<div class="table-responsive"><table class="table ad-table align-middle"><thead><tr><th></th><th>Product</th><th>Price</th><th>Stock</th><th>Best</th><th></th></tr></thead><tbody>' + LF.db.products.map(function (p) {
          return '<tr><td class="fs-3">' + LF.visual(p) + '</td><td>' + esc(p.name) + '<small class="d-block text-muted">' + p.cat + '</small></td><td>' + money(p.price) + (p.old > p.price ? '<small class="d-block text-muted"><del>' + money(p.old) + '</del></small>' : '') + '</td>' +
            '<td><input type="number" min="0" class="form-control form-control-sm ad-stock" data-id="' + p.id + '" value="' + p.stock + '" style="width:84px"></td><td><div class="form-check form-switch"><input class="form-check-input ad-best" type="checkbox" data-id="' + p.id + '"' + (p.best ? ' checked' : '') + '></div></td>' +
            '<td class="text-nowrap"><button class="btn btn-sm btn-outline-secondary ad-edit" data-id="' + p.id + '">Edit</button> <button class="btn btn-sm btn-outline-danger ad-del" data-id="' + p.id + '">Delete</button></td></tr>';
        }).join('') + '</tbody></table></div>';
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
      body = '<div class="table-responsive"><table class="table ad-table align-middle"><thead><tr><th>Customer</th><th>Contact</th><th>Orders</th><th>Spent</th><th>Joined</th></tr></thead><tbody>' + LF.db.users.map(function (u) {
        var uo = os.filter(function (o) { return (o.uid === u.id) && live(o); });
        return '<tr><td>' + avatar(u, 'avatar-sm') + ' ' + esc(u.name) + (u.role === 'admin' ? ' <span class="badge text-bg-success">admin</span>' : '') + '</td><td>' + esc(u.email) + '<small class="d-block text-muted">' + esc(u.phone) + '</small></td><td>' + uo.length + '</td><td>' + money(uo.reduce(function (s, o) { return s + o.total; }, 0)) + '</td><td>' + esc(new Date(u.created).toLocaleDateString()) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    }
    return '<div class="container adm"><div class="d-flex align-items-center flex-wrap gap-2 mb-3"><h2 class="section-title mb-0 me-auto"><i class="bi bi-speedometer2"></i> Admin panel</h2><small class="text-muted"><i class="bi bi-person-circle"></i> ' + esc(LF.user().email) + '</small><a href="#home" class="btn btn-sm btn-outline-secondary">View store</a><button type="button" class="btn btn-sm btn-outline-danger logout-btn"><i class="bi bi-box-arrow-right"></i> Logout</button></div><ul class="nav acc-tabs">' +
      AD_TABS.map(function (t) { return '<li><a href="#/admin/' + t[0] + '" class="' + (t[0] === tab ? 'active' : '') + '">' + t[1] + '</a></li>'; }).join('') + '</ul><div class="acc-body">' + body + '</div></div>';
  };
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
    download('leafora-orders.csv', rows.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n'), 'text/csv');
  });
  $(document).on('change', '.ad-stock', function () {
    var p = LF.prod($(this).data('id')), was = p.stock; p.stock = Math.max(0, parseInt(this.value, 10) || 0); LF.save();
    if (was <= 0 && p.stock > 0) {
      var req = LF.db.notify.filter(function (n) { return n.pid === p.id; });
      if (req.length) { req.forEach(function (n) { LF.notify(n.email, p.name + ' is back in stock!', true); }); LF.db.notify = LF.db.notify.filter(function (n) { return n.pid !== p.id; }); LF.save(); toast('📧 ' + req.length + ' customer(s) notified (simulated)', 'text-bg-dark'); }
    }
    refreshShop();
  });
  $(document).on('change', '.ad-best', function () { LF.prod($(this).data('id')).best = this.checked; LF.save(); refreshShop(); });
  $(document).on('click', '.ad-del', function () {
    var p = LF.prod($(this).data('id')); if (!confirm('Delete “' + p.name + '”?')) { return; }
    LF.db.products = LF.db.products.filter(function (x) { return x.id !== p.id; }); state.cart = state.cart.filter(function (c) { return c.id !== p.id; }); LF.save(); LF.saveState(); route(); refreshShop();
  });
  var prodModal = bootstrap.Modal.getOrCreateInstance('#prodModal');
  function openProd(p) {
    p = p || { id: '', name: '', cat: 'vegetables', price: '', old: '', stock: 20, emoji: '🥬', img: '', desc: '', best: false };
    $('#prodTitle').text(p.id ? 'Edit product' : 'Add product'); $('#pId').val(p.id); $('#pName').val(p.name); $('#pCat').val(p.cat); $('#pPrice').val(p.price); $('#pOld').val(p.old); $('#pStock').val(p.stock);
    $('#pEmoji').val(p.emoji); $('#pImg').val(p.img); $('#pDesc').val(p.desc); $('#pBest').prop('checked', p.best); $('#prodForm').removeClass('was-validated'); prodModal.show();
  }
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
      ['leafora_db_v3', 'leafora_state_v3', 'leafora_orders', 'leafora_shop_v2'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }); location.href = location.pathname;
    }
  });

  /* =========================================================
     Info pages, misc links
     ========================================================= */
  var INFO = {
    payment: { t: 'Payment & Tax', h: '<h6>Payment methods</h6><p>Cash on delivery, card and UPI. Online payments in this demo are simulated – no real money moves. Test card: any valid number, e.g. 4242 4242 4242 4242 (a card ending 0002 is declined).</p><h6>Tax</h6><p>All prices include 5% VAT, shown at the bottom of every bill.</p><h6>Delivery fee</h6><p>Depends on your pincode zone. Orders above the zone’s free-delivery amount ship free.</p><h6>Refunds</h6><p>Approved refunds go back to the original payment method within 3–5 business days.</p>' },
    terms: { t: 'Terms of Service', h: '<p>By using Leafora Organic you agree to these terms.</p><h6>Orders</h6><p>An order is confirmed once you receive an order number. We may cancel orders if stock runs out and will refund you in full.</p><h6>Pricing</h6><p>Prices and offers can change without notice. Coupons cannot be combined and have no cash value.</p><p class="text-muted small">Demo store – replace these placeholder terms with your own.</p>' },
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
      if (!wasView || m[1] !== 'product') { window.scrollTo(0, 0); }
      wasView = true; $('.nav-list > li > a').removeClass('active').filter('[href="#/' + m[1] + '"]').addClass('active');
    } else {
      $('#appView').addClass('d-none').empty(); $('main').show();
      var h = location.hash;
      if (/^#[\w-]+$/.test(h) && $(h).length) { setTimeout(function () { $('html, body').animate({ scrollTop: Math.max(0, $(h).offset().top - 110) }, 400); }, 30); }
      else if (wasView) { window.scrollTo(0, 0); }
      wasView = false;
    }
    LF.refreshHearts(); LF.updateCompare();
  }
  $(window).on('hashchange', route);
  LF.onOrdersChanged = function () { renderUserMenu(); if (LF.inView()) { /* keep the order-success modal visible; refresh page behind it */ route(); } };
  renderUserMenu(); route();
});
