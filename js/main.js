/* =========================================================
   MND Organic – storefront UI (jQuery + Bootstrap 5)
   Cards · filters · pagination · compare · recently viewed ·
   cart · delivery check · wishlist · quick view · checkout + payment
   Depends on js/store.js (window.LF)
   ========================================================= */
$(function () {
  'use strict';
  var state = LF.state, money = LF.money, esc = LF.esc, toast = LF.toast;
  var PER = 10;
  var F = { cat: 'all', q: '', sort: 'default', min: '', max: '', rating: 0, stock: false, page: 1 };
  var GROUPS = { produce: ['vegetables', 'fruits'], meat: ['meat', 'fish'], kirana: LF.KIRANA };
  var KIRANA_ICON = { staples: '🌾', oils: '🫙', spices: '🌶️', sugarsalt: '🧂', snacks: '🍪', drinks: '☕', dairy: '🥛', personal: '🧴', cleaning: '🧽', baby: '👶', pooja: '🪔', dailyneeds: '🔋', canned: '🥫', sauces: '🍯', bakery: '🥐', baking: '🧁', frozen: '🧊', pets: '🐾' };

  /* ---------- product cards ---------- */
  function cardHtml(p) {
    var r = LF.rating(p), w = state.wish.indexOf(p.id) > -1, cmp = state.compare.indexOf(p.id) > -1, out = p.stock <= 0, off = LF.off(p);
    var action = out
      ? '<a class="btn btn-sm btn-outline-success w-100 rounded-pill" href="#/product/' + p.id + '"><i class="bi bi-bell"></i> Notify me</a>'
      : '<div class="qty"><button class="minus" aria-label="Decrease">−</button><input type="text" value="1" readonly aria-label="Quantity"><button class="plus" aria-label="Increase">+</button></div>' +
        '<button class="add-btn" aria-label="Add to cart"><i class="bi bi-cart-plus"></i></button>';
    return '<div class="product-card' + (out ? ' is-out' : '') + '" data-id="' + p.id + '">' +
      (out ? '<span class="badge-off badge-out">Out of stock</span>' : (off ? '<span class="badge-off">-' + off + '%</span>' : '')) +
      '<button class="wish-btn' + (w ? ' active' : '') + '" aria-label="Toggle wishlist"><i class="bi ' + (w ? 'bi-heart-fill' : 'bi-heart') + '"></i></button>' +
      '<button class="cmp-btn' + (cmp ? ' active' : '') + '" aria-label="Compare" title="Compare"><i class="bi bi-arrow-left-right"></i></button>' +
      '<div class="p-img qv-open" role="button" tabindex="0" aria-label="Quick view ' + esc(p.name) + '">' + LF.visual(p) + '</div>' +
      '<small class="p-cat">' + LF.catName(p.cat) + '</small>' +
      '<h6 class="p-name"><a href="#/product/' + p.id + '">' + esc(p.name) + '</a></h6>' +
      '<div class="p-stars">' + LF.stars(r.avg) + ' <small class="text-muted">(' + r.count + ')</small></div>' +
      (!out && p.stock <= 5 ? '<small class="low-stock">Only ' + p.stock + ' left</small>' : '') +
      '<div class="p-price">' + money(p.price) + (p.old > p.price ? '<del>' + money(p.old) + '</del>' : '') + '</div>' +
      '<div class="p-actions">' + action + '</div></div>';
  }
  LF.cardHtml = cardHtml;

  function renderBest() { $('#bestTrack').html(LF.db.products.filter(function (p) { return p.best; }).map(cardHtml).join('')); }

  /* ---------- filters + pagination ---------- */
  function filtered() {
    var q = F.q.toLowerCase(), min = parseFloat(F.min), max = parseFloat(F.max);
    var list = LF.db.products.filter(function (p) {
      if (F.cat !== 'all' && (GROUPS[F.cat] || [F.cat]).indexOf(p.cat) < 0) { return false; }
      if (q && p.name.toLowerCase().indexOf(q) < 0 && p.cat.indexOf(q) < 0) { return false; }
      if (!isNaN(min) && p.price < min) { return false; }
      if (!isNaN(max) && p.price > max) { return false; }
      if (F.rating && LF.rating(p).avg < F.rating) { return false; }
      if (F.stock && p.stock <= 0) { return false; }
      return true;
    });
    var s = {
      priceAsc: function (a, b) { return a.price - b.price; }, priceDesc: function (a, b) { return b.price - a.price; },
      discount: function (a, b) { return LF.off(b) - LF.off(a); }, name: function (a, b) { return a.name.localeCompare(b.name); },
      rating: function (a, b) { return LF.rating(b).avg - LF.rating(a).avg; }
    }[F.sort];
    return s ? list.slice().sort(s) : list;
  }
  function renderPopular() {
    var list = filtered(), pages = Math.max(1, Math.ceil(list.length / PER));
    F.page = Math.min(F.page, pages);
    var slice = list.slice((F.page - 1) * PER, F.page * PER);
    $('#popularGrid').html(slice.map(function (p) { return '<div class="col">' + cardHtml(p) + '</div>'; }).join(''));
    $('#noResults').toggleClass('d-none', list.length > 0);
    $('#resultCount').text(list.length + ' product' + (list.length === 1 ? '' : 's') + (F.q ? ' for “' + F.q + '”' : ''));
    $('#clearSearch').toggleClass('d-none', !F.q);
    $('#popTabs button').removeClass('active').filter('[data-filter="' + F.cat + '"]').addClass('active');
    var pg = '';
    if (pages > 1) {
      pg += '<button data-p="' + (F.page - 1) + '"' + (F.page === 1 ? ' disabled' : '') + ' aria-label="Previous"><i class="bi bi-chevron-left"></i></button>';
      // only 2 page numbers at a time: current + next (or previous + current on the last page)
      var start = Math.min(F.page, pages - 1);
      for (var i = start; i <= start + 1; i++) { pg += '<button data-p="' + i + '"' + (i === F.page ? ' class="active"' : '') + '>' + i + '</button>'; }
      pg += '<button data-p="' + (F.page + 1) + '"' + (F.page === pages ? ' disabled' : '') + ' aria-label="Next"><i class="bi bi-chevron-right"></i></button>';
      pg += '<span class="pager-info">Page ' + F.page + ' of ' + pages + '</span>';
    }
    $('#pager').html(pg);
    var n = (F.min !== '' ? 1 : 0) + (F.max !== '' ? 1 : 0) + (F.rating ? 1 : 0) + (F.stock ? 1 : 0);
    $('#filterToggle .fcount').text(n || '').toggle(n > 0);
  }
  // home page "Kirana Store" tiles with live product counts
  function renderKirana() {
    $('#kiranaGrid').html(LF.KIRANA.map(function (c) {
      var n = LF.db.products.filter(function (p) { return p.cat === c; }).length;
      return '<a href="#popular" class="kirana-tile cat-link" data-cat="' + c + '"><span>' + (LF.customCat(c) ? esc(LF.customCat(c).emoji) : KIRANA_ICON[c] || '🛒') + '</span><b>' + esc(LF.catName(c)) + '</b><small>' + n + ' item' + (n === 1 ? '' : 's') + '</small></a>';
    }).join(''));
  }
  // categories created in the dashboard: add them to the All Categories menu and the mobile chips
  function renderCustomCats() {
    $('.cc-item').remove();
    var cs = LF.db.cats || []; if (!cs.length) { return; }
    $('.dropdown-item.cat-link[data-cat="kitchen"]').parent().after(cs.map(function (x) { return '<li class="cc-item"><a class="dropdown-item cat-link" data-cat="' + x.key + '" href="#popular">' + esc(x.emoji + ' ' + x.name) + '</a></li>'; }).join(''));
    $('.chip.cat-link[data-cat="kirana"]').after(cs.map(function (x) { return '<a class="chip cat-link cc-item" data-cat="' + x.key + '" href="#popular" data-bs-dismiss="offcanvas">' + esc(x.emoji + ' ' + x.name) + '</a>'; }).join(''));
  }
  function applyFilters() { renderPopular(); refreshHearts(); updateCompare(); renderKirana(); renderCustomCats(); }
  LF.applyFilters = applyFilters;
  function goPopular() {
    if (LF.inView && LF.inView()) { location.hash = '#popular'; return; }
    $('html, body').animate({ scrollTop: $('#popular').offset().top - 120 }, 500);
  }
  LF.goPopular = goPopular;

  $('#popTabs').on('click', 'button', function () { F.cat = $(this).data('filter'); F.page = 1; applyFilters(); });
  $('#sortSelect').on('change', function () { F.sort = this.value; F.page = 1; applyFilters(); });
  $('#clearSearch').on('click', function () { F.q = ''; $('#searchInput, #searchInputMobile').val(''); F.page = 1; applyFilters(); });
  $('#fApply').on('click', function () {
    F.min = $.trim($('#fMin').val()); F.max = $.trim($('#fMax').val()); F.rating = +$('#fRating').val(); F.stock = $('#fStock').is(':checked'); F.page = 1; applyFilters();
  });
  $('#fReset').on('click', function () {
    F.min = F.max = ''; F.rating = 0; F.stock = false; F.page = 1;
    $('#fMin, #fMax').val(''); $('#fRating').val('0'); $('#fStock').prop('checked', false); applyFilters();
  });
  $('#pager').on('click', 'button:not(:disabled)', function () { F.page = +$(this).data('p'); renderPopular(); refreshHearts(); updateCompare(); goPopular(); });
  $(document).on('click', '.cat-link', function (e) {
    e.preventDefault();
    F.cat = $(this).data('cat') || 'all'; F.q = ''; F.page = 1; $('#searchInput, #searchInputMobile').val('');
    applyFilters(); setTimeout(goPopular, 60);
  });
  $('#searchForm, #searchFormMobile').on('submit', function (e) {
    e.preventDefault();
    F.q = $.trim($(this).find('input').val()); F.cat = 'all'; F.page = 1; applyFilters(); goPopular();
  });

  /* ---------- recently viewed ---------- */
  LF.addRecent = function (id) {
    state.recent = [id].concat(state.recent.filter(function (x) { return x !== id; })).slice(0, 8); LF.saveState(); renderRecent();
  };
  function renderRecent() {
    var items = state.recent.map(LF.prod).filter(Boolean);
    $('#recentSection').toggle(items.length > 0);
    $('#recentTrack').html(items.map(cardHtml).join(''));
  }
  LF.renderRecent = renderRecent;
  $('#clearRecent').on('click', function () { state.recent = []; LF.saveState(); renderRecent(); });

  /* ---------- wishlist ---------- */
  function refreshHearts() {
    $('.product-card').each(function () {
      var on = state.wish.indexOf(+$(this).data('id')) > -1;
      $(this).find('.wish-btn').toggleClass('active', on).find('i').attr('class', 'bi ' + (on ? 'bi-heart-fill' : 'bi-heart'));
    });
    $('#wishCount').text(state.wish.length).toggle(state.wish.length > 0);
    var qid = +$('#qvBody').attr('data-id');
    if (qid) { $('#qvWish i').attr('class', 'bi ' + (state.wish.indexOf(qid) > -1 ? 'bi-heart-fill text-danger' : 'bi-heart')); }
    $('.pv-wish i').attr('class', 'bi ' + (state.wish.indexOf(+$('.pv-wish').data('id')) > -1 ? 'bi-heart-fill text-danger' : 'bi-heart'));
  }
  LF.refreshHearts = refreshHearts;
  function renderWishList() {
    $('#wishList').html(state.wish.map(LF.prod).filter(Boolean).map(function (p) {
      return '<li class="cart-item" data-id="' + p.id + '"><span class="ci-emoji">' + LF.visual(p) + '</span><div class="ci-info"><strong>' + esc(p.name) + '</strong><small>' + LF.catName(p.cat) + ' · <b>' + money(p.price) + '</b></small>' +
        (p.stock > 0 ? '<button class="btn btn-sm btn-green mt-1 wl-add"><i class="bi bi-cart-plus"></i> Add to cart</button>' : '<small class="text-danger d-block">Out of stock</small>') +
        '</div><button class="ci-remove wl-remove" aria-label="Remove"><i class="bi bi-x-lg"></i></button></li>';
    }).join(''));
    $('#wishEmpty').toggle(state.wish.length === 0); $('#wishAddAll').toggle(state.wish.length > 0);
  }
  function toggleWish(id) {
    var i = state.wish.indexOf(id);
    if (i > -1) { state.wish.splice(i, 1); toast('Removed from wishlist', 'text-bg-dark'); } else { state.wish.push(id); toast('Saved to wishlist'); }
    LF.saveState(); refreshHearts(); renderWishList();
  }
  LF.toggleWish = toggleWish;
  $(document).on('click', '.wish-btn', function () { toggleWish(+$(this).closest('.product-card').data('id')); });
  $(document).on('click', '.pv-wish', function () { toggleWish(+$(this).data('id')); });
  $(document).on('click', '.wl-remove', function () { toggleWish(+$(this).closest('.cart-item').data('id')); });
  $(document).on('click', '.wl-add', function () { addToCart(+$(this).closest('.cart-item').data('id'), 1, 0); });
  $('#wishAddAll').on('click', function () { state.wish.forEach(function (id) { if (LF.prod(id).stock > 0) { addToCart(id, 1, 0, true); } }); toast('Wishlist items added to cart'); });

  /* ---------- compare ---------- */
  function updateCompare() {
    $('#compareCount').text(state.compare.length); $('#compareBar').toggleClass('show', state.compare.length > 0);
    $('.product-card').each(function () { $(this).find('.cmp-btn').toggleClass('active', state.compare.indexOf(+$(this).data('id')) > -1); });
  }
  LF.updateCompare = updateCompare;
  $(document).on('click', '.cmp-btn', function () {
    var id = +$(this).closest('.product-card').data('id'), i = state.compare.indexOf(id);
    if (i > -1) { state.compare.splice(i, 1); }
    else if (state.compare.length >= 3) { return toast('You can compare up to 3 products', 'text-bg-dark'); }
    else { state.compare.push(id); }
    LF.saveState(); updateCompare();
  });
  $('#compareClear').on('click', function () { state.compare = []; LF.saveState(); updateCompare(); });
  $('#compareOpen').on('click', function () {
    var items = state.compare.map(LF.prod).filter(Boolean);
    if (items.length < 2) { return toast('Pick at least 2 products to compare', 'text-bg-dark'); }
    var row = function (label, fn) { return '<tr><th>' + label + '</th>' + items.map(function (p) { return '<td>' + fn(p) + '</td>'; }).join('') + '</tr>'; };
    $('#compareBody').html('<table class="table cmp-table align-middle"><tbody>' +
      row('', function (p) { return '<div class="cmp-img">' + LF.visual(p) + '</div><a href="#/product/' + p.id + '" data-bs-dismiss="modal"><b>' + esc(p.name) + '</b></a>'; }) +
      row('Price', function (p) { return '<b class="text-success">' + money(p.price) + '</b>' + (p.old > p.price ? ' <del class="text-muted small">' + money(p.old) + '</del>' : ''); }) +
      row('Rating', function (p) { var r = LF.rating(p); return '<span class="p-stars">' + LF.stars(r.avg) + '</span> ' + r.avg.toFixed(1); }) +
      row('Category', function (p) { return LF.catName(p.cat); }) +
      row('Availability', function (p) { return p.stock > 0 ? '<span class="text-success">In stock (' + p.stock + ')</span>' : '<span class="text-danger">Out of stock</span>'; }) +
      row('Details', function (p) { return '<small>' + esc(LF.desc(p)) + '</small>'; }) +
      row('', function (p) { return p.stock > 0 ? '<button class="btn btn-sm btn-green cmp-add" data-id="' + p.id + '">Add to cart</button>' : '<a class="btn btn-sm btn-outline-success" href="#/product/' + p.id + '" data-bs-dismiss="modal">Notify me</a>'; }) +
      '</tbody></table>');
    bootstrap.Modal.getOrCreateInstance('#compareModal').show();
  });
  $(document).on('click', '.cmp-add', function () { addToCart(+$(this).data('id'), 1, 0); });

  /* ---------- cart ---------- */
  function addToCart(id, qty, v, quiet) {
    var p = LF.prod(id); v = v || 0;
    if (!p || p.stock <= 0) { toast('Sorry, this item is out of stock', 'text-bg-danger'); return false; }
    var u = LF.VARIANTS[v].u, room = Math.floor(LF.available(id) / u);
    if (room < 1) { toast('You already have all available stock in your cart', 'text-bg-dark'); return false; }
    qty = Math.min(qty, room, LF.MAX_QTY);
    var c = state.cart.filter(function (x) { return x.id === id && (x.v || 0) === v; })[0];
    if (c) { c.qty = Math.min(LF.MAX_QTY, c.qty + qty); } else { state.cart.push({ id: id, qty: qty, v: v }); }
    LF.saveState(); renderCart();
    if (!quiet) { toast(qty + ' × ' + p.name + (v ? ' (' + LF.VARIANTS[v].k + ')' : '') + ' added to cart'); }
    return true;
  }
  LF.addToCart = addToCart;
  function renderCart() {
    var t = LF.totals(), z = LF.zone();
    $('#cartList').html(state.cart.map(function (c, i) {
      var p = LF.prod(c.id); if (!p) { return ''; }
      return '<li class="cart-item" data-i="' + i + '"><span class="ci-emoji">' + LF.visual(p) + '</span><div class="ci-info"><strong><a href="#/product/' + p.id + '" data-bs-dismiss="offcanvas">' + esc(p.name) + '</a></strong>' +
        '<small>' + (c.v ? LF.VARIANTS[c.v].k + ' · ' : '') + money(LF.unit(p, c.v)) + ' each</small>' +
        '<div class="d-flex align-items-center gap-2 mt-1"><div class="qty qty-sm"><button class="ci-minus" aria-label="Decrease">−</button><input type="text" value="' + c.qty + '" readonly><button class="ci-plus" aria-label="Increase">+</button></div>' +
        '<b class="ms-auto">' + money(c.qty * LF.unit(p, c.v)) + '</b></div></div><button class="ci-remove" aria-label="Remove"><i class="bi bi-trash3"></i></button></li>';
    }).join(''));
    $('#cartEmpty').toggle(t.count === 0); $('.cart-footer, #shipBox').toggle(t.count > 0);
    $('#cartCount').text(t.count).toggle(t.count > 0); $('#cartTotalTop').text(money(t.total));
    var left = t.free - t.after;
    $('#shipMsg').html(left > 0 ? 'Add <b>' + money(left) + '</b> more for <b>free delivery</b>' + (z ? ' to ' + esc(z.name) : '') : '🎉 You’ve unlocked <b>free delivery</b>');
    $('#shipBar').css('width', Math.min(100, (t.after / t.free) * 100) + '%').toggleClass('bg-success', left <= 0);
    $('#tSub').text(money(t.sub)); $('#tDiscRow').toggle(t.disc > 0); $('#tDiscCode').text(t.coupon ? '(' + t.coupon + ')' : ''); $('#tDisc').text('-' + money(t.disc));
    $('#tShip').text(t.ship === 0 ? 'Free' : money(t.ship)); $('#tTotal').text(money(t.total));
    var cp = state.coupon && LF.db.coupons[state.coupon];
    if (cp && t.coupon) { $('#couponMsg').attr('class', 'd-block mb-2 text-success').text('✓ ' + state.coupon + ' applied – ' + cp.label); }
    else if (cp && t.couponBelowMin) { $('#couponMsg').attr('class', 'd-block mb-2 text-warning').text(state.coupon + ' needs a minimum order of ' + money(cp.min)); }
    else if (state.coupon) { state.coupon = null; LF.saveState(); }
    if (state.pin && !$('#pinInput').is(':focus')) { $('#pinInput').val(state.pin); }
    $('#pinMsg').attr('class', 'd-block mb-2 ' + (z ? 'text-success' : 'text-muted')).text(z ? '✓ ' + z.name + ': delivery ' + money(z.fee) + ', free over ' + money(z.freeOver) + ' · ' + etaText(z) : 'Enter your pincode to see the exact delivery fee.');
  }
  LF.renderCart = renderCart;
  function etaText(z) { return z.eta === 0 ? 'same-day delivery' : z.eta === 1 ? 'next-day delivery' : 'delivery in ' + z.eta + ' days'; }
  LF.etaText = etaText;
  function setLine(i, qty) {
    var c = state.cart[i]; if (!c) { return; }
    var p = LF.prod(c.id), u = LF.VARIANTS[c.v || 0].u, others = LF.inCart(c.id) - c.qty * u, max = Math.max(0, Math.floor((p.stock - others) / u));
    if (qty > max) { toast('Only ' + p.stock + ' in stock', 'text-bg-dark'); qty = max; }
    c.qty = Math.min(LF.MAX_QTY, qty);
    if (c.qty <= 0) { state.cart.splice(i, 1); }
    LF.saveState(); renderCart();
  }
  $(document).on('click', '.qty .plus, .qty .minus', function () {
    var $in = $(this).siblings('input'), v = parseInt($in.val(), 10) || 1;
    var max = Math.min(LF.MAX_QTY, +$(this).closest('.qty').data('max') || LF.MAX_QTY);
    $in.val($(this).hasClass('plus') ? Math.min(v + 1, max) : Math.max(v - 1, 1));
  });
  $(document).on('click', '.add-btn', function () {
    var $c = $(this).closest('.product-card'), qty = parseInt($c.find('.qty input').val(), 10) || 1;
    if (addToCart(+$c.data('id'), qty, 0)) { $c.find('.qty input').val(1); }
  });
  $(document).on('click', '.ci-plus, .ci-minus', function () {
    var i = +$(this).closest('.cart-item').data('i');
    setLine(i, state.cart[i].qty + ($(this).hasClass('ci-plus') ? 1 : -1));
  });
  $(document).on('click', '.cart-item .ci-remove:not(.wl-remove)', function () { setLine(+$(this).closest('.cart-item').data('i'), 0); });
  $('#clearCartBtn').on('click', function () { state.cart = []; state.coupon = null; $('#couponMsg').text(''); LF.saveState(); renderCart(); });
  $('#couponForm').on('submit', function (e) {
    e.preventDefault();
    var code = $.trim($('#couponInput').val()).toUpperCase(); if (!code) { return; }
    var cp = LF.db.coupons[code];
    if (!cp || !cp.active) { return $('#couponMsg').attr('class', 'd-block mb-2 text-danger').text('✗ That coupon code isn’t valid.'); }
    state.coupon = code; LF.saveState(); renderCart(); $('#couponInput').val('');
    if (!LF.totals().coupon) { return; }
    toast('Coupon ' + code + ' applied');
  });
  $('#pinForm').on('submit', function (e) {
    e.preventDefault();
    var pin = $.trim($('#pinInput').val());
    if (!LF.validPin(pin)) { return $('#pinMsg').attr('class', 'd-block mb-2 text-danger').text('Enter a valid 6-digit pincode.'); }
    var z = LF.setPin(pin); renderCart();
    if (!z) { $('#pinMsg').attr('class', 'd-block mb-2 text-danger').text('✗ Sorry, we don’t deliver to ' + pin + ' yet.'); }
  });

  /* ---------- quick view ---------- */
  var qvModal = bootstrap.Modal.getOrCreateInstance('#quickView');
  $(document).on('click keydown', '.qv-open', function (e) {
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') { return; }
    e.preventDefault();
    var p = LF.prod($(this).closest('.product-card').data('id')); if (!p) { return; }
    var r = LF.rating(p);
    $('#qvBody').attr('data-id', p.id); $('#qvEmoji').html(LF.visual(p)); $('#qvCat').text(LF.catName(p.cat)); $('#qvName').text(p.name);
    $('#qvStars').html(LF.stars(r.avg) + ' <small class="text-muted">' + r.avg.toFixed(1) + ' (' + r.count + ')</small>');
    $('#qvPrice').html(money(p.price) + (p.old > p.price ? ' <del class="text-muted fs-6 fw-normal">' + money(p.old) + '</del> <span class="badge bg-warning text-dark fs-6 align-middle">-' + LF.off(p) + '%</span>' : ''));
    $('#qvDesc').text(LF.desc(p)); $('#qvQty').val(1);
    $('#qvStock').html(p.stock > 0 ? (p.stock <= 5 ? '<span class="text-danger">Only ' + p.stock + ' left</span>' : '<span class="text-success">In stock</span>') : '<span class="text-danger">Out of stock</span>');
    $('#qvAdd').prop('disabled', p.stock <= 0); $('#qvFull').attr('href', '#/product/' + p.id);
    refreshHearts(); qvModal.show();
  });
  $('#qvAdd').on('click', function () {
    if (addToCart(+$('#qvBody').attr('data-id'), parseInt($('#qvQty').val(), 10) || 1, 0)) { qvModal.hide(); }
  });
  $('#qvWish').on('click', function () { toggleWish(+$('#qvBody').attr('data-id')); });
  $('#qvFull').on('click', function () { qvModal.hide(); });

  /* ---------- checkout ---------- */
  var coModal = bootstrap.Modal.getOrCreateInstance('#checkoutModal'), lastOrderNo = '';
  function luhn(num) {
    var s = 0, alt = false;
    for (var i = num.length - 1; i >= 0; i--) { var n = +num.charAt(i); if (alt) { n *= 2; if (n > 9) { n -= 9; } } s += n; alt = !alt; }
    return s % 10 === 0;
  }
  function renderCheckoutSummary() {
    var t = LF.totals();
    $('#coItems').html(state.cart.map(function (c) {
      var p = LF.prod(c.id);
      return '<li><span>' + p.emoji + ' ' + esc(p.name) + (c.v ? ' <small>(' + LF.VARIANTS[c.v].k + ')</small>' : '') + ' <small class="text-muted">× ' + c.qty + '</small></span><b>' + money(c.qty * LF.unit(p, c.v)) + '</b></li>';
    }).join(''));
    $('#coTotals').html('<div><dt>Subtotal</dt><dd>' + money(t.sub) + '</dd></div>' +
      (t.disc > 0 ? '<div class="text-success"><dt>Discount</dt><dd>-' + money(t.disc) + '</dd></div>' : '') +
      '<div><dt>Delivery</dt><dd>' + (t.ship ? money(t.ship) : 'Free') + '</dd></div><div class="grand"><dt>Total</dt><dd>' + money(t.total) + '</dd></div>');
  }
  function updateCoZone() {
    var pin = $.trim($('#coPin').val()), $m = $('#coZoneMsg'), $d = $('#coDate'), z = LF.validPin(pin) ? LF.setPin(pin) : null;
    if (!z) {
      $d.html('<option value="">Enter pincode first</option>').prop('disabled', true);
      $m.attr('class', LF.validPin(pin) ? 'text-danger' : 'text-muted').text(LF.validPin(pin) ? '✗ Sorry, we don’t deliver to this pincode yet.' : 'Enter your 6-digit pincode to check delivery and fee.');
      $('#coPin')[0].setCustomValidity(LF.validPin(pin) ? 'Not serviceable' : 'Required');
    } else {
      $('#coPin')[0].setCustomValidity('');
      $m.attr('class', 'text-success').text('✓ ' + z.name + ' · fee ' + money(z.fee) + ' (free over ' + money(z.freeOver) + ') · ' + etaText(z));
      var cur = $d.val();
      $d.prop('disabled', false).html([0, 1, 2].map(function (i) { var l = LF.dayLabel(LF.etaDate(z, i)); return '<option value="' + l + '">' + l + '</option>'; }).join(''));
      if (cur) { $d.val(cur); }
    }
    renderCheckoutSummary(); renderCart();
  }
  function updatePayBoxes() {
    var m = $('input[name="pay"]:checked').val();
    $('#cardBox').toggleClass('d-none', m !== 'Card').find('input').prop('required', m === 'Card');
    $('#upiBox').toggleClass('d-none', m !== 'UPI').find('input').prop('required', m === 'UPI');
  }
  function fillSaved() {
    var u = LF.user(), addrs = u ? u.addresses : [];
    $('#coSavedWrap').toggleClass('d-none', !addrs.length);
    $('#coSaved').html('<option value="">— Use a new address —</option>' + addrs.map(function (a) { return '<option value="' + a.id + '">' + esc(a.label + ': ' + a.addr + ' (' + a.pin + ')') + '</option>'; }).join(''));
    $('#coSaveWrap').toggleClass('d-none', !u);
  }
  $('#coSaved').on('change', function () {
    var u = LF.user(), a = u && u.addresses.filter(function (x) { return x.id === $('#coSaved').val(); })[0];
    if (!a) { return; }
    $('#coName').val(a.name); $('#coPhone').val(a.phone); $('#coAddr').val(a.addr); $('#coPin').val(a.pin); updateCoZone();
  });
  $('#coPin').on('input', updateCoZone);
  $('input[name="pay"]').on('change', updatePayBoxes);
  $('#cNum').on('input', function () { var v = this.value.replace(/\D/g, '').slice(0, 19); this.value = v.replace(/(.{4})/g, '$1 ').trim(); });
  $('#cExp').on('input', function () { var v = this.value.replace(/\D/g, '').slice(0, 4); this.value = v.length > 2 ? v.slice(0, 2) + '/' + v.slice(2) : v; });

  $('#checkoutBtn').on('click', function () {
    if (!state.cart.length) { return toast('Your cart is empty', 'text-bg-danger'); }
    var bad = state.cart.filter(function (c) { var p = LF.prod(c.id); return !p || p.stock < c.qty * LF.VARIANTS[c.v || 0].u; })[0];
    if (bad) { return toast('Some items in your cart are no longer in stock. Please update your cart.', 'text-bg-danger'); }
    bootstrap.Offcanvas.getOrCreateInstance('#cartCanvas').hide();
    $('#orderDone').addClass('d-none'); $('#coFormWrap').removeClass('d-none'); $('#checkoutForm').removeClass('was-validated');
    var u = LF.user();
    if (u) { if (!$('#coName').val()) { $('#coName').val(u.name); } if (!$('#coPhone').val()) { $('#coPhone').val(u.phone); } if (!$('#coEmail').val()) { $('#coEmail').val(u.email); } }
    $('#coPin').val(state.pin); fillSaved(); updatePayBoxes(); updateCoZone();
    setTimeout(function () { coModal.show(); }, 250);
  });

  $('#checkoutForm').on('submit', function (e) {
    e.preventDefault();
    var mode = $('input[name="pay"]:checked').val();
    var cn = $('#cNum')[0], ce = $('#cExp')[0], cv = $('#cCvv')[0], up = $('#upiId')[0];
    [cn, ce, cv, up].forEach(function (el) { el.setCustomValidity(''); });
    if (mode === 'Card') {
      var num = cn.value.replace(/\s/g, ''), m = /^(\d{2})\/(\d{2})$/.exec(ce.value), now = new Date();
      if (num.length < 13 || !luhn(num)) { cn.setCustomValidity('Invalid card number'); }
      if (!m || +m[1] < 1 || +m[1] > 12 || new Date(2000 + +m[2], +m[1], 0, 23, 59) < now) { ce.setCustomValidity('Invalid expiry'); }
      if (!/^\d{3,4}$/.test(cv.value)) { cv.setCustomValidity('Invalid CVV'); }
    }
    if (mode === 'UPI' && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test($.trim(up.value))) { up.setCustomValidity('Invalid UPI id'); }
    updateCoZoneValidityOnly();
    if (!this.checkValidity()) { $(this).addClass('was-validated'); return; }
    var bad = state.cart.filter(function (c) { return LF.prod(c.id).stock < c.qty * LF.VARIANTS[c.v || 0].u; })[0];
    if (bad) { return toast('Stock changed – please review your cart', 'text-bg-danger'); }

    var zone = LF.zoneFor($('#coPin').val());
    function finish(payStatus, ref) {
      var o = LF.createOrder({
        name: $.trim($('#coName').val()), phone: $.trim($('#coPhone').val()), email: $.trim($('#coEmail').val()), addr: $.trim($('#coAddr').val()), pin: $.trim($('#coPin').val()),
        zone: zone, delDate: $('#coDate').val(), slot: $('#coSlot').val(), pay: mode, payStatus: payStatus, payRef: ref
      });
      var u = LF.user();
      if (u && $('#coSave').is(':checked') && !u.addresses.some(function (a) { return a.addr === o.addr && a.pin === o.pin; })) {
        u.addresses.push({ id: LF.uid('a'), label: 'Address ' + (u.addresses.length + 1), name: o.name, phone: o.phone, addr: o.addr, pin: o.pin }); LF.save();
      }
      lastOrderNo = o.no;
      $('#doneName').text(o.name.split(' ')[0]); $('#orderNo').text(o.no);
      $('#doneEta').text(o.delDate + ', ' + o.slot); $('#donePay').text(mode === 'COD' ? 'Cash on delivery' : mode + ' (' + payStatus + ')');
      $('#coFormWrap').addClass('d-none'); $('#orderDone').removeClass('d-none');
      state.cart = []; state.coupon = null; $('#couponMsg').text(''); LF.saveState(); renderCart(); applyFilters(); renderBest(); renderRecent();
      $('#checkoutForm')[0].reset(); $('#payOverlay').addClass('d-none');
      LF.notify(o.uid || o.email, 'Confirmation for ' + o.no + ' sent to ' + (o.email || o.phone));
      if (LF.onOrdersChanged) { LF.onOrdersChanged(); }
    }
    if (mode === 'COD') { finish('Pending', ''); return; }
    $('#payOverlay').removeClass('d-none');           // simulated gateway
    setTimeout(function () {
      if (mode === 'Card' && cn.value.replace(/\s/g, '').slice(-4) === '0002') {
        $('#payOverlay').addClass('d-none'); toast('Payment declined by the bank (test card ending 0002). Try another card.', 'text-bg-danger'); return;
      }
      finish('Paid', 'PAY-' + Math.random().toString(36).slice(2, 10).toUpperCase());
    }, 1600);
  });
  function updateCoZoneValidityOnly() { var z = LF.zoneFor($('#coPin').val()); $('#coPin')[0].setCustomValidity(z ? '' : 'Not serviceable'); }
  $('#viewBillBtn').on('click', function () { coModal.hide(); LF.showBill(lastOrderNo); });
  $('#trackBtn').on('click', function () { coModal.hide(); location.hash = '#/track/' + lastOrderNo; });

  /* ---------- horizontal scrollers ---------- */
  $('.scroll-btn').on('click', function () {
    var $t = $($(this).data('target'));
    $t[0].scrollBy({ left: Math.max($t.innerWidth() * 0.8, 200) * +$(this).data('dir'), behavior: 'smooth' });
  });

  /* ---------- testimonials ---------- */
  var $testi = $('#testiTrack'), $cards = $testi.children();
  $cards.each(function (i) { $('#testiDots').append('<button aria-label="Review ' + (i + 1) + '"' + (i === 0 ? ' class="active"' : '') + '></button>'); });
  function setActiveDot(i) { $('#testiDots button').removeClass('active').eq(i).addClass('active'); }
  function goTesti(i) { $testi[0].scrollTo({ left: $cards.eq(i)[0].offsetLeft, behavior: 'smooth' }); setActiveDot(i); }
  $('#testiDots').on('click', 'button', function () { goTesti($(this).index()); });
  $testi.on('scroll', function () {
    var left = $testi.scrollLeft(), best = 0, diff = Infinity;
    $cards.each(function (i) { var d = Math.abs(this.offsetLeft - left); if (d < diff) { diff = d; best = i; } });
    setActiveDot(best);
  });
  setInterval(function () { if (!document.hidden && $testi.is(':visible')) { goTesti(($('#testiDots .active').index() + 1) % $cards.length); } }, 6000);

  /* ---------- counters + reveal ---------- */
  function runCounter($el) {
    var target = +$el.data('count');
    $({ n: 0 }).animate({ n: target }, { duration: 1600, easing: 'swing',
      step: function () { $el.text(Math.floor(this.n).toLocaleString('en-US')); },
      complete: function () { $el.text(target.toLocaleString('en-US')); } });
  }
  $('.section-head, .cat-card, .promo, .blog-card, .testi-card, .about-section .col-lg-6').addClass('fade-up');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) { return; }
        var $e = $(en.target);
        if ($e.hasClass('counter')) { runCounter($e); } else { $e.addClass('in'); setTimeout(function () { $e.removeClass('fade-up in'); }, 750); }
        io.unobserve(en.target);
      });
    }, { threshold: 0.15 });
    $('.counter, .fade-up').each(function () { io.observe(this); });
  } else { $('.fade-up').addClass('in'); $('.counter').each(function () { $(this).text(Number($(this).data('count')).toLocaleString('en-US')); }); }

  /* ---------- header, nav, misc ---------- */
  var sections = ['home', 'about', 'best', 'promotions', 'blogs', 'footer'];
  $(window).on('scroll', function () {
    var y = $(this).scrollTop(), cur = 'home';
    $('#siteHeader').toggleClass('scrolled', y > 10); $('#toTop').toggleClass('show', y > 500);
    if (LF.inView && LF.inView()) { return; }
    sections.forEach(function (id) { var $s = $('#' + id); if ($s.length && $s.offset().top <= y + 160) { cur = id; } });
    $('.nav-list > li > a').removeClass('active').filter('[href="#' + cur + '"]').addClass('active');
  });
  $('#toTop').on('click', function () { $('html, body').animate({ scrollTop: 0 }, 500); });
  $('#newsletterForm').on('submit', function (e) {
    e.preventDefault();
    var ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($.trim($('#newsEmail').val()));
    $('#newsError').toggleClass('d-none', ok);
    if (ok) { toast('Subscribed! Use code WELCOME5 in your cart.'); this.reset(); }
  });

  /* ---------- wishlist drawer button ---------- */
  $('#wishBtn').on('click', renderWishList);

  /* ---------- init ---------- */
  renderBest(); renderPopular(); renderKirana(); renderCustomCats(); renderCart(); renderWishList(); renderRecent(); refreshHearts(); updateCompare();
});
