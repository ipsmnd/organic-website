/* =========================================================
   MND Organic – motion & haptics layer
   Skeleton handoff · tab pill glide · liquid heart · shared element ·
   velocity tilt · haptic detents · number roll · stack recede ·
   hold to confirm · button to progress · fly to cart · press springs
   Loaded after main.js / views.js; only decorates existing UI.
   ========================================================= */
$(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('motion-on');
  if (reduce) { document.documentElement.classList.add('motion-reduced'); }
  var raf = window.requestAnimationFrame.bind(window);

  /* ---------- haptics (Capacitor Haptics in the app, navigator.vibrate in browsers) ---------- */
  var H = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Haptics;
  var lastBuzz = 0;
  function buzz(kind) {
    var now = Date.now(); if (now - lastBuzz < 35) { return; } lastBuzz = now;
    try {
      if (H) {
        if (kind === 'tick') { H.selectionChanged ? (H.selectionStart(), H.selectionChanged(), H.selectionEnd()) : H.impact({ style: 'LIGHT' }); }
        else if (kind === 'success') { H.notification({ type: 'SUCCESS' }); }
        else if (kind === 'warn') { H.notification({ type: 'WARNING' }); }
        else { H.impact({ style: kind === 'heavy' ? 'HEAVY' : kind === 'medium' ? 'MEDIUM' : 'LIGHT' }); }
      } else if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
        navigator.vibrate({ tick: 6, light: 10, medium: 18, heavy: 30, success: [12, 60, 18], warn: [20, 40, 20] }[kind] || 10);
      }
    } catch (e) { /* haptics unavailable */ }
  }
  LF.buzz = buzz;

  /* ---------- number roll (odometer digits) ---------- */
  function rollMarkup(txt, prev) {
    var out = '', pi = prev.length - 1, cols = [];
    for (var i = txt.length - 1; i >= 0; i--, pi--) {
      var ch = txt.charAt(i);
      if (/\d/.test(ch)) {
        var from = /\d/.test(prev.charAt(pi)) ? +prev.charAt(pi) : 0;
        cols.unshift('<span class="roll-col"><span class="roll-strip" data-to="' + ch + '" style="transform:translateY(-' + from * 10 + '%)">0<br>1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9</span></span>');
      } else { cols.unshift('<span class="roll-ch">' + (ch === ' ' ? '&nbsp;' : $('<i>').text(ch).html()) + '</span>'); }
    }
    out = cols.join('');
    return out;
  }
  function roll(el, txt) {
    var prev = el._rollText || '';
    if (txt === prev) { return; }
    el._rollText = txt;
    el.setAttribute('aria-label', txt);
    if (reduce || !prev) { el._self = true; el.textContent = txt; return; }
    el._self = true;
    el.innerHTML = '<span class="roll" aria-hidden="true">' + rollMarkup(txt, prev) + '</span>';
    el.offsetWidth; // commit start positions
    $(el).find('.roll-strip').each(function () { this.style.transform = 'translateY(-' + (+this.getAttribute('data-to')) * 10 + '%)'; });
    el.classList.remove('bump'); el.offsetWidth; el.classList.add('bump');
  }
  LF.roll = roll;
  var rollObs = new MutationObserver(function (muts) {
    muts.forEach(function (m) {
      var el = m.target.nodeType === 3 ? m.target.parentNode : m.target;
      while (el && !el._rollWatch) { el = el.parentNode; }
      if (!el) { return; }
      if (el._self) { return; }
      roll(el, el.textContent);
    });
    rollTargets.forEach(function (el) { el._self = false; });
    rollObs.takeRecords();
  });
  var rollTargets = [];
  ['#cartTotalTop', '#tTotal', '#tSub', '#cartCount', '#wishCount', '#compareCount'].forEach(function (s) {
    var el = $(s)[0]; if (!el) { return; }
    el._rollWatch = true; el._rollText = el.textContent; rollTargets.push(el);
    rollObs.observe(el, { childList: true, characterData: true, subtree: true });
  });
  // stats counters: roll from 0 once they scroll into view (replaces the jQuery count-up)
  $('.counter').each(function () {
    var el = this, target = Number($(el).data('count')).toLocaleString('en-US');
    $(el).removeClass('counter').addClass('counter-roll').text(target.replace(/\d/g, '0'));
    el._rollText = el.textContent;
    var go = function () { roll(el, target); };
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); setTimeout(go, 120); } }, { threshold: 0.4 });
      io.observe(el);
    } else { go(); }
  });

  /* ---------- skeleton handoff (shimmer placeholders hand off to real cards) ---------- */
  function skeletonize(root) {
    if (reduce) { return; }
    var cards = $(root).find('.product-card').not('.skel-done');
    cards.addClass('skel').each(function (i) {
      var c = this;
      setTimeout(function () { c.classList.add('skel-out'); setTimeout(function () { c.classList.remove('skel', 'skel-out'); c.classList.add('skel-done'); }, 380); }, 260 + Math.min(i, 9) * 55);
    });
  }
  ['#popularGrid', '#bestTrack', '#recentTrack'].forEach(function (s) {
    var el = $(s)[0]; if (!el) { return; }
    skeletonize(el);
    new MutationObserver(function () { skeletonize(el); }).observe(el, { childList: true });
  });
  new MutationObserver(function () { skeletonize('#appView'); }).observe($('#appView')[0], { childList: true });

  /* ---------- tab pill glide ---------- */
  function initGlide(ul) {
    var $ul = $(ul).addClass('glide-tabs'), $pill = $('<span class="glide-pill" aria-hidden="true"></span>').prependTo($ul);
    function place(instant) {
      var a = $ul.find('button.active')[0]; if (!a) { $pill.css('opacity', 0); return; }
      var r = a.getBoundingClientRect(), pr = ul.getBoundingClientRect();
      if (instant) { $pill.addClass('no-anim'); }
      $pill.css({ opacity: 1, width: r.width, height: r.height, transform: 'translate(' + (r.left - pr.left + ul.scrollLeft) + 'px,' + (r.top - pr.top) + 'px)' });
      if (instant) { $pill[0].offsetWidth; $pill.removeClass('no-anim'); }
    }
    new MutationObserver(function () { place(false); }).observe(ul, { attributes: true, subtree: true, attributeFilter: ['class'] });
    $(window).on('resize', function () { place(true); });
    $ul.on('click', 'button', function () { buzz('tick'); });
    setTimeout(function () { place(true); }, 50);
  }
  if ($('#popTabs').length) { initGlide($('#popTabs')[0]); }

  /* ---------- liquid heart ---------- */
  $(document).on('click', '.wish-btn, .pv-wish, #qvWish', function () {
    var b = this;
    setTimeout(function () {                  // after main.js has toggled the state
      var on = $(b).hasClass('active') || $(b).find('.bi-heart-fill').length > 0;
      b.classList.remove('liquid-fill', 'liquid-drain'); b.offsetWidth;
      b.classList.add(on ? 'liquid-fill' : 'liquid-drain');
      buzz(on ? 'medium' : 'light');
      if (on && !reduce) {
        for (var i = 0; i < 6; i++) {
          var d = document.createElement('span'); d.className = 'drop';
          d.style.setProperty('--a', (i * 60 + Math.random() * 30) + 'deg');
          b.appendChild(d); setTimeout(function (x) { x.remove(); }.bind(null, d), 700);
        }
      }
    }, 0);
  });

  /* ---------- shared element: card image -> quick view / product page ---------- */
  var srcRect = null, srcHtml = '';
  $(document).on('click', '.qv-open', function () {
    var img = $(this).closest('.product-card').find('.p-img')[0] || this;
    srcRect = img.getBoundingClientRect(); srcHtml = img.innerHTML;
  });
  $('#quickView').on('shown.bs.modal', function () {
    if (!srcRect || reduce) { srcRect = null; return; }
    var dst = $('#qvEmoji')[0], to = dst.getBoundingClientRect();
    var ghost = $('<div class="se-ghost"></div>').html(srcHtml).css({ left: srcRect.left, top: srcRect.top, width: srcRect.width, height: srcRect.height, fontSize: $('.p-img').css('font-size') }).appendTo('body')[0];
    dst.style.opacity = 0;
    var sx = to.width / srcRect.width, sy = to.height / srcRect.height, s = Math.min(sx, sy) || 1;
    var dx = to.left + to.width / 2 - (srcRect.left + srcRect.width / 2), dy = to.top + to.height / 2 - (srcRect.top + srcRect.height / 2);
    ghost.animate([{ transform: 'none' }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = function () { dst.style.opacity = ''; ghost.remove(); };
    srcRect = null;
  });
  // product page: View Transitions API morphs the card image into the product stage
  if (document.startViewTransition && !reduce) {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.product-card a[href^="#/product/"]');
      if (!a || e.metaKey || e.ctrlKey || location.hash === a.getAttribute('href')) { return; }
      e.preventDefault(); e.stopPropagation();
      var img = a.closest('.product-card').querySelector('.p-img'); img.style.viewTransitionName = 'hero-img';
      var t = document.startViewTransition(function () {
        return new Promise(function (res) {
          $(window).one('hashchange', function () { setTimeout(function () { img.style.viewTransitionName = ''; var st = document.getElementById('pvStage'); if (st) { st.style.viewTransitionName = 'hero-img'; } res(); }, 0); });
          location.hash = a.getAttribute('href');
        });
      });
      t.finished.finally(function () { var st = document.getElementById('pvStage'); if (st) { st.style.viewTransitionName = ''; } });
    }, true);
  }

  /* ---------- fly to cart ---------- */
  function flyToCart(fromEl) {
    if (reduce || !fromEl) { return; }
    var cart = $('.cart-btn:visible')[0] || $('.cart-btn')[0]; if (!cart) { return; }
    var a = fromEl.getBoundingClientRect(), b = cart.getBoundingClientRect();
    var g = $('<div class="se-ghost fly"></div>').html(fromEl.innerHTML).css({ left: a.left, top: a.top, width: a.width, height: a.height, fontSize: $(fromEl).css('font-size') }).appendTo('body')[0];
    var dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    g.animate([
      { transform: 'none', opacity: 1 },
      { transform: 'translate(' + dx * 0.5 + 'px,' + (dy * 0.5 - 80) + 'px) scale(.55)', opacity: 1, offset: 0.55 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.15)', opacity: 0.3 }
    ], { duration: 650, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = function () { g.remove(); $(cart).removeClass('bump'); cart.offsetWidth; $(cart).addClass('bump'); buzz('light'); };
  }
  $(document).on('click', '.add-btn', function () {
    var $c = $(this).closest('.product-card'), b = this;
    if ($c.hasClass('is-out')) { return; }
    flyToCart($c.find('.p-img')[0]); buzz('medium');
    var $i = $(b).find('i'); b.classList.add('done'); $i.attr('class', 'bi bi-check-lg');
    setTimeout(function () { b.classList.remove('done'); $i.attr('class', 'bi bi-cart-plus'); }, 1100);
  });

  /* ---------- haptic detents: qty steppers, pager, scroller snap points ---------- */
  $(document).on('click', '.qty button, .ci-plus, .ci-minus', function () {
    var $in = $(this).siblings('input'), v = +$in.val();
    buzz(($(this).is('.minus, .ci-minus') && v <= 1) ? 'warn' : 'tick');
    if (!reduce) { $in.removeClass('nudge'); $in[0].offsetWidth; $in.addClass('nudge'); }
  });
  $('#pager').on('click', 'button', function () { buzz($(this).is(':disabled') ? 'warn' : 'tick'); });
  $(document).on('change', 'select, input[type=checkbox], input[type=radio]', function () { buzz('tick'); });
  $('.products-track, #testiTrack').each(function () {
    var el = this, last = -1;
    $(el).on('scroll', function () {
      var c = el.firstElementChild; if (!c) { return; }
      var step = c.getBoundingClientRect().width + 12, idx = Math.round(el.scrollLeft / step);
      if (idx !== last) { if (last > -1) { buzz('tick'); } last = idx; }
    });
  });

  /* ---------- velocity tilt: cards lean with scroll speed ---------- */
  if (!reduce) {
    var lastY = window.scrollY, lastT = performance.now(), vel = 0, tilt = 0, ticking = false, root = document.documentElement;
    function frame() {
      tilt += (vel - tilt) * 0.18; vel *= 0.86;
      root.style.setProperty('--tilt', Math.max(-8, Math.min(8, tilt)).toFixed(2) + 'deg');
      if (Math.abs(tilt) > 0.02 || Math.abs(vel) > 0.02) { raf(frame); } else { root.style.setProperty('--tilt', '0deg'); ticking = false; }
    }
    $(window).on('scroll', function () {
      var t = performance.now(), y = window.scrollY, v = (y - lastY) / Math.max(1, t - lastT);
      vel = Math.max(-8, Math.min(8, v * 3)); lastY = y; lastT = t;
      if (!ticking) { ticking = true; raf(frame); }
    });
    $('.products-track').each(function () {
      var el = this, lx = el.scrollLeft, lt = performance.now(), hv = 0, ht = 0, run = false;
      function f() { ht += (hv - ht) * 0.2; hv *= 0.85; el.style.setProperty('--htilt', Math.max(-10, Math.min(10, ht)).toFixed(2) + 'deg'); if (Math.abs(ht) > 0.02) { raf(f); } else { el.style.setProperty('--htilt', '0deg'); run = false; } }
      $(el).on('scroll', function () { var t = performance.now(); hv = (el.scrollLeft - lx) / Math.max(1, t - lt) * 4; lx = el.scrollLeft; lt = t; if (!run) { run = true; raf(f); } });
    });
  }

  /* ---------- stack recede: page shrinks back behind sheets and dialogs ---------- */
  var open = 0;
  $(document).on('show.bs.offcanvas show.bs.modal', function (e) {
    if (e.target.id === 'mobileMenu' || reduce) { return; }
    open++; document.documentElement.classList.add('stack-recede'); buzz('light');
  });
  $(document).on('hide.bs.offcanvas hide.bs.modal', function (e) {
    if (e.target.id === 'mobileMenu') { return; }
    open = Math.max(0, open - 1); if (!open) { document.documentElement.classList.remove('stack-recede'); }
  });

  /* ---------- hold to confirm ---------- */
  $('#placeOrder').attr('data-hold', '1200').attr('data-hold-label', 'Hold to place order');
  $('#clearCartBtn').attr('data-hold', '900').attr('data-hold-label', 'Hold to clear cart');
  $('[data-hold]').each(function () {
    var b = this, label = b.getAttribute('data-hold-label'), $b = $(b).addClass('hold-btn');
    b.innerHTML = '<span class="hold-fill" aria-hidden="true"></span><span class="hold-label">' + label + '</span>';
    b.setAttribute('aria-label', label + ' (press and hold)');
  });
  var holding = null;
  function startHold(b) {
    if (holding || b.disabled) { return; }
    var ms = +b.getAttribute('data-hold'), t0 = performance.now(), lastStep = -1;
    holding = { b: b };
    b.classList.add('holding');
    (function step() {
      if (!holding || holding.b !== b) { return; }
      var p = Math.min(1, (performance.now() - t0) / ms);
      b.style.setProperty('--hold', p);
      var s = Math.floor(p * 5); if (s !== lastStep) { lastStep = s; buzz(s >= 5 ? 'heavy' : 'tick'); }   // detents while filling
      if (p >= 1) { holding = null; b.classList.remove('holding'); b.classList.add('held'); b._holdOk = true; b._justHeld = true; buzz('success');
        setTimeout(function () { b.classList.remove('held'); b.style.setProperty('--hold', 0); }, 600);
        if (b.type === 'submit' && b.form) { b.form.requestSubmit ? b.form.requestSubmit(b) : $(b.form).trigger('submit'); } else { b.click(); }
        b._holdOk = false; return; }
      raf(step);
    })();
  }
  function cancelHold() {
    if (!holding) { return; }
    var b = holding.b; holding = null; b.classList.remove('holding'); b.style.setProperty('--hold', 0);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-hold]');
    if (!b || b._holdOk) { return; }
    e.preventDefault(); e.stopImmediatePropagation();          // a plain click/tap/Enter never confirms
    if (b._justHeld) { b._justHeld = false; return; }          // the release that ends a completed hold
    if (e.detail) { b.classList.add('hint'); setTimeout(function () { b.classList.remove('hint'); }, 600); }
  }, true);
  $(document).on('pointerdown', '[data-hold]', function (e) { if (e.button === 0) { e.preventDefault(); startHold(this); } });
  $(document).on('pointerup pointerleave pointercancel', '[data-hold]', cancelHold);
  $(document).on('keydown', '[data-hold]', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.originalEvent.repeat) { e.preventDefault(); startHold(this); } });
  $(document).on('keyup', '[data-hold]', function (e) { if (e.key === 'Enter' || e.key === ' ') { cancelHold(); } });
  $(document).on('contextmenu', '[data-hold]', function (e) { e.preventDefault(); });

  /* ---------- button to progress ---------- */
  // Place order: once confirmed, the button itself becomes the payment progress bar
  var $po = $('#placeOrder'), $ov = $('#payOverlay');
  if ($ov.length) {
    new MutationObserver(function () {
      var busy = !$ov.hasClass('d-none');
      if (busy) {
        $po.addClass('progressing').find('.hold-label').text('Processing payment…');
        $po[0].style.setProperty('--prog', 0); $po[0].offsetWidth;
        raf(function () { $po[0].style.setProperty('--prog', 0.96); });
      } else if ($po.hasClass('progressing')) {
        $po[0].style.setProperty('--prog', 1);
        setTimeout(function () { $po.removeClass('progressing').find('.hold-label').text($po.attr('data-hold-label')); $po[0].style.setProperty('--prog', 0); }, 350);
      }
    }).observe($ov[0], { attributes: true, attributeFilter: ['class'] });
  }
  // Quick-view "Add to cart": button fills like a progress bar, ticks, then the real handler runs
  $('#qvAdd').attr('data-progress', '1').addClass('prog-btn');
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-progress]');
    if (!b || b._progOk || reduce) { return; }
    if (b.id === 'qvAdd' && !(LF.available(+$('#qvBody').attr('data-id')) > 0)) { return; }   // let main.js show its stock toast
    e.preventDefault(); e.stopImmediatePropagation();
    if (b.classList.contains('progressing')) { return; }
    var html = b.innerHTML; b.classList.add('progressing'); b.style.setProperty('--prog', 0); b.offsetWidth;
    raf(function () { b.style.setProperty('--prog', 1); });
    buzz('light');
    if (b.id === 'qvAdd') { flyToCart($('#qvEmoji')[0]); }
    setTimeout(function () {
      b.classList.add('prog-done'); b.innerHTML = '<i class="bi bi-check2"></i>'; buzz('success');
      setTimeout(function () {
        b._progOk = true; b.click(); b._progOk = false;
        b.classList.remove('progressing', 'prog-done'); b.innerHTML = html; b.style.setProperty('--prog', 0);
      }, 320);
    }, 560);
  }, true);

  /* ---------- extras: press springs on buttons, toast haptics ---------- */
  $(document).on('pointerdown', '.btn, .add-btn, .cart-btn, .pop-tabs button, .pager button, .wish-btn, .cmp-btn', function () { this.classList.add('pressed'); });
  $(document).on('pointerup pointerleave pointercancel', '.pressed', function () { this.classList.remove('pressed'); });
  var tc = $('.toast-container')[0];
  if (tc) { new MutationObserver(function (m) { m.forEach(function (x) { $(x.addedNodes).filter('.toast').each(function () { buzz($(this).is('.text-bg-danger') ? 'warn' : 'tick'); }); }); }).observe(tc, { childList: true }); }
});
