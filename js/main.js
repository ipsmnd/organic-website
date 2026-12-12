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
    { id: 18, name: 'Raw cashew nuts 250g',            cat: 'nuts',       emoji: '🌰', price: 9.40,  old: 11.20, off: 16, best: false }
  ];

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
      return (state.filter === 'all' || p.cat === state.filter) &&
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
    try {
      var orders = JSON.parse(localStorage.getItem('leafora_orders') || '[]');
      orders.push({ no: no, total: t.total, items: state.cart, name: $('#coName').val(), at: new Date().toISOString() });
      localStorage.setItem('leafora_orders', JSON.stringify(orders));
    } catch (err) { /* ignore */ }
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

  /* ---------- init ---------- */
  load();
  renderBest(); renderPopular(); renderCart(); renderWishList(); refreshHearts();
});
