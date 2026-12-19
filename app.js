/* Campus Lost & Found - shared logic
   Storage: browser localStorage (no server needed). See REPORT for limitations. */
(function () {
  'use strict';

  var KEY = {
    items: 'cflf_items',
    claims: 'cflf_claims',
    users: 'cflf_users',
    session: 'cflf_session',
    settings: 'cflf_settings',
    seeded: 'cflf_seeded_v1'
  };

  var CATEGORIES = [
    { id: 'books', label: 'Books & notes', icon: '📚' },
    { id: 'keys', label: 'Keys', icon: '🔑' },
    { id: 'cards', label: 'ID & cards', icon: '🪪' },
    { id: 'electronics', label: 'Electronics', icon: '🎧' },
    { id: 'bags', label: 'Bags & wallets', icon: '🎒' },
    { id: 'clothing', label: 'Clothing', icon: '🧥' },
    { id: 'bottles', label: 'Bottles & lunch', icon: '🥤' },
    { id: 'other', label: 'Other', icon: '📦' }
  ];

  var PLACES = ['Library', 'Main Cafeteria', 'Admin Block', 'Computer Lab', 'EE Department',
    'Mosque', 'Sports Ground', 'Parking Area', 'Bus Stop', 'Auditorium', 'Classroom Block A',
    'Classroom Block B', 'Main Gate'];

  /* ---------- tiny storage helpers ---------- */
  function read(k, fallback) {
    try {
      var v = localStorage.getItem(k);
      return v ? JSON.parse(v) : fallback;
    } catch (e) { return fallback; }
  }
  function write(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { return false; }
  }

  /* ---------- data store ----------
     All pages read from this in-memory copy. Writes go to either the browser
     (local mode) or Firebase Firestore (cloud mode) depending on firebase-config.js */
  var MODE = 'local', db = null;
  var store = { items: [], claims: [], users: [], settings: { requireApproval: false } };
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function cloudErr(e) { console.error('Cloud database error:', e); }

  function persist(name, oldList, newList) {
    if (MODE === 'cloud') {
      var oldMap = {}, newIds = {};
      oldList.forEach(function (o) { oldMap[o.id] = JSON.stringify(o); });
      newList.forEach(function (n) {
        newIds[n.id] = 1;
        if (oldMap[n.id] !== JSON.stringify(n)) db.collection(name).doc(n.id).set(n).catch(cloudErr);
      });
      oldList.forEach(function (o) { if (!newIds[o.id]) db.collection(name).doc(o.id).delete().catch(cloudErr); });
      return true;
    }
    return write(KEY[name], newList);
  }
  function saveList(name, list) {
    var old = store[name]; store[name] = list;
    if (!persist(name, old, list)) { store[name] = old; return false; }
    return true;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function isoDate(d) {
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function today() { return isoDate(new Date()); }
  function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return isoDate(d); }
  function prettyDate(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function ago(iso) {
    var p = iso.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var diff = Math.round((new Date(today().replace(/-/g, '/')) - d) / 86400000);
    if (diff <= 0) return 'today';
    if (diff === 1) return 'yesterday';
    return diff + ' days ago';
  }

  /* ---------- hashing (prototype-level only) ---------- */
  function hash(text) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('');
      });
    }
    var h = 5381;
    for (var i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
    return Promise.resolve('x' + h);
  }

  /* ---------- seed data so the site never looks empty ---------- */
  function seed() {
    if (read(KEY.seeded, false)) return;
    var items = [
      { type: 'found', name: 'Steel water bottle (blue)', category: 'bottles', date: daysAgo(1), location: 'Library',
        color: 'Blue', desc: 'Found on a table near the second-floor study area. Has a few stickers on the side and a dent near the bottom.', status: 'available' },
      { type: 'lost', name: 'Black wired headphones', category: 'electronics', date: daysAgo(2), location: 'Computer Lab',
        color: 'Black', desc: 'Lost after the Thursday lab session. The left earbud has a small piece of tape on the cable.', status: 'available' },
      { type: 'found', name: 'Bunch of keys with red keychain', category: 'keys', date: daysAgo(3), location: 'Main Gate',
        color: 'Red', desc: 'Three keys on a red ring with a small football keychain. Handed to the admin office.', status: 'review' },
      { type: 'lost', name: 'Calculus textbook (Thomas)', category: 'books', date: daysAgo(4), location: 'Classroom Block A',
        color: 'Orange', desc: 'Has my name written inside the back cover and a lot of highlighted pages in chapter 5.', status: 'available' },
      { type: 'found', name: 'Student ID card', category: 'cards', date: daysAgo(5), location: 'Main Cafeteria',
        color: 'White', desc: 'Student card found near the juice counter. Owner must describe the photo and roll number prefix to the admin.', status: 'available' },
      { type: 'lost', name: 'Grey hoodie', category: 'clothing', date: daysAgo(7), location: 'Sports Ground',
        color: 'Grey', desc: 'Left on the bench after evening cricket. Zip is a bit loose and one pocket has a small ink stain.', status: 'available' },
      { type: 'found', name: 'Calculator (Casio fx-991)', category: 'electronics', date: daysAgo(9), location: 'EE Department',
        color: 'Black', desc: 'Found in room EE-12 after the quiz. Back cover is missing.', status: 'returned' },
      { type: 'lost', name: 'Brown leather wallet', category: 'bags', date: daysAgo(10), location: 'Bus Stop',
        color: 'Brown', desc: 'Small wallet, no cash needed back, but it has important cards inside. Please contact the admin if found.', status: 'available' }
    ];
    var seeded = items.map(function (it, i) {
      it.id = 'seed' + (i + 1);
      it.approved = true;
      it.photo = '';
      it.reporterId = 'seed';
      it.reporterName = ['Hamza', 'Sana', 'Bilal', 'Ayesha', 'Usman', 'Maryam', 'Hassan', 'Zainab'][i];
      it.contact = '(kept private)';
      it.created = Date.now() - i * 3600000 * 5;
      return it;
    });
    write(KEY.items, seeded);
    write(KEY.claims, []);
    write(KEY.seeded, true);
  }

  /* ---------- settings ---------- */
  function settings() { return clone(store.settings); }
  function saveSettings(s) {
    store.settings = s;
    if (MODE === 'cloud') { db.collection('settings').doc('main').set(s).catch(cloudErr); return true; }
    return write(KEY.settings, s);
  }

  /* ---------- items ---------- */
  function items() { return clone(store.items); }
  function saveItems(list) { return saveList('items', list); }
  function publicItems() { return items().filter(function (i) { return i.approved; }); }
  function getItem(id) { return items().filter(function (i) { return i.id === id; })[0]; }
  function addItem(data) {
    var list = items();
    var it = Object.assign({
      id: uid('it'), approved: !settings().requireApproval, status: 'available', created: Date.now()
    }, data);
    list.unshift(it);
    if (!saveItems(list)) return null;
    return it;
  }
  function updateItem(id, patch) {
    var list = items();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) { Object.assign(list[i], patch); break; }
    }
    return saveItems(list);
  }
  function removeItem(id) {
    saveItems(items().filter(function (i) { return i.id !== id; }));
    saveList('claims', claims().filter(function (c) { return c.itemId !== id; }));
  }

  /* ---------- claims (messages to the administrator) ---------- */
  function claims() { return clone(store.claims); }
  function addClaim(data) {
    var list = claims();
    var c = Object.assign({ id: uid('cl'), handled: false, created: Date.now() }, data);
    list.unshift(c);
    saveList('claims', list);
    return c;
  }
  function updateClaim(id, patch) {
    var list = claims();
    list.forEach(function (c) { if (c.id === id) Object.assign(c, patch); });
    saveList('claims', list);
  }

  /* ---------- accounts ---------- */
  function users() { return clone(store.users); }
  function currentUser() { return read(KEY.session, null); }
  function signUp(name, email, password) {
    email = email.trim().toLowerCase();
    if (users().some(function (u) { return u.email === email; })) {
      return Promise.reject(new Error('An account with this email already exists. Try signing in.'));
    }
    return hash(password).then(function (h) {
      var u = { id: uid('u'), name: name.trim(), email: email, pw: h };
      var list = users(); list.push(u); saveList('users', list);
      write(KEY.session, { id: u.id, name: u.name, email: u.email });
      return u;
    });
  }
  function signIn(email, password) {
    email = email.trim().toLowerCase();
    return hash(password).then(function (h) {
      var u = users().filter(function (x) { return x.email === email && x.pw === h; })[0];
      if (!u) throw new Error('Email or password is not right. Please check and try again.');
      write(KEY.session, { id: u.id, name: u.name, email: u.email });
      return u;
    });
  }
  function signOut() { try { localStorage.removeItem(KEY.session); } catch (e) {} }

  /* admin: demo credentials, kept in sessionStorage once signed in */
  var ADMIN = { user: 'admin', pass: 'admin123' };
  function adminSignIn(user, pass) {
    if (user.trim().toLowerCase() === ADMIN.user && pass === ADMIN.pass) {
      try { sessionStorage.setItem('cflf_admin', '1'); } catch (e) {}
      return true;
    }
    return false;
  }
  function isAdmin() { try { return sessionStorage.getItem('cflf_admin') === '1'; } catch (e) { return false; } }
  function adminSignOut() { try { sessionStorage.removeItem('cflf_admin'); } catch (e) {} }

  /* ---------- presentation helpers ---------- */
  function cat(id) {
    return CATEGORIES.filter(function (c) { return c.id === id; })[0] || CATEGORIES[CATEGORIES.length - 1];
  }
  function statusLabel(it) {
    if (it.status === 'returned') return 'Returned';
    if (it.status === 'review') return 'Under review';
    return it.type === 'lost' ? 'Still missing' : 'Available';
  }
  function badge(it) {
    return '<span class="badge st-' + esc(it.status) + '">' + statusLabel(it) + '</span>';
  }
  function card(it) {
    var c = cat(it.category);
    var thumb = it.photo
      ? '<div class="thumb has-photo" style="background-image:url(' + it.photo + ')"></div>'
      : '<div class="thumb"><span>' + c.icon + '</span></div>';
    return '<a class="card ' + esc(it.type) + '" href="item.html?id=' + encodeURIComponent(it.id) + '">' +
      thumb +
      '<div class="card-body">' +
      '<div class="row"><span class="tag ' + esc(it.type) + '">' + (it.type === 'lost' ? 'Lost' : 'Found') + '</span>' + badge(it) + '</div>' +
      '<h3>' + esc(it.name) + '</h3>' +
      '<p class="meta">' + esc(c.label) + ' · ' + esc(it.location) + '</p>' +
      '<p class="meta soft">' + esc(ago(it.date)) + '</p>' +
      '</div></a>';
  }

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.className = 'show';
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.className = ''; }, 2800);
  }

  /* shrink photos so they fit in localStorage */
  function shrinkImage(file, maxSide) {
    return new Promise(function (resolve, reject) {
      if (!file.type || file.type.indexOf('image/') !== 0) return reject(new Error('Please choose an image file.'));
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('Could not read that file.')); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('That image could not be opened.')); };
        img.onload = function () {
          var s = Math.min(1, maxSide / Math.max(img.width, img.height));
          var cv = document.createElement('canvas');
          cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          resolve(cv.toDataURL('image/jpeg', 0.72));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* ---------- shared header + footer ---------- */
  function mountChrome() {
    var page = (location.pathname.split('/').pop() || 'index.html');
    function a(href, label) {
      return '<a href="' + href + '"' + (page === href ? ' class="active"' : '') + '>' + label + '</a>';
    }
    var u = currentUser();
    var right = u
      ? '<span class="hello">Hi, ' + esc(u.name.split(' ')[0]) + '</span><button class="link-btn" id="signout">Sign out</button>'
      : '<a class="btn small ghost" href="login.html">Sign in</a>';
    var header = document.getElementById('site-header');
    if (header) {
      header.innerHTML =
        '<div class="wrap bar">' +
        '<a class="brand" href="index.html"><span class="brand-mark">L&amp;F</span><span>Campus Lost &amp; Found</span></a>' +
        '<button class="menu-btn" id="menu-btn" aria-label="Menu" aria-expanded="false">☰</button>' +
        '<nav id="nav">' + a('index.html', 'Home') + a('browse.html', 'Browse items') + a('report.html', 'Report an item') +
        a('admin.html', 'Admin') + '<span class="nav-user">' + right + '</span></nav></div>';
      var mb = document.getElementById('menu-btn');
      mb.addEventListener('click', function () {
        var open = document.getElementById('nav').classList.toggle('open');
        mb.setAttribute('aria-expanded', open);
      });
      var so = document.getElementById('signout');
      if (so) so.addEventListener('click', function () { signOut(); location.href = 'index.html'; });
    }
    var footer = document.getElementById('site-footer');
    if (footer) {
      footer.innerHTML =
        '<div class="wrap foot"><div><strong>Campus Lost &amp; Found</strong><br>' +
        'ICT Semester Project · Section A · Submitted to Abdul Wahab</div>' +
        '<div class="soft">Built by Ahmed Jamal &amp; Yahya Sarwar<br>' +
        (MODE === 'cloud' ? 'Data is stored in an online database (Firebase).' : 'Prototype: reports are saved in this browser.') + '</div></div>';
    }
  }

  /* ---------- start-up: pick cloud or local storage ---------- */
  function loadLocal() {
    MODE = 'local';
    seed();
    store.items = read(KEY.items, []);
    store.claims = read(KEY.claims, []);
    store.users = read(KEY.users, []);
    store.settings = read(KEY.settings, { requireApproval: false });
  }
  function loadScript(src) {
    return new Promise(function (ok, fail) {
      var t = document.createElement('script');
      t.src = src; t.onload = ok; t.onerror = function () { fail(new Error('Could not load ' + src)); };
      document.head.appendChild(t);
    });
  }
  var FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var ready = new Promise(function (resolve) {
    var cfg = window.LF_FIREBASE;
    if (!(cfg && cfg.apiKey && cfg.projectId)) { loadLocal(); return resolve(); }
    var libs = (window.firebase && firebase.firestore) ? Promise.resolve()
      : loadScript(FB + 'firebase-app-compat.js').then(function () { return loadScript(FB + 'firebase-firestore-compat.js'); });
    libs.then(function () {
      firebase.initializeApp(cfg);
      db = firebase.firestore();
      return Promise.all([
        db.collection('items').get(), db.collection('claims').get(),
        db.collection('users').get(), db.collection('settings').doc('main').get()
      ]);
    }).then(function (r) {
      MODE = 'cloud';
      var data = function (snap) { return snap.docs.map(function (d) { return d.data(); }); };
      store.items = data(r[0]).sort(function (a, b) { return b.created - a.created; });
      store.claims = data(r[1]).sort(function (a, b) { return b.created - a.created; });
      store.users = data(r[2]);
      store.settings = r[3].exists ? r[3].data() : { requireApproval: false };
      resolve();
    }).catch(function (e) {
      console.error('Firebase failed, using browser storage instead:', e);
      loadLocal(); resolve();
    });
  });
  var domReady = new Promise(function (res) {
    if (document.readyState !== 'loading') res(); else document.addEventListener('DOMContentLoaded', res);
  });
  Promise.all([ready, domReady]).then(mountChrome);

  window.LF = {
    ready: ready, mode: function () { return MODE; },
    CATEGORIES: CATEGORIES, PLACES: PLACES, esc: esc, today: today, prettyDate: prettyDate, ago: ago,
    seed: seed, settings: settings, saveSettings: saveSettings,
    items: items, publicItems: publicItems, getItem: getItem, addItem: addItem, updateItem: updateItem, removeItem: removeItem,
    claims: claims, addClaim: addClaim, updateClaim: updateClaim,
    currentUser: currentUser, signUp: signUp, signIn: signIn, signOut: signOut,
    adminSignIn: adminSignIn, isAdmin: isAdmin, adminSignOut: adminSignOut,
    cat: cat, statusLabel: statusLabel, badge: badge, card: card, toast: toast,
    shrinkImage: shrinkImage, mountChrome: mountChrome,
    resetDemo: function () {
      if (MODE === 'cloud') return;
      Object.keys(KEY).forEach(function (k) { if (k !== 'users' && k !== 'session') try { localStorage.removeItem(KEY[k]); } catch (e) {} });
      loadLocal();
    }
  };
})();
