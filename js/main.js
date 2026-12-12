/* =========================================================
   Leafora Organic – shop logic (jQuery + Bootstrap 5)
   Cart · coupons · delivery rules · wishlist · quick view ·
   sort/filter/search · validated checkout · order confirmation
   ========================================================= */
$(function () {
  'use strict';

  /* ---------- Config ---------- */
  var FREE_SHIP_AT = 30;      // free delivery threshold ($)
  var SHIP_FEE = 3.99;        // delivery fee below the threshold
  var MAX_QTY = 20;
  var COUPONS = {             // code -> percentage off
    LEAF20: { pct: 0.20, label: '20% off' },
    FRESH10: { pct: 0.10, label: '10% off' },
    WELCOME5: { pct: 0.05, label: '5% off' }
  };
  var DESC = {
    vegetables: 'Grown without synthetic pesticides and picked at peak ripeness. Rinse and enjoy raw, steamed or roasted.',
    fruits: 'Naturally sweet and spray-free, harvested in season from partner orchards.',
    meat: 'Ethically raised, hormone-free and chilled from farm to your door.',
    drinks: 'Cold-pressed with no added sugar or preservatives. Shake well and serve chilled.',
    spices: 'Sun-dried and stone-ground in small batches to keep every bit of aroma.',
    dairy: 'Produced by pasture-fed animals and delivered chilled. Keep refrigerated.',
    packaged: 'Minimally processed pantry staples with no artificial additives.',
    fish: 'Responsibly caught and delivered on ice the same day.',
    nuts: 'Fresh, lightly roasted and packed in resealable pouches to stay crunchy.'
  };

  /* ---------- Product data (swap emoji for <img> paths when ready) ---------- */
  var PRODUCTS = [
    { id: 1,  name: 'Farm fresh organic fruites 250g', cat: 'vegetables', emoji: '🍅', price: 7.99,  old: 9.99,  off: 20, best: true  },
    { id: 2,  name: 'Farmfresh organic meat 1 kg',     cat: 'meat',       emoji: '🥩', price: 11.00, old: 13.50, off: 18, best: true  },
    { id: 3,  name: 'Farm fresh organic home 500g',    cat: 'vegetables', emoji: '🍅', price: 10.00, old: 12.00, off: 15, best: true  },
    { id: 4,  name: 'Full fresh organic orange 500g',  cat: 'fruits',     emoji: '🍊', price: 8.50,  old: 10.00, off: 15, best: true  },
    { id: 5,  name: 'Fresh organic strawberry 250g',   cat: 'fruits',     emoji: '🍓', price: 6.49,  old: 7.99,  off: 19, best: true  },
    { id: 6,  name: 'Organic carrots bunch 500g',      cat: 'vegetables', emoji: '🥕', price: 3.20,  old: 4.00,  off: 20, best: true  },
    { id: 7,  name: 'Fresh organic garlic 250g',       cat: 'vegetables', emoji: '🧄', price: 7.99,  old: 9.50,  off: 16, best: true  },
    { id: 8,  name: 'Farm fresh juice orange 1L',      cat: 'drinks',     emoji: '🧃', price: 5.99,  old: 7.20,  off: 17, best: true  },
    { id: 9,  name: 'Organic mixed berries 300g',      cat: 'fruits',     emoji: '🫐', price: 9.25,  old: 11.00, off: 16, best: false },
    { id: 10, name: 'Farm fresh free-range chicken',   cat: 'meat',       emoji: '🍗', price: 12.75, old: 15.00, off: 15, best: false },
    { id: 11, name: 'Fresh avocado pack of 3',         cat: 'fruits',     emoji: '🥑', price: 6.80,  old: 8.00,  off: 15, best: false },
    { id: 12, name: 'Cold pressed green juice 500ml',  cat: 'drinks',     emoji: '🥤', price: 4.99,  old: 6.00,  off: 17, best: false },
    { id: 13, name: 'Organic broccoli crown 400g',     cat: 'vegetables', emoji: '🥦', price: 3.99,  old: 4.80,  off: 17, best: false },
    { id: 14, name: 'Sweet organic corn 2 pcs',        cat: 'vegetables', emoji: '🌽', price: 2.99,  old: 3.50,  off: 14, best: false },
    { id: 15, name: 'Fresh roasted almonds 250g',      cat: 'nuts',       emoji: '🥜', price: 8.90,  old: 10.50, off: 15, best: false },
    { id: 16, name: 'Red chilli spice powder 100g',    cat: 'spices',     emoji: '🌶️', price: 2.50,  old: 3.00,  off: 17, best: false },
    { id: 17, name: 'Organic turmeric powder 100g',    cat: 'spices',     emoji: '🧂', price: 3.10,  old: 3.80,  off: 18, best: false },
    { id: 18, name: 'Raw cashew nuts 250g',            cat: 'nuts',       emoji: '🌰', price: 9.40,  old: 11.20, off: 16, best: false },
    { id: 19, name: 'Fresh organic whole milk 1L',     cat: 'dairy',      emoji: '🥛', price: 2.60,  old: 3.10,  off: 16, best: false },
    { id: 20, name: 'Free-range organic eggs 12 pcs',  cat: 'dairy',      emoji: '🥚', price: 4.20,  old: 5.00,  off: 16, best: false },
    { id: 21, name: 'Aged organic cheddar 200g',       cat: 'dairy',      emoji: '🧀', price: 5.80,  old: 7.00,  off: 17, best: false },
    { id: 22, name: 'Wild forest honey jar 500g',      cat: 'packaged',   emoji: '🍯', price: 9.99,  old: 12.00, off: 17, best: false },
    { id: 23, name: 'Whole grain oats 750g',           cat: 'packaged',   emoji: '🥣', price: 3.60,  old: 4.30,  off: 16, best: false },
    { id: 24, name: 'Multigrain bread loaf',           cat: 'packaged',   emoji: '🍞', price: 2.80,  old: 3.30,  off: 15, best: false },
    { id: 25, name: 'Fresh river fish 500g',           cat: 'fish',       emoji: '🐟', price: 9.20,  old: 11.00, off: 16, best: false }
  ];
  var GROUPS = { produce: ['vegetables', 'fruits'], meat: ['meat', 'fish'] };  // filter groups
  function inFilter(p) {
    return state.filter === 'all' || (GROUPS[state.filter] || [state.filter]).indexOf(p.cat) > -1;
  }

  var state = { filter: 'all', query: '', sort: 'default', cart: [], wish: [], coupon: null };
  var KEY = 'leafora_shop_v2';

  /* ---------- helpers ---------- */
  function money(n) { return '$' + n.toFixed(2); }
  function byId(id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0]; }
  function esc(t) { return $('<div>').text(t).html(); }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ cart: state.cart, wish: state.wish, coupon: state.coupon })); } catch (e) { /* ignore */ }
  }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY)) || {};
      state.cart = (d.cart || []).filter(function (c) { return byId(c.id) && c.qty > 0; });
      state.wish = (d.wish || []).filter(byId);
      state.coupon = COUPONS[d.coupon] ? d.coupon : null;
    } catch (e) { /* ignore */ }
  }
  function toast(msg, kind) {
    var $t = $('#appToast');
    $t.removeClass('text-bg-success text-bg-danger text-bg-dark').addClass(kind || 'text-bg-success');
    $('#toastMsg').text(msg);
    bootstrap.Toast.getOrCreateInstance($t[0], { delay: 2200 }).show();
  }
  function stars() { return new Array(6).join('<i class="bi bi-star-fill"></i>'); }

  /* ---------- totals (single source of truth) ---------- */
  function totals() {
    var count = 0, sub = 0;
    state.cart.forEach(function (c) { var p = byId(c.id); count += c.qty; sub += c.qty * p.price; });
    var pct = state.coupon ? COUPONS[state.coupon].pct : 0;
    var disc = Math.round(sub * pct * 100) / 100;
    var after = sub - disc;
    var ship = (count === 0 || after >= FREE_SHIP_AT) ? 0 : SHIP_FEE;
    return { count: count, sub: sub, disc: disc, after: after, ship: ship, total: after + ship };
  }

  /* ---------- product cards ---------- */
  function cardHtml(p) {
    var w = state.wish.indexOf(p.id) > -1;
    return '<div class="product-card" data-id="' + p.id + '">' +
      '<span class="badge-off">-' + p.off + '%</span>' +
      '<button class="wish-btn' + (w ? ' active' : '') + '" aria-label="Toggle wishlist"><i class="bi ' + (w ? 'bi-heart-fill' : 'bi-heart') + '"></i></button>' +
      '<div class="p-img qv-open" role="button" tabindex="0" aria-label="Quick view ' + esc(p.name) + '">' + p.emoji + '</div>' +
      '<small class="p-cat">' + p.cat + '</small>' +
      '<h6 class="p-name qv-open" role="button" tabindex="0">' + esc(p.name) + '</h6>' +
      '<span class="p-stars">' + stars() + '</span>' +
      '<div class="p-price">' + money(p.price) + '<del>' + money(p.old) + '</del></div>' +
      '<div class="p-actions">' +
        '<div class="qty"><button class="minus" aria-label="Decrease">−</button><input type="text" value="1" readonly aria-label="Quantity"><button class="plus" aria-label="Increase">+</button></div>' +
        '<button class="add-btn" aria-label="Add to cart"><i class="bi bi-cart-plus"></i></button>' +
      '</div></div>';
  }
  function renderBest() {
    $('#bestTrack').html(PRODUCTS.filter(function (p) { return p.best; }).map(cardHtml).join(''));
  }
  function renderPopular() {
    var q = state.query.toLowerCase();
    var list = PRODUCTS.filter(function (p) {
      return inFilter(p) &&
             (!q || p.name.toLowerCase().indexOf(q) > -1 || p.cat.indexOf(q) > -1);
    });
    var sorters = {
      priceAsc: function (a, b) { return a.price - b.price; },
      priceDesc: function (a, b) { return b.price - a.price; },
      discount: function (a, b) { return b.off - a.off; },
      name: function (a, b) { return a.name.localeCompare(b.name); }
    };
    if (sorters[state.sort]) { list = list.slice().sort(sorters[state.sort]); }
    $('#popularGrid').html(list.map(function (p) { return '<div class="col">' + cardHtml(p) + '</div>'; }).join(''));
    $('#noResults').toggleClass('d-none', list.length > 0);
    $('#resultCount').text(list.length + ' product' + (list.length === 1 ? '' : 's') + (q ? ' for “' + state.query + '”' : ''));
    $('#clearSearch').toggleClass('d-none', !q);
    $('#popTabs button').removeClass('active').filter('[data-filter="' + state.filter + '"]').addClass('active');
  }
  function refreshHearts() {
    $('.product-card').each(function () {
      var on = state.wish.indexOf(+$(this).data('id')) > -1;
      $(this).find('.wish-btn').toggleClass('active', on).find('i').attr('class', 'bi ' + (on ? 'bi-heart-fill' : 'bi-heart'));
    });
    $('#wishCount').text(state.wish.length).toggle(state.wish.length > 0);
    var qid = +$('#qvBody').attr('data-id');
    if (qid) { $('#qvWish i').attr('class', 'bi ' + (state.wish.indexOf(qid) > -1 ? 'bi-heart-fill text-danger' : 'bi-heart')); }
  }

  /* ---------- cart ---------- */
  function lineHtml(p, right) {
    return '<span class="ci-emoji">' + p.emoji + '</span>' +
      '<div class="ci-info"><strong>' + esc(p.name) + '</strong>' + right + '</div>';
  }
  function renderCart() {
    var t = totals();
    $('#cartList').html(state.cart.map(function (c) {
      var p = byId(c.id);
      return '<li class="cart-item" data-id="' + p.id + '">' + lineHtml(p,
        '<small>' + money(p.price) + ' each</small>' +
        '<div class="d-flex align-items-center gap-2 mt-1"><div class="qty qty-sm"><button class="ci-minus" aria-label="Decrease">−</button><input type="text" value="' + c.qty + '" readonly><button class="ci-plus" aria-label="Increase">+</button></div>' +
        '<b class="ms-auto">' + money(c.qty * p.price) + '</b></div>') +
        '<button class="ci-remove" aria-label="Remove"><i class="bi bi-trash3"></i></button></li>';
    }).join(''));

    $('#cartEmpty').toggle(t.count === 0);
    $('.cart-footer, #shipBox').toggle(t.count > 0);
    $('#cartCount').text(t.count).toggle(t.count > 0);
    $('#cartTotalTop').text(money(t.total));

    // free-delivery progress
    var left = FREE_SHIP_AT - t.after;
    $('#shipMsg').html(left > 0 ? 'Add <b>' + money(left) + '</b> more for <b>free delivery</b>' : '🎉 You’ve unlocked <b>free delivery</b>');
    $('#shipBar').css('width', Math.min(100, (t.after / FREE_SHIP_AT) * 100) + '%').toggleClass('bg-success', left <= 0);

    // totals
    $('#tSub').text(money(t.sub));
    $('#tDiscRow').toggle(t.disc > 0);
    $('#tDiscCode').text(state.coupon ? '(' + state.coupon + ')' : '');
    $('#tDisc').text('-' + money(t.disc));
    $('#tShip').text(t.ship === 0 ? 'Free' : money(t.ship));
    $('#tTotal').text(money(t.total));
    if (state.coupon) { $('#couponMsg').attr('class', 'd-block mb-2 text-success').text('✓ ' + state.coupon + ' applied – ' + COUPONS[state.coupon].label); }
  }
  function setQty(id, qty) {
    var c = state.cart.filter(function (x) { return x.id === id; })[0];
    if (!c) { return; }
    c.qty = Math.max(0, Math.min(MAX_QTY, qty));
    if (c.qty === 0) { state.cart = state.cart.filter(function (x) { return x.id !== id; }); }
    save(); renderCart();
  }
  function addToCart(id, qty) {
    var c = state.cart.filter(function (x) { return x.id === id; })[0];
    if (c) { c.qty = Math.min(MAX_QTY, c.qty + qty); } else { state.cart.push({ id: id, qty: Math.min(MAX_QTY, qty) }); }
    save(); renderCart();
  }

  // quantity steppers on product cards & quick view
  $(document).on('click', '.qty .plus, .qty .minus', function () {
    var $in = $(this).siblings('input');
    var v = parseInt($in.val(), 10) || 1;
    $in.val($(this).hasClass('plus') ? Math.min(v + 1, MAX_QTY) : Math.max(v - 1, 1));
  });
  $(document).on('click', '.add-btn', function () {
    var $card = $(this).closest('.product-card');
    var id = +$card.data('id'), qty = parseInt($card.find('.qty input').val(), 10) || 1;
    addToCart(id, qty);
    $card.find('.qty input').val(1);
    toast(qty + ' × ' + byId(id).name + ' added to cart');
  });
  // quantity steppers in the cart drawer
  $(document).on('click', '.ci-plus, .ci-minus', function () {
    var id = +$(this).closest('.cart-item').data('id');
    var c = state.cart.filter(function (x) { return x.id === id; })[0];
    setQty(id, c.qty + ($(this).hasClass('ci-plus') ? 1 : -1));
  });
  $(document).on('click', '.ci-remove', function () { setQty(+$(this).closest('.cart-item').data('id'), 0); });
  $('#clearCartBtn').on('click', function () { state.cart = []; state.coupon = null; $('#couponMsg').text(''); save(); renderCart(); });

  /* ---------- coupons ---------- */
  $('#couponForm').on('submit', function (e) {
    e.preventDefault();
    var code = $.trim($('#couponInput').val()).toUpperCase();
    if (!code) { return; }
    if (COUPONS[code]) { state.coupon = code; save(); renderCart(); $('#couponInput').val(''); toast('Coupon ' + code + ' applied'); }
    else { $('#couponMsg').attr('class', 'd-block mb-2 text-danger').text('✗ That coupon code isn’t valid.'); }
  });

  /* ---------- wishlist ---------- */
  function renderWishList() {
    $('#wishList').html(state.wish.map(function (id) {
      var p = byId(id);
      return '<li class="cart-item" data-id="' + p.id + '">' + lineHtml(p,
        '<small>' + p.cat + ' · <b>' + money(p.price) + '</b></small>' +
        '<button class="btn btn-sm btn-green mt-1 wl-add"><i class="bi bi-cart-plus"></i> Add to cart</button>') +
        '<button class="ci-remove wl-remove" aria-label="Remove"><i class="bi bi-x-lg"></i></button></li>';
    }).join(''));
    $('#wishEmpty').toggle(state.wish.length === 0);
    $('#wishAddAll').toggle(state.wish.length > 0);
  }
  function toggleWish(id) {
    var i = state.wish.indexOf(id);
    if (i > -1) { state.wish.splice(i, 1); toast('Removed from wishlist', 'text-bg-dark'); }
    else { state.wish.push(id); toast('Saved to wishlist'); }
    save(); refreshHearts(); renderWishList();
  }
  $(document).on('click', '.wish-btn', function () { toggleWish(+$(this).closest('.product-card').data('id')); });
  $(document).on('click', '.wl-remove', function (e) { e.stopPropagation(); toggleWish(+$(this).closest('.cart-item').data('id')); });
  $(document).on('click', '.wl-add', function () {
    var id = +$(this).closest('.cart-item').data('id');
    addToCart(id, 1); toast(byId(id).name + ' added to cart');
  });
  $('#wishAddAll').on('click', function () {
    state.wish.forEach(function (id) { addToCart(id, 1); });
    toast(state.wish.length + ' item(s) added to cart');
  });

  /* ---------- quick view ---------- */
  var qvModal = bootstrap.Modal.getOrCreateInstance('#quickView');
  function openQuickView(id) {
    var p = byId(id); if (!p) { return; }
    $('#qvBody').attr('data-id', id);
    $('#qvEmoji').text(p.emoji);
    $('#qvCat').text(p.cat);
    $('#qvName').text(p.name);
    $('#qvStars').html(stars());
    $('#qvPrice').html(money(p.price) + ' <del class="text-muted fs-6 fw-normal">' + money(p.old) + '</del> <span class="badge bg-warning text-dark fs-6 align-middle">-' + p.off + '%</span>');
    $('#qvDesc').text(DESC[p.cat] || '');
    $('#qvQty').val(1);
    refreshHearts();
    qvModal.show();
  }
  $(document).on('click keydown', '.qv-open', function (e) {
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') { return; }
    e.preventDefault();
    openQuickView(+$(this).closest('.product-card').data('id'));
  });
  $('#qvAdd').on('click', function () {
    var id = +$('#qvBody').attr('data-id'), qty = parseInt($('#qvQty').val(), 10) || 1;
    addToCart(id, qty); toast(qty + ' × ' + byId(id).name + ' added to cart'); qvModal.hide();
  });
  $('#qvWish').on('click', function () { toggleWish(+$('#qvBody').attr('data-id')); });

  /* ---------- filter / sort / search ---------- */
  function goToPopular() { $('html, body').animate({ scrollTop: $('#popular').offset().top - 120 }, 500); }
  function applyFilters() { renderPopular(); refreshHearts(); }

  $('#popTabs').on('click', 'button', function () { state.filter = $(this).data('filter'); applyFilters(); });
  $('#sortSelect').on('change', function () { state.sort = this.value; applyFilters(); });
  $('#clearSearch').on('click', function () { state.query = ''; $('#searchInput, #searchInputMobile').val(''); applyFilters(); });
  $(document).on('click', '.cat-link', function (e) {
    e.preventDefault();
    state.filter = $(this).data('cat') || 'all'; state.query = '';
    $('#searchInput, #searchInputMobile').val('');
    applyFilters(); setTimeout(goToPopular, 60);
  });
  $('#searchForm, #searchFormMobile').on('submit', function (e) {
    e.preventDefault();
    state.query = $.trim($(this).find('input').val()); state.filter = 'all';
    applyFilters(); goToPopular();
  });

  /* ---------- checkout ---------- */
  var coModal = bootstrap.Modal.getOrCreateInstance('#checkoutModal');
  var lastOrderNo = '';
  function renderCheckoutSummary() {
    var t = totals();
    $('#coItems').html(state.cart.map(function (c) {
      var p = byId(c.id);
      return '<li><span>' + p.emoji + ' ' + esc(p.name) + ' <small class="text-muted">× ' + c.qty + '</small></span><b>' + money(c.qty * p.price) + '</b></li>';
    }).join(''));
    $('#coTotals').html(
      '<div><dt>Subtotal</dt><dd>' + money(t.sub) + '</dd></div>' +
      (t.disc > 0 ? '<div class="text-success"><dt>Discount</dt><dd>-' + money(t.disc) + '</dd></div>' : '') +
      '<div><dt>Delivery</dt><dd>' + (t.ship ? money(t.ship) : 'Free') + '</dd></div>' +
      '<div class="grand"><dt>Total</dt><dd>' + money(t.total) + '</dd></div>');
  }
  $('#checkoutBtn').on('click', function () {
    if (!state.cart.length) { return toast('Your cart is empty', 'text-bg-danger'); }
    bootstrap.Offcanvas.getOrCreateInstance('#cartCanvas').hide();
    $('#orderDone').addClass('d-none'); $('#coFormWrap').removeClass('d-none');
    $('#checkoutForm').removeClass('was-validated');
    renderCheckoutSummary();
    setTimeout(function () { coModal.show(); }, 250);
  });
  $('#checkoutForm').on('submit', function (e) {
    e.preventDefault();
    if (!this.checkValidity()) { $(this).addClass('was-validated'); return; }
    var t = totals();
    var no = 'LF-' + Date.now().toString(36).toUpperCase().slice(-6);
    var eta = new Date(Date.now() + 24 * 3600 * 1000).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    saveOrder({
      no: no, at: new Date().toISOString(), eta: eta,
      name: $.trim($('#coName').val()), phone: $.trim($('#coPhone').val()), email: $.trim($('#coEmail').val()), addr: $.trim($('#coAddr').val()),
      pay: $('input[name="pay"]:checked').val(), coupon: state.coupon,
      lines: state.cart.map(function (c) { var p = byId(c.id); return { name: p.name, emoji: p.emoji, price: p.price, qty: c.qty }; }),
      sub: t.sub, disc: t.disc, ship: t.ship, total: t.total
    });
    lastOrderNo = no;
    $('#doneName').text($.trim($('#coName').val()).split(' ')[0]);
    $('#orderNo').text(no); $('#doneEta').text(eta);
    $('#donePay').text($('input[name="pay"]:checked').val());
    $('#coFormWrap').addClass('d-none'); $('#orderDone').removeClass('d-none');
    state.cart = []; state.coupon = null; $('#couponMsg').text('');
    save(); renderCart(); this.reset();
  });

  /* ---------- horizontal scrollers ---------- */
  $('.scroll-btn').on('click', function () {
    var $t = $($(this).data('target'));
    $t[0].scrollBy({ left: Math.max($t.innerWidth() * 0.8, 200) * +$(this).data('dir'), behavior: 'smooth' });
  });

  /* ---------- testimonial dots + autoplay ---------- */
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
  setInterval(function () { if (!document.hidden) { goTesti(($('#testiDots .active').index() + 1) % $cards.length); } }, 6000);

  /* ---------- counters + reveal on scroll ---------- */
  function runCounter($el) {
    var target = +$el.data('count');
    $({ n: 0 }).animate({ n: target }, {
      duration: 1600, easing: 'swing',
      step: function () { $el.text(Math.floor(this.n).toLocaleString('en-US')); },
      complete: function () { $el.text(target.toLocaleString('en-US')); }
    });
  }
  $('.section-head, .cat-card, .promo, .blog-card, .testi-card, .about-section .col-lg-6').addClass('fade-up');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) { return; }
        var $e = $(en.target);
        if ($e.hasClass('counter')) { runCounter($e); }
        else { $e.addClass('in'); setTimeout(function () { $e.removeClass('fade-up in'); }, 750); }
        io.unobserve(en.target);
      });
    }, { threshold: 0.15 });
    $('.counter, .fade-up').each(function () { io.observe(this); });
  } else {
    $('.fade-up').addClass('in');
    $('.counter').each(function () { $(this).text(Number($(this).data('count')).toLocaleString('en-US')); });
  }

  /* ---------- header shadow, back-to-top, active nav ---------- */
  var sections = ['home', 'about', 'best', 'promotions', 'blogs', 'footer'];
  $(window).on('scroll', function () {
    var y = $(this).scrollTop(), cur = 'home';
    $('#siteHeader').toggleClass('scrolled', y > 10);
    $('#toTop').toggleClass('show', y > 500);
    sections.forEach(function (id) { var $s = $('#' + id); if ($s.length && $s.offset().top <= y + 160) { cur = id; } });
    $('.nav-list > li > a').removeClass('active').filter('[href="#' + cur + '"]').addClass('active');
  });
  $('#toTop').on('click', function () { $('html, body').animate({ scrollTop: 0 }, 500); });

  /* ---------- newsletter ---------- */
  $('#newsletterForm').on('submit', function (e) {
    e.preventDefault();
    var ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($.trim($('#newsEmail').val()));
    $('#newsError').toggleClass('d-none', ok);
    if (ok) { toast('Subscribed! Use code WELCOME5 in your cart.'); this.reset(); }
  });


  /* =========================================================
     Orders & bills
     ========================================================= */
  var ORDERS_KEY = 'leafora_orders';
  var STEPS = ['Confirmed', 'Packed', 'Out for delivery', 'Delivered'];
  var VAT = 0.05;                      // prices already include 5% VAT

  function normalizeOrder(o) {
    if (!o || !o.no) { return null; }
    if (!o.lines) {                    // orders saved by the earlier version
      o.lines = (o.items || []).map(function (c) {
        var p = byId(c.id); return p ? { name: p.name, emoji: p.emoji, price: p.price, qty: c.qty } : null;
      }).filter(Boolean);
    }
    var sub = o.lines.reduce(function (s, l) { return s + l.price * l.qty; }, 0);
    if (o.sub == null) { o.sub = sub; }
    if (o.total == null) { o.total = sub; }
    o.disc = o.disc || 0; o.ship = o.ship || 0;
    o.adj = Math.round((o.total - (o.sub - o.disc + o.ship)) * 100) / 100;   // only non-zero for legacy orders
    o.at = o.at || new Date().toISOString();
    return o;
  }
  function getOrders() {
    try { return (JSON.parse(localStorage.getItem(ORDERS_KEY)) || []).map(normalizeOrder).filter(Boolean); }
    catch (e) { return []; }
  }
  function saveOrder(o) {
    try {
      var all = JSON.parse(localStorage.getItem(ORDERS_KEY)) || [];
      all.push(o); localStorage.setItem(ORDERS_KEY, JSON.stringify(all));
    } catch (e) { /* ignore */ }
  }
  function findOrder(no) {
    no = $.trim(no).toUpperCase();
    return getOrders().filter(function (o) { return o.no.toUpperCase() === no; })[0];
  }
  function statusIdx(o) {              // simulated progress based on the order's age
    var mins = (Date.now() - new Date(o.at).getTime()) / 60000;
    return mins < 5 ? 0 : mins < 120 ? 1 : mins < 1440 ? 2 : 3;
  }
  function fmtDate(iso) {
    return new Date(iso).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function invoiceHtml(o) {
    var rows = o.lines.map(function (l) {
      return '<tr><td>' + l.emoji + ' ' + esc(l.name) + '</td><td class="c">' + l.qty + '</td><td class="r">' + money(l.price) + '</td><td class="r">' + money(l.price * l.qty) + '</td></tr>';
    }).join('');
    var vat = o.total - o.total / (1 + VAT), idx = statusIdx(o);
    var track = STEPS.map(function (st, i) { return '<li class="' + (i <= idx ? 'done' : '') + '"><span></span>' + st + '</li>'; }).join('');
    return '<div class="invoice">' +
      '<div class="inv-head"><div><div class="inv-brand">Leafora <small>Organic</small></div><div class="inv-muted">Qwerlad, 18 East 50th Street, New York, NY 10022<br>hello@leafora.com · +1 (033) 8800 0500</div></div>' +
      '<div class="r"><div class="inv-title">INVOICE</div><div><b>' + esc(o.no) + '</b></div><div class="inv-muted">' + esc(fmtDate(o.at)) + '</div></div></div>' +
      '<div class="inv-cols"><div><div class="inv-label">Billed to</div><b>' + esc(o.name || '—') + '</b><br>' + esc(o.phone || '') + (o.email ? '<br>' + esc(o.email) : '') + '</div>' +
      '<div><div class="inv-label">Deliver to</div>' + esc(o.addr || '—') + '</div>' +
      '<div><div class="inv-label">Payment</div>' + esc(o.pay || '—') + '<br><span class="inv-muted">Status: ' + STEPS[idx] + '</span></div></div>' +
      '<table class="inv-table"><thead><tr><th>Item</th><th class="c">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<dl class="inv-totals"><div><dt>Subtotal</dt><dd>' + money(o.sub) + '</dd></div>' +
      (o.disc > 0 ? '<div><dt>Discount' + (o.coupon ? ' (' + esc(o.coupon) + ')' : '') + '</dt><dd>-' + money(o.disc) + '</dd></div>' : '') +
      (o.adj !== 0 ? '<div><dt>Delivery / discount (adjusted)</dt><dd>' + (o.adj < 0 ? '-' : '') + money(Math.abs(o.adj)) + '</dd></div>' : '<div><dt>Delivery</dt><dd>' + (o.ship ? money(o.ship) : 'Free') + '</dd></div>') +
      '<div class="grand"><dt>Total paid / payable</dt><dd>' + money(o.total) + '</dd></div>' +
      '<div class="inv-muted"><dt>Includes VAT (5%)</dt><dd>' + money(vat) + '</dd></div></dl>' +
      '<ol class="inv-track">' + track + '</ol>' +
      '<p class="inv-muted text-center mb-0">Thank you for shopping organic! Estimated delivery: ' + esc(o.eta || '24 hours') + '. This is a demo store invoice.</p></div>';
  }

  function renderOrders() {
    var all = getOrders().slice().reverse();
    $('#ordersEmpty').toggle(all.length === 0); $('#acctOrders').text(all.length);
    $('#ordersList').html(all.map(function (o) {
      var n = o.lines.reduce(function (s, l) { return s + l.qty; }, 0), i = statusIdx(o);
      return '<div class="order-row" data-no="' + esc(o.no) + '">' +
        '<div class="o-main"><b>' + esc(o.no) + '</b><small class="d-block text-muted">' + esc(fmtDate(o.at)) + ' · ' + n + ' item' + (n === 1 ? '' : 's') + '</small></div>' +
        '<span class="status-pill s' + i + '">' + STEPS[i] + '</span><b class="o-total">' + money(o.total) + '</b>' +
        '<button class="btn btn-sm btn-green view-bill">View bill</button></div>';
    }).join(''));
  }
  function showList() { $('#invoicePane').addClass('d-none'); $('#ordersListPane').removeClass('d-none'); renderOrders(); }
  function showInvoice(no) {
    var o = findOrder(no); if (!o) { return false; }
    $('#invoiceBody').html(invoiceHtml(o)).data('no', o.no);
    $('#ordersListPane').addClass('d-none'); $('#invoicePane').removeClass('d-none');
    return true;
  }
  var ordersModal = bootstrap.Modal.getOrCreateInstance('#ordersModal');
  function openOrders(no) {
    $('.offcanvas.show').each(function () { bootstrap.Offcanvas.getOrCreateInstance(this).hide(); });
    function go() { $('#trackMsg').text(''); $('#trackInput').val(''); showList(); if (no) { showInvoice(no); } ordersModal.show(); }
    if ($('#checkoutModal').hasClass('show')) { $('#checkoutModal').one('hidden.bs.modal', go); coModal.hide(); }
    else { go(); }
  }

  $(document).on('click', '.open-orders', function (e) { e.preventDefault(); openOrders(); });
  $(document).on('click', '.view-bill', function () { showInvoice($(this).closest('.order-row').data('no')); });
  $(document).on('click', '.order-row .o-main', function () { showInvoice($(this).closest('.order-row').data('no')); });
  $('#invBack').on('click', showList);
  $('#viewBillBtn').on('click', function () { openOrders(lastOrderNo); });
  $('#invPrint').on('click', function () { window.print(); });
  $('#trackForm').on('submit', function (e) {
    e.preventDefault();
    var v = $.trim($('#trackInput').val());
    if (!v) { return; }
    if (showInvoice(v)) { $('#trackMsg').text(''); }
    else { $('#trackMsg').text('No order “' + v + '” found on this device. Check the number and try again.'); }
  });
  $('#invDownload').on('click', function () {
    var no = $('#invoiceBody').data('no'), o = findOrder(no); if (!o) { return; }
    var css = 'body{font-family:Arial,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;color:#1c2b22}' + INVOICE_CSS;
    var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice ' + o.no + '</title><style>' + css + '</style></head><body>' + invoiceHtml(o) + '</body></html>';
    var url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    var a = document.createElement('a'); a.href = url; a.download = 'Leafora-Invoice-' + o.no + '.html';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });
  var INVOICE_CSS = '.invoice{font-size:14px}.inv-head{display:flex;justify-content:space-between;gap:16px;border-bottom:2px solid #2e9e4f;padding-bottom:12px;margin-bottom:14px}' +
    '.inv-brand{font-size:22px;font-weight:800;color:#0f5a37}.inv-brand small{color:#ff7a1a;font-size:11px;letter-spacing:.14em;text-transform:uppercase}.inv-title{font-size:20px;font-weight:800;color:#2e9e4f}' +
    '.inv-muted{color:#7a877f;font-size:12px}.r{text-align:right}.c{text-align:center}.inv-label{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:#7a877f;margin-bottom:2px}' +
    '.inv-cols{display:flex;gap:20px;flex-wrap:wrap;margin-bottom:14px}.inv-cols>div{flex:1 1 160px}' +
    '.inv-table{width:100%;border-collapse:collapse;margin-bottom:12px}.inv-table th{background:#e9f7ec;padding:8px;font-size:12px;text-align:left}.inv-table th.r{text-align:right}.inv-table th.c{text-align:center}.inv-table td{padding:8px;border-bottom:1px solid #e6ece7}' +
    '.inv-totals{margin:0 0 16px auto;max-width:300px}.inv-totals>div{display:flex;justify-content:space-between;padding:3px 0}.inv-totals dt,.inv-totals dd{margin:0;font-weight:500}.inv-totals .grand{border-top:2px solid #1c2b22;margin-top:4px;padding-top:6px;font-size:16px}.inv-totals .grand dt,.inv-totals .grand dd{font-weight:800}' +
    '.inv-track{list-style:none;display:flex;justify-content:space-between;padding:0;margin:0 0 14px;font-size:11px}.inv-track li{flex:1;text-align:center;color:#9aa6a0}.inv-track li span{display:block;width:14px;height:14px;border-radius:50%;background:#d7e0da;margin:0 auto 4px}.inv-track li.done{color:#0f5a37;font-weight:700}.inv-track li.done span{background:#2e9e4f}';

  /* =========================================================
     Info / policy pages + link handling
     ========================================================= */
  var INFO = {
    payment: { t: 'Payment & Tax', h: '<h6>Payment methods</h6><p>We accept cash on delivery, card and UPI. This demo store does not take real payments.</p><h6>Tax</h6><p>All prices already include 5% VAT. The VAT amount is shown at the bottom of every bill under <b>My Orders &amp; Bills</b>.</p><h6>Delivery fee</h6><p>Orders of $30 or more (after discounts) ship free; otherwise a flat $3.99 applies.</p><h6>Refunds</h6><p>Approved refunds go back to the original payment method within 3–5 business days.</p>' },
    terms: { t: 'Terms of Service', h: '<p>By using Leafora Organic you agree to these terms.</p><h6>Orders</h6><p>An order is confirmed once you receive an order number. We may cancel orders if stock runs out and will refund you in full.</p><h6>Pricing</h6><p>Prices and offers can change without notice. Coupons cannot be combined and have no cash value.</p><h6>Your account</h6><p>Please keep your details accurate so we can deliver to you.</p><p class="text-muted small">This is a demo store; the terms are placeholders to replace with your own.</p>' },
    returns: { t: 'Return Policy', h: '<h6>Fresh produce, meat, dairy</h6><p>If something arrives damaged or not fresh, tell us within 24 hours with a photo and we will replace it or refund you.</p><h6>Packaged goods &amp; drinks</h6><p>Unopened items can be returned within 7 days of delivery.</p><h6>How to start a return</h6><p>Open <b>My Orders &amp; Bills</b>, note your order number and email hello@leafora.com.</p>' },
    privacy: { t: 'Privacy Policy', h: '<p>In this demo your cart, wishlist and orders are saved only in your own browser (local storage). Nothing is sent to a server. Clear your browser data and they are gone.</p><p>If you connect a real backend, describe here what you collect and why.</p>' },
    community: { t: 'Community Policy', h: '<p>Be kind and honest in reviews and comments. No spam, hate speech or fake reviews. We may remove content that breaks these rules.</p>' },
    blog1: { t: 'What You Should Know About Detox', h: '<p>Your liver and kidneys already do the detoxing. Whole fruits, vegetables, fibre and plenty of water simply help them along.</p><p>Skip extreme cleanses. A balanced plate of leafy greens, berries and whole grains beats any juice-only plan.</p>' },
    blog2: { t: 'Pizza With Chicken, Tomatoes And Basil', h: '<p>Roll out a whole-grain base, spread crushed organic tomatoes, add shredded free-range chicken and bake at 230°C for 12 minutes.</p><p>Finish with fresh basil and a drizzle of olive oil.</p>' },
    blog3: { t: '5 Reasons You Must Eat Organic Everyday', h: '<ol><li>Fewer synthetic pesticide residues.</li><li>Fresher, seasonal produce.</li><li>Better for soil and pollinators.</li><li>Often richer flavour.</li><li>Supports small local farmers.</li></ol>' }
  };
  var infoModal = bootstrap.Modal.getOrCreateInstance('#infoModal');
  $(document).on('click', '[data-info]', function (e) {
    e.preventDefault();
    var d = INFO[$(this).data('info')]; if (!d) { return; }
    $('#infoTitle').text(d.t); $('#infoBody').html(d.h); infoModal.show();
  });
  $(document).on('click', '.open-checkout', function (e) {
    e.preventDefault();
    if (!state.cart.length) { toast('Your cart is empty – add something first', 'text-bg-dark'); goToPopular(); return; }
    $('#checkoutBtn').trigger('click');
  });
  // any remaining placeholder link should not jump to the top of the page
  $(document).on('click', 'a[href="#"]', function (e) {
    e.preventDefault();
    if (!$(this).is('[data-info], .open-orders, .open-checkout')) { toast('This link is coming soon', 'text-bg-dark'); }
  });

  /* ---------- init ---------- */
  load();
  renderBest(); renderPopular(); renderCart(); renderWishList(); refreshHearts();
});
