/* =========================================================
   MND Organic – data layer (front-end demo, saved in localStorage)
   NOTE: accounts/passwords here are NOT secure. For a real shop
   move users, orders and payments to a server.
   ========================================================= */
(function () {
  'use strict';
  var L = window.LF = {};
  var DB_KEY = 'mnd_db_v1', ST_KEY = 'mnd_state_v1';

  /* ---------- constants ---------- */
  L.VARIANTS = [{ k: 'Single', m: 1, u: 1 }, { k: 'Pack of 2', m: 1.9, u: 2 }, { k: 'Pack of 5', m: 4.5, u: 5 }];
  L.STEPS = ['Confirmed', 'Packed', 'Out for delivery', 'Delivered'];
  L.SLOTS = ['Morning 8–11 AM', 'Afternoon 12–3 PM', 'Evening 5–8 PM'];
  L.VAT = 0.05; L.DEF_SHIP = 3.99; L.DEF_FREE = 30; L.MAX_QTY = 20;
  L.CATS = ['vegetables', 'fruits', 'meat', 'fish', 'drinks', 'spices', 'nuts', 'dairy', 'packaged', 'kitchen',
    'staples', 'oils', 'sugarsalt', 'snacks', 'personal', 'cleaning', 'baby', 'pooja', 'dailyneeds',
    'canned', 'sauces', 'bakery', 'baking', 'frozen', 'pets'];
  // kirana store groups (shown together under the "Kirana" tab)
  L.KIRANA = ['staples', 'oils', 'spices', 'sugarsalt', 'snacks', 'drinks', 'dairy', 'canned', 'sauces', 'bakery', 'baking', 'frozen',
    'personal', 'cleaning', 'baby', 'pets', 'pooja', 'dailyneeds'];
  L.CAT_LABEL = { kitchen: 'Kitchen Essentials', staples: 'Staples (Atta, Rice, Dal)', oils: 'Oils, Ghee & Vinegar', sugarsalt: 'Sugar, Salt & Jaggery', snacks: 'Packaged Foods & Snacks',
    personal: 'Personal Care', cleaning: 'Household Cleaning', baby: 'Baby & Feminine Care', pooja: 'Pooja Items', dailyneeds: 'Daily Needs', drinks: 'Beverages', spices: 'Spices & Masalas', dairy: 'Dairy, Cheese & Eggs',
    canned: 'Canned & Jarred Foods', sauces: 'Sauces & Spreads', bakery: 'Bakery', baking: 'Baking Supplies', frozen: 'Frozen Foods', pets: 'Pet Care' };
  L.BASE_CATS = L.CATS.slice(); L.BASE_KIRANA = L.KIRANA.slice();
  // categories created by an admin in the dashboard live in L.db.cats: { key, name, emoji, color, desc, home }
  L.customCat = function (c) { return (L.db && L.db.cats || []).filter(function (x) { return x.key === c; })[0] || null; };
  L.catName = function (c) { var x = L.customCat(c); return x ? x.name : L.CAT_LABEL[c] || (c ? c.charAt(0).toUpperCase() + c.slice(1) : ''); };
  // rebuild the category lists in place (other modules keep references to these arrays)
  L.refreshCats = function () {
    var cs = (L.db && L.db.cats) || [];
    L.CATS.length = 0; Array.prototype.push.apply(L.CATS, L.BASE_CATS.concat(cs.map(function (x) { return x.key; })));
    L.KIRANA.length = 0; Array.prototype.push.apply(L.KIRANA, L.BASE_KIRANA.concat(cs.filter(function (x) { return x.home; }).map(function (x) { return x.key; })));
  };
  L.RESERVED_CATS = ['all', 'produce', 'kirana'];
  L.saveCat = function (d, key) {   // create (no key) or update a custom category; returns { cat } or { error }
    var name = $.trim(d.name || '');
    if (name.length < 2) { return { error: 'Enter a category name (at least 2 letters).' }; }
    var clash = L.CATS.filter(function (c) { return c !== key && L.catName(c).toLowerCase() === name.toLowerCase(); })[0];
    if (clash) { return { error: 'A category called “' + L.catName(clash) + '” already exists.' }; }
    var x = key ? L.customCat(key) : null;
    if (!x) {
      var base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'category', k = base, i = 2;
      while (L.CATS.indexOf(k) > -1 || L.RESERVED_CATS.indexOf(k) > -1) { k = base + '-' + i++; }
      x = { key: k }; L.db.cats.push(x);
    }
    x.name = name; x.emoji = $.trim(d.emoji || '') || '🛒'; x.color = /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : '#eef2ef';
    x.desc = $.trim(d.desc || ''); x.home = !!d.home;
    L.refreshCats(); L.save(); return { cat: x };
  };
  L.deleteCat = function (key, moveTo) {   // products in the deleted category move to another one
    var n = 0;
    L.db.products.forEach(function (p) { if (p.cat === key) { p.cat = moveTo; n++; } });
    L.db.cats = L.db.cats.filter(function (x) { return x.key !== key; });
    L.refreshCats(); L.save(); return n;
  };
  L.DESC = {
    vegetables: 'Grown without synthetic pesticides and picked at peak ripeness. Rinse and enjoy raw, steamed or roasted.',
    fruits: 'Naturally sweet and spray-free, harvested in season from partner orchards.',
    meat: 'Ethically raised, hormone-free and chilled from farm to your door.',
    fish: 'Responsibly caught and delivered on ice the same day.',
    drinks: 'Cold-pressed with no added sugar or preservatives. Shake well and serve chilled.',
    spices: 'Sun-dried and stone-ground in small batches to keep every bit of aroma.',
    nuts: 'Fresh, lightly roasted and packed in resealable pouches to stay crunchy.',
    dairy: 'From pasture-fed animals, delivered chilled. Keep refrigerated.',
    packaged: 'Minimally processed pantry staples with no artificial additives.',
    kitchen: 'Durable, food-safe kitchen essentials for everyday Indian home cooking. Easy to clean and built to last.',
    staples: 'Everyday grains, flours, dals and pulses for the weekly or monthly shop. Store in a cool, dry, airtight container.',
    oils: 'Cooking oils and ghee for every kind of Indian cooking. Keep the cap closed and away from heat and sunlight.',
    sugarsalt: 'Kitchen basics used every day. Store in a dry, airtight container.',
    snacks: 'Ready-to-eat snacks, breakfast foods, sauces and quick mixes. Check the pack for the best-before date.',
    personal: 'Daily personal care for the whole family.',
    cleaning: 'Household cleaning supplies. Keep away from food and out of reach of children.',
    baby: 'Gentle baby care basics and feminine hygiene products.',
    pooja: 'Items for daily pooja and festivals.',
    dailyneeds: 'Small everyday needs for the home, office and study table.',
    canned: 'Ready-to-use canned and jarred foods with a long shelf life. Refrigerate after opening.',
    sauces: 'Sauces, dips, dressings and spreads to finish any meal. Refrigerate after opening.',
    bakery: 'Freshly baked breads, buns and treats. Best enjoyed within a few days.',
    baking: 'Everything you need to bake cakes, breads and desserts at home.',
    frozen: 'Frozen foods and desserts, delivered cold. Keep frozen at -18°C.',
    pets: 'Food, treats and care products for your cats and dogs.'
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
  L.pw = function (email, pw) { return L.hash('mnd|' + String(email).toLowerCase() + '|' + pw); };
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
  // 50 more products (added later; merged once into saved databases, see L.db.extra50)
  var P2 = [
    ['Organic spinach (palak) 250g', 'vegetables', '🥬', 1.49, 1.90, 0, 45], ['Organic tomatoes 1kg', 'vegetables', '🍅', 2.40, 2.90, 1, 80],
    ['Organic onions 1kg', 'vegetables', '🧅', 1.80, 2.20, 0, 90], ['Organic potatoes 1kg', 'vegetables', '🥔', 1.60, 2.00, 0, 85],
    ['Green chillies 100g', 'vegetables', '🌶️', 0.60, 0.80, 0, 60], ['Organic cucumber 500g', 'vegetables', '🥒', 1.20, 1.50, 0, 40],
    ['Organic brinjal 500g', 'vegetables', '🍆', 1.30, 1.70, 0, 35], ['Fresh ginger 200g', 'vegetables', '🫚', 1.10, 1.40, 0, 50],
    ['Organic bell peppers 3 pcs', 'vegetables', '🫑', 2.90, 3.50, 0, 4], ['Fresh mushrooms 200g', 'vegetables', '🍄', 2.20, 2.70, 0, 22],
    ['Alphonso mangoes 1kg', 'fruits', '🥭', 6.99, 8.50, 1, 30], ['Organic bananas 12 pcs', 'fruits', '🍌', 1.90, 2.40, 0, 70],
    ['Shimla apples 1kg', 'fruits', '🍎', 3.80, 4.60, 0, 42], ['Green grapes 500g', 'fruits', '🍇', 2.70, 3.20, 0, 28],
    ['Organic pomegranate 2 pcs', 'fruits', '🍎', 3.40, 4.00, 0, 3], ['Fresh pineapple 1 pc', 'fruits', '🍍', 2.10, 2.60, 0, 25],
    ['Organic watermelon 1 pc', 'fruits', '🍉', 2.99, 3.60, 0, 18], ['Fresh lemons 6 pcs', 'fruits', '🍋', 0.90, 1.20, 0, 65],
    ['Organic papaya 1kg', 'fruits', '🍈', 1.70, 2.10, 0, 0], ['Tender coconut 2 pcs', 'fruits', '🥥', 1.50, 1.90, 0, 38],
    ['Country chicken curry cut 1kg', 'meat', '🍗', 8.90, 10.50, 0, 15], ['Mutton curry cut 500g', 'meat', '🥩', 9.80, 11.50, 1, 12],
    ['Chicken breast boneless 500g', 'meat', '🍗', 5.40, 6.30, 0, 20], ['Fresh prawns 500g', 'fish', '🦐', 10.50, 12.40, 0, 9],
    ['Rohu fish steaks 500g', 'fish', '🐟', 5.90, 7.00, 0, 14], ['Pomfret whole 500g', 'fish', '🐠', 11.20, 13.00, 0, 2],
    ['Fresh sardines 500g', 'fish', '🐟', 3.60, 4.30, 0, 16], ['Cold pressed sugarcane juice 500ml', 'drinks', '🧃', 1.40, 1.80, 0, 30],
    ['Organic coconut water 1L', 'drinks', '🥥', 2.30, 2.80, 0, 26], ['Masala buttermilk 500ml', 'drinks', '🥛', 0.90, 1.20, 0, 40],
    ['Organic green tea 100g', 'drinks', '🍵', 3.20, 3.90, 0, 33], ['Filter coffee powder 250g', 'drinks', '☕', 4.10, 4.90, 1, 27],
    ['Organic cumin seeds 100g', 'spices', '🧂', 1.60, 2.00, 0, 48], ['Garam masala 100g', 'spices', '🧂', 2.20, 2.70, 0, 44],
    ['Organic black pepper 100g', 'spices', '🧂', 2.90, 3.50, 0, 36], ['Green cardamom 50g', 'spices', '🧂', 3.50, 4.20, 0, 5],
    ['Coriander powder 200g', 'spices', '🧂', 1.40, 1.80, 0, 52], ['California almonds 500g', 'nuts', '🥜', 7.90, 9.40, 0, 30],
    ['Organic walnuts 250g', 'nuts', '🌰', 6.80, 8.00, 0, 18], ['Salted pistachios 250g', 'nuts', '🥜', 8.40, 9.90, 0, 12],
    ['Organic raisins 250g', 'nuts', '🍇', 2.60, 3.10, 0, 40], ['Fresh paneer 200g', 'dairy', '🧀', 2.10, 2.50, 1, 25],
    ['Organic curd 500g', 'dairy', '🥣', 1.10, 1.40, 0, 35], ['A2 cow ghee 500ml', 'dairy', '🧈', 7.50, 8.90, 1, 22],
    ['Organic butter 100g', 'dairy', '🧈', 1.30, 1.60, 0, 30], ['Organic basmati rice 1kg', 'packaged', '🍚', 3.40, 4.00, 0, 60],
    ['Organic toor dal 1kg', 'packaged', '🫘', 2.80, 3.30, 0, 55], ['Whole wheat atta 5kg', 'packaged', '🌾', 5.20, 6.10, 0, 40],
    ['Cold pressed groundnut oil 1L', 'packaged', '🫙', 4.30, 5.10, 0, 28], ['Organic jaggery 500g', 'packaged', '🟫', 1.50, 1.90, 0, 45]
  ];
  // Kitchen Essentials category (merged once into saved databases, see L.db.kitchen1)
  var P3 = [
    ['Hard-anodised kadai 2.5L', '🍳', 18.50, 22.00, 1, 20], ['Non-stick frying pan 24cm', '🍳', 12.90, 15.50, 0, 25],
    ['Heavy-bottomed saucepan 1.5L', '🥘', 10.40, 12.50, 0, 18], ['Stainless steel deep pot 5L', '🍲', 15.80, 19.00, 0, 14],
    ['Pressure cooker 3L', '🍲', 19.90, 24.00, 1, 16], ['Pressure cooker 5L', '🍲', 26.50, 31.00, 0, 10],
    ['Cast-iron dosa tawa 28cm', '🍳', 14.20, 17.00, 0, 12], ['Idli steamer set 4 plates', '🥘', 11.60, 14.00, 0, 4],
    ["Chef's knife 8 inch", '🔪', 9.80, 12.00, 1, 30], ['Paring knife 3.5 inch', '🔪', 3.90, 4.80, 0, 40],
    ['Serrated bread knife', '🔪', 6.20, 7.50, 0, 22], ['Chopping boards set of 2 (veg & non-veg)', '🪵', 7.40, 9.00, 0, 26],
    ['Peeler, grater & kitchen scissors set', '✂️', 6.90, 8.50, 0, 35], ['Steel mixing bowls set of 3', '🥣', 8.30, 10.00, 0, 28],
    ['Colander & measuring cups set', '🥄', 5.60, 6.80, 0, 3], ['Mixer-grinder 750W 3 jars', '🔌', 39.90, 48.00, 1, 9],
    ['Induction cooktop 2000W', '🔌', 34.50, 42.00, 0, 7], ['Electric kettle 1.5L', '🫖', 13.80, 16.50, 0, 21],
    ['Air fryer 4L', '🔌', 49.00, 59.00, 0, 0], ['Electric rice cooker 1.8L', '🍚', 24.90, 29.50, 0, 6],
    ['Ladle, spatula & slotted spoon set', '🥄', 7.90, 9.50, 0, 32], ['Steel kitchen tongs', '🥢', 2.80, 3.40, 0, 38],
    ['Rolling pin & board (chakla belan)', '🪵', 6.40, 7.80, 0, 24], ['Tadka pan 12cm', '🍳', 3.60, 4.40, 0, 30],
    ['Airtight containers set of 6', '🫙', 11.20, 13.50, 0, 20], ['Steel masala dabba 7 bowls', '🧂', 9.60, 11.50, 1, 17],
    ['Insulated lunch box 3 containers', '🍱', 8.70, 10.50, 0, 23], ['Insulated casserole 1.5L', '🍲', 10.90, 13.00, 0, 13],
    ['Foil, cling film & zip bags combo', '📦', 5.30, 6.40, 0, 44]
  ];
  // Kirana store items: [name, category, emoji, price, old price, best seller, stock] (merged once, see L.db.kirana1)
  var P4 = [
    ['Sona masoori rice 5kg', 'staples', '🍚', 6.20, 7.30, 1, 50], ['Poha (flattened rice) 500g', 'staples', '🍚', 0.90, 1.10, 0, 60],
    ['Suji / rava 500g', 'staples', '🌾', 0.70, 0.90, 0, 55], ['Maida 1kg', 'staples', '🌾', 0.80, 1.00, 0, 45],
    ['Besan (gram flour) 500g', 'staples', '🌾', 1.10, 1.40, 0, 40], ['Jowar atta 1kg', 'staples', '🌾', 1.30, 1.60, 0, 30],
    ['Bajra atta 1kg', 'staples', '🌾', 1.20, 1.50, 0, 25], ['Ragi flour 1kg', 'staples', '🌾', 1.40, 1.70, 0, 28],
    ['Dalia (broken wheat) 500g', 'staples', '🥣', 0.80, 1.00, 0, 35], ['Sabudana 500g', 'staples', '⚪', 1.00, 1.20, 0, 30],
    ['Moong dal 1kg', 'staples', '🫘', 2.60, 3.10, 0, 45], ['Masoor dal 1kg', 'staples', '🫘', 2.10, 2.50, 0, 40],
    ['Chana dal 1kg', 'staples', '🫘', 1.90, 2.30, 0, 42], ['Urad dal 1kg', 'staples', '🫘', 2.70, 3.20, 0, 38],
    ['Rajma 500g', 'staples', '🫘', 1.60, 1.90, 0, 30], ['Kabuli chana 1kg', 'staples', '🫘', 2.20, 2.60, 0, 32],
    ['Kala chana 1kg', 'staples', '🫘', 1.70, 2.00, 0, 34], ['Whole moong 500g', 'staples', '🫘', 1.30, 1.60, 0, 26],
    ['Lobia (black-eyed beans) 500g', 'staples', '🫘', 1.20, 1.50, 0, 4],
    ['Mustard oil 1L', 'oils', '🫙', 2.40, 2.80, 0, 40], ['Sunflower oil 1L', 'oils', '🫙', 2.10, 2.50, 1, 50],
    ['Soybean oil 1L', 'oils', '🫙', 1.90, 2.30, 0, 35], ['Rice bran oil 1L', 'oils', '🫙', 2.30, 2.70, 0, 30],
    ['Coconut oil 500ml', 'oils', '🥥', 2.00, 2.40, 0, 28], ['Til (sesame) oil 500ml', 'oils', '🫙', 2.60, 3.10, 0, 20],
    ['Vanaspati 1kg', 'oils', '🧈', 2.00, 2.30, 0, 3],
    ['Sugar 1kg', 'sugarsalt', '🍬', 0.60, 0.70, 0, 80], ['Iodised salt 1kg', 'sugarsalt', '🧂', 0.30, 0.40, 0, 90],
    ['Mustard seeds (rai) 100g', 'spices', '🧂', 0.40, 0.50, 0, 50], ['Hing (asafoetida) 50g', 'spices', '🧂', 1.60, 1.90, 0, 30],
    ['Ajwain 100g', 'spices', '🧂', 0.70, 0.90, 0, 35], ['Methi seeds 100g', 'spices', '🧂', 0.40, 0.50, 0, 40],
    ['Laung (cloves) 50g', 'spices', '🧂', 1.50, 1.80, 0, 25], ['Ready masala packs (chhole, sambar, pav bhaji) 3×100g', 'spices', '🧂', 2.20, 2.60, 1, 30],
    ['Cream biscuits family pack', 'snacks', '🍪', 1.10, 1.30, 1, 60], ['Namkeen & bhujia 400g', 'snacks', '🥨', 1.40, 1.70, 0, 45],
    ['Potato chips 150g', 'snacks', '🥔', 0.60, 0.70, 0, 70], ['Instant noodles pack of 4', 'snacks', '🍜', 1.10, 1.30, 0, 55],
    ['Roasted seviyan 400g', 'snacks', '🍝', 0.80, 1.00, 0, 30], ['Penne pasta 500g', 'snacks', '🍝', 1.30, 1.60, 0, 25],
    ['Cornflakes 500g', 'snacks', '🥣', 2.30, 2.80, 0, 28], ['Tomato ketchup 500g', 'snacks', '🍅', 1.40, 1.70, 0, 40],
    ['Mango achar (pickle) 400g', 'snacks', '🥭', 1.60, 1.90, 0, 32], ['Urad papad 200g', 'snacks', '🫓', 0.90, 1.10, 0, 36],
    ['Mixed fruit jam 500g', 'snacks', '🍓', 1.80, 2.10, 0, 22], ['Milk rusk 300g', 'snacks', '🍞', 0.80, 1.00, 0, 40],
    ['Chocolates & toffees pack', 'snacks', '🍫', 1.50, 1.80, 0, 50], ['Dates (khajur) 500g', 'snacks', '🌴', 2.40, 2.90, 0, 20],
    ['Idli & dosa ready mix 500g', 'snacks', '🥞', 1.30, 1.60, 0, 24], ['Gulab jamun mix 200g', 'snacks', '🍮', 1.20, 1.40, 0, 2],
    ['Tea leaves 500g', 'drinks', '🍵', 2.90, 3.40, 1, 45], ['Tea bags 100 pcs', 'drinks', '🍵', 2.40, 2.80, 0, 35],
    ['Instant coffee 100g', 'drinks', '☕', 3.30, 3.90, 0, 30], ['Packaged drinking water 1L × 6', 'drinks', '💧', 1.20, 1.40, 0, 60],
    ['Soft drink 2L', 'drinks', '🥤', 1.10, 1.30, 0, 40], ['Mixed fruit juice 1L', 'drinks', '🧃', 1.40, 1.70, 0, 35],
    ['Rose sharbat 750ml', 'drinks', '🌹', 1.90, 2.20, 0, 20], ['Malt health drink 500g', 'drinks', '🥛', 3.60, 4.20, 0, 25],
    ['Cheese slices 200g', 'dairy', '🧀', 1.90, 2.20, 0, 20], ['White bread loaf 400g', 'dairy', '🍞', 0.60, 0.70, 0, 30],
    ['Bathing soap pack of 4', 'personal', '🧼', 1.80, 2.10, 1, 50], ['Shampoo 340ml', 'personal', '🧴', 3.10, 3.70, 0, 30],
    ['Coconut hair oil 300ml', 'personal', '🥥', 1.70, 2.00, 0, 35], ['Toothpaste 150g', 'personal', '🪥', 1.10, 1.30, 0, 45],
    ['Toothbrush pack of 4', 'personal', '🪥', 1.40, 1.70, 0, 40], ['Face cream 50g', 'personal', '🧴', 2.20, 2.60, 0, 22],
    ['Talcum powder 300g', 'personal', '🧴', 1.60, 1.90, 0, 25], ['Shaving cream & razor kit', 'personal', '🪒', 2.80, 3.30, 0, 18],
    ['Deodorant 150ml', 'personal', '🧴', 2.40, 2.90, 0, 26], ['Hand wash refill 750ml', 'personal', '🧼', 1.50, 1.80, 0, 30],
    ['Detergent powder 1kg', 'cleaning', '🧺', 1.60, 1.90, 1, 45], ['Detergent bar pack of 4', 'cleaning', '🧼', 1.20, 1.40, 0, 40],
    ['Dishwash bar pack of 3', 'cleaning', '🧽', 0.90, 1.10, 0, 50], ['Dishwash liquid 750ml', 'cleaning', '🧴', 1.70, 2.00, 0, 35],
    ['Floor cleaner 1L', 'cleaning', '🧴', 2.00, 2.40, 0, 30], ['Toilet cleaner 500ml', 'cleaning', '🧴', 1.30, 1.60, 0, 32],
    ['Phenyl 1L', 'cleaning', '🧴', 0.90, 1.10, 0, 28], ['Scrub pads pack of 6', 'cleaning', '🧽', 0.80, 1.00, 0, 40],
    ['Garbage bags 30 pcs', 'cleaning', '🗑️', 1.10, 1.30, 0, 35], ['Mosquito repellent refill', 'cleaning', '🦟', 1.00, 1.20, 0, 5],
    ['Baby diapers (M) 40 pcs', 'baby', '👶', 7.90, 9.40, 0, 20], ['Baby wipes 72 pcs', 'baby', '👶', 1.80, 2.10, 0, 30],
    ['Baby soap 75g', 'baby', '🧼', 0.90, 1.10, 0, 25], ['Baby oil 200ml', 'baby', '🍼', 2.10, 2.50, 0, 22],
    ['Cotton wool 100g', 'baby', '☁️', 0.70, 0.90, 0, 30], ['Sanitary pads 30 pcs', 'baby', '🌸', 2.60, 3.10, 0, 35],
    ['Agarbatti 100 sticks', 'pooja', '🪔', 0.90, 1.10, 0, 50], ['Kapoor (camphor) 50g', 'pooja', '🪔', 1.10, 1.30, 0, 40],
    ['Candles pack of 6', 'pooja', '🕯️', 0.80, 1.00, 0, 35],
    ['AA batteries pack of 4', 'dailyneeds', '🔋', 1.60, 1.90, 0, 40], ['Matchboxes pack of 10', 'dailyneeds', '🔥', 0.40, 0.50, 0, 60],
    ['Notebook & pens set', 'dailyneeds', '📓', 1.50, 1.80, 0, 30]
  ];
  // existing products that now belong to a kirana category
  var KIRANA_MOVES = { 'Organic basmati rice 1kg': 'staples', 'Organic toor dal 1kg': 'staples', 'Whole wheat atta 5kg': 'staples', 'Cold pressed groundnut oil 1L': 'oils', 'A2 cow ghee 500ml': 'oils', 'Organic jaggery 500g': 'sugarsalt', 'Wild forest honey jar 500g': 'sugarsalt' };
  function kiranaProducts(startId) { return P4.map(function (a, i) { return { id: startId + i, name: a[0], cat: a[1], emoji: a[2], price: a[3], old: a[4], best: !!a[5], stock: a[6], img: '', desc: '' }; }); }
  function addKirana(products) {
    products.forEach(function (p) { if (KIRANA_MOVES[p.name] && ['packaged', 'dairy'].indexOf(p.cat) > -1) { p.cat = KIRANA_MOVES[p.name]; } });
    return products.concat(kiranaProducts(products.reduce(function (m, p) { return Math.max(m, p.id); }, 0) + 1));
  }
  // Grocery checklist items, de-duplicated against the catalogue above (merged once, see L.db.grocery1)
  var P5 = [
    ['Asparagus 250g', 'vegetables', '🥬', 3.20, 3.80, 0, 15], ['Beetroot 500g', 'vegetables', '🟣', 0.80, 1.00, 0, 40],
    ['Cauliflower 1 pc', 'vegetables', '🥦', 0.90, 1.10, 0, 35], ['Celery 250g', 'vegetables', '🥬', 1.50, 1.80, 0, 18],
    ['Mixed salad greens 200g', 'vegetables', '🥗', 1.90, 2.30, 0, 20], ['Iceberg lettuce 1 pc', 'vegetables', '🥬', 1.20, 1.50, 0, 22],
    ['Moong sprouts 200g', 'vegetables', '🌱', 0.70, 0.90, 0, 25], ['Yellow squash 500g', 'vegetables', '🎃', 1.10, 1.30, 0, 16],
    ['Zucchini 500g', 'vegetables', '🥒', 1.60, 1.90, 0, 18], ['Fresh coriander (cilantro) bunch', 'vegetables', '🌿', 0.30, 0.40, 0, 60],
    ['Cherries 250g', 'fruits', '🍒', 3.90, 4.60, 0, 12], ['Kiwis 3 pcs', 'fruits', '🥝', 1.80, 2.10, 0, 25],
    ['Muskmelon 1 pc', 'fruits', '🍈', 1.40, 1.70, 0, 20], ['Peaches 500g', 'fruits', '🍑', 2.90, 3.40, 0, 14],
    ['Pears 500g', 'fruits', '🍐', 2.10, 2.50, 0, 22], ['Plums 500g', 'fruits', '🫐', 2.40, 2.80, 0, 3],
    ['Applesauce 400g', 'canned', '🍎', 2.20, 2.60, 0, 20], ['Baked beans 415g', 'canned', '🫘', 1.60, 1.90, 1, 35],
    ['Canned red kidney beans 400g', 'canned', '🥫', 1.30, 1.60, 0, 30], ['Refried beans 400g', 'canned', '🥫', 1.80, 2.10, 0, 15],
    ['Canned carrots 400g', 'canned', '🥕', 1.20, 1.40, 0, 20], ['Canned sweet corn 400g', 'canned', '🌽', 1.30, 1.50, 0, 30],
    ['Canned mixed fruit 820g', 'canned', '🍑', 2.60, 3.00, 0, 18], ['Canned mixed vegetables 400g', 'canned', '🥫', 1.40, 1.70, 0, 22],
    ['Black olives 200g', 'canned', '🫒', 2.30, 2.70, 0, 20], ['Pasta sauce 400g', 'canned', '🍝', 2.40, 2.80, 0, 26],
    ['Gherkin pickles 300g', 'canned', '🥒', 2.00, 2.40, 0, 15], ['Canned tuna 185g', 'canned', '🐟', 2.50, 2.90, 0, 25],
    ['Tomato soup pack of 4', 'canned', '🥣', 2.10, 2.50, 0, 28], ['Canned peeled tomatoes 400g', 'canned', '🍅', 1.50, 1.80, 0, 24],
    ['Vegetable stock cubes 12 pcs', 'canned', '🧊', 1.10, 1.30, 0, 40],
    ['BBQ sauce 300g', 'sauces', '🍖', 2.10, 2.50, 0, 20], ['Hot sauce 150ml', 'sauces', '🌶️', 1.60, 1.90, 0, 30],
    ['Tomato salsa 300g', 'sauces', '🍅', 2.20, 2.60, 0, 18], ['Soy sauce 200ml', 'sauces', '🥢', 1.10, 1.30, 1, 40],
    ['Steak sauce 250ml', 'sauces', '🥩', 2.40, 2.80, 0, 10], ['Pancake syrup 350ml', 'sauces', '🥞', 2.90, 3.40, 0, 16],
    ['Worcestershire sauce 150ml', 'sauces', '🍶', 2.30, 2.70, 0, 12], ['Mayonnaise 250g', 'sauces', '🥚', 1.40, 1.70, 0, 35],
    ['Mustard sauce 200g', 'sauces', '🌭', 1.50, 1.80, 0, 22], ['Peanut butter 340g', 'sauces', '🥜', 2.90, 3.40, 1, 30],
    ['Instant gravy mix 100g', 'sauces', '🍲', 1.20, 1.40, 0, 20], ['Lemon juice 250ml', 'sauces', '🍋', 1.00, 1.20, 0, 25],
    ['Caesar salad dressing 250ml', 'sauces', '🥗', 2.50, 2.90, 0, 14], ['Cheese chip dip 200g', 'sauces', '🧀', 2.20, 2.60, 0, 4],
    ['Cocktail sauce 250ml', 'sauces', '🦐', 2.30, 2.70, 0, 10],
    ['Dried basil 50g', 'spices', '🌿', 1.40, 1.70, 0, 25], ['Cinnamon sticks 50g', 'spices', '🪵', 1.20, 1.40, 0, 30],
    ['Dried oregano 50g', 'spices', '🌿', 1.30, 1.60, 0, 30], ['Dried parsley 25g', 'spices', '🌿', 1.20, 1.40, 0, 20],
    ['Red chilli flakes 50g', 'spices', '🌶️', 0.90, 1.10, 0, 35],
    ['Extra virgin olive oil 1L', 'oils', '🫒', 9.80, 11.50, 1, 20], ['Apple cider vinegar 500ml', 'oils', '🍎', 3.20, 3.80, 0, 18],
    ['Balsamic vinegar 250ml', 'oils', '🍶', 3.60, 4.20, 0, 12], ['White vinegar 500ml', 'oils', '🍶', 0.90, 1.10, 0, 30],
    ['Tofu 200g', 'dairy', '⬜', 1.60, 1.90, 0, 15], ['Half & half 500ml', 'dairy', '🥛', 1.80, 2.10, 0, 10],
    ['Fresh heavy cream 200ml', 'dairy', '🥛', 1.40, 1.70, 0, 20], ['Margarine 500g', 'dairy', '🧈', 2.10, 2.50, 0, 15],
    ['Sour cream 200g', 'dairy', '🥣', 1.70, 2.00, 0, 12], ['Whipped cream 250g', 'dairy', '🍦', 2.40, 2.80, 0, 10],
    ['Cream cheese 200g', 'dairy', '🧀', 2.60, 3.10, 0, 15], ['Feta cheese 200g', 'dairy', '🧀', 3.40, 4.00, 0, 10],
    ['Mozzarella cheese 200g', 'dairy', '🧀', 2.80, 3.30, 1, 25], ['Parmesan cheese 100g', 'dairy', '🧀', 4.20, 4.90, 0, 8],
    ['Pepper jack cheese 200g', 'dairy', '🧀', 3.60, 4.20, 0, 6], ['Provolone cheese 200g', 'dairy', '🧀', 3.80, 4.40, 0, 6],
    ['Ricotta cheese 250g', 'dairy', '🧀', 3.10, 3.60, 0, 8], ['Shredded pizza cheese 200g', 'dairy', '🧀', 2.70, 3.20, 0, 20],
    ['Swiss cheese 200g', 'dairy', '🧀', 4.00, 4.70, 0, 5],
    ['Frozen veg burritos 4 pcs', 'frozen', '🌯', 4.20, 4.90, 0, 12], ['Frozen dessert tub 700ml', 'frozen', '🍨', 3.20, 3.80, 0, 15],
    ['Fish sticks 300g', 'frozen', '🐟', 3.60, 4.20, 0, 14], ['Vanilla ice cream 1L', 'frozen', '🍦', 3.40, 3.90, 1, 25],
    ['Frozen orange juice concentrate 350ml', 'frozen', '🧃', 2.60, 3.00, 0, 10], ['Frozen margherita pizza', 'frozen', '🍕', 3.90, 4.60, 0, 18],
    ['Fruit popsicles 6 pcs', 'frozen', '🍡', 2.40, 2.80, 0, 20], ['French fries 750g', 'frozen', '🍟', 2.20, 2.60, 0, 30],
    ['Mango sorbet 500ml', 'frozen', '🍧', 3.10, 3.60, 0, 10], ['Ready meal tray (veg biryani)', 'frozen', '🍱', 2.90, 3.40, 0, 16],
    ['Frozen green peas 500g', 'frozen', '🫛', 1.40, 1.70, 0, 35], ['Veggie burger patties 4 pcs', 'frozen', '🍔', 3.30, 3.90, 0, 3],
    ['Pork bacon 200g', 'meat', '🥓', 4.20, 4.90, 0, 10], ['Ham slices 200g', 'meat', '🍖', 3.60, 4.20, 0, 10],
    ['Chicken hot dogs 300g', 'meat', '🌭', 2.80, 3.30, 0, 15], ['Chicken salami (lunchmeat) 200g', 'meat', '🥪', 2.60, 3.10, 0, 15],
    ['Pork curry cut 500g', 'meat', '🍖', 4.40, 5.10, 0, 8], ['Chicken sausages 500g', 'meat', '🌭', 3.90, 4.50, 0, 14],
    ['Turkey mince 500g', 'meat', '🦃', 5.60, 6.50, 0, 4], ['Turkey breast 500g', 'meat', '🦃', 6.20, 7.20, 0, 5],
    ['Catfish fillets 500g', 'fish', '🐟', 5.20, 6.00, 0, 8], ['Fresh crab 500g', 'fish', '🦀', 6.80, 7.90, 0, 6],
    ['Halibut fillet 300g', 'fish', '🐟', 9.40, 10.90, 0, 3], ['Fresh oysters 12 pcs', 'fish', '🦪', 8.90, 10.40, 0, 4],
    ['Salmon fillet 300g', 'fish', '🍣', 9.90, 11.50, 1, 10], ['Tilapia fillets 500g', 'fish', '🐟', 4.60, 5.40, 0, 12],
    ['Fresh tuna steak 300g', 'fish', '🐟', 7.80, 9.00, 0, 6],
    ['Bagels 4 pcs', 'bakery', '🥯', 2.20, 2.60, 0, 15], ['Burger buns 6 pcs', 'bakery', '🍔', 1.20, 1.40, 0, 25],
    ['Chocolate cake 500g', 'bakery', '🎂', 6.50, 7.60, 1, 8], ['Bakery butter cookies 250g', 'bakery', '🍪', 2.40, 2.80, 0, 20],
    ['Cream crackers 200g', 'bakery', '🍘', 1.10, 1.30, 0, 30], ['Butter croissants 4 pcs', 'bakery', '🥐', 3.20, 3.80, 0, 12],
    ['Glazed donuts 4 pcs', 'bakery', '🍩', 2.90, 3.40, 0, 10], ['Fresh sourdough bread', 'bakery', '🍞', 3.40, 4.00, 0, 8],
    ['Assorted pastries 4 pcs', 'bakery', '🍰', 3.60, 4.20, 0, 10], ['Apple pie 500g', 'bakery', '🥧', 5.20, 6.00, 0, 5],
    ['Pita bread 6 pcs', 'bakery', '🫓', 1.80, 2.10, 0, 15], ['Soft dinner rolls 6 pcs', 'bakery', '🥖', 1.50, 1.80, 0, 18],
    ['Wheat tortillas 8 pcs', 'bakery', '🌮', 2.10, 2.50, 0, 20], ['Ready-to-bake garlic bread', 'bakery', '🥖', 2.40, 2.80, 0, 12],
    ['Baking powder 100g', 'baking', '🧁', 0.70, 0.90, 0, 40], ['Baking soda 100g', 'baking', '🧁', 0.50, 0.60, 0, 40],
    ['Bread crumbs 200g', 'baking', '🍞', 1.10, 1.30, 0, 25], ['Brown sugar 500g', 'baking', '🟫', 1.40, 1.70, 0, 30],
    ['Cake sprinkles 100g', 'baking', '🎉', 1.60, 1.90, 0, 20], ['Ready cake icing 400g', 'baking', '🎂', 2.80, 3.30, 0, 12],
    ['Brownie & cake mix 500g', 'baking', '🍫', 3.10, 3.60, 1, 18], ['Chocolate chips 200g', 'baking', '🍫', 2.40, 2.80, 0, 22],
    ['Cocoa powder 150g', 'baking', '🍫', 2.60, 3.00, 0, 20], ['Pie shells 2 pcs', 'baking', '🥧', 3.20, 3.70, 0, 6],
    ['Powdered sugar 500g', 'baking', '🍚', 1.20, 1.40, 0, 25], ['Vegetable shortening 500g', 'baking', '🧈', 2.30, 2.70, 0, 10],
    ['Active dry yeast 50g', 'baking', '🍞', 1.10, 1.30, 0, 30], ['Vanilla extract 50ml', 'baking', '🍦', 2.90, 3.40, 0, 15],
    ['Pancake & waffle mix 500g', 'baking', '🥞', 2.70, 3.10, 0, 18],
    ['Granola bars 6 pcs', 'snacks', '🍫', 2.40, 2.80, 0, 30], ['Chewing gum pack of 5', 'snacks', '🍬', 0.90, 1.10, 0, 50],
    ['Butter popcorn 3 packs', 'snacks', '🍿', 1.80, 2.10, 0, 30], ['Chocolate pudding cups 4 pcs', 'snacks', '🍮', 2.60, 3.00, 0, 12],
    ['Salted pretzels 200g', 'snacks', '🥨', 1.90, 2.20, 0, 20], ['Tortilla chips (nachos) 150g', 'snacks', '🌮', 1.40, 1.70, 0, 35],
    ['Mac & cheese 2 packs', 'snacks', '🧀', 2.20, 2.60, 0, 20],
    ['Hair conditioner 340ml', 'personal', '🧴', 3.00, 3.50, 0, 25], ['Condoms 10 pcs', 'personal', '📦', 2.10, 2.50, 0, 30],
    ['Makeup basics kit', 'personal', '💄', 6.90, 8.10, 0, 10], ['Facial cleanser 100ml', 'personal', '🧴', 2.40, 2.80, 0, 25],
    ['Facial tissues 200 pulls', 'personal', '🤧', 1.20, 1.40, 0, 40], ['Dental floss 50m', 'personal', '🦷', 1.60, 1.90, 0, 20],
    ['Hair gel 100g', 'personal', '💇', 1.80, 2.10, 0, 15], ['Lip balm', 'personal', '💋', 1.10, 1.30, 0, 35],
    ['Moisturising body lotion 400ml', 'personal', '🧴', 3.40, 4.00, 0, 22], ['Mouthwash 250ml', 'personal', '🦷', 2.10, 2.50, 0, 20],
    ['Cotton buds 100 pcs', 'personal', '☁️', 0.80, 1.00, 0, 40], ['Toilet paper 4 rolls', 'personal', '🧻', 1.90, 2.20, 1, 45],
    ['Sunscreen SPF 50 100ml', 'personal', '🧴', 4.20, 4.90, 0, 18], ['Adhesive bandages 20 pcs', 'personal', '🩹', 0.90, 1.10, 0, 30],
    ['Coffee filter papers 100 pcs', 'kitchen', '☕', 1.60, 1.90, 0, 20], ['Disposable paper cups 50 pcs', 'kitchen', '🥤', 1.40, 1.70, 0, 30],
    ['Disposable cutlery set 50 pcs', 'kitchen', '🍴', 1.80, 2.10, 0, 25], ['Disposable plates 25 pcs', 'kitchen', '🍽️', 1.60, 1.90, 0, 30],
    ['Paper napkins 100 pcs', 'kitchen', '🧻', 0.90, 1.10, 0, 40], ['Non-stick cooking spray 200ml', 'kitchen', '🫙', 3.20, 3.80, 0, 12],
    ['Kitchen towel rolls 2 pcs', 'kitchen', '🧻', 1.70, 2.00, 0, 35], ['Roasting pan 32cm', 'kitchen', '🍳', 11.50, 13.50, 0, 6],
    ['Butter paper 10m', 'kitchen', '📜', 1.20, 1.40, 0, 25],
    ['Air freshener 300ml', 'cleaning', '🌸', 2.20, 2.60, 0, 25], ['Bathroom cleaner 500ml', 'cleaning', '🧴', 1.80, 2.10, 0, 30],
    ['Bleach 1L', 'cleaning', '🧴', 1.10, 1.30, 0, 25], ['Dryer sheets 40 pcs', 'cleaning', '🧺', 3.10, 3.60, 0, 8],
    ['Fabric conditioner 1L', 'cleaning', '🧺', 2.60, 3.00, 0, 22], ['Glass cleaner 500ml', 'cleaning', '🪟', 1.70, 2.00, 0, 25],
    ['Mop refill head', 'cleaning', '🧹', 2.40, 2.80, 0, 15], ['Furniture polish spray 300ml', 'cleaning', '✨', 3.20, 3.70, 0, 10],
    ['Vacuum cleaner bags 5 pcs', 'cleaning', '🧹', 3.90, 4.50, 0, 4], ['Dishwasher detergent 1kg', 'cleaning', '🍽️', 4.60, 5.30, 0, 12],
    ['Insecticide spray 400ml', 'cleaning', '🪳', 2.60, 3.00, 0, 20],
    ['Charcoal 2kg', 'dailyneeds', '⚫', 2.40, 2.80, 0, 12], ['Fresh flower bouquet', 'dailyneeds', '💐', 4.90, 5.80, 0, 6],
    ['Greeting cards pack of 5', 'dailyneeds', '💌', 2.20, 2.60, 0, 20], ['LED bulb 9W', 'dailyneeds', '💡', 1.40, 1.70, 0, 40],
    ['Envelopes 25 pcs', 'dailyneeds', '✉️', 0.90, 1.10, 0, 30], ['Glue stick 2 pcs', 'dailyneeds', '🧴', 0.60, 0.80, 0, 40],
    ['A4 printing paper 500 sheets', 'dailyneeds', '📄', 4.20, 4.90, 0, 15], ['Pencils pack of 10', 'dailyneeds', '✏️', 0.80, 1.00, 0, 35],
    ['Clear tape 2 rolls', 'dailyneeds', '📎', 0.70, 0.90, 0, 30],
    ['Cat food 1.2kg', 'pets', '🐱', 6.40, 7.50, 0, 12], ['Cat litter 5kg', 'pets', '🐈', 4.80, 5.60, 0, 10],
    ['Cat treats 60g', 'pets', '🐟', 1.60, 1.90, 0, 20], ['Dog food 3kg', 'pets', '🐶', 9.90, 11.50, 1, 12],
    ['Dog treats 200g', 'pets', '🦴', 2.40, 2.80, 0, 18], ['Pet shampoo (anti-tick & flea) 200ml', 'pets', '🧴', 3.60, 4.20, 0, 8],
    ['Baby cereal 300g', 'baby', '🥣', 3.20, 3.70, 0, 15], ['Baby feeding bottle 250ml', 'baby', '🍼', 2.60, 3.00, 0, 15],
    ['Diaper rash cream 50g', 'baby', '🧴', 2.20, 2.60, 0, 18],
    ['Club soda 750ml', 'drinks', '🫧', 0.60, 0.70, 0, 40], ['Tonic water 300ml', 'drinks', '🫧', 0.90, 1.10, 0, 30],
    ['Wild rice 500g', 'staples', '🍚', 4.40, 5.10, 0, 10]
  ];
  function groceryProducts(startId) { return P5.map(function (a, i) { return { id: startId + i, name: a[0], cat: a[1], emoji: a[2], price: a[3], old: a[4], best: !!a[5], stock: a[6], img: '', desc: '' }; }); }
  function addGrocery(products) {
    // skip anything already in the catalogue with the same name (e.g. added by hand)
    var have = {}; products.forEach(function (p) { have[p.name.toLowerCase()] = 1; });
    var next = products.reduce(function (m, p) { return Math.max(m, p.id); }, 0) + 1;
    return products.concat(groceryProducts(0).filter(function (p) { return !have[p.name.toLowerCase()]; }).map(function (p) { p.id = next++; return p; }));
  }
  function kitchenProducts(startId) { return P3.map(function (a, i) { return { id: startId + i, name: a[0], cat: 'kitchen', emoji: a[1], price: a[2], old: a[3], best: !!a[4], stock: a[5], img: '', desc: '' }; }); }
  function extraProducts(startId) { return P2.map(function (a, i) { return { id: startId + i, name: a[0], cat: a[1], emoji: a[2], price: a[3], old: a[4], best: !!a[5], stock: a[6], img: '', desc: '' }; }); }
  function seed() {
    var db = {
      v: 3, migrated: false,
      products: P.map(function (a) { return { id: a[0], name: a[1], cat: a[2], emoji: a[3], price: a[4], old: a[5], best: !!a[6], stock: a[7], img: '', desc: '' }; }).concat(extraProducts(P.length + 1), kitchenProducts(P.length + P2.length + 1)), extra50: true, kitchen1: true, kirana1: true, grocery1: true,
      users: [
        { id: 'u_demo', name: 'Pabitra Swain', email: 'demo@mndorganic.com', phone: '9876543210', pass: L.pw('demo@mndorganic.com', 'Demo@123'), role: 'customer', photo: 'images/profile.jpg', created: new Date().toISOString(),
          addresses: [{ id: 'a1', label: 'Home', name: 'Pabitra Swain', phone: '9876543210', addr: 'VVN Mens Hostel, Ameerpet, Hyderabad', pin: '500016' }] },
        { id: 'u_admin', name: 'Store Admin', email: 'admin@mndorganic.com', phone: '', pass: L.pw('admin@mndorganic.com', 'Admin@123'), role: 'admin', photo: '', created: new Date().toISOString(), addresses: [] }
      ],
      orders: [], reviews: {}, notes: [], notify: [], logins: [], cats: [],
      coupons: {
        LEAF20: { pct: 0.20, label: '20% off', min: 0, active: true },
        FRESH10: { pct: 0.10, label: '10% off (min $15)', min: 15, active: true },
        WELCOME5: { pct: 0.05, label: '5% off', min: 0, active: true }
      },
      zones: [
        { id: 'z1', name: 'Ameerpet & nearby', pins: ['500016', '500038', '500018', '500082', '500073'], fee: 2.99, freeOver: 30, eta: 0 },
        { id: 'z2', name: 'Hyderabad city', pins: ['5000'], fee: 4.99, freeOver: 50, eta: 1 },
        { id: 'z3', name: 'Greater Hyderabad', pins: ['5001', '501', '502'], fee: 6.99, freeOver: 80, eta: 2 }
      ]
    };
    db.products = addGrocery(addKirana(db.products));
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
    ['users', 'orders', 'notes', 'notify', 'zones', 'logins', 'cats'].forEach(function (k) { if (!Array.isArray(L.db[k])) { L.db[k] = fresh[k].slice(); } });
    if (!L.db.reviews || typeof L.db.reviews !== 'object' || Array.isArray(L.db.reviews)) { L.db.reviews = {}; }
    if (!L.db.coupons || typeof L.db.coupons !== 'object' || Array.isArray(L.db.coupons)) { L.db.coupons = fresh.coupons; }
    if (!L.db.users.some(function (u) { return u.role === 'admin'; })) { L.db.users.push(fresh.users[1]); }
    L.db.products = L.db.products.filter(function (p) { return p && p.id != null; }).map(function (p) {
      p.name = p.name || 'Unnamed product'; p.cat = p.cat || 'packaged'; p.emoji = p.emoji || '🛒';
      p.price = parseFloat(p.price) || 0; p.old = parseFloat(p.old) || p.price; p.stock = Math.max(0, parseInt(p.stock, 10) || 0);
      p.img = p.img || ''; p.desc = p.desc || ''; p.best = !!p.best; return p;
    });
    L.db.users.forEach(function (u) { u.addresses = u.addresses || []; u.created = u.created || new Date().toISOString(); u.phone = u.phone || ''; });
    // add the 50 extra products once to databases saved before they existed (new ids after the highest one)
    if (!L.db.extra50) {
      L.db.products = L.db.products.concat(extraProducts(L.db.products.reduce(function (m, p) { return Math.max(m, p.id); }, 0) + 1));
      L.db.extra50 = true;
    }
    if (!L.db.kitchen1) {
      L.db.products = L.db.products.concat(kitchenProducts(L.db.products.reduce(function (m, p) { return Math.max(m, p.id); }, 0) + 1));
      L.db.kitchen1 = true;
    }
    if (!L.db.kirana1) { L.db.products = addKirana(L.db.products); L.db.kirana1 = true; }
    if (!L.db.grocery1) { L.db.products = addGrocery(L.db.products); L.db.grocery1 = true; }
    // update the demo customer saved by earlier versions
    L.db.users.forEach(function (u) {
      if (u.id !== 'u_demo' || u.name !== 'Abdus Rahman') { return; }
      u.name = fresh.users[0].name;
      u.addresses.forEach(function (a) { if (a.id === 'a1') { $.extend(a, fresh.users[0].addresses[0]); } });
    });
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
  L.refreshCats();
  L.save(); L.saveState();

  /* ---------- products ---------- */
  L.unit = function (p, v) { return L.r2(p.price * (L.VARIANTS[v || 0] || L.VARIANTS[0]).m); };
  L.off = function (p) { return p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0; };
  L.desc = function (p) { var x = L.customCat(p.cat); return p.desc || (x && x.desc) || L.DESC[p.cat] || ''; };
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
  // Indian PIN codes are exactly 6 digits and never start with 0
  L.validPin = function (pin) { return /^[1-9][0-9]{5}$/.test(String(pin || '').replace(/\s/g, '')); };
  L.zoneFor = function (pin) {
    pin = String(pin || '').replace(/\s/g, '');
    if (!L.validPin(pin)) { return null; }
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
  // every login / signup / logout is stored as JSON with its date-time (newest first, last 500 kept)
  L.recordLogin = function (u, type) {
    var at = new Date().toISOString();
    if (type !== 'logout') { u.lastLogin = at; u.loginCount = (u.loginCount || 0) + 1; }
    L.db.logins.unshift({ id: L.uid('l'), uid: u.id, name: u.name, email: u.email, role: u.role, type: type, at: at });
    L.db.logins = L.db.logins.slice(0, 500); L.save();
  };
  L.login = function (email, pw) {
    email = $.trim(email).toLowerCase();
    var u = L.db.users.filter(function (x) { return x.email === email && x.pass === L.pw(email, pw); })[0];
    if (!u) { return null; }
    L.state.uid = u.id; L.saveState(); L.recordLogin(u, 'login'); return u;
  };
  // add accounts from data/users.json (only emails not already registered)
  L.importUsers = function (list) {
    var added = 0;
    (Array.isArray(list) ? list : []).forEach(function (j) {
      var email = $.trim(j && j.email).toLowerCase();
      if (!email || !j.password || L.db.users.some(function (x) { return x.email === email; })) { return; }
      var u = { id: L.uid('u_'), name: $.trim(j.name) || email, email: email, phone: $.trim(j.phone || ''), pass: L.pw(email, j.password), role: j.role === 'admin' ? 'admin' : 'customer', photo: '', created: new Date().toISOString(), addresses: [], source: 'users.json' };
      if (j.address && j.address.addr) { u.addresses.push({ id: L.uid('a'), label: j.address.label || 'Home', name: u.name, phone: u.phone, addr: j.address.addr, pin: String(j.address.pin || '') }); }
      L.db.users.push(u); added++;
    });
    if (added) { L.save(); }
    return added;
  };
  L.signup = function (f) {
    var email = $.trim(f.email).toLowerCase();
    if (L.db.users.some(function (x) { return x.email === email; })) { return { error: 'An account with this email already exists.' }; }
    var u = { id: L.uid('u_'), name: $.trim(f.name), email: email, phone: $.trim(f.phone), pass: L.pw(email, f.password), role: 'customer', photo: '', created: new Date().toISOString(), addresses: [] };
    L.db.users.push(u); L.save(); L.state.uid = u.id; L.saveState(); L.recordLogin(u, 'signup');
    return { user: u };
  };
  L.logout = function () { var u = L.user(); if (u) { L.recordLogin(u, 'logout'); } L.state.uid = ''; L.saveState(); };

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
    L.db.notes = L.db.notes.slice(0, 300); L.save();
    if (!silent) { L.toast('📧 ' + msg + ' (simulated email/SMS)', 'text-bg-dark'); }
  };
  // a message an admin sends to one customer from the dashboard (shown in their Notifications tab; email/SMS are simulated)
  L.sendNote = function (u, title, msg, ch) {
    var n = { id: L.uid('n'), to: u.id, title: title, msg: msg, ch: ch, by: (L.user() || {}).email || 'admin', read: false, at: new Date().toISOString() };
    L.db.notes.unshift(n); L.db.notes = L.db.notes.slice(0, 300); L.save(); return n;
  };
  L.notesFor = function (u) { return L.db.notes.filter(function (n) { return n.to === u.id || n.to === u.email; }); };
  L.unreadFor = function (u) { return u ? L.notesFor(u).filter(function (n) { return n.by && !n.read; }).length : 0; };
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
