/* Still 2 — the app. Everything is saved on the phone first, then backed up to Supabase. */
(function () {
  'use strict';

  var VERSION = 32; // keep in step with sw.js and the ?v= in index.html
  var SUPA = { url: 'https://icovzdxbbvbdbhcvdbrv.supabase.co', key: 'sb_publishable_rGazt0U4ycF564bSIBcBew_gO9RfORw' };
  var $ = function (id) { return document.getElementById(id); };
  var app = $('app');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function iconSvg(name) {
    var d = (window.STILL_ICONS || {})[name];
    return d ? '<svg viewBox="0 -960 960 960" aria-hidden="true" focusable="false"><path d="' + d + '"></path></svg>' : '';
  }
  function setIcon(el, name) { if (el && el.getAttribute('data-icon') !== name) { el.setAttribute('data-icon', name); el.innerHTML = iconSvg(name); } }
  Array.prototype.forEach.call(document.querySelectorAll('.msr'), function (el) { setIcon(el, el.textContent.trim()); });
  function uid() {
    try { if (window.crypto && crypto.randomUUID) { return crypto.randomUUID(); } } catch (e) {}
    var b = new Uint8Array(16);
    try { crypto.getRandomValues(b); } catch (e) { for (var i = 0; i < 16; i++) { b[i] = Math.floor(Math.random() * 256); } }
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = []; for (var j = 0; j < 16; j++) { h.push((b[j] + 256).toString(16).slice(1)); }
    return h.slice(0, 4).join('') + '-' + h.slice(4, 6).join('') + '-' + h.slice(6, 8).join('') + '-' + h.slice(8, 10).join('') + '-' + h.slice(10).join('');
  }
  function ms(v) { var n = Date.parse(v); return isNaN(n) ? 0 : n; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  // The day turns over at 4 a.m. everywhere (version 31; before, only Reflections did this, so a moment written at half past
  // midnight belonged to one day in Reflections and to the next one everywhere else). dayOf: the day a moment belongs to.
  var TURN = 4;
  function dayOf(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < TURN ? 1 : 0)); }
  function todayStart() { return dayOf(new Date()); }
  function keyOf(at) { return dayKey(dayOf(new Date(at))); }
  function todayKey() { return dayKey(todayStart()); }
  // a time can end in a full stop already ("9:00 p.m." in Canadian English), so never add a second one
  function stop(t) { return /\.$/.test(t) ? t : t + '.'; }
  function timeLabel(d) { try { return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); } }
  // small numbers read as words: "Seven so far today", "three moments"
  var ONES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  function words(n) { return n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '') : n.toLocaleString(); }
  function capital(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
  function times(n) { return n === 1 ? 'once' : n === 2 ? 'twice' : words(n) + ' times'; }
  function listOf(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function plural(n, one) { return n + ' ' + (n === 1 ? one : one + 's'); }
  function dayInfo(d, count, noun) {
    var today = todayStart();
    var diff = Math.round((today - startOfDay(d)) / 86400000);
    var md = MONTHS[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== today.getFullYear() ? ', ' + d.getFullYear() : '');
    // the medallion carries the day's number, so the heading says only which day it was and the line under it the count;
    // the full date shows once, in the line under the screen's title (version 19)
    var title = diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : diff < 7 ? WEEKDAYS[d.getDay()] : md;
    return { num: d.getDate(), title: title, sub: words(count) + ' ' + (count === 1 ? noun : noun + 's'), label: WEEKDAYS[d.getDay()] + ', ' + md };
  }

  var toastTimer = null, toastAct = null;
  function toast(text, action) {
    var t = $('toast');
    t.innerHTML = '<span>' + esc(text) + '</span>' + (action ? '<button type="button" class="toast-act">' + esc(action.label) + '</button>' : '');
    toastAct = action ? action.run : null;
    t.classList.toggle('actionable', !!action);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, action ? 6000 : 2600);
  }
  // while a celebration has the screen the note is out of sight (app.css), so its time starts again afterwards
  var holdToast = false;
  function hideToast() { if (holdToast) { return; } var t = $('toast'); t.classList.remove('show'); t.classList.remove('actionable'); toastAct = null; }
  document.getElementById('toast').addEventListener('click', function (e) {
    if (!e.target.closest('.toast-act') || !toastAct) { return; }
    var run = toastAct; toastAct = null; run();
  });

  /* ---------- your data, kept on this phone first ---------- */
  var KEY = 'still2-data-v1';
  // Demo mode (Andrew's account only) swaps in a separate sample journal kept under DEMO_KEY. Nothing syncs while it is on,
  // and the real journal under KEY is left exactly as it was until demo mode is turned off.
  var DEMO_KEY = 'still2-demo-data', DEMO_FLAG = 'still2-demo-on', DEMO_SEEN = 'still2-demo-unlocked';
  var DEMO_OWNER = 'ef3b1167-e0df-42d5-8044-618c1b9ff8b6';
  var DEMO = false, demoUnlocked = false;
  function loadReal() {
    var db = { v: 1, moments: [], mind: [], reflections: [], reviews: [], sits: [], importedV1: false };
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && Array.isArray(raw.moments)) { db = raw; }
    } catch (e) {}
    if (!Array.isArray(db.mind)) { db.mind = []; }
    if (!Array.isArray(db.reflections)) { db.reflections = []; }
    if (!Array.isArray(db.reviews)) { db.reviews = []; }
    if (!Array.isArray(db.sits)) { db.sits = []; }
    return db;
  }
  // Phone-only mode: the journal never leaves this phone. Nothing syncs while it is on (sign-in still works for reminders).
  var LOCAL_KEY = 'still2-local-only';
  var LOCAL = false;
  try { LOCAL = localStorage.getItem(LOCAL_KEY) === '1'; } catch (e) {}
  var DB = loadReal();
  var NO_ROOM = 'This phone is out of space, so that wasn’t saved. Your words are still here.', MAX_TEXT = 4000, TOO_LONG = 'That’s too long for one moment. Split it in two and save each part.';
  function persist() {
    try { localStorage.setItem(DEMO ? DEMO_KEY : KEY, JSON.stringify(DB)); return true; }
    catch (e) { toast(NO_ROOM); return false; }
  }
  if (!DB.importedV1) {
    // Bring over anything the first Still app has on this phone that has not been backed up yet.
    try {
      var old = JSON.parse(localStorage.getItem('still-data-v1') || 'null');
      if (old && Array.isArray(old.moments)) {
        old.moments.forEach(function (m) {
          if (!m || !m.id || !m.text) { return; }
          if (DB.moments.some(function (x) { return x.id === m.id; })) { return; }
          DB.moments.push({ id: m.id, text: m.text, at: m.at, updated_at: m.updated_at || m.at, source: m.source === 'typed' ? 'typed' : 'voice', synced: m.synced !== false });
        });
      }
    } catch (e) {}
    DB.importedV1 = true;
    persist();
  }
  try {
    demoUnlocked = localStorage.getItem(DEMO_SEEN) === '1';
    if (localStorage.getItem(DEMO_FLAG) === '1') {
      var demoDb = JSON.parse(localStorage.getItem(DEMO_KEY) || 'null');
      DEMO = true;
      DB = demoDb && Array.isArray(demoDb.moments) ? demoDb : makeDemo();
      if (!Array.isArray(DB.mind)) { DB.mind = []; }
      if (!Array.isArray(DB.reflections)) { DB.reflections = []; }
      if (!Array.isArray(DB.reviews)) { DB.reviews = []; }
      if (!Array.isArray(DB.sits)) { DB.sits = makeSits(); }
    }
  } catch (e) {}
  var askedPersist = false;
  function keepStorage() {
    if (askedPersist) { return; }
    askedPersist = true;
    try { if (navigator.storage && navigator.storage.persist) { navigator.storage.persist(); } } catch (e) {}
  }
  function live(list) { return list.filter(function (x) { return !x.deleted_at; }); }
  function addMoment(text, source) {
    var now = new Date().toISOString();
    var m = { id: uid(), text: text, at: now, updated_at: now, source: source === 'voice' ? 'voice' : 'typed', synced: false };
    DB.moments.unshift(m); freshenDay(m.at);
    if (!persist()) { DB.moments.shift(); return null; }
    keepStorage(); dirtyAll(); syncSoon(400);
    return m;
  }
  function addMind(kind, text) {
    var now = new Date().toISOString();
    var m = { id: uid(), kind: kind, text: text, at: now, updated_at: now, synced: false };
    DB.mind.unshift(m); freshenDay(m.at);
    if (!persist()) { DB.mind.shift(); return null; }
    keepStorage(); dirtyAll(); syncSoon(400);
    return m;
  }
  // Entries are always looked up by id: a sync can swap the object for a fresh copy.
  function listFor(table) { return table === 'moments' ? DB.moments : table === 'reflections' ? DB.reflections : table === 'reviews' ? DB.reviews : table === 'sits' ? DB.sits : DB.mind; }
  function findEntry(table, id) { var l = listFor(table); for (var i = 0; i < l.length; i++) { if (l[i].id === id) { return l[i]; } } return null; }
  function touch(m) { m.updated_at = new Date().toISOString(); m.synced = false; delete m.stuck; if (m.kind || m.source) { freshenDay(m.at); } var ok = persist(); dirtyAll(); syncSoon(400); return ok; }
  // Removing marks the entry, so the removal backs up like any other change.
  function removeEntry(table, id) {
    var m = findEntry(table, id);
    if (!m) { return null; }
    var snap = JSON.parse(JSON.stringify(m));
    m.deleted_at = new Date().toISOString(); touch(m);
    return snap;
  }
  function restoreEntry(table, snap) {
    var m = findEntry(table, snap.id);
    if (!m) { m = JSON.parse(JSON.stringify(snap)); listFor(table).push(m); listFor(table).sort(function (a, b) { return ms(b.at) - ms(a.at); }); }
    m.text = snap.text; if (snap.kind) { m.kind = snap.kind; }
    if (snap.at) { m.at = snap.at; }
    m.deleted_at = null; touch(m);
  }

  /* ---------- backup and sync with Supabase ---------- */
  // Push everything not yet sent, then pull everything the server received since this phone last asked.
  var TABLES = {
    moments: {
      list: function () { return DB.moments; },
      cols: 'id,text,at,source,updated_at,deleted_at,server_updated_at',
      toRow: function (m) { return { id: m.id, text: m.text, at: m.at, source: m.source === 'voice' ? 'voice' : 'typed', updated_at: m.updated_at || m.at, deleted_at: m.deleted_at || null }; },
      fromRow: function (r) { return { id: r.id, text: r.text, at: r.at, source: r.source, updated_at: r.updated_at, synced: true }; }
    },
    mind_entries: {
      list: function () { return DB.mind; },
      cols: 'id,kind,text,at,updated_at,deleted_at,server_updated_at',
      toRow: function (m) { return { id: m.id, kind: m.kind, text: m.text, at: m.at, updated_at: m.updated_at || m.at, deleted_at: m.deleted_at || null }; },
      fromRow: function (r) { return { id: r.id, kind: r.kind, text: r.text, at: r.at, updated_at: r.updated_at, synced: true }; }
    },
    // One per night: the day's balance, saved when you close the day in Reflections
    reviews: {
      list: function () { return DB.reviews; },
      cols: 'id,day,future,past,counts,at,updated_at,deleted_at,server_updated_at',
      toRow: function (m) { return { id: m.id, day: m.day, future: m.future || 0, past: m.past || 0, counts: m.counts || {}, at: m.at, updated_at: m.updated_at || m.at, deleted_at: m.deleted_at || null }; },
      fromRow: function (r) { return { id: r.id, day: r.day, future: r.future, past: r.past, counts: r.counts || {}, at: r.at, updated_at: r.updated_at, synced: true }; }
    },
    reflections: {
      list: function () { return DB.reflections; },
      cols: 'id,review_id,entry_id,entry_kind,entry_text,day,question,text,at,updated_at,deleted_at,server_updated_at',
      toRow: function (m) { return { id: m.id, review_id: m.review_id || null, entry_id: m.entry_id, entry_kind: m.entry_kind, entry_text: m.entry_text, day: m.day, question: m.question, text: m.text, at: m.at, updated_at: m.updated_at || m.at, deleted_at: m.deleted_at || null }; },
      fromRow: function (r) { return { id: r.id, review_id: r.review_id, entry_id: r.entry_id, entry_kind: r.entry_kind, entry_text: r.entry_text, day: r.day, question: r.question, text: r.text, at: r.at, updated_at: r.updated_at, synced: true }; }
    },
    // Time in Meditate (version 32), one per sit. One with sits > 1 carries over what a phone had counted before that.
    sits: {
      list: function () { return DB.sits; },
      cols: 'id,at,minutes,sits,updated_at,deleted_at,server_updated_at',
      toRow: function (m) { return { id: m.id, at: m.at, minutes: m.minutes, sits: m.sits || 1, updated_at: m.updated_at || m.at, deleted_at: m.deleted_at || null }; },
      fromRow: function (r) { return { id: r.id, at: r.at, minutes: r.minutes, sits: r.sits || 1, updated_at: r.updated_at, synced: true }; }
    }
  };
  var TABLE_NAMES = ['moments', 'mind_entries', 'reviews', 'reflections', 'sits'];
  var CURSORS = 'still2-cursors';
  var AUTH_HASH = '';
  if (/(^|[#&])(access_token|error_description)=/.test(location.hash)) {
    AUTH_HASH = location.hash.slice(1);
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }
  var sb = null;
  try {
    if (window.supabase && window.supabase.createClient) {
      sb = window.supabase.createClient(SUPA.url, SUPA.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'still-auth' } });
    }
  } catch (e) { sb = null; }
  var SYNC = { user: null, busy: false, again: false, state: 'off', last: null, msg: '' };
  try { var lastIso = localStorage.getItem('still2-sync-last'); if (lastIso) { SYNC.last = new Date(lastIso); } } catch (e) {}

  function readCursors() { try { return JSON.parse(localStorage.getItem(CURSORS) || '{}') || {}; } catch (e) { return {}; } }
  function writeCursor(table, userId, v) {
    var c = readCursors(); c[table] = c[table] || {}; c[table][userId] = v;
    try { localStorage.setItem(CURSORS, JSON.stringify(c)); } catch (e) {}
  }
  function errText(err) {
    var code = (err && (err.code || err.error_code)) || '';
    var m = String((err && (err.message || err.error_description || err.msg)) || err || '');
    if (code === 'email_address_not_authorized' || /not authorized/i.test(m)) { return "This address can't get sign-in emails yet, because Still's email setup isn't finished."; }
    if (/non-2xx|FunctionsHttpError|FunctionsFetchError|FunctionsRelayError/i.test(m) || /^Functions/.test(String(err && err.name || ''))) { return 'The reminder service had a problem. Try again in a minute.'; }
    if (code === 'over_email_send_rate_limit' || /rate limit/i.test(m)) { return 'Too many emails in the last hour. Try again a little later.'; }
    if (code === 'otp_expired' || /expired|invalid|token/i.test(m)) { return 'That link or code has expired. Send yourself a new one.'; }
    if (navigator.onLine === false || /fetch|network|load failed/i.test(m)) { return 'No connection right now. Your words are safe on this phone.'; }
    return m || 'Something went wrong. Your words are safe on this phone.';
  }
  function mergeRow(table, row) {
    var T = TABLES[table], list = T.list();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id !== row.id) { continue; }
      if (row.deleted_at) { list.splice(i, 1); return; }
      if (list[i].synced === false && ms(list[i].updated_at) > ms(row.updated_at)) { return; }
      list[i] = T.fromRow(row);
      return;
    }
    if (!row.deleted_at) { list.push(T.fromRow(row)); }
  }
  // Pull in pages of 1,000, in a fixed order, until a page comes back short. (Version 31: it used to move on by time alone, so
  // more than 1,000 rows saved in the same instant, like a restored copy, stopped at the first 1,000 and said all was well.)
  function pull(table, userId) {
    var cur = (readCursors()[table] || {})[userId] || '1970-01-01T00:00:00Z', from = 0, last = null, PAGE = 1000;
    var next = function () {
      return sb.from(table).select(TABLES[table].cols).gte('server_updated_at', cur).order('server_updated_at', { ascending: true }).order('id', { ascending: true }).range(from, from + PAGE - 1)
        .then(function (res) {
          if (res.error) { throw res.error; }
          var rows = res.data || [];
          rows.forEach(function (r) { mergeRow(table, r); });
          if (rows.length) { last = rows[rows.length - 1].server_updated_at; }
          if (rows.length === PAGE && from < 200000) { from += PAGE; return next(); }
          if (last) { writeCursor(table, userId, last); }
        });
    };
    return next();
  }
  // A row the server will never take (a rule it breaks, or it belongs to someone else) is set aside as `stuck`, so it can't hold
  // up everything else. Editing it clears that and it is tried again. Settings says when something is stuck.
  function refused(err) { return /^(23\d{3}|22\d{3}|42501)$/.test(String(err && err.code || '')); }
  function sendRows(table, rows) {
    var T = TABLES[table], stamps = rows.map(function (m) { return m.updated_at; });
    return sb.from(table).upsert(rows.map(T.toRow), { onConflict: 'id' }).then(function (res) {
      if (!res.error) { rows.forEach(function (m, i) { if (m.updated_at === stamps[i]) { m.synced = true; } }); return; }
      if (!refused(res.error)) { throw res.error; }
      if (rows.length === 1) { rows[0].stuck = true; return; }
      var half = Math.ceil(rows.length / 2);
      return sendRows(table, rows.slice(0, half)).then(function () { return sendRows(table, rows.slice(half)); });
    });
  }
  function push(table) {
    var pending = TABLES[table].list().filter(function (m) { return m.synced === false && !m.stuck; }), chain = Promise.resolve();
    for (var i = 0; i < pending.length; i += 500) { (function (part) { chain = chain.then(function () { return sendRows(table, part); }); })(pending.slice(i, i + 500)); }
    return chain;
  }
  function stuckCount() { return allRows().filter(function (m) { return m.stuck && !m.deleted_at; }).length; }
  function setSync(state, msg) { SYNC.state = state; if (msg !== undefined) { SYNC.msg = msg; } paintCloud(); paintAccount(); }
  function syncNow() {
    if (DEMO || LOCAL || !sb || !SYNC.user) { return Promise.resolve(false); }
    if (SYNC.busy) { SYNC.again = true; return Promise.resolve(false); }
    if (navigator.onLine === false) { setSync('error', 'No connection right now. Your words are safe on this phone.'); return Promise.resolve(false); }
    SYNC.busy = true;
    var sent = allRows().filter(function (m) { return m.synced === false && !m.stuck && !m.deleted_at; });
    setSync('busy', '');
    var userId = SYNC.user.id;
    var chain = Promise.resolve();
    TABLE_NAMES.forEach(function (t) { chain = chain.then(function () { return push(t); }); });
    TABLE_NAMES.forEach(function (t) { chain = chain.then(function () { return pull(t, userId); }); });
    return chain
      .then(function () {
        DB.moments.sort(function (a, b) { return ms(b.at) - ms(a.at); });
        DB.mind.sort(function (a, b) { return ms(b.at) - ms(a.at); });
        persist();
        SYNC.last = new Date();
        try { localStorage.setItem('still2-sync-last', SYNC.last.toISOString()); } catch (e) {}
        SYNC.busy = false;
        setSync('ok', '');
        dirtyAll();
        renderCurrent();
        if (sent.some(function (m) { return m.synced; })) { backedUp(); }
        if (SYNC.again) { SYNC.again = false; return syncNow(); }
        return true;
      }).catch(function (err) {
        persist();
        SYNC.busy = false; SYNC.again = false;
        setSync('error', errText(err));
        return false;
      });
  }
  var syncTimer = null;
  function syncSoon(delay) {
    if (DEMO || LOCAL || !sb || !SYNC.user) { return; }
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncNow, delay || 600);
  }
  // The journal on this phone belongs to the account that first signed in with it (version 31). If someone else signs in, it is put
  // away under its owner's id and theirs is opened, so two people's words can never mix or reach the wrong account.
  function claimJournal(id) {
    if (DEMO || !id || DB.owner === id) { return true; }
    if (!DB.owner) { DB.owner = id; persist(); return true; }
    var was = DB.owner, theirs = null;
    try {
      localStorage.setItem(KEY + ':' + was, JSON.stringify(DB));
      theirs = JSON.parse(localStorage.getItem(KEY + ':' + id) || 'null');
      localStorage.removeItem(KEY + ':' + id);
    } catch (e) { return false; }
    if (!theirs || !Array.isArray(theirs.moments)) {
      theirs = { v: 1, moments: [], mind: [], reflections: [], reviews: [], sits: [], importedV1: true };
      var c = readCursors(); Object.keys(c).forEach(function (t) { delete c[t][id]; });
      try { localStorage.setItem(CURSORS, JSON.stringify(c)); } catch (e) {}
    }
    if (!Array.isArray(theirs.sits)) { theirs.sits = []; }
    theirs.owner = id; DB = theirs; persist(); afStamp(was);
    $('w-text').value = ''; mindDraft = ''; saveDraft(); clearRV(); fitWrite();
    dirtyAll(); renderCurrent();
    return true;
  }
  function setUser(u) {
    var was = SYNC.user ? SYNC.user.id : null;
    if (u && !claimJournal(u.id)) { toast('There’s no room on this phone to open another journal.'); sb.auth.signOut(); u = null; }
    SYNC.user = u || null;
    if (was !== (SYNC.user ? SYNC.user.id : null)) { setTimeout(remUserChanged, 0); }
    if (!SYNC.user) { SYNC.state = 'off'; paintCloud(); paintAccount(); return; }
    if (SYNC.state === 'off') { SYNC.state = 'busy'; }
    paintCloud(); paintAccount();
    if (was !== SYNC.user.id) { syncSoon(50); }
  }
  window.addEventListener('online', function () { syncSoon(300); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') { syncSoon(300); dirtyAll(); renderCurrent(); }
  });

  /* ---------- account sheet ---------- */
  var pendingEmail = '';
  try { pendingEmail = localStorage.getItem('still-auth-email') || ''; } catch (e) {}
  function ago(d) {
    var s = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
    if (s < 60) { return 'just now'; }
    var m = Math.round(s / 60); if (m < 60) { return plural(m, 'minute') + ' ago'; }
    var h = Math.round(m / 60); if (h < 24) { return plural(h, 'hour') + ' ago'; }
    return plural(Math.round(h / 24), 'day') + ' ago';
  }
  // The top of Settings says where the journal is kept; the Account row says whether you are signed in.
  function clockAt(d) { var k = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000); return (k === 0 ? 'at ' : k === 1 ? 'yesterday at ' : 'on ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + ' at ') + timeLabel(d); }
  function keptWhere() {
    if (DEMO) { return ['Demo mode is on.', 'Your own journal is put away safely.']; }
    if (LOCAL) { return ['On this phone only.', 'Nothing is sent anywhere. Save a copy now and then.']; }
    if (!SYNC.user) { return ['Not backed up yet.', 'Sign in to keep a copy safe.']; }
    if (SYNC.state === 'busy' && !SYNC.last) { return ['Backing up.', 'This takes a moment the first time.']; }
    if (SYNC.state === 'error') { return ['Not backed up yet.', 'It’s safe on this phone, and Still will try again.']; }
    if (stuckCount()) { return ['Almost all backed up.', (stuckCount() === 1 ? 'One moment' : capital(words(stuckCount())) + ' moments') + ' couldn’t be copied to your account.']; }
    return SYNC.last ? ['All backed up.', stop('Saved to your account ' + clockAt(SYNC.last))] : ['Not backed up yet.', 'It’s safe on this phone.'];
  }
  function paintCloud() {
    if (!$('s-say')) { return; }
    var k = keptWhere();
    $('s-say').textContent = k[0]; $('s-say-sub').textContent = k[1];
    $('s-account-sub').textContent = SYNC.user ? 'Signed in' : 'Not signed in';
  }
  function paintAccount() {
    var inn = !!SYNC.user, coded = !inn && !$('a-codebox').hidden, kept = keptWhere();
    $('a-in').hidden = !inn; $('a-out').hidden = inn;
    $('a-emailbox').hidden = coded; $('a-again').hidden = !coded;
    $('acct-title').textContent = inn ? kept[0] : coded ? 'Check your email.' : LOCAL ? 'Your account.' : 'Keep it safe.';
    if (inn) {
      $('a-status').textContent = 'Signed in as ' + (SYNC.user.email || 'you') + '. ' + (LOCAL ? 'Your journal stays on this phone. You can still get reminders.' : kept[1]);
      $('a-sync').disabled = SYNC.busy;
      $('a-sync').textContent = SYNC.busy ? 'Backing up' : 'Back up now';
    } else {
      $('a-status').textContent = !sb ? 'Backup isn’t available right now. Everything is still saved on this phone.' : coded ? 'We sent a six-digit code to ' + pendingEmail + '.' : LOCAL ? 'Your journal stays on this phone. Signing in only turns on reminders.' : 'Sign in and Still keeps a copy of everything you write.';
    }
    paintCode();
    $('a-sync').hidden = DEMO || LOCAL;
    if (DEMO) {
      $('acct-title').textContent = 'Backup is paused.';
      $('a-status').textContent = 'Demo mode is on. Your own journal comes back when you turn it off.';
    }
    $('a-msg').textContent = SYNC.msg || '';
    paintDemo();
    paintCloud();
    paintSettings();
  }
  // The code (version 30): six stars wait under six gaps, and each digit you type lights one
  function paintCode() {
    var v = String($('a-code').value || '').replace(/\D/g, '').slice(0, 6), box = $('a-cells'), i;
    if (!box.children.length) { var h = ''; for (i = 0; i < 6; i++) { h += '<span><b style="font-weight:400"></b><i></i></span>'; } box.innerHTML = h; }
    for (i = 0; i < 6; i++) { var c = box.children[i]; c.firstChild.textContent = v[i] || ''; c.classList.toggle('on', i < v.length); c.classList.toggle('next', i === v.length); }
    $('a-verify').disabled = SYNC.checking || v.length < 6;
  }
  function sendLink() {
    var email = String($('a-email').value || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { SYNC.msg = 'Enter your email address.'; paintAccount(); return; }
    $('a-send').disabled = true; SYNC.msg = 'Sending…'; paintAccount();
    sb.auth.signInWithOtp({ email: email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } }).then(function (res) {
      $('a-send').disabled = false;
      if (res.error) { SYNC.msg = errText(res.error); paintAccount(); return; }
      pendingEmail = email;
      try { localStorage.setItem('still-auth-email', email); } catch (e) {}
      $('a-codebox').hidden = false;
      $('a-code').value = '';
      $('a-send').textContent = 'Send another code'; $('a-send').classList.add('tonal');
      SYNC.msg = 'It can take a minute to arrive.';
      paintAccount();
      setTimeout(function () { try { $('a-code').focus({ preventScroll: true }); } catch (e) {} }, 60);
    }).catch(function (err) { $('a-send').disabled = false; SYNC.msg = errText(err); paintAccount(); });
  }
  function verifyCode() {
    var code = String($('a-code').value || '').replace(/\D/g, '');
    if (code.length < 6) { SYNC.msg = 'Enter the code from the email.'; paintAccount(); return; }
    SYNC.checking = true; SYNC.msg = 'Checking…'; paintAccount();
    sb.auth.verifyOtp({ email: pendingEmail, token: code, type: 'email' }).then(function (res) {
      if (res.error && !/rate limit|fetch|network/i.test(String(res.error.message || ''))) {
        return sb.auth.verifyOtp({ email: pendingEmail, token: code, type: 'signup' }).then(function (r2) { return r2.error ? res : r2; });
      }
      return res;
    }).then(function (res) {
      SYNC.checking = false;
      if (res.error) { SYNC.msg = errText(res.error); paintAccount(); return; }
      var u = res.data && (res.data.user || (res.data.session && res.data.session.user));
      SYNC.msg = 'Signed in. Backing up now.';
      if (u) { setUser(u); $('a-codebox').hidden = true; $('a-code').value = ''; $('a-send').textContent = 'Email me a code'; $('a-send').classList.remove('tonal'); }
      paintAccount();
    }).catch(function (err) { SYNC.checking = false; SYNC.msg = errText(err); paintAccount(); });
  }
  if (sb) {
    $('a-send').addEventListener('click', sendLink);
    $('a-verify').addEventListener('click', verifyCode);
    $('a-sync').addEventListener('click', function () { syncNow(); });
    $('a-signout').addEventListener('click', function () {
      // This phone stops getting the account's reminders before it signs out.
      dropPushSub().then(function () { return sb.auth.signOut(); }).then(function () {
        SYNC.msg = 'Signed out. Your journal stays on this phone.';
        $('a-codebox').hidden = true; $('a-code').value = '';
        $('a-send').textContent = 'Email me a code'; $('a-send').classList.remove('tonal');
        setUser(null);
      });
    });
    var codeTimer = null;
    $('a-again').addEventListener('click', function () { $('a-codebox').hidden = true; $('a-code').value = ''; $('a-send').textContent = 'Email me a code'; $('a-send').classList.remove('tonal'); SYNC.msg = ''; paintAccount(); });
    $('a-code').addEventListener('input', function () {
      paintCode();
      clearTimeout(codeTimer);
      if (String($('a-code').value).replace(/\D/g, '').length === 6) {
        codeTimer = setTimeout(function () { if (String($('a-code').value).replace(/\D/g, '').length === 6 && !$('a-verify').disabled) { verifyCode(); } }, 450);
      }
    });
    $('a-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); verifyCode(); } });
    $('a-email').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); sendLink(); } });
    sb.auth.onAuthStateChange(function (event, session) { setUser(session ? session.user : null); });
    if (AUTH_HASH) {
      var hp = {};
      AUTH_HASH.split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) { hp[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } });
      if (hp.access_token && hp.refresh_token) {
        sb.auth.setSession({ access_token: hp.access_token, refresh_token: hp.refresh_token }).then(function (res) {
          if (res.error) { toast(errText(res.error)); return; }
          if (res.data && res.data.session) { setUser(res.data.session.user); toast('Signed in. Your journal is backing up.'); }
        });
      } else if (hp.error_description) {
        setTimeout(function () { toast(hp.error_description.replace(/\+/g, ' ')); }, 400);
      }
    } else {
      sb.auth.getSession().then(function (res) { if (res.data && res.data.session) { setUser(res.data.session.user); } });
    }
  }
  if (pendingEmail) { $('a-email').value = pendingEmail; }

  /* ---------- demo mode: two weeks of sample entries for showing Still to people ---------- */
  // Seven quick taps on the version line in the backup sheet reveal the switch, on Andrew's account only.
  function demoAllowed() { return DEMO || !!(SYNC.user && SYNC.user.id === DEMO_OWNER && demoUnlocked); }
  function paintDemo() {
    var row = $('a-demo'); if (!row) { return; }
    row.hidden = !demoAllowed();
    row.setAttribute('aria-checked', DEMO ? 'true' : 'false');
    $('a-demo-sub').textContent = DEMO ? 'Anything written now is thrown away' : 'Sample moments for showing Still';
    $('w-demo').hidden = !DEMO;
  }
  function setDemo(on) {
    if (on === DEMO) { return; }
    if (SYNC.busy) { setTimeout(function () { setDemo(on); }, 600); return; }
    clearTimeout(syncTimer);
    if (on) {
      persist();
      DB = makeDemo(); DEMO = true;
      try { localStorage.setItem(DEMO_FLAG, '1'); } catch (e) {}
      persist();
    } else {
      DEMO = false;
      try { localStorage.removeItem(DEMO_FLAG); localStorage.removeItem(DEMO_KEY); } catch (e) {}
      DB = loadReal(); if (SYNC.user) { claimJournal(SYNC.user.id); }
    }
    if (!on) { afDo('readwrite', function (st) { AF.list.filter(function (x) { return x.demo; }).forEach(function (x) { st.delete(x.id); }); }).catch(function () {}); AF.list = AF.list.filter(function (x) { return !x.demo; }); }
    dirtyAll(); renderCurrent(); paintAccount();
    toast(on ? 'Demo mode is on. Your own journal is put away safely.' : 'Demo mode is off. Your own journal is back.');
    if (!on) { syncSoon(300); }
  }
  $('a-demo').addEventListener('click', function () { setDemo(!DEMO); });
  var versionTaps = [];
  $('a-version').addEventListener('click', function () {
    if (demoUnlocked || DEMO) { return; }
    var now = Date.now();
    versionTaps = versionTaps.filter(function (t) { return now - t < 3000; });
    versionTaps.push(now);
    if (versionTaps.length < 7) { return; }
    versionTaps = [];
    if (!SYNC.user || SYNC.user.id !== DEMO_OWNER) { return; }
    demoUnlocked = true;
    try { localStorage.setItem(DEMO_SEEN, '1'); } catch (e) {}
    paintDemo();
    toast('Demo mode unlocked.');
  });
  paintDemo();

  // Builds the sample journal fresh each time, ending at the current moment, so "today" always has entries.
  function makeSits() {
    return [2, 3, 5, 6, 9].map(function (back, i) { var d = new Date(Date.now() - back * 86400000); return { id: uid(), at: d.toISOString(), minutes: [10, 15, 10, 20, 12][i], sits: 1, updated_at: d.toISOString(), synced: true }; });
  }
  function makeDemo() {
    var G = ["The first sip of coffee before anyone else was awake.", "A friend remembered I had a big meeting today and texted to wish me luck.", "Fresh snow on the mountains on the drive in.", "My partner made dinner without being asked.", "Finished my run even though it was pouring rain.", "The barista remembered my order.", "Mom called just to hear how my week was going.", "A long hug at the end of a hard day.", "Clean sheets and an early night.", "The cat fell asleep on my feet and kept them warm.", "Got through my whole inbox before lunch for once.", "Leftover soup that tasted even better the second day.", "Someone let me merge in heavy traffic and waved.", "A colleague gave me credit in front of the whole team.", "Rain on the window while I read for an hour.", "Being able to buy groceries without worrying about the total.", "Ten quiet minutes in the car before heading inside.", "Slept a full eight hours.", "A good conversation with my dad about nothing in particular.", "A hot shower after a cold walk.", "Laughed so hard at dinner that I cried.", "The sky turned completely orange at sunset.", "A podcast that changed how I think about patience.", "Fresh bread from the bakery down the street.", "That my parents are healthy.", "My body feels strong after a good week of training.", "An old friend reached out after two years.", "The quiet of the house early on a Sunday.", "Our team hit its number this week.", "A stranger held the door and actually smiled.", "I finally fixed the leaky tap myself.", "A walk by the water at lunch.", "My sister sent a photo that made my whole morning.", "Having work that challenges me.", "A warm coat on a freezing morning.", "The dog next door who greets me every single day.", "A slow breakfast with nowhere to be.", "Someone thanked me for something I'd forgotten I did.", "The smell of the forest after the rain.", "Making it to the gym when I really didn't want to.", "A home-cooked meal that actually turned out well.", "Getting a window seat on the bus.", "A kind message from my manager.", "The playlist that got me through the afternoon.", "That I have people I can call when things are hard.", "Watching the city lights come on from the balcony.", "A book I can't put down.", "Taking a deep breath before replying to a hard email.", "My partner's laugh.", "Being healthy enough to go for a long walk.", "A surprise coffee from a coworker.", "Clear skies for the first time all week.", "Getting to bed before eleven.", "The neighbour who shovelled our steps.", "A text from an old teacher.", "My favourite song came on in the grocery store.", "Being patient in a moment where I usually wouldn't be.", "A full fridge.", "A movie night on the couch under a big blanket.", "A good stretch after sitting all day.", "The first clementines of the season.", "A lunch meeting that turned into a real conversation.", "Feeling calm for most of the day.", "A kid on the bus waving at everyone.", "Fresh air with the window open.", "Knowing tomorrow is a slow day."];
    var OTHERS = ["Dropped off soup for my neighbour, who has been sick all week.", "Asked the new person on my team how they're settling in, and really listened.", "Sent my brother a message to say I'm proud of him.", "Let someone go ahead of me in line because they looked rushed.", "Called my grandma just to chat.", "Helped a friend move a couch on my day off.", "Left a good review for the small café down the street.", "Picked up groceries for my parents.", "Covered a coworker's shift so they could see their kid's game.", "Checked in on a friend who has been quiet lately.", "Donated the coats I don't wear anymore.", "Bought lunch for the person behind me.", "Listened to my partner vent without trying to fix anything.", "Gave a colleague the credit for an idea we worked on together.", "Held the elevator for someone carrying boxes.", "Shared what I've learned with a newer teammate.", "Texted my mom a photo from our walk.", "Thanked the bus driver on the way off."];
    var HARD = {
      afraid: ["Worried the presentation tomorrow won't land.", "Nervous about money after the car repair.", "Afraid I'm not growing fast enough at work.", "Anxious about a conversation I need to have with my landlord.", "Scared I'll let my team down this quarter."],
      judging: ["Decided the new hire wouldn't last before I'd even talked to them.", "Rolled my eyes at a neighbour's car without knowing their story.", "Wrote off a book after one chapter.", "Thought less of someone for how they dress."],
      dishonest: ["Said I was fine when I wasn't.", "Told my manager the report was nearly done when I hadn't started.", "Said yes to plans I didn't want to go to.", "Left out the part where I forgot."],
      selfish: ["Took the last of the leftovers without asking.", "Scrolled my phone while a friend was talking to me.", "Didn't offer to help clean up after dinner.", "Made the whole evening about my day.", "Skipped a call with a friend because I didn't feel like it."],
      resentful: ["Still holding onto what was said at the family dinner.", "Resentful that I always end up planning everything.", "Bitter that someone else got the credit for my work.", "Still annoyed my friend never paid me back."]
    };
    var HARD_ORDER = ['afraid', 'judging', 'selfish', 'dishonest', 'resentful', 'afraid', 'judging', 'selfish', 'resentful', 'dishonest'];
    // [gratitude, thinking of others, hard ones] per day, oldest first. Good wins most days, but not every day.
    var PLAN = [[3, 1, 2], [4, 0, 1], [2, 1, 3], [5, 2, 1], [4, 1, 2], [6, 1, 1], [3, 0, 2], [5, 2, 1], [9, 1, 1], [4, 1, 2], [5, 2, 0], [6, 1, 1], [4, 2, 1], [3, 1, 1]];
    var seed = 20261126;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var now = new Date(), db = { v: 1, moments: [], mind: [], reflections: [], reviews: [], sits: makeSits(), importedV1: true, demo: true };
    var gi = 0, oi = 0, hi = 0, hk = { afraid: 0, judging: 0, dishonest: 0, selfish: 0, resentful: 0 };
    function times(dayStart, n, isToday) {
      var out = [], i;
      if (isToday) {
        // Today: spread back from now, never before 6 a.m. or in the future.
        var t = now.getTime() - (20 + rnd() * 40) * 60000;
        for (i = 0; i < n && t > dayStart + 6 * 3600000; i++) { out.push(t); t -= (55 + rnd() * 80) * 60000; }
        return out;
      }
      for (i = 0; i < n; i++) { out.push(dayStart + (7 * 60 + 5 + rnd() * (15 * 60 + 30)) * 60000 + Math.floor(rnd() * 60000)); }
      return out.sort(function (a, b) { return a - b; });
    }
    for (var d = 0; d < PLAN.length; d++) {
      var back = PLAN.length - 1 - d, isToday = back === 0;
      var dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back).getTime();
      var p = PLAN[d], total = p[0] + p[1] + p[2], ts = times(dayStart, total, isToday), kinds = [], j;
      for (j = 0; j < p[0]; j++) { kinds.push('g'); }
      for (j = 0; j < p[1]; j++) { kinds.push('others'); }
      for (j = 0; j < p[2]; j++) { kinds.push(HARD_ORDER[hi++ % HARD_ORDER.length]); }
      for (j = kinds.length - 1; j > 0; j--) { var r = Math.floor(rnd() * (j + 1)), tmp = kinds[j]; kinds[j] = kinds[r]; kinds[r] = tmp; }
      for (j = 0; j < ts.length; j++) {
        var at = new Date(ts[j]).toISOString(), k = kinds[j];
        if (k === 'g') { db.moments.push({ id: uid(), text: G[gi++ % G.length], at: at, updated_at: at, source: rnd() < 0.35 ? 'voice' : 'typed', synced: true }); }
        else if (k === 'others') { db.mind.push({ id: uid(), kind: 'others', text: OTHERS[oi++ % OTHERS.length], at: at, updated_at: at, synced: true }); }
        else { db.mind.push({ id: uid(), kind: k, text: HARD[k][hk[k]++ % HARD[k].length], at: at, updated_at: at, synced: true }); }
      }
    }
    db.moments.sort(function (a, b) { return ms(b.at) - ms(a.at); });
    db.mind.sort(function (a, b) { return ms(b.at) - ms(a.at); });
    return db;
  }

  /* ---------- reminders: a morning and an evening check-in, and up to three journal reminders ---------- */
  // The phone signs up for Web Push; Supabase keeps the settings (reminder_settings.slots) and a minute job sends them (supabase/functions/push).
  // Five slots, each with its own time and switch: the two check-ins ask one of Write's questions, the journal ones nudge you to write.
  var VAPID_PUBLIC = 'BLOeMXcLEJgEHxwCx_u-5PRLmJaXBSTZh6cdIhcrkej6BoH4Bh6khjAmDuecV50FqZrPGSRSbCaGsAKlTgYSiFs';
  var SLOT_IDS = ['morning', 'evening', 'journal-1', 'journal-2', 'journal-3'];
  var JOURNAL_IDS = SLOT_IDS.slice(2);
  var SLOT_DEFAULT = { morning: '07:30', evening: '21:00', 'journal-1': '10:00', 'journal-2': '13:00', 'journal-3': '16:00' };
  var CHECKIN_INFO = { morning: { name: 'Morning check-in', ask: 'What are you worried about right now?' }, evening: { name: 'Evening check-in', ask: 'Did anyone upset you so far today?' } };
  var REM_KEY = 'still2-reminders';
  var REM = { row: null, user: null, busy: '', saving: 0, msg: '', fresh: '' };
  var remPainted = '', remChain = Promise.resolve();
  try { var remCache = JSON.parse(localStorage.getItem(REM_KEY) || 'null'); if (remCache && remCache.user) { REM.user = remCache.user; REM.row = remCache.row || null; } } catch (e) {}
  var BLOCKED_HELP = 'Notifications are blocked for Still. To fix it, long-press the Still icon, tap App info, then Notifications, and turn them on.';
  function pushOK() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function perm() { try { return window.Notification ? Notification.permission : 'unsupported'; } catch (e) { return 'unsupported'; } }
  function phoneOK() { return pushOK() && perm() === 'granted'; }
  function myTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } }
  function hm(t) { return String(t || '').slice(0, 5); }
  function toMin(t) { var p = hm(t).split(':'); return (+p[0]) * 60 + (+p[1]); }
  function myRow() { return SYNC.user && REM.user === SYNC.user.id ? REM.row : null; }
  function slotName(id) { return CHECKIN_INFO[id] ? CHECKIN_INFO[id].name : 'A nudge to write'; }
  // A row's five slots, with defaults filled in. A row saved by an older copy of the app (times, no slots) becomes journal reminders.
  function slotsOf(row) {
    var by = {};
    if (row && Array.isArray(row.slots)) { row.slots.forEach(function (s) { if (s && SLOT_DEFAULT[s.id]) { by[s.id] = s; } }); }
    else if (row && row.times && row.times.length) { row.times.map(hm).slice(0, 3).forEach(function (t, i) { by[JOURNAL_IDS[i]] = { at: t, on: !!row.enabled }; }); }
    return SLOT_IDS.map(function (id) {
      var s = by[id], at = s && /^\d\d:\d\d$/.test(hm(s.at)) ? hm(s.at) : SLOT_DEFAULT[id];
      return { id: id, at: at, on: !!(s && s.on) };
    });
  }
  function curSlots() { return slotsOf(myRow()); }
  function anyOn(slots) { return slots.some(function (s) { return s.on; }); }
  // On for this phone: something is switched on and this phone may show notifications.
  function remOn() { return !!(myRow() && anyOn(curSlots()) && phoneOK()); }
  function remTimeLabel(t) { var d = new Date(2000, 0, 1, Math.floor(toMin(t) / 60), toMin(t) % 60); try { return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return hm(t); } }
  // The words at the top of Reminders: "Next one at 9:00." and "The evening check-in, tonight." Which one it is: the
  // switched-on slot at that clock time (a check-in wins a tie with a journal reminder, as in claim_due_reminders()).
  function nextOf(row) {
    var d = row && row.next_at ? new Date(row.next_at) : null;
    if (!d || isNaN(d.getTime())) { return null; }
    var t = pad(d.getHours()) + ':' + pad(d.getMinutes()), hit = slotsOf(row).filter(function (s) { return s.on && s.at === t; })[0];
    var diff = Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
    var when = diff === 0 ? (d.getHours() >= 17 ? 'tonight' : 'today') : diff === 1 ? 'tomorrow' : 'on ' + WEEKDAYS[d.getDay()];
    return ['Next one at ' + timeLabel(d).replace(/\s*[AP]\.?M\.?$/i, '') + '.', capital(hit && CHECKIN_INFO[hit.id] ? 'the ' + CHECKIN_INFO[hit.id].name.toLowerCase() : 'a nudge to write') + ', ' + when + '.'];
  }
  // the short form for the Settings row: "Next at 9:00 PM"
  function nextShort(row) {
    var d = new Date(row.next_at); if (isNaN(d.getTime())) { return 'On'; }
    var diff = Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
    return 'Next ' + (diff === 0 ? '' : diff === 1 ? 'tomorrow ' : WEEKDAYS[d.getDay()] + ' ') + 'at ' + timeLabel(d);
  }
  function keepRem() { try { localStorage.setItem(REM_KEY, JSON.stringify({ user: REM.user, row: REM.row })); } catch (e) {} }
  function b64u(str) {
    var b = String(str).replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) { b += '='; }
    var raw = atob(b), out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) { out[i] = raw.charCodeAt(i); }
    return out;
  }
  function sameKey(sub) {
    try {
      var k = sub.options && sub.options.applicationServerKey; if (!k) { return false; }
      var a = new Uint8Array(k), b = b64u(VAPID_PUBLIC); if (a.length !== b.length) { return false; }
      for (var i = 0; i < a.length; i++) { if (a[i] !== b[i]) { return false; } }
      return true;
    } catch (e) { return false; }
  }
  function swReady() {
    return Promise.race([navigator.serviceWorker.ready, new Promise(function (_, reject) { setTimeout(function () { reject(new Error('Still is still starting up. Try again in a moment.')); }, 8000); })]);
  }
  // Sign this phone up for notifications (or reuse its sign-up) and tell Supabase where to send them.
  function savePushSub() {
    return swReady().then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        if (sub && sameKey(sub)) { return sub; }
        return (sub ? sub.unsubscribe().catch(function () {}) : Promise.resolve()).then(function () {
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUBLIC) });
        });
      });
    }).then(function (sub) {
      var j = sub.toJSON();
      return sb.rpc('save_push_subscription', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_user_agent: navigator.userAgent }).then(function (res) {
        if (res.error) { throw res.error; }
        return sub;
      });
    });
  }
  function dropPushSub() {
    if (!pushOK() || !sb || !SYNC.user) { return Promise.resolve(); }
    return swReady().then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) {
      if (!sub) { return; }
      return sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint).then(function () { return sub.unsubscribe(); });
    }).catch(function () {});
  }
  var REM_COLS = 'enabled,times,tz,next_at,slots';
  function loadRem() {
    if (!sb || !SYNC.user) { return Promise.resolve(null); }
    var id = SYNC.user.id;
    return sb.from('reminder_settings').select(REM_COLS).maybeSingle().then(function (res) {
      if (res.error) { throw res.error; }
      if (!SYNC.user || SYNC.user.id !== id) { return null; }
      REM.user = id; REM.row = res.data || null; keepRem(); paintRem();
      return REM.row;
    });
  }
  // Saves all five slots and the phone's time zone each time; the database works out the next reminder (and which one it is).
  function saveRem(slots) {
    var id = SYNC.user.id;
    var row = { user_id: id, tz: myTz(), slots: (slots || curSlots()).map(function (s) { return { id: s.id, at: hm(s.at), on: !!s.on }; }) };
    var run = function () {
      return sb.from('reminder_settings').upsert(row, { onConflict: 'user_id' }).select(REM_COLS).single().then(function (res) {
        if (res.error) { throw res.error; }
        if (SYNC.user && SYNC.user.id === id) { REM.user = id; REM.row = res.data; keepRem(); }
        return res.data;
      });
    };
    var p = remChain.then(run, run);
    remChain = p.catch(function () {});
    return p;
  }
  // Shows the change straight away, saves it, and puts things back if the save fails.
  function setSlots(next) {
    var prevRow = REM.row, prevUser = REM.user;
    REM.user = SYNC.user.id;
    REM.row = Object.assign({ enabled: false, times: [], tz: myTz() }, myRow() || {}, { slots: next, next_at: null });
    REM.msg = ''; REM.saving++; paintRem();
    return saveRem(next).then(function (row) { REM.saving--; paintRem(); return row; }, function (err) {
      REM.saving--; REM.row = prevRow; REM.user = prevUser; remPainted = ''; REM.msg = errText(err); paintRem();
      throw err;
    });
  }
  // Journal reminders stay in time order, earliest first; each keeps its own switch.
  function sortJournal(slots) {
    var j = slots.slice(2).sort(function (a, b) { return toMin(a.at) - toMin(b.at); });
    return slots.slice(0, 2).concat(j.map(function (s, i) { return Object.assign({}, s, { id: JOURNAL_IDS[i] }); }));
  }
  // The Reminders row in Settings says whether they are on and when the next one comes.
  function paintBell() {
    var row = myRow(), on = remOn(), sub = $('s-remind-sub');
    $('s-remind').classList.toggle('on', on);
    sub.textContent = !SYNC.user ? 'Sign in to set up' : on ? (row && row.next_at ? nextShort(row) : 'On') : 'Off';
  }
  function slotHtml(s, signed) {
    var info = CHECKIN_INFO[s.id], shown = s.on && phoneOK(), label = remTimeLabel(s.at), name = slotName(s.id);
    return '<div class="rem-slot' + (shown ? '' : ' off') + (REM.fresh === s.id ? ' fresh' : '') + '" role="listitem" data-slot="' + s.id + '">' +
      '<span class="rem-when"><span class="rem-label" aria-hidden="true">' + esc(label) + '</span><span class="rem-name" aria-hidden="true">' + (info ? esc(info.name) : 'A nudge to write') + '</span>' + (info ? '<span class="rem-ask" aria-hidden="true">' + esc(info.ask) + '</span>' : '') +
        '<input type="time" value="' + esc(s.at) + '" data-slot="' + s.id + '"' + (signed ? '' : ' disabled') + ' aria-label="' + esc(name + ' time, ' + label + '. Tap to change it.') + '"></span>' +
      '<button type="button" class="rem-sw' + (REM.busy === s.id ? ' busy' : '') + '" role="switch" data-sw="' + s.id + '" aria-checked="' + (shown ? 'true' : 'false') + '" aria-label="' + esc(name + ' at ' + label) + '"' + (sb ? '' : ' disabled') + '><span class="switch" aria-hidden="true"><span class="switch-thumb"></span></span></button></div>';
  }
  function paintSlots(slots, signed) {
    var key = JSON.stringify([slots, signed, phoneOK(), REM.busy, REM.fresh]);
    if (key === remPainted) { return; }
    remPainted = key;
    // one list, in the order of the day. A switch that only changed state is updated in place, so its star slides across.
    var list = $('r-list'), sorted = slots.slice().sort(function (a, b) { return toMin(a.at) - toMin(b.at); });
    var same = list.children.length === sorted.length && sorted.every(function (s, i) { return list.children[i].getAttribute('data-slot') === s.id && list.children[i].querySelector('input').value === s.at; }) && !REM.fresh && list.getAttribute('data-signed') === String(signed);
    if (same) {
      sorted.forEach(function (s, i) {
        var row = list.children[i], on = s.on && phoneOK(), sw = row.querySelector('.rem-sw');
        row.classList.toggle('off', !on); sw.setAttribute('aria-checked', String(on)); sw.classList.toggle('busy', REM.busy === s.id);
      });
    } else { list.innerHTML = sorted.map(function (s) { return slotHtml(s, signed); }).join(''); list.setAttribute('data-signed', String(signed)); }
    REM.fresh = '';
  }
  function paintRem() {
    paintBell();
    var signed = !!(sb && SYNC.user), p = perm(), row = myRow(), on = remOn();
    var slots = signed ? curSlots() : slotsOf(null);
    var next = on ? nextOf(row) : null, say, sub;
    if (!sb) { say = 'Not right now.'; sub = 'Reminders aren’t available at the moment.'; }
    else if (!signed) { say = 'Sign in first.'; sub = 'Reminders come from Still’s server, so it needs to know which phone is yours.'; }
    else if (!pushOK()) { say = 'Open Still from your home screen.'; sub = 'This browser can’t show notifications.'; }
    else if (p === 'denied') { say = 'Notifications are blocked.'; sub = 'Still can’t reach this phone until you allow them.'; }
    else if (next) { say = next[0]; sub = next[1]; }
    else if (on) { say = $('r-say').textContent || 'On.'; sub = REM.busy || REM.saving ? 'Saving…' : ''; }
    else { say = 'All quiet.'; sub = 'Tap a time to change it, and its star to turn it on.'; }
    $('r-say').textContent = say; $('r-say').classList.toggle('long', say.length > 24);
    $('r-sub').textContent = sub;
    $('r-signin').hidden = signed || !sb;
    $('r-list').classList.toggle('locked', !signed);
    $('r-test').style.visibility = on ? '' : 'hidden';
    paintSlots(slots, signed);
    $('r-msg').textContent = REM.msg || (signed && p === 'denied' ? BLOCKED_HELP : '');
  }
  function toggleSlot(id) {
    if (REM.busy || !sb) { return; }
    if (!SYNC.user) { REM.msg = 'Sign in first, then turn reminders on.'; paintRem(); return; }
    var slots = curSlots(), s = slots.filter(function (x) { return x.id === id; })[0];
    if (!s) { return; }
    var name = slotName(id);
    if (s.on && phoneOK()) {
      s.on = false;
      setSlots(slots).then(function () { toast(CHECKIN_INFO[id] ? name + ' is off.' : 'The ' + remTimeLabel(s.at) + ' nudge is off.'); }).catch(function () {});
      return;
    }
    if (!pushOK()) { REM.msg = "This browser can't show notifications. Open Still from your home screen in Chrome."; paintRem(); return; }
    if (perm() === 'denied') { REM.msg = BLOCKED_HELP; paintRem(); return; }
    REM.busy = id; REM.msg = ''; paintRem();
    var ask = perm() === 'granted' ? Promise.resolve('granted') : Promise.resolve(Notification.requestPermission());
    ask.then(function (answer) {
      if (answer !== 'granted') { var e = new Error(answer); e.still = answer; throw e; }
      return savePushSub();
    }).then(function () {
      var now = curSlots(), at = '';
      now.forEach(function (x) { if (x.id === id) { x.on = true; at = x.at; } });
      REM.busy = '';
      return setSlots(now).then(function () { toast((CHECKIN_INFO[id] ? name : 'The nudge') + stop(' is on, every day at ' + remTimeLabel(at))); });
    }).catch(function (err) {
      REM.busy = ''; remPainted = '';
      REM.msg = err && err.still === 'denied' ? BLOCKED_HELP : err && err.still ? 'Still needs your permission to send notifications. Tap the switch again and choose Allow.' : errText(err);
      paintRem();
    });
  }
  function setSlotTime(id, at) {
    var slots = curSlots();
    slots.forEach(function (s) { if (s.id === id) { s.at = hm(at); s.moved = true; } });
    slots = sortJournal(slots);
    var mark = slots.filter(function (s) { return s.moved; })[0];
    REM.fresh = mark && mark.id !== id ? mark.id : '';
    slots.forEach(function (s) { delete s.moved; });
    setSlots(slots).catch(function () {});
  }
  function remUserChanged() {
    remPainted = ''; REM.msg = '';
    if (!SYNC.user) { paintRem(); return; }
    if (REM.user && REM.user !== SYNC.user.id) { REM.row = null; REM.user = null; keepRem(); }
    paintRem();
    loadRem().then(function (row) {
      // Each time the app opens signed in: keep this phone's sign-up fresh and follow the phone's time zone.
      if (row && anyOn(slotsOf(row)) && phoneOK()) {
        savePushSub().catch(function () {});
        if (row.tz !== myTz()) { saveRem(slotsOf(row)).then(paintRem).catch(function () {}); }
      }
    }).catch(function () { paintRem(); });
  }
  $('s-remind').addEventListener('click', function () {
    REM.msg = ''; remPainted = '';
    paintRem();
    openSheet('sheet-remind');
    if (SYNC.user) { loadRem().catch(function () {}); }
  });
  $('r-signin').addEventListener('click', function () {
    closeSheet('sheet-remind');
    setTimeout(function () { paintAccount(); openSheet('sheet-account', 'a-email'); }, 360);
  });
  ['r-list'].forEach(function (listId) {
    $(listId).addEventListener('click', function (e) {
      var sw = e.target.closest('[data-sw]');
      if (sw) { toggleSlot(sw.getAttribute('data-sw')); return; }
      var inp = e.target.closest('input[type="time"]');
      if (inp && !inp.disabled && inp.showPicker) { try { inp.showPicker(); } catch (err) {} }
    });
    $(listId).addEventListener('change', function (e) {
      var inp = e.target.closest('input[type="time"]');
      if (!inp || !SYNC.user) { return; }
      if (!/^\d\d:\d\d/.test(inp.value)) { remPainted = ''; paintRem(); return; }
      var id = inp.getAttribute('data-slot'), was = (curSlots().filter(function (s) { return s.id === id; })[0] || {}).at;
      if (hm(inp.value) === was) { return; }
      setSlotTime(id, inp.value);
    });
  });
  $('r-test').addEventListener('click', function () {
    if (!SYNC.user) { return; }
    $('r-test').disabled = true; REM.msg = 'Sending…'; paintRem();
    savePushSub().then(function () { return sb.functions.invoke('push', { body: { mode: 'test' } }); }).then(function (res) {
      if (res.error) { throw res.error; }
      var d = res.data || {};
      REM.msg = d.sent ? 'Sent. It should arrive in a few seconds.' : d.phones ? "It didn't go through. Turn a reminder off and on again, then try again." : 'This phone is not signed up yet. Turn a reminder off and on again.';
    }).catch(function (err) { REM.msg = errText(err); }).then(function () { $('r-test').disabled = false; paintRem(); });
  });
  paintBell();

  /* ---------- layers: the phone's back gesture ---------- */
  // Every layer is one step in the browser's history, so back undoes it: sheets, the voice blob, a meditation, the eclipse.
  // Write is home. The back map:
  //   any other screen -> the open eclipse -> Write -> leaves the app (like any Android app's home screen)
  //   unsaved words on Write -> "Leave Still?" first (writeGuard); a second back leaves, Stay keeps you in
  // Tapping the eclipse still returns to the screen you were on; only back follows the map.
  // Under a screen sit two steps, [eclipseStep, pageStep], both added by the tap that took you there, so back never needs a
  // new step: Chrome skips history steps added without a tap, and a step added while going back lands too late anyway.
  var layers = [];
  var ignorePop = 0;
  function pushLayer(close) { layers.push(close); try { history.pushState({ still: layers.length }, ''); } catch (e) {} }
  function popLayer() { if (!layers.length) { return; } layers.pop(); ignorePop++; try { history.back(); } catch (e) { ignorePop--; } }
  function popLayers(n) { if (n <= 0) { return; } layers.length -= n; ignorePop++; try { history.go(-n); } catch (e) { ignorePop--; } }
  function hasWords() { return !!String($('w-text').value || '').trim(); }
  var exitOpen = false;
  function writeGuard() {
    exitOpen = true;
    $('sheet-exit').classList.add('open'); $('sheet-exit').setAttribute('aria-hidden', 'false');
    setTimeout(function () { try { $('x-stay').focus({ preventScroll: true }); } catch (e) {} }, 60);
  }
  function stayIn() {
    if (!exitOpen) { return; }
    exitOpen = false;
    $('sheet-exit').classList.remove('open'); $('sheet-exit').setAttribute('aria-hidden', 'true');
    if (hasWords() && !layers.length) { pushLayer(writeGuard); }
  }
  function pageStep() { openNav(true); }          // back on a screen: the eclipse opens (its own step is already underneath)
  function eclipseStep() { shutNav(); show('write'); }  // back on that eclipse: home to Write
  // The steps a screen should have under it
  function canonical(target) {
    var k = [];
    if (hasWords()) { k.push(writeGuard); }
    if (target !== 'write') { k.push(eclipseStep, pageStep); }
    return k;
  }
  // Make the steps match a screen: swap them in place, trim extras, or (only inside a tap) add the missing ones.
  // Only call it when no sheet, voice blob or meditation is open.
  function settle(target) {
    var k = canonical(target), n = layers.length, m = k.length, i;
    for (i = 0; i < Math.min(n, m); i++) { layers[i] = k[i]; }
    if (n > m) { popLayers(n - m); } else { for (i = n; i < m; i++) { pushLayer(k[i]); } }
  }
  // Typing on Write adds the "unsaved words" guard; saving or clearing takes it away
  function syncWriteGuard() {
    if (current !== 'write' || navOpen || exitOpen) { return; }
    var words = hasWords();
    if (words && !layers.length) { pushLayer(writeGuard); }
    else if (!words && layers.length === 1 && layers[0] === writeGuard) { popLayer(); }
  }
  // A restored draft needs its guard, but Chrome only keeps steps added after a tap, so it waits for the first one
  function firstTouch() { syncWriteGuard(); document.removeEventListener('click', firstTouch, true); document.removeEventListener('keydown', firstTouch, true); }
  document.addEventListener('click', firstTouch, true);
  document.addEventListener('keydown', firstTouch, true);
  $('x-stay').addEventListener('click', stayIn);
  $('sheet-exit').querySelector('.scrim').addEventListener('click', stayIn);
  window.addEventListener('popstate', function () {
    if (ignorePop) { ignorePop--; return; }
    var close = layers.pop();
    if (close) { close(true); }
  });

  function openSheet(id, focusId) {
    var s = $(id);
    s.classList.add('open'); s.setAttribute('aria-hidden', 'false');
    clearTimeout(toastTimer); $('toast').classList.remove('show'); $('toast').classList.remove('actionable'); toastAct = null;
    pushLayer(function () { closeSheet(id, true); });
    if (focusId) { setTimeout(function () { try { $(focusId).focus({ preventScroll: true }); } catch (e) {} }, 380); }
  }
  function closeSheet(id, fromBack) {
    var s = $(id);
    if (!s.classList.contains('open')) { return; }
    s.classList.remove('open'); s.setAttribute('aria-hidden', 'true');
    try { if (document.activeElement && document.activeElement.blur) { document.activeElement.blur(); } } catch (e) {}
    if (!fromBack) { popLayer(); }
    if (id === 'sheet-plus') { plusClosed(); }
    if (id === 'sheet-edit') { keepEdit(); Array.prototype.forEach.call(document.querySelectorAll('.edit-src'), function (el) { el.classList.remove('edit-src'); }); }
  }
  Array.prototype.forEach.call(document.querySelectorAll('.sheet [data-close]'), function (el) {
    el.addEventListener('click', function () { closeSheet(el.closest('.sheet').id); });
  });

  /* ---------- motion (version 20) ---------- */
  // Transitions run with the Web Animations API on transform and opacity only, so the phone's graphics chip
  // moves them. Each one is skipped when the phone asks for reduced motion.
  var EASE = 'cubic-bezier(.2, 0, 0, 1)';
  function canMove(el) { return !reduceMotion && el && typeof el.animate === 'function'; }
  function move(el, frames, o) {
    if (!canMove(el)) { return null; }
    try { return el.animate(frames, Object.assign({ duration: 420, easing: EASE, fill: 'backwards' }, o || {})); } catch (e) { return null; }
  }
  // a block rises a little and fades in
  function rise(el, delay, dist) { return move(el, [{ opacity: 0, transform: 'translateY(' + (dist || 12) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 440, delay: delay || 0 }); }
  // a number counts up from zero, easing out (text only); fmt turns the number into the words shown
  function countUp(el, to, delay, dur, fmt) {
    if (!el || !canMove(el) || !(to > 0)) { return; }
    fmt = fmt || String;
    var t0 = performance.now() + (delay || 0);
    el.textContent = fmt(0);
    var step = function (t) {
      if (!el.isConnected) { return; }
      var k = Math.min(1, Math.max(0, (t - t0) / dur));
      el.textContent = fmt(k >= 1 ? to : Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) { requestAnimationFrame(step); }
    };
    requestAnimationFrame(step);
  }

  /* ---------- the look (version 30) ---------- */
  // One star for the whole app: a round core with short rays (the CSS copy is --star). R is its reach.
  var STAR_D = 'M0-12L.85-2.1 3.4-3.4 2.1-.85 12 0 2.1.85 3.4 3.4.85 2.1 0 12-.85 2.1-3.4 3.4-2.1.85-12 0-2.1-.85-3.4-3.4-.85-2.1Z';
  function starSvg(x, y, R, fill) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + (R / 12).toFixed(3) + ')" fill="' + fill + '"><path d="' + STAR_D + '"/><circle r="2.9"/></g>'; }
  // with its halo, as one group that can pop in on its own
  // (version 32: the halo is a soft glow that fades to nothing, #halo in index.html; it used to be a flat disc)
  function starGroup(x, y, R, core, cls) { return '<g class="' + (cls || 'sg') + '"><circle cx="' + x + '" cy="' + y + '" r="' + (R * 1.5).toFixed(1) + '" fill="url(#halo)"/>' + starSvg(x, y, R, core) + '</g>'; }
  function popIn(el, at, peak) { return move(el, [{ opacity: 0, transform: 'scale(0) rotate(-50deg)' }, { opacity: 1, transform: 'scale(' + (peak || 1.5) + ') rotate(0deg)', offset: 0.45 }, { opacity: 1, transform: 'none' }], { duration: 620, delay: at || 0 }); }

  // One moon for the whole app: a picture of the full moon with its dark side drawn over it. q is how much is lit.
  // side 'r': the dark is on the right, so it is lit from the left (every still moon); 'l' only while it waxes.
  function moonDark(q, side) {
    if (q >= 0.999) { return 'M0 0'; }
    var c = 54, R = 52, a = side === 'l' ? 0 : 1, rx = (Math.abs(1 - 2 * q) * R).toFixed(2);
    if (q <= 0.001) { return 'M54 2A52 52 0 1 1 53.9 2Z'; }
    return 'M' + c + ' ' + (c - R) + 'A' + R + ' ' + R + ' 0 0 ' + a + ' ' + c + ' ' + (c + R) + 'A' + rx + ' ' + R + ' 0 0 ' + (q > 0.5 ? 1 - a : a) + ' ' + c + ' ' + (c - R) + 'Z';
  }
  function moonGlow(q) { return q <= 0.001 ? '0' : (0.25 + 0.75 * q).toFixed(3); }
  function moonHtml(q, size, cls) {
    return '<span class="moonx' + (size >= 60 ? ' big' : '') + (cls ? ' ' + cls : '') + '" style="--s:' + size + 'px;--mg:' + (size >= 60 ? moonGlow(q) : 0) + '" aria-hidden="true"><span class="mx-clip"><img src="moon.webp?v=' + VERSION + '" alt="" draggable="false"><svg viewBox="0 0 108 108" focusable="false"><path d="' + moonDark(q, 'r') + '" fill="url(#mx-dark)" fill-opacity=".93"/></svg></span></span>';
  }
  function share01(f, p) { return f + p ? f / (f + p) : 0; }

  // The night sky: a still field drawn once, then a few dozen stars that twinkle at their own pace (opacity and transform
  // only). Real star colours: mostly warm white, some blue-white, a few amber.
  var SKY = ['#F6EBCF', '#F6EBCF', '#F6EBCF', '#FFF8E8', '#CBD9FF', '#DCE5FF', '#FFCF96'];
  function sprinkle(el, still, alive, rays, seed) {
    var s = seed, rnd = function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }, i, d;
    var tone = function () { return SKY[Math.floor(rnd() * SKY.length)]; };
    var html = '<span class="haze" style="border-radius:0;opacity:1;background-color:transparent"></span><svg aria-hidden="true" focusable="false">';
    for (i = 0; i < still; i++) { html += '<circle cx="' + (rnd() * 100).toFixed(2) + '%" cy="' + (rnd() * 100).toFixed(2) + '%" r="' + (0.4 + rnd() * 0.55).toFixed(2) + '" fill="' + tone() + '" opacity="' + (0.12 + rnd() * 0.26).toFixed(2) + '"/>'; }
    html += '</svg>';
    for (i = 0; i < alive + rays; i++) {
      var ray = i >= alive;
      d = ray ? 8 + rnd() * 4 : 1.5 + rnd() * 0.9;
      // the few bright ones keep to the edges, out of the way of your words
      var px = rnd() * 100, py = rnd() * 100;
      if (ray) { var side = (i - alive) % 5; px = side === 0 ? 2 + rnd() * 3 : side === 1 ? 94 + rnd() * 3 : side === 2 ? 34 + rnd() * 16 : side === 3 ? 58 + rnd() * 14 : 58 + rnd() * 14; py = side < 2 ? 20 + rnd() * 52 : side === 3 ? 1.5 + rnd() * 2.5 : 88 + rnd() * 9; }
      html += '<span' + (ray ? ' class="ray"' : '') + ' style="--sc:' + tone() + ';left:' + px.toFixed(2) + '%;top:' + py.toFixed(2) + '%;width:' + d.toFixed(2) + 'px;height:' + d.toFixed(2) + 'px;animation:' + (ray ? 'twC' : rnd() < 0.55 ? 'twA' : 'twB') + ' ' + ((ray ? 5 : 2.6) + rnd() * 5).toFixed(1) + 's ease-in-out -' + (rnd() * 9).toFixed(1) + 's infinite"></span>';
    }
    el.innerHTML = html;
  }
  sprinkle($('stars'), 44, 17, 5, 20261207);
  sprinkle($('nav-stars'), 44, 17, 5, 20261214);

  // The star on a button's rim runs once round it when you press it, and when a screen opens
  function lapOnce(b) { if (!b || reduceMotion) { return; } b.classList.remove('lap'); void b.offsetWidth; b.classList.add('lap'); }
  document.addEventListener('pointerdown', function (e) { var b = e.target.closest && e.target.closest('.pill-btn'); if (b && !b.disabled) { lapOnce(b); } });
  document.addEventListener('animationend', function (e) { if (e.animationName === 'rimLap') { e.target.classList.remove('lap'); } });

  /* ---------- the star line with travelling light ---------- */
  function Timeline(scrollEl, tlEl, currentEl, onMore, onEarlier) {
    var self = this;
    this.scroll = scrollEl; this.tl = tlEl; this.current = currentEl; this.nodes = []; this.first = 0; this.last = 0; this.ticking = false;
    scrollEl.addEventListener('scroll', function () {
      if (self.ticking) { return; }
      self.ticking = true;
      requestAnimationFrame(function () {
        self.ticking = false; self.update();
        var e = tlEl.querySelector('[data-earlier]');
        if (e && e.offsetTop < scrollEl.scrollTop + scrollEl.clientHeight * 2.5) { onEarlier(); }
      });
    }, { passive: true });
    tlEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-more]');
      if (b) { onMore(b.getAttribute('data-more')); }
      if (e.target.closest('[data-earlier]')) { onEarlier(); }
    });
    if (window.ResizeObserver) { new ResizeObserver(function () { self.measure(); }).observe(tlEl); }
  }
  var SVGNS = 'http://www.w3.org/2000/svg';
  Timeline.prototype.render = function (html) {
    var gid = 'tlg-' + this.tl.id;
    this.tl.innerHTML = '<svg class="tl-svg" aria-hidden="true"><defs><linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="tl-stop-a"></stop><stop offset="1" class="tl-stop-b"></stop></linearGradient></defs><path class="tl-track-path"></path><path class="tl-lit-path" stroke="url(#' + gid + ')"></path></svg><span class="tl-head"></span>' + html;
    this.svg = this.tl.querySelector('.tl-svg'); this.grad = this.tl.querySelector('linearGradient');
    this.trackPath = this.tl.querySelector('.tl-track-path'); this.litPath = this.tl.querySelector('.tl-lit-path'); this.headEl = this.tl.querySelector('.tl-head');
    this.measure();
  };
  Timeline.prototype.measure = function () {
    var els = this.tl.querySelectorAll('[data-node]'), nodes = [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i], isDay = el.classList.contains('tl-day');
      var y = isDay ? el.offsetTop + el.querySelector('.tl-medal').offsetTop + 28 : el.offsetTop + 20;
      var x = isDay ? 36 : (parseFloat(el.style.getPropertyValue('--x')) || 36);
      nodes.push({ el: el, x: x, y: y, day: isDay, label: el.getAttribute('data-label'), lit: null, near: null });
    }
    this.nodes = nodes;
    // the line stops short of a day's number and starts again after it, so the number stands clear (version 30)
    var segs = [], upTo = [''], d = '';
    for (var j = 1; j < nodes.length; j++) {
      var a = nodes[j - 1], b = nodes[j], dx = b.x - a.x, dy = b.y - a.y, L = Math.max(1, Math.sqrt(dx * dx + dy * dy)), g0 = a.day ? 31 : 0, g1 = b.day ? 31 : 0;
      var s = { x0: a.x + dx * g0 / L, y0: a.y + dy * g0 / L, x1: b.x - dx * g1 / L, y1: b.y - dy * g1 / L, ok: L > g0 + g1 };
      segs.push(s);
      if (s.ok) { d += 'M' + s.x0.toFixed(1) + ' ' + s.y0.toFixed(1) + 'L' + s.x1.toFixed(1) + ' ' + s.y1.toFixed(1); }
      upTo.push(d);
    }
    this.segs = segs; this.upTo = upTo;
    if (this.svg) {
      this.svg.setAttribute('height', String(Math.max(1, this.tl.scrollHeight)));
      this.trackPath.setAttribute('d', d);
    }
    this.first = nodes.length ? nodes[0].y : 0; this.last = nodes.length ? nodes[nodes.length - 1].y : 0;
    this.start = this.first;
    for (var k = 0; k < nodes.length; k++) { if (!nodes[k].day) { this.start = nodes[k].y; break; } }
    this.update();
  };
  Timeline.prototype.update = function () {
    // The light starts on the first entry's star when the screen opens, then glides down to its resting place
    // (42% down the screen) over the first stretch of scrolling. A list too short to scroll is lit all the way.
    var top = this.scroll.scrollTop, H = this.scroll.clientHeight, nodes = this.nodes, label = '';
    var cruise = H * 0.42, start = Math.min(cruise, this.start || this.first);
    var ramp = Math.min(240, Math.max(0, this.scroll.scrollHeight - H) * 0.6), t = ramp < 1 ? 1 : Math.min(1, top / ramp);
    var litY = top + start + (cruise - start) * t * t * (3 - 2 * t);
    var litD = '', hx = 36, hy = this.first, shy = false;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i], lit = n.y <= litY + 0.5, near = !n.day && lit && litY - n.y < 70;
      if (lit !== n.lit) { n.el.classList.toggle('lit', lit); n.lit = lit; }
      if (near !== n.near) { n.el.classList.toggle('near', near); n.near = near; }
      if (n.day && (n.y <= top + 70 || !label)) { label = n.label; }
      if (lit) {
        var nx = nodes[i + 1];
        if (nx && nx.y > litY) {
          var f = (litY - n.y) / Math.max(1, nx.y - n.y);
          var sg = this.segs[i];
          hx = n.x + f * (nx.x - n.x); hy = litY; litD = this.upTo[i];
          if (sg.ok && hy > sg.y0) { litD += 'M' + sg.x0.toFixed(1) + ' ' + sg.y0.toFixed(1) + 'L' + (hy >= sg.y1 ? sg.x1.toFixed(1) + ' ' + sg.y1.toFixed(1) : hx.toFixed(1) + ' ' + hy.toFixed(1)); }
          shy = hy < sg.y0 || hy > sg.y1;
        } else if (!nx) { litD = this.upTo[i]; hx = n.x; hy = n.y; }
      }
    }
    if (this.litPath) {
      this.litPath.setAttribute('d', litD);
      this.grad.setAttribute('y1', String(this.first)); this.grad.setAttribute('y2', String(Math.max(this.first + 1, hy)));
    }
    if (this.headEl) {
      this.headEl.style.transform = 'translate(' + (hx - 5).toFixed(1) + 'px,' + (hy - 5).toFixed(1) + 'px)';
      this.headEl.style.opacity = nodes.length > 1 && litY > this.first && litY < this.last && !shy ? '1' : '0';
    }
    if (this.current && nodes.length) { this.current.textContent = label; }
  };
  // Opening the screen: a comet of light runs down the line; each star flashes as it passes and its entry rises in.
  // Only what is on screen takes part. The usual light (one lit star at the top) is in place underneath when it ends.
  Timeline.prototype.intro = function (delay) {
    if (!canMove(this.tl) || !this.svg) { return; }
    var top = this.scroll.scrollTop, bottom = top + this.scroll.clientHeight;
    var nodes = this.nodes.filter(function (n) { return n.y > top - 30 && n.y < bottom + 10; });
    if (!nodes.length) { return; }
    var y0 = nodes[0].y, span = Math.max(1, nodes[nodes.length - 1].y - y0), T = Math.min(900, 280 + span * 1.2);
    move(this.svg, [{ opacity: 0 }, { opacity: 1 }], { duration: 520, delay: delay, easing: 'ease' });
    if (nodes.length > 1) {
      var comet = document.createElement('span');
      comet.className = 'tl-comet';
      this.tl.appendChild(comet);
      var path = nodes.map(function (n) { return { transform: 'translate(' + (n.x - 6) + 'px,' + (n.y - 6) + 'px)', offset: (n.y - y0) / span }; });
      var run = move(comet, path, { duration: T, delay: delay, easing: 'linear', fill: 'both' });
      move(comet, [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], { duration: T, delay: delay, easing: 'linear', fill: 'both' });
      if (run) { run.onfinish = run.oncancel = function () { comet.remove(); }; } else { comet.remove(); }
      if (this.headEl) { move(this.headEl, [{ opacity: 0 }, { opacity: 0 }], { duration: delay + T, fill: 'none' }); }
    }
    nodes.forEach(function (n) {
      var at = delay + (n.y - y0) / span * T;
      rise(n.el, Math.max(0, at - 70), 8);
      var dot = n.el.querySelector(n.day ? '.tl-medal' : '.tl-dot');
      if (n.day) { move(dot, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, delay: at }); return; }
      move(dot, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(2.2)', opacity: 1, offset: 0.4 }, { transform: 'scale(1)', opacity: 1 }], { duration: 560, delay: at });
      move(dot, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.5)', offset: 0.35 }, { opacity: 0, transform: 'scale(2.4)' }], { duration: 760, delay: at, pseudoElement: '::after', fill: 'none' });
    });
  };
  // Stars sit left and right of the line in turn, so the line zigzags. The id keeps each star where it was.
  function zigX(j, id) {
    var h = 0, s = String(id || j);
    for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) >>> 0; }
    return 36 + (j % 2 === 0 ? 1 : -1) * (7 + h % 12);
  }

  function groupByDay(list) {
    var groups = [], map = {};
    list.slice().sort(function (a, b) { return ms(b.at) - ms(a.at); }).forEach(function (m) {
      var d = dayOf(new Date(m.at)), k = dayKey(d);
      if (!map[k]) { map[k] = { key: k, date: d, items: [] }; groups.push(map[k]); }
      map[k].items.push(m);
    });
    return groups;
  }
  var SHOW = 6;
  // Only the newest days are drawn; more come as you scroll near the end (version 31), so a year of entries opens as fast as a week
  var DAYS_STEP = 21, daysShown = { gratitude: DAYS_STEP, mind: DAYS_STEP };
  function earlier(id) { return function () { daysShown[id] += DAYS_STEP; RENDER[id](); }; }
  function reachDay(at) { var n = Math.round((todayStart() - dayOf(new Date(at))) / 86400000) + 2; if (daysShown[current]) { daysShown[current] = Math.max(daysShown[current], n); } }
  function earlierHtml(groups, id) { return groups.length > daysShown[id] ? '<button type="button" class="tl-more" data-earlier="1">Show earlier days</button>' : ''; }

  /* ---------- pages ---------- */
  var current = 'write';
  var dirty = {};
  function dirtyAll() { dirty = { write: 1, gratitude: 1, mind: 1, patterns: 1, review: 1, settings: 1, affirm: 1 }; }
  dirtyAll();

  // Gratitude, thinking of others and the five hard kinds, in the order the Write wheel shows them.
  // qs: the questions Write rotates through for each kind (Andrew's own list, "Still prompts to rewrite", in since version 32).
  // Check-in reminders ask the same questions by number: keep these lists in step with CHECKINS in
  // supabase/functions/push/index.ts (same kinds, same order).
  var KINDS = {
    gratitude: { label: 'Gratitude', short: 'gratitude', color: '#F6D58A', ask: 'Write it down, or tap the mic and say it',
      qs: ['What are you grateful for?', 'What made you smile today?', 'What small thing happens every day that you appreciate or enjoy?', 'What’s something that went in your favor today?', 'What’s a small joy you indulged in today?', 'What’s something about your health you’re grateful for?', 'What’s something about your friends or family you’re grateful for?', 'What’s something about your job you are grateful for?', 'What’s something you have now that you once wished for?', 'What’s something about where you live that you’re grateful for?'] },
    others: { label: 'Thinking of others', short: 'thinking of others', color: '#93D6B1', ask: 'Who did you think of and what did you do?',
      qs: ['Who did you think of today?', 'Did you do something kind for someone?', 'Who did you check in on today?', 'What did you do for a stranger today?', 'Who did you try to understand today?', 'Who did you try to comfort today?', 'Who did you try to empathize with today?', 'Who could use a message from you today?', 'Whose day did you make a little easier?', 'Who did you really listen to today?'] },
    resentful: { label: 'Resentment', short: 'resentment', color: '#E6AFE0', ask: 'What upset or frustrated you?',
      qs: ['Did anyone upset you so far today?', 'Did someone do an injustice to you or someone else?', 'Who are you replaying an argument with?', 'What felt unfair today?', 'Who cut you off in traffic today?', 'What small thing irritated you today?', 'What did you expect from someone that didn’t happen?', 'What did someone say that you can’t let go of?', 'Who are you keeping score with?', 'Who do you wish had treated you differently?'] },
    selfish: { label: 'Selfishness', short: 'selfishness', color: '#F3B680', ask: 'Where did you think only of yourself today?',
      qs: ['Where did you put yourself first today?', 'Did you try to get ahead at someone else’s expense?', 'Did you choose yourself and try to justify it today?', 'Who didn’t you make time for today?', 'Where did you want credit or attention?', 'Did you leave a mess or a job for someone else?', 'Where did you get impatient because things didn’t go your way?', 'Did you interrupt or talk over someone?', 'What did you keep to yourself that you could have shared?', 'Where did comfort win over doing the right thing?'] },
    afraid: { label: 'Fear', short: 'fear', color: '#A4C5FF', ask: 'Where did you have fear or feel afraid?',
      qs: ['What are you worried about right now?', 'Who are you worried about impressing?', 'What are you avoiding?', 'What feels uncertain right now?', 'What are you afraid someone thinks of you?', 'What “what if” keeps running through your head?', 'Where did you play it safe today?', 'What are you afraid of losing?', 'What conversation are you dreading?', 'Where did you stay quiet when you wanted to speak up?'] },
    dishonest: { label: 'Dishonesty', short: 'dishonesty', color: '#83D4DD', ask: 'Where were you dishonest or withholding the truth?',
      qs: ['Did you tell a white lie today?', 'Did you embellish something today?', 'Where did you pretend to be fine with someone?', 'Did you say yes when you meant no?', 'Did you agree with something just to keep the peace?', 'Did you give an excuse that wasn’t the real reason?', 'Did you promise something you don’t plan to do?', 'Where did you act more sure than you felt?', 'Did you take credit you didn’t fully earn?', 'Were you honest with yourself today?'] },
    judging: { label: 'Judgment', short: 'judgment', color: '#FFABA3', ask: 'Who or what, and what did you assume?',
      qs: ['Did you judge a person, place or idea?', 'Who did you make assumptions about?', 'Who or what did you write off early?', 'Where were you critical, not curious?', 'Who did you compare yourself to today?', 'What did you assume someone meant?', 'Who did you judge by how they looked?', 'Where did you think you knew better?', 'Who did you label instead of trying to understand?', 'Were you hard on yourself today?'] },
    // no longer offered; kept so anything older still shows and counts
    angry: { label: 'Anger', short: 'anger', color: '#D9A29A', ask: 'Where did it land, and on whom?', qs: ['What made you angry?'] },
    // the locked last stop on the wheel: your own categories come with Still Plus
    own: { label: 'Write your own', short: 'your own', color: '#C9BEF4', ask: 'Your own categories and questions come with Still Plus', qs: ['Track what matters to you'] }
  };
  var KIND_ORDER = ['others', 'resentful', 'selfish', 'afraid', 'dishonest', 'judging'];
  var MIND_KINDS = KIND_ORDER.concat(['angry']);
  var HARD = ['resentful', 'selfish', 'afraid', 'dishonest', 'judging', 'angry'];
  var COUNT_KINDS = ['gratitude'].concat(MIND_KINDS);
  var WRITE_ORDER = ['gratitude'].concat(KIND_ORDER, ['own']);
  // Which question each kind shows next. Each kind starts somewhere different every time the app opens,
  // and landing on a kind again moves it on to its next question.
  var QI = {};
  Object.keys(KINDS).forEach(function (k) { QI[k] = Math.floor(Math.random() * KINDS[k].qs.length); });
  function question(k) { var K = KINDS[k] || KINDS.gratitude; return K.qs[QI[k] % K.qs.length]; }
  function hexMix(a, b, k) {
    var pa = [1, 3, 5].map(function (i) { return parseInt(a.substr(i, 2), 16); }), pb = [1, 3, 5].map(function (i) { return parseInt(b.substr(i, 2), 16); });
    return '#' + pa.map(function (v, i) { return ('0' + Math.round(v + (pb[i] - v) * k).toString(16)).slice(-2); }).join('');
  }

  // Write (version 21: no date or clock at the top; the field is one line that grows, so you write right on the line)
  function renderWrite() { fitWrite(); paintToday(); }
  // The field is as tall as what is in it (or its placeholder, while empty), so the line sits right under the words.
  // A hidden twin measures it, so the real field's text and caret are never touched while you type.
  var wTwin = null;
  function fitWrite() {
    var ta = $('w-text');
    if (!wTwin) {
      wTwin = ta.cloneNode(false);
      wTwin.removeAttribute('id'); wTwin.removeAttribute('placeholder');
      wTwin.setAttribute('aria-hidden', 'true'); wTwin.tabIndex = -1; wTwin.readOnly = true;
      wTwin.className = 'w-twin';
      ta.parentNode.appendChild(wTwin);
    }
    if (!ta.offsetWidth) { return; }
    wTwin.style.width = ta.offsetWidth + 'px';
    wTwin.value = ta.value || ta.placeholder || ' ';
    var h = wTwin.scrollHeight + (wTwin.offsetHeight - wTwin.clientHeight);
    ta.style.height = h + 'px';
    ta.style.overflowY = h >= 190 ? 'auto' : 'hidden';
  }

  // Today's sky: the first three gratitudes are joined by a line, as in "Three for today." After that every new one is
  // its own star around them, with no line, so a day can hold as many as you write.
  var SKY3 = [[30, 56], [110, 26], [190, 50]];
  var SKYX = [[70, 10], [150, 72], [216, 16], [8, 20], [128, 60], [58, 80], [168, 6], [84, 54], [232, 74], [138, 2], [40, 28], [196, 88], [98, 86], [246, 44], [-14, 66], [112, -4]];
  // more places than anyone fills in a day (version 32; it used to stop at 19 stars): each new one is found where there is room,
  // always in the same order, so a star never moves
  (function () {
    var g = 3, r = function () { g = (g * 16807) % 2147483647; return g / 2147483647; }, all = SKY3.concat(SKYX), t = 0;
    while (SKYX.length < 117 && t++ < 9000) {
      var x = Math.round(-16 + r() * 252), y = Math.round(-14 + r() * 102), room = SKYX.length < 40 ? 13 : SKYX.length < 70 ? 10 : 8;
      if (all.every(function (p) { return Math.hypot(p[0] - x, p[1] - y) > room; })) { SKYX.push([x, y]); all.push([x, y]); }
    }
  })();
  function skySvg(n, w) {
    var html = '<svg class="sky3" viewBox="0 0 220 84" width="' + w + '" height="' + Math.round(w * 84 / 220) + '" overflow="visible" aria-hidden="true" focusable="false">', i;
    for (i = 0; i < 2; i++) { html += '<path class="sl" d="M' + SKY3[i].join(' ') + 'L' + SKY3[i + 1].join(' ') + '" stroke="' + (n > i + 1 ? '#F6D58A' : '#6F688A') + '" stroke-width="1.2" stroke-linecap="round" opacity="' + (n > i + 1 ? '.55' : '.4') + '"/>'; }
    for (i = 0; i < 3; i++) { html += i < n ? starGroup(SKY3[i][0], SKY3[i][1], i === 2 ? 17 : 14, i === 2 ? '#FFF8E6' : '#FFE9B3') : '<circle class="st-slot" cx="' + SKY3[i][0] + '" cy="' + SKY3[i][1] + '" r="4.4" fill="var(--bg)" stroke="#6F688A" stroke-width="1.3"/>'; }
    for (i = 3; i < Math.min(n, 3 + SKYX.length); i++) { html += starGroup(SKYX[i - 3][0], SKYX[i - 3][1], (n > 30 ? 4.4 : 6) + (i * 7) % 4, '#FFE9B3'); }
    return html + '</svg>';
  }
  function paintToday(fresh) {
    var n = gratitudesOn(todayKey()), b = $('w-today');
    b.innerHTML = skySvg(n, 104);
    b.setAttribute('aria-label', (n ? capital(words(n)) + (n === 1 ? ' gratitude' : ' gratitudes') : 'No gratitudes') + ' today. Open Gratitude.');
    if (fresh) { var g = b.querySelectorAll('.sg'); popIn(g[g.length - 1], 200, 2.2); }
  }
  $('w-today').addEventListener('click', function () { go('gratitude'); });

  // the kind wheel: swipe up or down; when it stops, the one in the middle locks in and Write takes its colour
  var voiceTone = '#F6D58A';
  var wKind = 'gratitude', kwEl = $('w-kinds'), kwTick = false, kwSettle = null, kwFirst = true;
  // "Write your own" is the Still Plus stop: once the wheel has settled on it and its colour has spread and its line
  // has slid in (version 21: Andrew wants it to land first), Still Plus opens; closing that sends the wheel back to
  // the kind you came from (plusReturn). Moving the wheel again before then cancels it.
  var PLUS_AFTER = 950;
  var plusReturn = null, kwBack = null, plusTimer = null;
  kwEl.innerHTML = '<div class="kw-row">' + WRITE_ORDER.map(function (k) {
    var mark = k === 'own' ? '<span class="kw-lock" aria-hidden="true">' + iconSvg('lock') + '</span>' : '<i></i>';
    return '<button type="button" class="kw-item' + (k === 'own' ? ' own' : '') + '" data-k="' + k + '" style="--c:' + KINDS[k].color + '" aria-pressed="false" tabindex="-1"' + (k === 'own' ? ' aria-label="Write your own. Comes with Still Plus."' : '') + '>' + mark + esc(KINDS[k].label) + '</button>';
  }).join('') + '</div>';
  var kwItems = kwEl.querySelectorAll('.kw-item');
  function kwCenter(el) { return el.offsetTop + el.offsetHeight / 2; }
  function paintKindWheel() {
    var mid = kwEl.scrollTop + kwEl.clientHeight / 2;
    for (var i = 0; i < kwItems.length; i++) {
      var dy = kwCenter(kwItems[i]) - mid, d = Math.min(110, Math.abs(dy));
      kwItems[i].style.opacity = (1 - d / 110 * 0.72).toFixed(3);
      kwItems[i].style.transform = 'perspective(320px) rotateX(' + (-Math.max(-110, Math.min(110, dy)) / 110 * 38).toFixed(1) + 'deg) scale(' + (1 - d / 110 * 0.16).toFixed(3) + ')';
    }
  }
  function nearestKind() {
    var mid = kwEl.scrollTop + kwEl.clientHeight / 2, best = 0, bd = 1e9;
    for (var i = 0; i < kwItems.length; i++) { var d = Math.abs(kwCenter(kwItems[i]) - mid); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  function scrollKindTo(i, smooth) {
    var top = kwCenter(kwItems[i]) - kwEl.clientHeight / 2;
    if (smooth && !reduceMotion && kwEl.scrollTo) { kwEl.scrollTo({ top: top, behavior: 'smooth' }); } else { kwEl.scrollTop = top; paintKindWheel(); lockKind(i, true); }
  }
  function lockKind(i, quiet) {
    var k = WRITE_ORDER[i], K = KINDS[k], changed = k !== wKind, from = wKind;
    for (var j = 0; j < kwItems.length; j++) {
      var on = j === i;
      kwItems[j].classList.toggle('on', on);
      kwItems[j].setAttribute('aria-pressed', String(on));
      kwItems[j].tabIndex = on ? 0 : -1;
    }
    wKind = k;
    var page = $('page-write');
    page.style.setProperty('--wk', K.color); voiceTone = K.color;
    if (changed && !quiet && k !== kwBack) { QI[k]++; }
    kwBack = null;
    if (k === 'own' && changed) { plusReturn = from; }
    if (k === 'own' && changed && !quiet) {
      clearTimeout(plusTimer);
      plusTimer = setTimeout(function () { if (wKind === 'own' && current === 'write' && !navOpen) { openPlus(); } }, reduceMotion ? 400 : PLUS_AFTER);
    }
    var label = k === 'gratitude' ? 'Save moment' : k === 'own' ? 'See Still Plus' : 'Save as ' + K.short;
    $('w-save').textContent = label; $('w-listen-save').textContent = label;
    $('w-text').placeholder = K.ask;
    fitWrite();
    $('w-text-label').textContent = k === 'gratitude' ? 'Your moment' : 'What happened';
    var ask = $('w-ask'), q = question(k);
    var paintQ = function () { ask.textContent = q; ask.classList.toggle('long', q.length > 28); ask.classList.toggle('longer', q.length > 48); };
    if (changed && !quiet && !reduceMotion) {
      // the old question lifts away, the new one slides up into its place, and the kind's colour spreads from the wheel
      ask.classList.add('out');
      setTimeout(function () { paintQ(); ask.classList.remove('out'); ask.classList.add('in'); void ask.offsetWidth; ask.classList.remove('in'); }, 150);
      spreadColour(K.color); // the picked kind's own ring runs its lap (app.css, kwLap); the Save button stays still
    } else { paintQ(); }
    if (changed && !quiet) { try { if (navigator.vibrate) { navigator.vibrate(10); } } catch (e) {} }
  }
  function spreadColour(c) {
    var w = $('w-wash'), page = $('page-write');
    if (!canMove(w) || current !== 'write') { return; }
    var kr = kwEl.getBoundingClientRect(), pr = page.getBoundingClientRect();
    w.style.top = (kr.top + kr.height / 2 - pr.top) + 'px';
    w.style.background = 'radial-gradient(circle, ' + c + '80 0%, ' + c + '38 40%, transparent 70%)';
    w.getAnimations().forEach(function (a) { a.cancel(); });
    move(w, [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(2.8)', offset: 0.32 }, { opacity: 0, transform: 'scale(8)' }], { duration: 1100, fill: 'none' });
  }
  kwEl.addEventListener('scroll', function () {
    if (!kwTick) { kwTick = true; requestAnimationFrame(function () { kwTick = false; paintKindWheel(); }); }
    for (var j = 0; j < kwItems.length; j++) { kwItems[j].classList.remove('on'); }
    clearTimeout(kwSettle); clearTimeout(plusTimer);
    kwSettle = setTimeout(function () { lockKind(nearestKind()); }, 120);
  }, { passive: true });
  kwEl.addEventListener('click', function (e) {
    var b = e.target.closest('.kw-item');
    if (!b) { return; }
    scrollKindTo(WRITE_ORDER.indexOf(b.getAttribute('data-k')), true);
    // with reduced motion the wheel jumps without settling, so open Still Plus here, after a beat on it
    if (b.getAttribute('data-k') === 'own' && (reduceMotion || !kwEl.scrollTo)) { clearTimeout(plusTimer); plusTimer = setTimeout(function () { if (wKind === 'own' && current === 'write') { openPlus(); } }, 400); }
  });
  // Show one kind's question on Write (a check-in reminder opens on the question it asked)
  function showQuestion(k, qi) {
    if (KIND_ORDER.indexOf(k) < 0 && k !== 'gratitude') { return; }
    if (hasWords() && k !== wKind) { setTimeout(function () { toast('Save these words first, then answer your check-in.'); }, 1500); return; }
    if (qi >= 0 && qi < KINDS[k].qs.length) { QI[k] = qi; }
    wKind = k;
    if (current === 'write') { scrollKindTo(WRITE_ORDER.indexOf(k), false); }
  }
  kwEl.addEventListener('keydown', function (e) {
    var step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) { return; }
    e.preventDefault();
    var i = Math.max(0, Math.min(WRITE_ORDER.length - 1, WRITE_ORDER.indexOf(wKind) + step));
    scrollKindTo(i, true);
    try { kwItems[i].focus({ preventScroll: true }); } catch (err) {}
  });
  function placeKindWheel() { if (current === 'write') { scrollKindTo(WRITE_ORDER.indexOf(wKind), false); } }
  window.addEventListener('resize', function () { placeKindWheel(); if (current === 'write') { fitWrite(); } });

  /* ---------- celebrations on Write (versions 21 and 25) ---------- */
  // Little moments after a gratitude is saved, one per save, the biggest that applies:
  //   gratitude milestone (10, 50, 100, 250, 500, 1,000, then every 500): a point of light races once round the eclipse,
  //     the sun bursts into a big twinkle and settles as a diamond ring, and the number counts up under it;
  //   streak milestone (7, 14, 30, 60, 100, 365 days, on the day's first gratitude): the week's seven stars light in
  //     turn and link into a constellation;
  //   streak kept alive (the day's first gratitude otherwise): the eclipse's sun flares into a diamond ring and the
  //     day count rolls up under it;
  //   three for today (the day's third gratitude): three stars along a short star line.
  // Each shows once (marked on this phone), after the save, never while typing. Tap to close; it closes itself.
  // Transform and opacity only; under reduced motion each simply shows and hides.
  var THREE_KEY = 'still2-three', celeTimer = null;
  var STREAK_MS = [7, 14, 30, 60, 100, 365];
  var STREAK_LINE = { 7: 'A full week of gratitude.', 14: 'Two full weeks.', 30: 'A whole month of gratitude.', 60: 'Two months, every day.', 100: 'A hundred days of gratitude.', 365: 'A whole year.' };
  function gratMilestone(n) { return [10, 50, 100, 250, 500, 1000].indexOf(n) >= 0 || (n > 1000 && n % 500 === 0); }
  function gratitudesOn(key) { return live(DB.moments).filter(function (m) { return keyOf(m.at) === key; }).length; }
  function mark(name, value) {
    var k = name + (DEMO ? '-demo' : '');
    try { if (localStorage.getItem(k) === value) { return false; } localStorage.setItem(k, value); } catch (e) {}
    return true;
  }
  function markList(name, value) {
    var k = name + (DEMO ? '-demo' : ''), list = [];
    try { list = JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) {}
    if (list.indexOf(value) >= 0) { return false; }
    list.push(value);
    try { localStorage.setItem(k, JSON.stringify(list.slice(-40))); } catch (e) {}
    return true;
  }
  function celebrateFor(m) {
    var key = todayKey();
    if (current !== 'write' || keyOf(m.at) !== key) { return; }
    var today = gratitudesOn(key), total = live(DB.moments).length, st = streakInfo();
    if (gratMilestone(total) && markList('still2-gm', total)) { celebrate('grat', total); return; }
    if (today === 1) {
      if (STREAK_MS.indexOf(st.count) >= 0 && mark('still2-sm', key + ':' + st.count)) { mark('still2-alive', key); celebrate('streak', st.count); return; }
      if (mark('still2-alive', key)) { celebrate('alive', st.count); return; }
    }
    if (today === 3 && mark(THREE_KEY, key)) { celebrate('three', st.count); }
  }
  var ECL_SVG = function (cls, size) {
    return '<svg class="' + cls + '" viewBox="0 0 100 100" width="' + size + '" height="' + size + '" overflow="visible" aria-hidden="true" focusable="false">' +
      '<g class="c-body"><circle cx="50" cy="50" r="50" fill="url(#c-corona)"/><circle cx="50" cy="50" r="29" fill="#050409"/><circle cx="50" cy="50" r="29" fill="none" stroke="#FFE9B3" stroke-width="1.1" opacity=".85"/></g>' +
      '<g class="c-orbit"><circle cx="30" cy="29" r="10" fill="url(#c-spark)"/><circle cx="26.97" cy="32.39" r="3" fill="#FFF1CC" opacity=".75"/><circle cx="24.48" cy="36.2" r="2.6" fill="#F6D58A" opacity=".55"/><circle cx="22.65" cy="40.37" r="2.2" fill="#F6D58A" opacity=".38"/><circle cx="21.47" cy="44.76" r="1.8" fill="#F6D58A" opacity=".24"/><circle cx="21.03" cy="49.3" r="1.4" fill="#F6D58A" opacity=".14"/><circle cx="30" cy="29" r="4" fill="#FFFEF8"/></g>' +
      '<g class="c-flare"><circle cx="30" cy="29" r="16" fill="url(#c-spark)"/><path d="M30 8 L31.9 27.1 L51 29 L31.9 30.9 L30 50 L28.1 30.9 L9 29 L28.1 27.1 Z" fill="#FFF8E6"/><path class="c-x" d="M30 18 L31.2 27.8 L41 29 L31.2 30.2 L30 40 L28.8 30.2 L19 29 L28.8 27.8 Z" fill="#FFF8E6" opacity=".7"/></g>' +
      '<circle class="c-sun" cx="30" cy="29" r="2.6" fill="#FFFEF8"/></svg>';
  };
  function starG(x, y, r, last) {
    return '<g class="c-star' + (last ? ' last' : '') + '"><circle class="c-halo" cx="' + x + '" cy="' + y + '" r="' + (r * 4.2) + '" fill="url(#halo)"/>' +
      (last ? '<path class="c-twinkle" d="M' + x + ' ' + (y - 22) + ' L' + (x + 2) + ' ' + (y - 2) + ' L' + (x + 22) + ' ' + y + ' L' + (x + 2) + ' ' + (y + 2) + ' L' + x + ' ' + (y + 22) + ' L' + (x - 2) + ' ' + (y + 2) + ' L' + (x - 22) + ' ' + y + ' L' + (x - 2) + ' ' + (y - 2) + ' Z" fill="#FFF8E6"/>' : '') +
      starSvg(x, y, r * 2.7, last ? '#FFF8E6' : '#FFE9B3') + '</g>';
  }
  function celeHtml(kind, n) {
    var html = '<span class="c-glow"></span>';
    if (kind === 'three') {
      html += '<svg class="c-sky" viewBox="0 0 220 84" width="220" height="84" overflow="visible" aria-hidden="true" focusable="false"><path class="c-line" d="M30 56 L110 26 L190 50" fill="none" stroke="#F6D58A" stroke-width="1.2" stroke-linecap="round"/>' +
        starG(30, 56, 5) + starG(110, 26, 5) + starG(190, 50, 6, true) + '</svg>' +
        '<p class="c-title">Three for today.</p><p class="c-sub">Today’s sky is full.' + (n > 1 ? ' ' + n + ' days in a row.' : '') + '</p>';
    } else if (kind === 'streak') {
      var P = [[14, 46], [56, 22], [98, 48], [140, 18], [182, 44], [224, 24], [272, 36]];
      html += '<svg class="c-sky" viewBox="0 0 286 66" width="286" height="66" overflow="visible" aria-hidden="true" focusable="false"><path class="c-line" d="M' + P.map(function (p) { return p.join(' '); }).join(' L ') + '" fill="none" stroke="#F6D58A" stroke-width="1.2" stroke-linecap="round"/>' +
        P.map(function (p, i) { return starG(p[0], p[1], i === 6 ? 6 : 4, i === 6); }).join('') + '</svg>' +
        '<p class="c-title">' + n + ' days in a row.</p><p class="c-sub">' + esc(STREAK_LINE[n] || 'Keep going.') + '</p>';
    } else if (kind === 'alive') {
      var from = n > 1 && canMove($('w-cele')) ? n - 1 : n;
      html += ECL_SVG('c-ecl', 116) +
        '<p class="c-num"><span class="c-roll"><b class="c-o">' + from + '</b>' + (from !== n ? '<b class="c-n">' + n + '</b>' : '') + '</span></p>' +
        '<p class="c-unit">' + (n === 1 ? 'day in a row' : 'days in a row') + '</p><p class="c-sub">' + (n === 1 ? 'Every streak starts with one.' : 'Your streak is alive.') + '</p>';
    } else if (kind === 'grat') {
      html += ECL_SVG('c-ecl', 124) + '<p class="c-num gold" data-to="' + n + '">' + n.toLocaleString() + '</p><p class="c-sub">gratitudes, one at a time.</p>';
    }
    return html;
  }
  function celebrate(kind, n) {
    var el = $('w-cele');
    if (current !== 'write') { return; }
    endCele(true);
    el.className = 'cele ' + kind;
    el.innerHTML = celeHtml(kind, n);
    el.hidden = false;
    app.classList.add('cele-on'); holdToast = true;
    try { if (navigator.vibrate) { navigator.vibrate(kind === 'grat' || kind === 'streak' ? [16, 70, 16, 70, 16, 70, 44] : kind === 'alive' ? [12, 60, 30] : [14, 80, 14, 80, 36]); } } catch (e) {}
    var q = function (s) { return el.querySelector(s); }, qa = function (s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };
    var title = q('.c-title'), sub = q('.c-sub');
    var pop = function (g, at, peak) {
      move(g, [{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'scale(' + (peak || 1.5) + ')', offset: 0.45 }, { opacity: 1, transform: 'scale(1)' }], { duration: 620, delay: at, fill: 'both' });
      move(g.querySelector('.c-halo'), [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.5)', offset: 0.4 }, { opacity: 0.85, transform: 'scale(1)' }], { duration: 900, delay: at, fill: 'both' });
    };
    var glow = function (at) { move(q('.c-glow'), [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.05)', offset: 0.45 }, { opacity: 0.6, transform: 'scale(1)' }], { duration: 1500, delay: at, fill: 'both' }); };
    var twinkle = function (t, at) { if (t) { move(t, [{ opacity: 0, transform: 'scale(0) rotate(-45deg)' }, { opacity: 1, transform: 'scale(1.5) rotate(0deg)', offset: 0.5 }, { opacity: 0.9, transform: 'scale(1) rotate(0deg)' }], { duration: 760, delay: at, fill: 'both' }); } };
    var words = function (at) { if (title) { rise(title, at, 14); } if (sub) { rise(sub, at + 150, 10); } };
    var stay = 3600;
    if (canMove(el)) {
      if (kind === 'three') {
        glow(700);
        move(q('.c-line'), [{ opacity: 0 }, { opacity: 0.55 }], { duration: 700, delay: 260, fill: 'both', easing: 'ease' });
        qa('.c-star').forEach(function (g, i) { pop(g, 160 + i * 270); });
        twinkle(q('.c-twinkle'), 160 + 2 * 270 + 160);
        words(1050);
      } else if (kind === 'streak') {
        var ss = qa('.c-star');
        move(q('.c-line'), [{ opacity: 0 }, { opacity: 0.6 }], { duration: 900, delay: 200, fill: 'both', easing: 'ease' });
        ss.forEach(function (g, i) { pop(g, 120 + i * 140, i === 6 ? 1.9 : 1.5); });
        twinkle(q('.c-twinkle'), 120 + 6 * 140 + 120);
        ss.forEach(function (g) { move(g, [{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 560, delay: 1400, fill: 'none' }); });
        glow(1200); words(1500); stay = 4200;
      } else if (kind === 'alive') {
        move(q('.c-ecl'), [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 500, delay: 120, fill: 'both' });
        move(q('.c-flare'), [{ opacity: 0, transform: 'scale(0) rotate(-40deg)' }, { opacity: 1, transform: 'scale(1.9) rotate(0deg)', offset: 0.45 }, { opacity: 0.95, transform: 'scale(1) rotate(0deg)' }], { duration: 900, delay: 560, fill: 'both' });
        move(q('.c-body'), [{ transform: 'scale(1)' }, { transform: 'scale(1.08)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 800, delay: 560, fill: 'none' });
        glow(600);
        rise(q('.c-num'), 820, 12);
        if (q('.c-n')) {
          move(q('.c-o'), [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-100%)', opacity: 0 }], { duration: 440, delay: 1250, fill: 'both' });
          move(q('.c-n'), [{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 440, delay: 1310, fill: 'both' });
        }
        rise(q('.c-unit'), 1000, 8); rise(sub, 1450, 10); stay = 3500;
      } else if (kind === 'grat') {
        // a point of light races once round the rim, then the sun bursts into a big twinkle and settles
        move(q('.c-ecl'), [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 480, delay: 100, fill: 'both' });
        move(q('.c-orbit'), [{ opacity: 0, transform: 'rotate(0deg)' }, { opacity: 1, transform: 'rotate(40deg)', offset: 0.08 }, { opacity: 1, transform: 'rotate(340deg)', offset: 0.9 }, { opacity: 0, transform: 'rotate(360deg)' }], { duration: 820, delay: 460, easing: 'cubic-bezier(.45, 0, .3, 1)', fill: 'both' });
        move(q('.c-flare'), [{ opacity: 0, transform: 'scale(0) rotate(-60deg)' }, { opacity: 1, transform: 'scale(2.3) rotate(0deg)', offset: 0.4 }, { opacity: 1, transform: 'scale(.85) rotate(8deg)', offset: 0.75 }, { opacity: 0.95, transform: 'scale(1) rotate(0deg)' }], { duration: 1000, delay: 1260, fill: 'both' });
        move(q('.c-x'), [{ transform: 'rotate(0deg)' }, { transform: 'rotate(45deg)' }], { duration: 1000, delay: 1260, fill: 'both' });
        move(q('.c-body'), [{ transform: 'scale(1)' }, { transform: 'scale(1.1)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 900, delay: 1260, fill: 'none' });
        glow(1250);
        var num = q('.c-num');
        rise(num, 1700, 14);
        var to = n, t0 = performance.now() + 1700;
        num.textContent = '0';
        var tick = function (t) { var k = Math.min(1, Math.max(0, (t - t0) / 700)); num.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1 && !el.hidden) { requestAnimationFrame(tick); } };
        requestAnimationFrame(tick);
        rise(sub, 2250, 10); stay = 4400;
      }
    }
    clearTimeout(celeTimer);
    celeTimer = setTimeout(endCele, reduceMotion ? 2800 : stay);
  }
  function endCele(fast) {
    clearTimeout(celeTimer);
    var el = $('w-cele');
    if (el.hidden) { return; }
    app.classList.remove('cele-on'); if (holdToast) { holdToast = false; if (toastAct) { clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 4000); } }
    var done = function () { el.hidden = true; el.innerHTML = ''; if (el.getAnimations) { el.getAnimations().forEach(function (a) { a.cancel(); }); } };
    var a = fast === true ? null : move(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: 'forwards', easing: 'ease' });
    if (a) { a.onfinish = done; } else { done(); }
  }
  $('w-cele').addEventListener('click', endCele);

  var usedVoice = false;
  function saveWritten(text) {
    if (listenOpen) { dropRec(); $('w-text').value = ''; }
    stopListening(true);
    if (text.length > MAX_TEXT) { $('w-text').value = text; fitWrite(); saveDraft(); toast(TOO_LONG); return; }
    var k = wKind, m, table;
    if (k === 'gratitude') { m = addMoment(text, usedVoice ? 'voice' : 'typed'); table = 'moments'; }
    else { m = addMind(k, text); table = 'mind_entries'; }
    if (!m) { $('w-text').value = text; fitWrite(); saveDraft(); toast(NO_ROOM); return; }
    if (k === 'gratitude') { paintToday(true); setTimeout(function () { celebrateFor(m); }, 120); }
    $('w-text').value = ''; usedVoice = false; fitWrite();
    saveDraft(); syncWriteGuard();
    toast(k === 'gratitude' ? 'Saved to gratitude.' : 'Saved as ' + KINDS[k].short + '.', { label: 'Undo', run: function () {
      removeEntry(table, m.id);
      toast('Removed.');
      if (!String($('w-text').value || '').trim()) { $('w-text').value = m.text; fitWrite(); saveDraft(); syncWriteGuard(); }
      renderCurrent();
    } });
  }
  // Unsaved words on Write are kept as a draft, so leaving the app never loses them
  var DRAFT_KEY = 'still2-draft', draftTimer = null;
  function saveDraft() {
    clearTimeout(draftTimer);
    try {
      var t = String($('w-text').value || '');
      if (t.trim()) { localStorage.setItem(DRAFT_KEY, JSON.stringify({ text: t, kind: wKind })); } else { localStorage.removeItem(DRAFT_KEY); }
    } catch (e) {}
  }
  $('w-text').addEventListener('input', function () {
    fitWrite();
    clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 300);
    syncWriteGuard();
  });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { saveDraft(); } });
  $('w-save').addEventListener('click', function () {
    if (wKind === 'own') { openPlus(); return; }
    var ta = $('w-text'), text = String(ta.value || '').trim();
    if (!text) { toast(wKind === 'gratitude' ? 'Write something first, or tap the mic and say it.' : 'Write a few words about what happened.'); ta.focus({ preventScroll: true }); return; }
    saveWritten(text);
  });
  $('s-account').addEventListener('click', function () { paintAccount(); openSheet('sheet-account'); });

  // voice: a big moving blob listens, and your words appear underneath as you say them
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null, listening = false, listenOpen = false, baseText = '', finalText = '', interimText = '';
  var energy = 0, blobRaf = 0, blobT0 = 0;
  // A new day (version 27): the first time Still opens on a new day (the day turns at 4 a.m., as in Reflections), dawn
  // light runs along the writing line, a warm glow rises under it, "A new day" shows for a moment, and Write rises in.
  // It also plays when Still comes back to the front on a new day. Kept on the phone as `still2-dawn`.
  var DAWN_KEY = 'still2-dawn';
  function dawnDue() {
    var k = dayKey(reviewDay()), last = '';
    try { last = localStorage.getItem(DAWN_KEY) || ''; } catch (e) {}
    if (last === k) { return false; }
    try { localStorage.setItem(DAWN_KEY, k); } catch (e) {}
    return true;
  }
  function playDawn(delay) {
    var page = $('page-write'), f = page.querySelector('.write-field'), sw = $('w-sweep'), dw = $('w-dawn'), nd = $('w-newday');
    if (current !== 'write' || navOpen || !canMove(page) || app.classList.contains('listening') || app.classList.contains('cele-on') || document.querySelector('.sheet.open')) { return; }
    var pr = page.getBoundingClientRect(), fr = f.getBoundingClientRect(), kr = $('w-kinds').getBoundingClientRect();
    sw.style.left = (fr.left - pr.left).toFixed(0) + 'px'; sw.style.top = (fr.bottom - pr.top - 1.5).toFixed(0) + 'px'; sw.style.width = fr.width.toFixed(0) + 'px';
    dw.style.top = (fr.bottom - pr.top - 110).toFixed(0) + 'px';
    nd.style.top = Math.max(8, kr.top - pr.top - 40).toFixed(0) + 'px';
    move(sw, [{ opacity: 0, transform: 'scaleX(0)' }, { opacity: 1, transform: 'scaleX(.15)', offset: 0.1 }, { opacity: 1, transform: 'scaleX(1)', offset: 0.6 }, { opacity: 0, transform: 'scaleX(1)' }], { duration: 1700, delay: delay + 350, easing: 'cubic-bezier(.3, 0, .3, 1)', fill: 'none' });
    move(dw, [{ opacity: 0, transform: 'translateY(40px) scale(.7)' }, { opacity: 1, transform: 'none', offset: 0.45 }, { opacity: 0, transform: 'translateY(-10px) scale(1.05)' }], { duration: 2600, delay: delay + 450, easing: 'ease-out', fill: 'none' });
    move(nd, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none', offset: 0.2 }, { opacity: 1, transform: 'none', offset: 0.75 }, { opacity: 0, transform: 'translateY(-4px)' }], { duration: 2600, delay: delay + 500, fill: 'none' });
    rise($('w-kinds'), delay + 650, 10);
    rise($('w-ask'), delay + 900, 16);
    move(f, [{ opacity: 0 }, { opacity: 1 }], { duration: 440, delay: delay + 300 });
    rise(page.querySelector('.write-actions'), delay + 1300, 10);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && current === 'write' && !navOpen && !document.getElementById('boot') && dawnDue()) { playDawn(200); }
  });
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function joinText() { return [baseText, cap(finalText.trim())].filter(Boolean).join(' '); }
  function paintTranscript() {
    var main = joinText(), tail = interimText.trim();
    if (!main && tail) { tail = cap(tail); }
    if (!main && !tail) { $('w-transcript').innerHTML = '<span class="ghost">' + esc(question(wKind)) + '</span>'; return; }
    $('w-transcript').innerHTML = esc(main) + (tail ? ' <span class="interim">' + esc(tail) + '</span>' : '');
    var t = $('w-transcript'); t.scrollTop = t.scrollHeight;
  }
  function setListenState() {
    $('w-listen-state').textContent = listening ? 'Listening. Tap the eclipse to pause.' : 'Paused. Tap the eclipse to keep talking.';
    $('w-blob').setAttribute('aria-label', listening ? 'Pause listening' : 'Keep talking');
    $('w-listen').classList.toggle('paused', !listening);
  }
  function startRec() {
    rec = new Rec();
    rec.lang = navigator.language || 'en-US';
    rec.interimResults = true;
    rec.continuous = true;
    finalText = ''; interimText = '';
    baseText = String($('w-text').value || '').trim();
    rec.onresult = function (e) {
      var fin = '', mid = '';
      for (var i = 0; i < e.results.length; i++) { if (e.results[i].isFinal) { fin += e.results[i][0].transcript; } else { mid += e.results[i][0].transcript; } }
      var grew = (fin + mid).length - (finalText + interimText).length;
      finalText = fin; interimText = mid;
      if (fin || mid) { usedVoice = true; }
      energy = Math.min(1.6, energy + 0.25 + Math.max(0, grew) * 0.04);
      $('w-text').value = [joinText(), cap(interimText.trim())].filter(Boolean).join(' ');
      paintTranscript();
    };
    rec.onend = function () {
      listening = false;
      if (interimText) { finalText = (finalText.trim() + ' ' + interimText.trim()).trim(); interimText = ''; }
      $('w-text').value = joinText(); fitWrite();
      if (listenOpen) { paintTranscript(); setListenState(); }
    };
    rec.onerror = function (e) {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { toast('Allow the microphone to speak your moments.'); closeListen(); }
      else if (e.error === 'network') { toast('Voice needs a connection. You can still type it.'); }
    };
    try { rec.start(); listening = true; } catch (err) { listening = false; toast('Could not start the microphone.'); }
    setListenState();
  }
  // Saving from the voice blob: let go of the recognizer first, so its last results can't write the words back
  // into the field after they were saved (version 24: they used to reappear, which looked unsaved)
  function dropRec() {
    if (!rec) { return; }
    var r = rec; rec = null;
    r.onresult = r.onend = r.onerror = null;
    try { r.abort(); } catch (e) {}
    listening = false; finalText = ''; interimText = ''; baseText = '';
  }
  function stopListening(close) {
    if (rec && listening) { try { rec.stop(); } catch (e) {} }
    if (close) { closeListen(); }
  }
  function openListen() {
    if (!Rec) { toast('Voice is not available in this browser. Try Chrome.'); return; }
    listenOpen = true;
    app.classList.add('listening');
    $('w-listen').setAttribute('aria-hidden', 'false');
    pushLayer(function () { closeListen(true); });
    energy = 0.4;
    startRec();
    paintTranscript();
    if (!blobRaf) { blobT0 = 0; blobRaf = requestAnimationFrame(drawBlob); }
  }
  function closeListen(fromBack) {
    if (!listenOpen) { return; }
    listenOpen = false;
    if (rec && listening) { try { rec.stop(); } catch (e) {} }
    app.classList.remove('listening');
    $('w-listen').setAttribute('aria-hidden', 'true');
    fitWrite(); saveDraft();
    if (!fromBack) {
      // with new words on Write, the blob's step becomes the "unsaved words" guard instead of going away
      if (hasWords() && current === 'write' && layers[layers.length - 2] !== writeGuard) { layers[layers.length - 1] = writeGuard; } else { popLayer(); }
    }
    try { $('w-mic').focus({ preventScroll: true }); } catch (e) {}
  }
  $('w-mic').addEventListener('click', function () { if (wKind === 'own') { openPlus(); return; } openListen(); });
  $('w-blob').addEventListener('click', function () { if (listening) { stopListening(); } else { startRec(); } });
  $('w-listen-done').addEventListener('click', function () { closeListen(); });
  $('w-listen-save').addEventListener('click', function () {
    var text = joinText() || String($('w-text').value || '').trim();
    if (!text) { toast('Say something first, or tap Done to type it.'); return; }
    if (interimText.trim()) { text = [text, cap(interimText.trim())].join(' '); }
    saveWritten(text);
  });
  // The eclipse listens (version 30): fine rays all round it reach out with your voice, in the kind's colour, and its
  // star walks slowly round the rim. Drawn on a canvas as one path of lines, so it stays smooth.
  var VOICE = [];
  (function () { var s = 41, r = function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; for (var i = 0; i < 210; i++) { VOICE.push([(i + r() * 0.8) / 210 * Math.PI * 2, Math.pow(r(), 2), r(), r() * 6.3, 0.7 + r() * 1.7]); } })();
  function drawEclipse(cv, t, e, tone) {
    var x = cv.getContext('2d'), S = cv.width / 320, c = 160, R = 66, warm = tone === '#F6D58A', i, v;
    x.setTransform(S, 0, 0, S, 0, 0); x.clearRect(0, 0, 320, 320);
    var g = x.createRadialGradient(c, c, R - 4, c, c, R + 58 + e * 24);
    g.addColorStop(0, rgba(warm ? '#FFF4D6' : hexMix(tone, '#FFFFFF', 0.6), 0.75)); g.addColorStop(0.16, rgba(tone, 0.34)); g.addColorStop(0.5, rgba(tone, 0.09)); g.addColorStop(1, rgba(tone, 0));
    x.fillStyle = g; x.fillRect(0, 0, 320, 320);
    var st = x.createRadialGradient(c, c, R, c, c, R + 74);
    st.addColorStop(0, warm ? '#FFEFC4' : hexMix(tone, '#FFFFFF', 0.65)); st.addColorStop(0.4, rgba(tone, 0.8)); st.addColorStop(1, rgba(tone, 0));
    x.strokeStyle = st; x.lineWidth = 1.1; x.lineCap = 'round'; x.beginPath();
    for (i = 0; i < VOICE.length; i++) {
      v = VOICE[i];
      var sway = 0.5 + 0.5 * Math.sin(t * v[4] * 2.1 + v[3]), wide = 0.5 + 0.5 * Math.sin(v[0] * 3 + t * 1.1) * Math.cos(v[0] * 2 - t * 0.7);
      var L = 5 + v[1] * 20 + e * (6 + 40 * v[2] * sway * (0.35 + 0.65 * wide)), ca = Math.cos(v[0]), sa = Math.sin(v[0]);
      x.moveTo(c + R * ca, c + R * sa); x.lineTo(c + (R + L) * ca, c + (R + L) * sa);
    }
    x.stroke();
    x.beginPath(); x.arc(c, c, R, 0, 7); x.fillStyle = '#050409'; x.fill(); x.strokeStyle = warm ? '#FFE9B3' : hexMix(tone, '#FFFFFF', 0.55); x.lineWidth = 2; x.stroke();
    var a = 3.93 + t * 0.32, gx = c + R * Math.cos(a), gy = c + R * Math.sin(a), k = 1 + e * 0.22, b = x.createRadialGradient(gx, gy, 0, gx, gy, 30 * k);
    b.addColorStop(0, '#FFFEF8'); b.addColorStop(0.3, rgba(tone, 0.6)); b.addColorStop(1, rgba(tone, 0));
    x.fillStyle = b; x.beginPath(); x.arc(gx, gy, 30 * k, 0, 7); x.fill();
    glintOn(x, gx, gy, 34 * k, '#FFF8E6');
  }
  // a four-pointed glint, and the app's star, on a canvas
  function glintOn(x, gx, gy, L, fill) { var w = L * 0.09; x.beginPath(); x.moveTo(gx, gy - L); x.lineTo(gx + w, gy - w); x.lineTo(gx + L, gy); x.lineTo(gx + w, gy + w); x.lineTo(gx, gy + L); x.lineTo(gx - w, gy + w); x.lineTo(gx - L, gy); x.lineTo(gx - w, gy - w); x.closePath(); x.fillStyle = fill; x.fill(); }
  var STAR_P = window.Path2D ? new Path2D(STAR_D) : null;
  function starOn(x, sx, sy, R, fill) {
    x.save(); x.translate(sx, sy); x.scale(R / 12, R / 12); x.fillStyle = fill;
    if (STAR_P) { x.fill(STAR_P); }
    x.beginPath(); x.arc(0, 0, 2.9, 0, 7); x.fill(); x.restore();
  }
  function drawBlob(ts) {
    if (!listenOpen) { blobRaf = 0; return; }
    if (!blobT0) { blobT0 = ts; }
    energy += ((listening ? 0.42 : 0.06) - energy) * 0.05;
    drawEclipse($('w-voice'), reduceMotion ? 0 : (ts - blobT0) / 1000, reduceMotion ? Math.min(energy, 0.4) : energy, voiceTone);
    blobRaf = requestAnimationFrame(drawBlob);
  }

  // Gratitude
  var gOpen = {};
  var gTL = new Timeline($('g-scroll'), $('g-tl'), $('g-current'), function (key) { gOpen[key] = true; dirty.gratitude = 1; renderGratitude(); }, earlier('gratitude'));
  // Opening Gratitude: today's stars light one after another above the line, then the comet runs down it
  function playSky(delay) {
    var g = $('g-sky').querySelectorAll('.sg'), l = $('g-sky').querySelectorAll('.sl');
    Array.prototype.forEach.call(g, function (el, i) { popIn(el, delay + (i < 3 ? i * 170 : 420 + i * 60), i === 2 ? 1.8 : 1.5); });
    Array.prototype.forEach.call(l, function (el, i) { move(el, [{ opacity: 0 }, { opacity: el.getAttribute('opacity') }], { duration: 420, delay: delay + 120 + i * 170, easing: 'ease' }); });
    rise($('g-say'), delay + 260, 14); rise($('g-current'), delay + 380, 8);
  }
  function renderGratitude() {
    var groups = groupByDay(live(DB.moments)), today = gratitudesOn(todayKey());
    $('g-sky').innerHTML = skySvg(today, 200);
    $('g-say').textContent = !groups.length ? 'Your sky is empty.' : !today ? 'Nothing yet today.' : today === 3 ? 'Three for today.' : capital(words(today)) + ' so far today.';
    if (!groups.length) {
      gTL.render('<div class="empty" style="padding-top:8px"><button type="button" class="pill-btn" data-go="write">Write your first one</button></div>');
      $('g-current').textContent = 'Your gratitude shows up here, one star at a time.';
      return;
    }
    var html = '';
    groups.slice(0, daysShown.gratitude).forEach(function (g) {
      var info = dayInfo(g.date, g.items.length, 'moment');
      html += '<div class="tl-day" data-node data-day="' + g.key + '" data-label="' + esc(info.label) + '"><span class="tl-medal">' + info.num + '</span><div><h2>' + esc(info.title) + '</h2><p>' + esc(info.sub) + '</p></div></div>';
      var show = gOpen[g.key] ? g.items : g.items.slice(0, SHOW);
      show.forEach(function (m, j) {
        html += '<div class="tl-item" data-node data-t="moments" data-id="' + esc(m.id) + '" tabindex="0" aria-roledescription="moment. Hold to edit or share" style="--x:' + zigX(j, m.id) + 'px"><span class="tl-dot"></span><div class="tl-body"><span class="tl-meta">' + esc(timeLabel(new Date(m.at))) + '</span><p>' + esc(m.text) + '</p></div></div>';
      });
      if (show.length < g.items.length) {
        html += '<button type="button" class="tl-more" data-more="' + g.key + '">Show ' + (g.items.length - show.length) + ' more from ' + esc(info.title) + '</button>';
      }
    });
    gTL.render(html + earlierHtml(groups, 'gratitude'));
  }

  // Master your Mind
  var mFilter = 'all', mOpen = {};
  var mTL = new Timeline($('m-scroll'), $('m-tl'), null, function (key) { mOpen[key] = true; dirty.mind = 1; renderMind(); }, earlier('mind'));
  // Every kind is a star (version 30) in a row that scrolls sideways, so it can hold as many kinds as there are. A star
  // grows with how often its kind came up in the last seven days. The words under the row say what the week held.
  function weekOf(kind) {
    var since = todayStart(); since.setDate(since.getDate() - 6);
    return live(DB.mind).filter(function (m) { return dayOf(new Date(m.at)) >= since && (!kind || m.kind === kind); });
  }
  function renderChips() {
    var kinds = ['all'].concat(KIND_ORDER, live(DB.mind).some(function (m) { return m.kind === 'angry'; }) ? ['angry'] : []), n = {};
    weekOf().forEach(function (m) { n[m.kind] = (n[m.kind] || 0) + 1; });
    var x = $('m-chips').scrollLeft;
    $('m-chips').classList.toggle('picked', mFilter !== 'all');
    $('m-chips').innerHTML = kinds.map(function (k) {
      var c = k === 'all' ? 0 : n[k] || 0, name = k === 'all' ? 'All' : k === 'others' ? 'Others' : KINDS[k].label;
      return '<button type="button" class="kst' + (k !== 'all' && !c ? ' none' : '') + '" style="--c:' + (k === 'all' ? '#F6D58A' : KINDS[k].color) + ';--k:' + (k === 'all' ? 0.74 : [0.52, 0.64, 0.74, 0.84, 0.92, 1][Math.min(5, c)]) + '" data-kind="' + k + '" aria-pressed="' + (mFilter === k) + '"' + (k === 'all' ? '' : ' aria-label="' + esc(KINDS[k].label) + ', ' + (c ? times(c) : 'not') + ' this week"') + '><span class="kst-star" aria-hidden="true"></span><span>' + esc(name) + '</span></button>';
    }).join('');
    $('m-chips').scrollLeft = x;
    placeGlow(false);
  }
  // the glow behind the picked star glides to it as the row brings it towards the middle
  function placeGlow(smooth) {
    var row = $('m-chips'), g = $('m-glow'), b = row.querySelector('[data-kind="' + mFilter + '"]');
    if (!b || !row.clientWidth) { return; }
    var to = Math.max(0, Math.min(row.scrollWidth - row.clientWidth, b.offsetLeft + b.offsetWidth / 2 - row.clientWidth / 2));
    if (smooth && !reduceMotion && row.scrollTo) { row.scrollTo({ left: to, behavior: 'smooth' }); } else { to = row.scrollLeft; }
    var top = mFilter === 'all' ? topKinds()[0] : mFilter;
    g.style.setProperty('--c', top && KINDS[top] ? KINDS[top].color : '#F6D58A');
    g.style.transform = 'translate(' + Math.round(mFilter === 'all' ? row.clientWidth / 2 : b.offsetLeft + b.offsetWidth / 2 - to) + 'px,' + Math.round(row.offsetTop + 36) + 'px)';
  }
  function topKinds() {
    var n = {}, best = 0;
    weekOf().forEach(function (m) { if (m.kind !== 'others') { n[m.kind] = (n[m.kind] || 0) + 1; best = Math.max(best, n[m.kind]); } });
    return HARD.filter(function (k) { return best && n[k] === best; });
  }
  function mindWords() {
    var all = live(DB.mind), wk = weekOf(mFilter === 'all' ? '' : mFilter), say, sub;
    if (!all.length) { return ['Nothing here yet.', '']; }
    if (mFilter === 'all') {
      var top = topKinds(), n = top.length ? weekOf(top[0]).length : 0, kind = weekOf('others').length;
      if (!wk.length) { return ['A quiet week.', 'Nothing logged in the last seven days.']; }
      if (!top.length) { return ['All kindness.', capital(times(kind)) + ' in the last seven days.']; }
      say = top.length > 2 ? 'A bit of everything.' : capital(listOf(top.map(function (k) { return KINDS[k].short; }))) + ' came up most.';
      return [say, capital(times(n)) + (top.length > 1 ? ' each' : '') + ' in the last seven days.'];
    }
    var K = KINDS[mFilter], seen = {}, days = [];
    wk.sort(function (a, b) { return ms(b.at) - ms(a.at); }).forEach(function (m) { var i = dayInfo(dayOf(new Date(m.at)), 1, 'x').title; if (!seen[i]) { seen[i] = 1; days.push(days.length && (i === 'Today' || i === 'Yesterday') ? i.toLowerCase() : i); } });
    if (wk.length) { return [K.label + ', ' + times(wk.length) + '.', listOf(days) + '.']; }
    var last = all.filter(function (m) { return m.kind === mFilter; }).sort(function (a, b) { return ms(b.at) - ms(a.at); })[0];
    if (!last) { return [mFilter === 'others' ? 'No one yet.' : 'No ' + K.short + ' logged.', '']; }
    var d = new Date(last.at);
    return [mFilter === 'others' ? 'No one this week.' : 'No ' + K.short + ' this week.', 'Last on ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + '.'];
  }
  // Tapping a kind (version 26): its colour washes out from the star across the screen, the line takes its
  // colour, and its entries rise in along the line behind a comet of light. Tapping it again goes back to all of them.
  $('m-chips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-kind]');
    if (!b) { return; }
    var k = b.getAttribute('data-kind');
    if (k === mFilter) { if (k === 'all') { return; } k = 'all'; }
    var r = b.getBoundingClientRect();
    mFilter = k;
    renderMind();
    $('m-scroll').scrollTop = 0;
    mTL.update();
    placeGlow(true);
    flashKind(r, k);
    rise($('m-say'), 120, 12); rise($('m-sub'), 220, 8);
    mTL.intro(240);
  });
  // Opening Master your Mind: the stars come out one after another, then the words
  function playKinds(delay) {
    Array.prototype.forEach.call($('m-chips').querySelectorAll('.kst'), function (b, i) {
      var st = b.querySelector('.kst-star'), k = b.style.getPropertyValue('--k') || 1;
      move(st, [{ opacity: 0, transform: 'scale(0) rotate(-60deg)' }, { opacity: 1, transform: 'scale(' + (k * 1.4).toFixed(2) + ') rotate(0deg)', offset: 0.5 }, { opacity: 1, transform: 'scale(' + k + ')' }], { duration: 560, delay: delay + i * 65 });
      move(b.lastChild, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: delay + i * 65 + 160 });
    });
    rise($('m-say'), delay + 260, 14); rise($('m-sub'), delay + 380, 8);
  }
  function flashKind(r, k) {
    var w = $('m-wash'), page = $('page-mind'), c = KINDS[k] ? KINDS[k].color : '#F6D58A';
    if (!canMove(w)) { return; }
    var pr = page.getBoundingClientRect();
    w.style.left = (r.left - pr.left + r.width / 2 - 60).toFixed(0) + 'px'; w.style.top = (r.top - pr.top + r.height / 2 - 60).toFixed(0) + 'px';
    w.style.background = 'radial-gradient(circle, ' + c + '5C 0%, ' + c + '26 40%, transparent 70%)';
    w.getAnimations().forEach(function (a) { a.cancel(); });
    move(w, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(3)', offset: 0.3 }, { opacity: 0, transform: 'scale(9)' }], { duration: 1100, fill: 'none' });
    move($('m-chips').querySelector('[data-kind="' + k + '"] .kst-star'), [{ transform: 'scale(.4) rotate(-90deg)' }, { transform: 'scale(1.5) rotate(0deg)', offset: 0.45 }, { transform: 'scale(1)' }], { duration: 620, fill: 'none' });
  }
  // the line and its light take the category's colour (gold for All)
  function tintMindLine() {
    var tl = $('m-tl'), c = mFilter !== 'all' && KINDS[mFilter] ? KINDS[mFilter].color : '';
    if (!c) { ['--lit', '--lit-soft', '--head', '--head-glow'].forEach(function (p) { tl.style.removeProperty(p); }); return; }
    tl.style.setProperty('--lit', hexMix(c, '#FFFFFF', 0.25)); tl.style.setProperty('--lit-soft', rgba(c, 0.3));
    tl.style.setProperty('--head', hexMix(c, '#FFFFFF', 0.75)); tl.style.setProperty('--head-glow', rgba(c, 0.5));
  }
  function renderMind() {
    renderChips();
    tintMindLine();
    var said = mindWords();
    $('m-say').textContent = said[0]; $('m-sub').textContent = said[1];

    var list = live(DB.mind).filter(function (m) { return mFilter === 'all' || m.kind === mFilter; });
    var groups = groupByDay(list);
    if (!groups.length) {
      var msg = mFilter === 'all' ? 'When something pulls you off course, or you do something kind for someone, log it here.' : 'When it comes up, write it down and it lands here.';
      mTL.render('<div class="empty"><p>' + esc(msg) + '</p><button type="button" class="pill-btn"' + (mFilter === 'all' ? '' : ' style="--b:' + KINDS[mFilter].color + '"') + ' data-add="1">Add a moment</button></div>');
      return;
    }
    var html = '';
    groups.slice(0, daysShown.mind).forEach(function (g) {
      var info = dayInfo(g.date, g.items.length, 'moment');
      html += '<div class="tl-day" data-node data-day="' + g.key + '" data-label=""><span class="tl-medal">' + info.num + '</span><div><h2>' + esc(info.title) + '</h2><p>' + esc(info.sub) + '</p></div></div>';
      var show = mOpen[g.key] ? g.items : g.items.slice(0, SHOW);
      show.forEach(function (m, j) {
        var k = KINDS[m.kind] || KINDS.others;
        html += '<div class="tl-item" data-node data-t="mind_entries" data-id="' + esc(m.id) + '" tabindex="0" aria-roledescription="moment. Hold to edit or share" style="--c:' + k.color + ';--x:' + zigX(j, m.id) + 'px"><span class="tl-dot"></span><div class="tl-body"><span class="tl-meta">' + (mFilter === 'all' ? '<b>' + esc(k.label) + '</b>, ' : '') + esc(timeLabel(new Date(m.at))) + '</span><p>' + esc(m.text) + '</p></div></div>';
      });
      if (show.length < g.items.length) {
        html += '<button type="button" class="tl-more" data-more="' + g.key + '">Show ' + (g.items.length - show.length) + ' more from ' + esc(info.title) + '</button>';
      }
    });
    mTL.render(html + earlierHtml(groups, 'mind'));
  }
  var mindKind = 'others', mindDraft = ''; // words typed in the sheet wait here if it is closed before saving
  $('mind-text').addEventListener('input', function () { mindDraft = $('mind-text').value; });
  function paintKinds() {
    var html = '';
    KIND_ORDER.forEach(function (k) {
      html += '<button type="button" class="chip" style="--c:' + KINDS[k].color + '" data-k="' + k + '" aria-pressed="' + (mindKind === k) + '"><i></i>' + KINDS[k].label + '</button>';
    });
    $('mind-kinds').innerHTML = html;
    $('mind-text').placeholder = KINDS[mindKind].ask;
    $('sheet-mind').style.setProperty('--c', KINDS[mindKind].color); $('mind-save').style.setProperty('--b', KINDS[mindKind].color);
  }
  function openMindSheet() {
    mindKind = mFilter !== 'all' ? mFilter : 'others';
    paintKinds();
    $('mind-text').value = mindDraft;
    openSheet('sheet-mind', 'mind-text');
  }
  $('mind-kinds').addEventListener('click', function (e) {
    var b = e.target.closest('[data-k]');
    if (b) { mindKind = b.getAttribute('data-k'); paintKinds(); }
  });
  $('mind-save').addEventListener('click', function () {
    var text = String($('mind-text').value || '').trim();
    if (!text) { toast('Write a few words about what happened.'); $('mind-text').focus({ preventScroll: true }); return; }
    var m = addMind(mindKind, text);
    if (!m) { toast(NO_ROOM); return; }
    mindDraft = ''; closeSheet('sheet-mind');
    renderMind();
    toast('Saved as ' + KINDS[mindKind].short + '.', { label: 'Undo', run: function () { removeEntry('mind_entries', m.id); toast('Removed.'); renderCurrent(); } });
  });
  $('m-add').addEventListener('click', openMindSheet);
  app.addEventListener('click', function (e) {
    var a = e.target.closest('[data-add]');
    if (a) { openMindSheet(); return; }
    var g = e.target.closest('[data-go]');
    if (g) { go(g.getAttribute('data-go')); }
  });


  // Hold an entry in Gratitude or Master your Mind to edit it
  var hold = null, editing = null, editKind = null, editAt = null;
  // Holding locks on (version 26): a ring closes in on the entry's star over the hold, the star flashes when it
  // locks, and the bubble grows out of the star. Let go early and the ring goes.
  function cancelHold() { if (!hold) { return; } clearTimeout(hold.t1); clearTimeout(hold.t2); hold.el.classList.remove('holding'); if (hold.ring) { hold.ring.remove(); } hold = null; }
  function holdRing(el) {
    if (!canMove(el)) { return null; }
    var ring = document.createElement('span');
    ring.className = 'hold-ring';
    el.appendChild(ring);
    move(ring, [{ opacity: 0, transform: 'scale(2.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' });
    return ring;
  }
  function holdLock(el, ring) {
    move(el.querySelector('.tl-dot'), [{ transform: 'scale(1)' }, { transform: 'scale(2.2)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 420, fill: 'none' });
    if (!ring) { return; }
    var a = move(ring, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.9)' }], { duration: 420, easing: 'ease-out', fill: 'forwards' });
    if (a) { a.onfinish = a.oncancel = function () { ring.remove(); }; } else { ring.remove(); }
  }
  function watchHolds(tlEl, scrollEl) {
    tlEl.addEventListener('pointerdown', function (e) {
      var el = e.target.closest('.tl-item[data-id]');
      if (!el || (e.pointerType === 'mouse' && e.button !== 0)) { return; }
      cancelHold();
      hold = { el: el, x: e.clientX, y: e.clientY };
      hold.t1 = setTimeout(function () { if (hold) { hold.el.classList.add('holding'); hold.ring = holdRing(hold.el); } }, 140);
      hold.t2 = setTimeout(function () {
        if (!hold) { return; }
        var h = hold; hold = null;
        try { if (navigator.vibrate) { navigator.vibrate(12); } } catch (err) {}
        holdLock(h.el, h.ring);
        openEdit(h.el.getAttribute('data-t'), h.el.getAttribute('data-id'), h.el);
        setTimeout(function () { h.el.classList.remove('holding'); }, 250);
      }, 520);
    });
    tlEl.addEventListener('pointermove', function (e) { if (hold && (Math.abs(e.clientX - hold.x) > 10 || Math.abs(e.clientY - hold.y) > 10)) { cancelHold(); } });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { tlEl.addEventListener(n, cancelHold); });
    scrollEl.addEventListener('scroll', cancelHold, { passive: true });
    tlEl.addEventListener('contextmenu', function (e) { if (e.target.closest('.tl-item[data-id]')) { e.preventDefault(); } });
    tlEl.addEventListener('keydown', function (e) {
      var el = e.target.closest && e.target.closest('.tl-item[data-id]');
      if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openEdit(el.getAttribute('data-t'), el.getAttribute('data-id'), el); }
    });
  }
  watchHolds($('g-tl'), $('g-scroll'));
  watchHolds($('m-tl'), $('m-scroll'));
  // the kind selector in the bubble: a small up-and-down wheel; tap it for the next kind
  // the kinds on the editor's small wheel: the current ones, plus Angry only while editing an older Angry entry
  var mwEl = $('edit-kinds'), mwSettle = null, mwQuiet = false, mwList = [], mwItems = [];
  function buildMw(list) {
    if (list.join() === mwList.join()) { return; }
    mwList = list;
    mwEl.innerHTML = '<div class="mw-row">' + list.map(function (k) {
      return '<button type="button" class="mw-item" data-k="' + k + '" style="--k:' + KINDS[k].color + '" tabindex="-1"><i></i>' + esc(KINDS[k].label) + '</button>';
    }).join('') + '</div>';
    mwItems = mwEl.querySelectorAll('.mw-item');
  }
  buildMw(KIND_ORDER);
  function mwScrollTo(i, smooth) {
    var top = mwItems[i].offsetTop + mwItems[i].offsetHeight / 2 - mwEl.clientHeight / 2;
    if (smooth && !reduceMotion && mwEl.scrollTo) { mwEl.scrollTo({ top: top, behavior: 'smooth' }); } else { mwQuiet = true; mwEl.scrollTop = top; setTimeout(function () { mwQuiet = false; }, 60); }
  }
  function paintEditKinds() {
    var isG = editing && editing.table === 'moments', k = isG ? 'gratitude' : (editKind || 'others'), c = KINDS[k].color;
    $('sheet-edit').style.setProperty('--c', c);
    Array.prototype.forEach.call(mwItems, function (it) { var on = it.getAttribute('data-k') === k; it.classList.toggle('on', on); it.setAttribute('aria-pressed', String(on)); it.tabIndex = on ? 0 : -1; });
  }
  // The entry's date and time (version 21): two small chips in the bubble; tap one for the phone's date or time picker
  function shortDate(d) { return MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getDate() + (d.getFullYear() !== new Date().getFullYear() ? ', ' + d.getFullYear() : ''); }
  function paintEditWhen() {
    if (!editAt) { return; }
    var d = editAt, dl = shortDate(d), tl = timeLabel(d);
    $('edit-date-label').textContent = dl; $('edit-time-label').textContent = tl;
    $('edit-date').value = dayKey(d); $('edit-time').value = pad(d.getHours()) + ':' + pad(d.getMinutes());
    $('edit-date').max = dayKey(new Date());
    $('edit-date').setAttribute('aria-label', 'Date, ' + WEEKDAYS[d.getDay()] + ' ' + dl + '. Tap to change it.');
    $('edit-time').setAttribute('aria-label', 'Time, ' + tl + '. Tap to change it.');
  }
  ['edit-date', 'edit-time'].forEach(function (id) {
    var inp = $(id);
    inp.addEventListener('click', function () { if (inp.showPicker) { try { inp.showPicker(); } catch (err) {} } });
    inp.addEventListener('change', function () {
      if (!editAt) { return; }
      var d = new Date(editAt.getTime());
      if (id === 'edit-date') {
        var p = String(inp.value).split('-');
        if (p.length !== 3 || isNaN(+p[0])) { paintEditWhen(); return; }
        d.setFullYear(+p[0], +p[1] - 1, +p[2]);
      } else {
        var t = String(inp.value).split(':');
        if (t.length < 2 || isNaN(+t[0])) { paintEditWhen(); return; }
        d.setHours(+t[0], +t[1]);
      }
      if (d.getTime() > Date.now() + 60000) { toast('That hasn’t happened yet. Pick an earlier time.'); paintEditWhen(); return; }
      editAt = d; paintEditWhen();
      var chip = inp.closest('.when-chip');
      chip.classList.remove('changed'); void chip.offsetWidth; chip.classList.add('changed');
    });
  });
  mwEl.addEventListener('scroll', function () {
    if (mwQuiet) { return; }
    clearTimeout(mwSettle);
    mwSettle = setTimeout(function () {
      var mid = mwEl.scrollTop + mwEl.clientHeight / 2, best = 0, bd = 1e9;
      for (var i = 0; i < mwItems.length; i++) { var d = Math.abs(mwItems[i].offsetTop + mwItems[i].offsetHeight / 2 - mid); if (d < bd) { bd = d; best = i; } }
      var k = mwList[best];
      if (k !== editKind) { editKind = k; paintEditKinds(); try { if (navigator.vibrate) { navigator.vibrate(8); } } catch (e) {} }
    }, 110);
  }, { passive: true });
  mwEl.addEventListener('click', function () {
    var i = (Math.max(-1, mwList.indexOf(editKind)) + 1) % mwList.length;
    mwScrollTo(i, true);
  });
  mwEl.addEventListener('keydown', function (e) {
    var step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) { return; }
    e.preventDefault();
    var i = Math.max(0, Math.min(mwList.length - 1, mwList.indexOf(editKind) + step));
    mwScrollTo(i, true);
    try { mwItems[i].focus({ preventScroll: true }); } catch (err) {}
  });
  function fitEditText() { var t = $('edit-text'); t.style.height = 'auto'; t.style.height = Math.min(168, Math.max(64, t.scrollHeight)) + 'px'; }
  $('edit-text').addEventListener('input', fitEditText);
  function openEdit(table, id, anchor) {
    var m = findEntry(table, id);
    if (!m || m.deleted_at) { return; }
    editing = { table: table, id: id };
    var isMind = table === 'mind_entries';
    editKind = isMind ? m.kind : null;
    editAt = new Date(m.at);
    Array.prototype.forEach.call(document.querySelectorAll('#edit-when .when-chip'), function (c) { c.classList.remove('changed'); });
    paintEditWhen();
    $('edit-kind').hidden = isMind;
    $('edit-kinds').hidden = !isMind;
    $('edit-text').value = m.text;
    if (isMind) { buildMw(KIND_ORDER.indexOf(editKind) < 0 && KINDS[editKind] ? KIND_ORDER.concat([editKind]) : KIND_ORDER); }
    paintEditKinds();
    if (isMind) {
      setTimeout(function () { mwScrollTo(Math.max(0, mwList.indexOf(editKind)), false); }, 0);
    }
    // float the bubble up from the entry you held, kept high enough to clear the keyboard
    // (version 26) it grows out of the entry's star, and the entry dims under the glass while it is open
    var bub = $('edit-bubble'), ar = app.getBoundingClientRect(), top = 96, ox = 40, oy = 20;
    if (anchor) {
      var r = anchor.getBoundingClientRect(), dot = anchor.querySelector('.tl-dot'), dr = dot ? dot.getBoundingClientRect() : null;
      top = Math.round(Math.max(64, Math.min(r.top - ar.top - 8, ar.height * 0.34)));
      ox = Math.round((parseFloat(anchor.style.getPropertyValue('--x')) || 36) - 14);
      if (dr && dr.width) { ox = Math.round(dr.left + dr.width / 2 - ar.left - 14); oy = Math.round(dr.top + dr.height / 2 - ar.top - top); }
      anchor.classList.add('edit-src');
    }
    bub.style.top = top + 'px';
    bub.style.transformOrigin = ox + 'px ' + oy + 'px';
    openSheet('sheet-edit');
    fitEditText();
  }
  // the keyboard came up and the screen got shorter: the bubble moves up so Save stays in reach (version 32)
  window.addEventListener('resize', function () {
    var b = $('edit-bubble');
    if ($('sheet-edit').classList.contains('open')) { b.style.top = Math.max(8, Math.min(parseFloat(b.style.top) || 96, app.clientHeight - b.offsetHeight - 10)) + 'px'; }
  });
  $('edit-save').addEventListener('click', function () {
    if (!editing) { return; }
    var m = findEntry(editing.table, editing.id), text = String($('edit-text').value || '').trim();
    if (!m) { closeSheet('sheet-edit'); return; }
    if (!text) { toast('Write something, or use Delete to remove it.'); return; }
    var table = editing.table, was = editing, snap = JSON.parse(JSON.stringify(m));
    var kindChanged = table === 'mind_entries' && editKind && editKind !== m.kind;
    var old = new Date(m.at), whenChanged = editAt && Math.floor(editAt.getTime() / 60000) !== Math.floor(old.getTime() / 60000);
    editing = null;
    if (text === m.text && !kindChanged && !whenChanged) { closeSheet('sheet-edit'); return; }
    m.text = text; if (kindChanged) { m.kind = editKind; }
    if (whenChanged) { var nd = new Date(editAt.getTime()); nd.setSeconds(old.getSeconds(), old.getMilliseconds()); m.at = nd.toISOString(); }
    if (!touch(m)) { Object.keys(snap).forEach(function (k) { m[k] = snap[k]; }); editing = was; toast(NO_ROOM); return; }
    if (whenChanged) { freshenDay(snap.at); persist(); reachDay(editAt); }
    var tl = activeTL(), before = tlSnap(tl);
    closeSheet('sheet-edit');
    renderCurrent();
    var moved = whenChanged && keyOf(editAt) !== keyOf(old);
    if (moved) { landMoved(tl, before, m.id, editAt < old); } else { tlFlip(tl, before); }
    toast(moved ? 'Moved to ' + shortDate(dayOf(editAt)) + '.' : 'Changes saved.', { label: 'Undo', run: function () { restoreEntry(table, snap); toast('Changed back.'); renderCurrent(); } });
  });
  // Closing the bubble with changed words (a tap outside, or back) used to drop them without a word
  function keepEdit() {
    var e = editing; editing = null;
    var m = e && findEntry(e.table, e.id), t = $('edit-text').value;
    if (!m || m.deleted_at || t.trim() === m.text || !t.trim()) { return; }
    setTimeout(function () { toast('Your changes weren’t saved.', { label: 'Keep editing', run: function () { var tl = activeTL(); openEdit(e.table, e.id, tlItem(tl, e.id)); $('edit-text').value = t; fitEditText(); } }); }, 0);
  }
  $('edit-delete').addEventListener('click', function () {
    if (!editing) { return; }
    var table = editing.table, id = editing.id, tl = activeTL(), el = tlItem(tl, id), snap = removeEntry(table, id);
    editing = null; closeSheet('sheet-edit');
    if (el && letGo(el)) { setTimeout(function () { var before = tlSnap(tl); renderCurrent(); tlFlip(tl, before); }, 600); } else { renderCurrent(); }
    if (snap) {
      toast('Moment deleted.', { label: 'Undo', run: function () {
        restoreEntry(table, snap); toast('Brought back.');
        var t2 = activeTL(), before = tlSnap(t2);
        renderCurrent(); bringBack(t2, before, snap.id);
      } });
    }
  });
  /* Lists that change under you (version 27): remember where each star and day sits, re-render, then let each glide from
     where it was to where it is now (transform only); the line dims for a moment while they move. */
  function activeTL() { return current === 'gratitude' ? gTL : current === 'mind' ? mTL : null; }
  function tlItem(tl, id) {
    if (!tl || !id) { return null; }
    var all = tl.tl.querySelectorAll('.tl-item[data-id]');
    for (var i = 0; i < all.length; i++) { if (all[i].getAttribute('data-id') === id) { return all[i]; } }
    return null;
  }
  function tlKey(el) { return el.getAttribute('data-id') ? 'e' + el.getAttribute('data-id') : 'd' + el.getAttribute('data-day'); }
  function tlSnap(tl) {
    var snap = {};
    if (!tl) { return snap; }
    Array.prototype.forEach.call(tl.tl.querySelectorAll('.tl-item[data-id], .tl-day[data-day]'), function (el) { snap[tlKey(el)] = el.getBoundingClientRect().top; });
    return snap;
  }
  function tlFlip(tl, snap, skip) {
    if (!tl || !canMove(tl.tl)) { return; }
    var any = false, H = tl.scroll.clientHeight;
    Array.prototype.forEach.call(tl.tl.querySelectorAll('.tl-item[data-id], .tl-day[data-day]'), function (el) {
      var k = tlKey(el);
      if (k === skip || snap[k] == null) { return; }
      var dy = snap[k] - el.getBoundingClientRect().top;
      if (Math.abs(dy) < 0.5 || Math.abs(dy) > H) { return; }
      any = true;
      move(el, [{ transform: 'translateY(' + dy.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 460, fill: 'none' });
    });
    if (any && tl.svg) { move(tl.svg, [{ opacity: 0.25 }, { opacity: 1 }], { duration: 520, easing: 'ease', fill: 'none' }); }
  }
  // Let it go (version 27, Andrew's pick): a deleted entry's words drift up like dust and its star goes out. The dust
  // lives on the page, not in the list, so it keeps drifting while the list closes the gap.
  function letGo(el) {
    var page = el.closest('.page');
    if (!page || !canMove(el)) { return false; }
    var meta = el.querySelector('.tl-meta'), p = el.querySelector('.tl-body p'), dot = el.querySelector('.tl-dot'), body = el.querySelector('.tl-body');
    var c = (getComputedStyle(el).getPropertyValue('--c') || '').trim() || '#F6D58A';
    move(meta, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-12px)' }], { duration: 520, fill: 'forwards' });
    move(p, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-16px)' }], { duration: 620, delay: 20, fill: 'forwards' });
    move(dot, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1.6)', offset: 0.25 }, { opacity: 0, transform: 'scale(.1)' }], { duration: 560, fill: 'forwards' });
    var br = body.getBoundingClientRect(), pr = page.getBoundingClientRect(), n = Math.max(7, Math.min(16, Math.round(br.width * br.height / 2200)));
    for (var i = 0; i < n; i++) {
      var d = document.createElement('span');
      d.className = 'tl-dust';
      d.style.left = (br.left - pr.left + Math.random() * br.width).toFixed(0) + 'px';
      d.style.top = (br.top - pr.top + br.height * (0.2 + Math.random() * 0.7)).toFixed(0) + 'px';
      d.style.background = c; d.style.boxShadow = '0 0 6px ' + c;
      page.appendChild(d);
      var a = move(d, [{ opacity: 0, transform: 'none' }, { opacity: 0.9, transform: 'translate(0,-4px)', offset: 0.15 }, { opacity: 0, transform: 'translate(' + ((Math.random() * 2 - 1) * 26).toFixed(0) + 'px,' + (-(30 + Math.random() * 44)).toFixed(0) + 'px) scale(.4)' }], { duration: 900 + Math.random() * 350, delay: 40 + i * 32, easing: 'cubic-bezier(.2, 0, .3, 1)', fill: 'both' });
      if (a) { a.onfinish = a.oncancel = (function (x) { return function () { x.remove(); }; })(d); } else { d.remove(); }
    }
    return true;
  }
  // Undo brings it back: the list opens a gap, the words settle back in and the star relights
  function bringBack(tl, before, id) {
    if (!tl) { return; }
    tlFlip(tl, before, 'e' + id);
    var el = tlItem(tl, id);
    if (!el || !canMove(el)) { return; }
    move(el.querySelector('.tl-meta'), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: 240 });
    move(el.querySelector('.tl-body p'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 280 });
    move(el.querySelector('.tl-dot'), [{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'scale(2.2)', offset: 0.4 }, { opacity: 1, transform: 'scale(1)' }], { duration: 600, delay: 320 });
  }
  // Moved to its day (version 27): after a date change the entry lifts out and glides along the line to its new day, and
  // its star flashes as it lands. If the new spot is off screen, the list first scrolls to it and the entry comes in
  // from the side of the list it came from.
  function landMoved(tl, before, id, older) {
    if (!tl) { return; }
    var el = tlItem(tl, id);
    if (!el) { tlFlip(tl, before); return; }
    var sr = tl.scroll.getBoundingClientRect(), r = el.getBoundingClientRect(), scrolled = false;
    if (r.top < sr.top + 60 || r.bottom > sr.bottom - 140) {
      tl.scroll.scrollTop += r.top - sr.top - sr.height * 0.38;
      tl.update(); scrolled = true;
    }
    if (!scrolled) { tlFlip(tl, before, 'e' + id); }
    if (!canMove(el)) { return; }
    var now = el.getBoundingClientRect().top, H = sr.height, dy = !scrolled && before['e' + id] != null ? before['e' + id] - now : (older ? -1 : 1) * H * 0.5;
    var far = scrolled || Math.abs(dy) > H * 0.75;
    if (Math.abs(dy) > H * 0.75) { dy = (dy < 0 ? -1 : 1) * H * 0.75; }
    move(el, [{ transform: 'translateY(' + dy.toFixed(0) + 'px)', opacity: far ? 0 : 1 }, { transform: 'translate(10px,' + dy.toFixed(0) + 'px) scale(1.04)', opacity: 1, offset: 0.18 }, { transform: 'translate(10px,0) scale(1.04)', opacity: 1, offset: 0.8 }, { transform: 'none', opacity: 1 }], { duration: 1000, delay: 120, easing: 'cubic-bezier(.45, 0, .25, 1)' });
    var dot = el.querySelector('.tl-dot');
    move(dot, [{ transform: 'scale(1)' }, { transform: 'scale(1)', offset: 0.8 }, { transform: 'scale(2.4)', offset: 0.9 }, { transform: 'scale(1)' }], { duration: 1300, delay: 120, fill: 'none' });
    move(dot, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.5)', offset: 0.35 }, { opacity: 0, transform: 'scale(2.4)' }], { duration: 760, delay: 1000, pseudoElement: '::after', fill: 'none' });
  }

  /* ---------- Share (version 21) ---------- */
  // Hold any gratitude or Master your Mind entry and tap the share icon in the bubble to share it (version 24: there is
  // no tap-to-share; Andrew wants every action behind the hold). This is the star-line sticker from
  // the design canvas "Still: share cards, balance and streak": the star line runs along both edges of the corner you
  // pick, the words sit in that corner, with the day's balance (a switch) and the Still mark with the day number
  // (the Nth day you have logged anything). It is drawn at story size, 1080 × 1920, in the canvas's 360 × 640 units.
  // With no photo it is a see-through PNG to lay over any photo; with your photo it is one picture (JPEG).
  // Share hands the file to the phone's share sheet; Save image downloads it. The corner and the switch are remembered.
  var SHARE_KEY = 'still2-share';
  // Change the words (version 29, Andrew's ask): the top line and the entry's words can be changed before sharing.
  // A changed top line is remembered for that kind (SH.tags, saved with the share prefs); changed words are for this
  // picture only (SH.text). Neither ever touches the journal.
  var SH = { table: null, id: null, corner: 'bl', bal: false, photo: null, photoUrl: null, busy: false, e: null, dark: false, darkSet: false, tags: {}, text: null, words: false };
  try {
    var shPrefs = JSON.parse(localStorage.getItem(SHARE_KEY) || '{}') || {};
    if (/^([tb][lr]|c)$/.test(shPrefs.corner)) { SH.corner = shPrefs.corner; }
    if (shPrefs.balance === true) { SH.bal = true; } // off unless you turn it on (version 32): a stranger can't read it, and it says you had a hard moment
    if (shPrefs.tags && typeof shPrefs.tags === 'object') {
      Object.keys(shPrefs.tags).forEach(function (k) { if (KINDS[k] && typeof shPrefs.tags[k] === 'string') { SH.tags[k] = shPrefs.tags[k].slice(0, 48); } });
    }
  } catch (e) {}
  function keepShare() { try { localStorage.setItem(SHARE_KEY, JSON.stringify({ corner: SH.corner, balance: SH.bal, tags: SH.tags })); } catch (e) {} }
  // ideas for the top line, by kind; '' means no top line
  function tagIdeas(kind, today) {
    var K = KINDS[kind], list = kind === 'gratitude' ? [today ? 'Today I’m grateful for' : 'I was grateful for', 'Grateful for', 'Thankful for', 'Today’s gratitude', 'Counting my blessings'] :
      kind === 'others' ? [today ? 'Today I thought of others' : 'Thinking of others', 'Thinking of you', 'Showing up for someone', 'A little kindness'] :
      ['Noticing my ' + K.short, 'Working on my ' + K.short, 'Letting go of my ' + K.short, 'Learning from my ' + K.short];
    return list.filter(function (t, i) { return list.indexOf(t) === i; }).concat(['']);
  }
  function shareEntry() {
    var m = findEntry(SH.table, SH.id);
    if (!m || m.deleted_at) { return null; }
    var kind = SH.table === 'moments' ? 'gratitude' : (KINDS[m.kind] ? m.kind : 'others'), K = KINDS[kind], d = dayOf(new Date(m.at)), key = dayKey(d);
    var today = key === todayKey();
    var label = kind === 'gratitude' ? (today ? 'Today I’m grateful for' : 'I was grateful for') :
      kind === 'others' ? (today ? 'Today I thought of others' : 'Thinking of others') : 'Noticing my ' + K.short;
    var c = dayCounts(startOfDay(d)), seen = {};
    live(DB.moments).forEach(function (x) { seen[keyOf(x.at)] = 1; });
    live(DB.mind).forEach(function (x) { seen[keyOf(x.at)] = 1; });
    var n = Object.keys(seen).filter(function (k) { return k <= key; }).length;
    var gold = kind === 'gratitude', tag = SH.tags[kind] != null ? SH.tags[kind] : label, own = SH.text != null && SH.text.trim() ? SH.text.trim() : m.text;
    return {
      text: own, orig: m.text, kind: kind, key: key, label: tag.trim(), defLabel: label, today: today, future: lightOf(c), past: c.past, dayN: Math.max(1, n),
      line: gold ? '#F6D58A' : K.color, hi: gold ? '#FFF1CC' : hexMix(K.color, '#FFFFFF', 0.6),
      tag: gold ? '#FFE9B3' : hexMix(K.color, '#FFFFFF', 0.45), star: gold ? '#FFF8E6' : hexMix(K.color, '#FFFFFF', 0.85)
    };
  }
  function rgba(hex, a) { return 'rgba(' + [1, 3, 5].map(function (i) { return parseInt(hex.substr(i, 2), 16); }).join(',') + ',' + a + ')'; }
  // break the words into lines that fit; past `max` lines the last one ends with an ellipsis
  function wrapLines(x, text, width, max) {
    var words = String(text).replace(/\s+/g, ' ').trim().split(' '), lines = [], line = '';
    words.forEach(function (w) {
      var t = line ? line + ' ' + w : w;
      if (x.measureText(t).width <= width || !line) { line = t; } else { lines.push(line); line = w; }
    });
    if (line) { lines.push(line); }
    if (lines.length > max) {
      lines = lines.slice(0, max);
      var last = lines[max - 1];
      while (last.length > 1 && x.measureText(last + '…').width > width) { last = last.slice(0, -1); }
      lines[max - 1] = last.replace(/[\s,.;:]+$/, '') + '…';
    }
    return lines;
  }
  // Version 28 (Andrew's pick, "Glow edge" on the canvas "Still: share sticker ideas"): in a corner, a soft band of light
  // runs along the two edges with a crisp hairline inside it and a bloom where they meet; the words sit in that corner.
  // In the middle ("c"), the Line of light: the words centred over a line of light that spreads both ways from a bright
  // point. Drawn in the 360 × 640 units of a story at any scale (S = canvas width / 360). Returns the box it drew in, in
  // units, so the see-through sticker can be cut to its own edges (stickerCanvas), which keeps it sharp when Instagram
  // shrinks it and you stretch it back up. The words have only a small crisp shadow, no heavy glow.
  var SPOTS = { tl: 'Top left', tr: 'Top right', c: 'In the middle', bl: 'Bottom left', br: 'Bottom right' };
  function drawShare(cv, e) {
    var S = cv.width / 360, W = cv.width, H = cv.height, x = cv.getContext('2d');
    var spot = SPOTS[SH.corner] ? SH.corner : 'bl', mid = spot === 'c', top = spot.charAt(0) === 't', right = spot.charAt(1) === 'r';
    var box = { x0: 360, y0: 640, x1: 0, y1: 0 };
    var grow = function (a, b, c, d) { box.x0 = Math.min(box.x0, a, c); box.y0 = Math.min(box.y0, b, d); box.x1 = Math.max(box.x1, a, c); box.y1 = Math.max(box.y1, b, d); };
    var dot = function (cx, cy, r, fill) { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); };
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, W, H);
    if (SH.photo) {
      var iw = SH.photo.naturalWidth || SH.photo.width, ih = SH.photo.naturalHeight || SH.photo.height, k = Math.max(W / iw, H / ih);
      x.imageSmoothingQuality = 'high';
      x.drawImage(SH.photo, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
    }
    var deep = SH.photo ? 1 : 0.8;
    // Dark mode (version 28, Andrew's ask): for bright photos the whole sticker turns to ink, with a soft light haze
    // behind the words in place of the dark shade. Still turns it on by itself when your photo is bright where the
    // words go (photoBright), until you switch it yourself.
    var ink = '#14111F', P = SH.dark ? {
      line: hexMix(e.line, ink, 0.6), hi: ink, tag: hexMix(e.line, ink, 0.55), star: ink, text: '#16121F', soft: 'rgba(22,18,31,.82)',
      fut: '#7A5A12', past: '#A2473B', shade: '255,251,242', halo: 'rgba(255,253,248,.6)', glowA: 0.4
    } : {
      line: e.line, hi: e.hi, tag: e.tag, star: e.star, text: '#FFFFFF', soft: 'rgba(255,255,255,.85)',
      fut: '#FFE9B3', past: '#FFC2B8', shade: '8,6,16', halo: 'rgba(0,0,0,.45)', glowA: 0.55
    };
    // the words, laid out first so the shade and the line can fit round them
    var len = e.text.length, fs = mid ? (len <= 60 ? 32 : len <= 110 ? 27 : len <= 190 ? 22 : 19) : (len <= 60 ? 30 : len <= 110 ? 25 : len <= 190 ? 21 : 18), lh = fs * 1.16;
    var entryFont = (mid ? '' : 'italic ') + '400 ' + fs + 'px Newsreader, Georgia, serif', maxW = mid ? 288 : 278;
    x.setTransform(S, 0, 0, S, 0, 0);
    x.font = entryFont;
    var lines = wrapLines(x, e.text, maxW, fs >= 25 ? 6 : 9);
    var labH = e.label ? 13 : 0, gap = 8.4, footH = 16, lineH = mid ? 22 : 0;
    var total = labH + (e.label ? gap : 0) + lines.length * lh + (mid ? lineH : 3.6) + gap + footH;
    var tx = mid ? 180 : right ? 360 - 45.6 : 45.6, ty = mid ? Math.max(70, 268 - total / 2) : top ? 52.8 : 640 - 52.8 - total;
    var tw = mid ? Math.max.apply(null, lines.map(function (l) { return x.measureText(l).width; }).concat([252])) : maxW;
    if (mid) {
      // a soft round shade behind the words
      var cx = 180, cy = ty + total / 2, rx = tw / 2 + 60, ry = total / 2 + 54;
      x.setTransform(S * rx, 0, 0, S * ry, S * cx, S * cy);
      var sh = x.createRadialGradient(0, 0, 0, 0, 0, 1);
      sh.addColorStop(0, 'rgba(' + P.shade + ',' + (0.6 * deep).toFixed(2) + ')'); sh.addColorStop(0.58, 'rgba(' + P.shade + ',' + (0.3 * deep).toFixed(2) + ')'); sh.addColorStop(1, 'rgba(' + P.shade + ',0)');
      x.fillStyle = sh; x.fillRect(-1, -1, 2, 2);
      grow(cx - rx, cy - ry, cx + rx, cy + ry);
    } else {
      // a soft shade from the corner, then the glow edge, drawn for the bottom-left corner and mirrored
      var gx = right ? 360 : 0, gy = top ? 0 : 640, rr = SH.photo ? 500 : 340;
      x.setTransform(S, 0, 0, S, 0, 0);
      var cs = x.createRadialGradient(gx, gy, 0, gx, gy, rr);
      cs.addColorStop(0, 'rgba(' + P.shade + ',' + (0.62 * deep).toFixed(2) + ')'); cs.addColorStop(0.62, 'rgba(' + P.shade + ',' + (0.24 * deep).toFixed(2) + ')'); cs.addColorStop(1, 'rgba(' + P.shade + ',0)');
      x.fillStyle = cs; x.fillRect(right ? 360 - rr : 0, top ? 0 : 640 - rr, rr, rr);
      x.setTransform((right ? -1 : 1) * S, 0, 0, (top ? -1 : 1) * S, right ? W : 0, top ? H : 0);
      var Y0 = 288, CX = 19.2, CY = 620.8, R = 21.6, XE = 348;
      var gv = x.createLinearGradient(0, Y0, 0, CY);
      gv.addColorStop(0, rgba(P.line, 0)); gv.addColorStop(0.5, rgba(P.line, 0.85)); gv.addColorStop(1, P.hi);
      var gh = x.createLinearGradient(CX, 0, XE, 0);
      gh.addColorStop(0, P.hi); gh.addColorStop(0.5, rgba(P.line, 0.85)); gh.addColorStop(1, rgba(P.line, 0));
      var edge = function (width, alpha) {
        x.save(); x.globalAlpha = alpha; x.lineWidth = width; x.lineCap = 'round';
        x.strokeStyle = gv; x.beginPath(); x.moveTo(CX, Y0); x.lineTo(CX, CY - R); x.quadraticCurveTo(CX, CY, CX + R, CY); x.stroke();
        x.strokeStyle = gh; x.beginPath(); x.moveTo(CX + R, CY); x.lineTo(XE, CY); x.stroke();
        x.restore();
      };
      // the soft band: a real blur where the canvas has one, else a few widening strokes
      if ('filter' in x) { x.save(); x.filter = 'blur(' + (6 * S).toFixed(1) + 'px)'; edge(10.8, P.glowA); x.restore(); }
      else { edge(12, 0.1); edge(7, 0.16); edge(3.6, 0.24); }
      edge(1.44, 1);
      var bloom = x.createRadialGradient(CX + 4.8, CY - 4.8, 0, CX + 4.8, CY - 4.8, 40.8);
      bloom.addColorStop(0, rgba(P.hi, SH.dark ? 0.45 : 0.75)); bloom.addColorStop(0.4, rgba(P.line, 0.25)); bloom.addColorStop(1, rgba(P.line, 0));
      dot(CX + 4.8, CY - 4.8, 40.8, bloom);
      starOn(x, CX + 4.8, CY - 4.8, 13, P.star);
      var mx = function (v) { return right ? 360 - v : v; }, my = function (v) { return top ? 640 - v : v; };
      grow(mx(0), my(Y0 - 8), mx(XE + 6), my(640));
      grow(mx(0), my(640 - rr), mx(rr), my(640));
    }
    // the words, never mirrored
    x.setTransform(S, 0, 0, S, 0, 0);
    var align = mid ? 'center' : right ? 'right' : 'left';
    x.textAlign = align; x.textBaseline = 'alphabetic';
    var crisp = function (blur, paint) { x.save(); x.shadowColor = P.halo; x.shadowBlur = blur * S; x.shadowOffsetY = (SH.dark ? 0 : 1.2) * S; paint(); x.restore(); };
    var y = ty;
    if (e.label) {
      // a long top line of your own gets smaller to fit (down to 10px), then ends with an ellipsis
      var ls = 13;
      x.font = '600 13px "Roboto Flex", system-ui, sans-serif';
      while (ls > 10 && x.measureText(e.label).width > maxW) { ls -= 0.5; x.font = '600 ' + ls + 'px "Roboto Flex", system-ui, sans-serif'; }
      var lab = wrapLines(x, e.label, maxW, 1)[0] || '';
      crisp(2.4, function () { x.fillStyle = P.tag; x.fillText(lab, tx, y + 11); });
      y += labH + gap;
    }
    x.font = entryFont;
    lines.forEach(function (l, i) { crisp(3.6, function () { x.fillStyle = P.text; x.fillText(l, tx, y + i * lh + fs * 0.86); }); });
    y += lines.length * lh;
    if (mid) {
      // the line of light, spreading both ways from a bright point
      var ly = y + 11, lw = 252, gl = x.createLinearGradient(180 - lw / 2, 0, 180 + lw / 2, 0);
      gl.addColorStop(0, rgba(P.line, 0)); gl.addColorStop(0.5, SH.dark ? P.hi : P.line); gl.addColorStop(1, rgba(P.line, 0));
      x.save(); x.shadowColor = rgba(P.line, SH.dark ? 0.35 : 0.55); x.shadowBlur = 7 * S; x.fillStyle = gl; x.fillRect(180 - lw / 2, ly - 1.2, lw, 2.4); x.restore();
      var pg = x.createRadialGradient(180, ly, 0, 180, ly, 14);
      pg.addColorStop(0, rgba(P.hi, SH.dark ? 0.5 : 0.9)); pg.addColorStop(0.45, rgba(P.line, 0.3)); pg.addColorStop(1, rgba(P.line, 0));
      dot(180, ly, 14, pg); starOn(x, 180, ly, 12, P.star);
      y += lineH;
    } else { y += 3.6; }
    y += gap;
    // the footer: the day's balance (a switch), the Still mark and the day
    var parts = [], small = '400 13.2px "Roboto Flex", system-ui, sans-serif', bold = '600 13.2px "Roboto Flex", system-ui, sans-serif', serif = '400 15.6px Newsreader, Georgia, serif', soft = P.soft;
    if (SH.bal) { parts.push({ t: 'Future ', f: small, c: soft }, { t: String(e.future), f: bold, c: P.fut }, { t: ', past ', f: small, c: soft }, { t: String(e.past), f: bold, c: P.past }, { t: '    ', f: small, c: soft }); }
    parts.push({ t: 'Still', f: serif, c: P.text }, { t: ', day ' + e.dayN, f: small, c: soft });
    var fw = parts.reduce(function (n, q) { x.font = q.f; return n + x.measureText(q.t).width; }, 0);
    var fx = mid ? 180 - fw / 2 : right ? tx - fw : tx;
    x.textAlign = 'left';
    parts.forEach(function (q) { x.font = q.f; crisp(2.4, function () { x.fillStyle = q.c; x.fillText(q.t, fx, y + 12); }); fx += x.measureText(q.t).width; });
    var bx0 = mid ? 180 - tw / 2 : right ? tx - maxW : tx, bx1 = mid ? 180 + tw / 2 : right ? tx : tx + maxW;
    grow(bx0 - 6, ty - 6, bx1 + 6, y + footH + 6);
    x.setTransform(1, 0, 0, 1, 0, 0);
    return box;
  }
  // The see-through sticker, cut to its own edges and drawn at 4× (1440 wide for the whole story), so it stays sharp
  // when it is scaled up in a story. A corner sticker keeps the margin to the two edges, so it lines up with the corner.
  function stickerCanvas(e) {
    var S = 4, big = document.createElement('canvas');
    big.width = 360 * S; big.height = 640 * S;
    var b = drawShare(big, e);
    var x0 = Math.max(0, Math.floor(b.x0)), y0 = Math.max(0, Math.floor(b.y0)), x1 = Math.min(360, Math.ceil(b.x1)), y1 = Math.min(640, Math.ceil(b.y1));
    var out = document.createElement('canvas');
    out.width = Math.max(1, (x1 - x0) * S); out.height = Math.max(1, (y1 - y0) * S);
    out.getContext('2d').drawImage(big, x0 * S, y0 * S, out.width, out.height, 0, 0, out.width, out.height);
    big.width = big.height = 1;
    return out;
  }
  var shFonts = null;
  function shareFontsReady() {
    if (!shFonts) {
      shFonts = document.fonts && document.fonts.load ? Promise.all(['italic 400 30px Newsreader', '400 30px Newsreader', '400 15px Newsreader', '600 13px "Roboto Flex"', '400 13px "Roboto Flex"'].map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
    }
    return shFonts;
  }
  function paintShare() {
    var e = SH.e = shareEntry();
    if (!e) { closeSheet('sheet-share'); return; }
    var sheet = $('sheet-share');
    sheet.style.setProperty('--c', e.line); $('sh-go').style.setProperty('--b', e.line);
    $('sh-sub').textContent = SH.photo ? 'Tap a spot on the photo to move your words.' : 'Tap a spot to move your words. The rest is see-through.';
    Array.prototype.forEach.call($('sh-corners').children, function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-c') === SH.corner)); b.tabIndex = b.getAttribute('data-c') === SH.corner ? 0 : -1; });
    $('sh-bal').setAttribute('aria-checked', SH.bal ? 'true' : 'false');
    $('sh-dark').setAttribute('aria-checked', SH.dark ? 'true' : 'false');
    var auto = !!(SH.photo && !SH.darkSet && SH.dark);
    $('sh-dark-sub').textContent = auto ? 'On, because your photo is bright there' : ''; $('sh-dark-sub').hidden = !auto;
    $('sh-bal-sub').textContent = 'Future ' + e.future + ' · Past ' + e.past;
    var changed = e.text !== e.orig || e.label !== e.defLabel;
    $('sh-words-btn').setAttribute('aria-expanded', SH.words ? 'true' : 'false');
    $('sh-words-sub').textContent = SH.words ? 'Done' : changed ? 'Changed' : 'Change them';
    $('sh-words').hidden = !SH.words;
    $('sh-words').style.setProperty('--c', e.line);
    if (SH.words) {
      var ideas = tagIdeas(e.kind, e.today), cur = e.label, sig = ideas.join('|');
      if ($('sh-tags').getAttribute('data-sig') !== sig) {
        $('sh-tags').setAttribute('data-sig', sig);
        $('sh-tags').innerHTML = ideas.map(function (t) { return '<button type="button" class="chip" data-tag="' + esc(t) + '" aria-pressed="false"><i></i>' + (t ? esc(t) : 'No top line') + '</button>'; }).join('');
      }
      Array.prototype.forEach.call($('sh-tags').children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-tag') === cur)); });
      $('sh-words-reset').hidden = !changed;
    }
    $('sh-photo-sub').textContent = SH.photo ? 'Change it' : 'Add one';
    $('sh-photo-x').hidden = !SH.photo;
    $('sh-preview').classList.toggle('has-photo', !!SH.photo);
    $('sh-preview').classList.toggle('ink', !!SH.dark);
    $('sh-copy').hidden = !!SH.photo || !(window.ClipboardItem && navigator.clipboard && navigator.clipboard.write);
    drawShare($('sh-canvas'), e);
    shareFontsReady().then(function () { if (SH.e === e && $('sheet-share').classList.contains('open')) { drawShare($('sh-canvas'), e); } });
  }
  function openShare(table, id) {
    if (!findEntry(table, id)) { return; }
    SH.table = table; SH.id = id; SH.darkSet = false; SH.dark = false; SH.text = null; SH.words = false; dropPhoto();
    paintShare();
    openSheet('sheet-share');
  }
  function dropPhoto() { if (SH.photoUrl) { try { URL.revokeObjectURL(SH.photoUrl); } catch (e) {} } SH.photo = null; SH.photoUrl = null; if (!SH.darkSet) { SH.dark = false; } }
  // Is the photo bright where the words go? Then the sticker turns dark by itself (until you flip the switch yourself).
  function photoBright(spot) {
    if (!SH.photo) { return false; }
    try {
      var c = document.createElement('canvas'), g; c.width = 36; c.height = 64; g = c.getContext('2d');
      var iw = SH.photo.naturalWidth || SH.photo.width, ih = SH.photo.naturalHeight || SH.photo.height, k = Math.max(36 / iw, 64 / ih);
      g.drawImage(SH.photo, (36 - iw * k) / 2, (64 - ih * k) / 2, iw * k, ih * k);
      var r = spot === 'c' ? [4, 16, 32, 44] : [spot.charAt(1) === 'r' ? 14 : 0, spot.charAt(0) === 't' ? 0 : 30, spot.charAt(1) === 'r' ? 36 : 22, spot.charAt(0) === 't' ? 34 : 64];
      var d = g.getImageData(r[0], r[1], r[2] - r[0], r[3] - r[1]).data, sum = 0, n = d.length / 4;
      for (var i = 0; i < d.length; i += 4) { sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; }
      return sum / n > 0.58;
    } catch (e) { return false; }
  }
  function autoDark() { if (!SH.darkSet) { SH.dark = photoBright(SH.corner); } }
  $('sh-corners').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-c]');
    if (!b) { return; }
    SH.corner = b.getAttribute('data-c'); keepShare(); autoDark(); paintShare();
  });
  $('sh-corners').addEventListener('keydown', function (ev) {
    var order = ['tl', 'tr', 'c', 'bl', 'br'], i = Math.max(0, order.indexOf(SH.corner));
    var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!step) { return; }
    ev.preventDefault();
    SH.corner = order[(i + step + 5) % 5]; keepShare(); autoDark(); paintShare();
    try { $('sh-corners').querySelector('[data-c="' + SH.corner + '"]').focus(); } catch (err) {}
  });
  $('sh-bal').addEventListener('click', function () { SH.bal = !SH.bal; keepShare(); paintShare(); });
  $('sh-dark').addEventListener('click', function () { SH.dark = !SH.dark; SH.darkSet = true; paintShare(); });
  // Change the words
  var shRaf = 0;
  function sharePaintSoon() { if (!shRaf) { shRaf = requestAnimationFrame(function () { shRaf = 0; paintShare(); }); } }
  function fillWords() {
    var e = shareEntry();
    if (!e) { return; }
    $('sh-tag').value = e.label; $('sh-text').value = e.text; fitShareText();
  }
  function fitShareText() { var t = $('sh-text'); t.style.height = 'auto'; t.style.height = Math.min(220, Math.max(96, t.scrollHeight + 2)) + 'px'; }
  function setTag(v) {
    var e = SH.e || shareEntry();
    if (!e) { return; }
    v = String(v).slice(0, 48);
    if (v.trim() === e.defLabel) { delete SH.tags[e.kind]; } else { SH.tags[e.kind] = v; }
    keepShare();
  }
  $('sh-words-btn').addEventListener('click', function () {
    SH.words = !SH.words; paintShare();
    if (SH.words) {
      fillWords();
      if (canMove($('sh-words'))) { rise($('sh-words')); }
    }
  });
  $('sh-tag').addEventListener('input', function () { setTag($('sh-tag').value); sharePaintSoon(); });
  $('sh-text').addEventListener('input', function () {
    var e = SH.e || shareEntry(), v = $('sh-text').value;
    SH.text = e && v.trim() === e.orig.trim() ? null : v;
    fitShareText(); sharePaintSoon();
  });
  $('sh-text').addEventListener('blur', function () { if (!$('sh-text').value.trim()) { SH.text = null; fillWords(); paintShare(); } });
  $('sh-tags').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-tag]');
    if (!b) { return; }
    setTag(b.getAttribute('data-tag')); paintShare(); $('sh-tag').value = SH.e ? SH.e.label : '';
  });
  $('sh-words-reset').addEventListener('click', function () {
    var e = SH.e || shareEntry();
    if (!e) { return; }
    delete SH.tags[e.kind]; SH.text = null; keepShare(); paintShare(); fillWords();
    toast('Back to the original words.');
  });
  $('sh-photo').addEventListener('click', function () { $('sh-file').value = ''; $('sh-file').click(); });
  $('sh-photo-x').addEventListener('click', function () { dropPhoto(); paintShare(); });
  $('sh-file').addEventListener('change', function () {
    var f = $('sh-file').files && $('sh-file').files[0];
    if (!f) { return; }
    if (!/^image\//.test(f.type)) { toast('That file isn’t a photo.'); return; }
    var url = URL.createObjectURL(f), img = new Image();
    img.onload = function () { dropPhoto(); SH.photo = img; SH.photoUrl = url; autoDark(); paintShare(); };
    img.onerror = function () { URL.revokeObjectURL(url); toast('That photo couldn’t be opened. Try another one.'); };
    img.src = url;
  });
  function shareFile() {
    var e = SH.e;
    return shareFontsReady().then(function () {
      // with a photo: the whole story as one JPEG; without: the sticker cut to its own edges at 4×
      var cv = $('sh-canvas');
      if (SH.photo) { drawShare(cv, e); } else { cv = stickerCanvas(e); }
      return new Promise(function (resolve, reject) {
        var type = SH.photo ? 'image/jpeg' : 'image/png';
        cv.toBlob(function (blob) {
          if (!blob) { reject(new Error('blob')); return; }
          var name = 'still-' + (e.kind === 'gratitude' ? 'gratitude' : 'moment') + '-' + e.key + (SH.photo ? '.jpg' : '.png');
          var file;
          try { file = new File([blob], name, { type: type }); } catch (err) { file = blob; file.name = name; }
          resolve(file);
        }, type, 0.95);
      });
    });
  }
  function saveFile(file) {
    var url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url; a.download = file.name || 'still.png';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function shareBusy(on) { SH.busy = on; $('sh-go').disabled = on; $('sh-save').disabled = on; }
  $('sh-go').addEventListener('click', function () {
    if (SH.busy || !SH.e) { return; }
    shareBusy(true);
    shareFile().then(function (file) {
      if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file] }).then(function () { closeSheet('sheet-share'); }, function (err) {
          if (err && err.name === 'AbortError') { return; }
          saveFile(file); toast('Saved the image. Share it from your photos.');
        });
      }
      saveFile(file); toast('This phone can’t share from here, so the image was saved instead.');
    }).catch(function () { toast('That didn’t work. Try again.'); }).then(function () { shareBusy(false); });
  });
  $('sh-save').addEventListener('click', function () {
    if (SH.busy || !SH.e) { return; }
    shareBusy(true);
    shareFile().then(function (file) { saveFile(file); toast(SH.photo ? 'Image saved.' : 'Sticker saved. It’s see-through, so lay it over any photo.'); })
      .catch(function () { toast('That didn’t work. Try again.'); }).then(function () { shareBusy(false); });
  });
  $('sh-copy').addEventListener('click', function () {
    if (SH.busy || !SH.e) { return; }
    var e = SH.e;
    var png = shareFontsReady().then(function () { var cv = stickerCanvas(e); return new Promise(function (resolve, reject) { cv.toBlob(function (b) { if (b) { resolve(b); } else { reject(new Error('blob')); } }, 'image/png'); }); });
    try {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).then(function () { toast('Copied. Paste it as a sticker in your story.'); }, function () { toast('This phone wouldn’t copy it. Use Save image instead.'); });
    } catch (err) { toast('This phone wouldn’t copy it. Use Save image instead.'); }
  });
  $('edit-share').addEventListener('click', function () {
    if (!editing) { return; }
    var t = editing.table, id = editing.id, em = findEntry(t, id);
    if (em && $('edit-text').value.trim() === em.text) { editing = null; }
    closeSheet('sheet-edit');
    setTimeout(function () { openShare(t, id); }, reduceMotion ? 0 : 200);
  });

  // Meditate
  // the moon: lit from the left like every moon in Still, filling from a thin crescent to full over a session
  var MOON = { cx: 120, cy: 120, ring: 110 };
  (function buildTicks() {
    var h = '';
    for (var i = 0; i < 60; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 30, big = i % 5 === 0, r1 = MOON.ring - 2, r2 = r1 - (big ? 8 : 4.5);
      h += '<line class="mtick' + (big ? ' big' : '') + '" stroke-width="' + (big ? 1.4 : 1) + '" x1="' + (MOON.cx + r1 * Math.cos(a)).toFixed(2) + '" y1="' + (MOON.cy + r1 * Math.sin(a)).toFixed(2) + '" x2="' + (MOON.cx + r2 * Math.cos(a)).toFixed(2) + '" y2="' + (MOON.cy + r2 * Math.sin(a)).toFixed(2) + '"/>';
    }
    $('d-ticks').innerHTML = h;
  })();
  var tickEls = $('d-ticks').querySelectorAll('.mtick'), ticksLit = -1;
  // f: how much of the moon is lit; p: how far through the session (moves the star round the ring and lights the marks)
  function paintMoon(f, p) {
    var mx = $('d-moon').firstChild;
    if (!mx) { $('d-moon').innerHTML = moonHtml(f, 128); mx = $('d-moon').firstChild; }
    mx.querySelector('path').setAttribute('d', moonDark(f, 'r'));
    mx.style.setProperty('--mg', moonGlow(f));
    var a = -Math.PI / 2 + p * Math.PI * 2;
    $('d-sun').setAttribute('transform', 'translate(' + (MOON.cx + MOON.ring * Math.cos(a)).toFixed(2) + ' ' + (MOON.cy + MOON.ring * Math.sin(a)).toFixed(2) + ')');
    var n = Math.min(60, Math.floor(p * 60 + 0.0001));
    if (n !== ticksLit) { for (var i = 0; i < tickEls.length; i++) { tickEls[i].classList.toggle('on', i < n); } ticksLit = n; }
  }
  var IDLE_PHASE = 0.3;
  paintMoon(IDLE_PHASE, 0);
  var MIN_OPTS = [];
  for (var mi = 1; mi <= 60; mi++) { MIN_OPTS.push(mi); }
  MIN_OPTS.push(75, 90, 120);
  var SOUNDS = ['Silence', 'Deep hum', 'Soft rain', 'Ocean waves', 'Night wind'];
  var BELLS = ['Singing bowl', 'Temple bell', 'Soft chimes', 'Deep gong', 'No bell'];
  var med = { mins: 10, sound: 'Silence', bell: 'Singing bowl', vol: 80, running: false, end: 0, timer: null, lock: null };
  try {
    var ms0 = JSON.parse(localStorage.getItem('still2-meditate') || 'null');
    if (ms0) {
      if (ms0.mins) { med.mins = ms0.mins; } else if (ms0.pick != null) { med.mins = [3, 5, 10, 20, 30][ms0.pick] || 10; }
      if (typeof ms0.sound === 'string' && SOUNDS.indexOf(ms0.sound) >= 0) { med.sound = ms0.sound; } else if (typeof ms0.sound === 'number') { med.sound = ['Silence', 'Deep hum', 'Soft rain'][ms0.sound] || 'Silence'; }
      if (typeof ms0.bell === 'string' && BELLS.indexOf(ms0.bell) >= 0) { med.bell = ms0.bell; } else if (ms0.bell === false) { med.bell = 'No bell'; }
      if (typeof ms0.vol === 'number') { med.vol = Math.max(0, Math.min(100, ms0.vol)); }
    }
  } catch (e) {}
  if (MIN_OPTS.indexOf(med.mins) < 0) { med.mins = 10; }
  function saveMed() { try { localStorage.setItem('still2-meditate', JSON.stringify({ mins: med.mins, sound: med.sound, bell: med.bell, vol: med.vol })); } catch (e) {} }

  // the minute wheel sits under the moon: swipe up or down, the middle number is the one you get
  var wheel = $('d-wheel'), ITEM = 42, wheelIdx = MIN_OPTS.indexOf(med.mins), wheelSettle = null, wheelTick = false;
  wheel.innerHTML = '<div class="wheel-row">' + MIN_OPTS.map(function (m, i) { return '<button type="button" class="wheel-item" data-i="' + i + '" aria-label="' + plural(m, 'minute') + '" aria-pressed="false" tabindex="-1">' + m + '</button>'; }).join('') + '</div>';
  var wheelItems = wheel.querySelectorAll('.wheel-item');
  function paintWheel() {
    var c = wheel.scrollTop / ITEM;
    var lo = Math.max(0, Math.floor(c) - 3), hi = Math.min(wheelItems.length - 1, Math.ceil(c) + 3);
    for (var i = lo; i <= hi; i++) {
      var d = Math.min(1.6, Math.abs(i - c));
      wheelItems[i].style.transform = 'scale(' + Math.max(0.3, 1 - d * 0.7).toFixed(3) + ')';
      wheelItems[i].style.opacity = Math.max(0.12, 1 - d * 0.5).toFixed(3);
    }
  }
  function setWheelIdx(i, quiet) {
    i = Math.max(0, Math.min(MIN_OPTS.length - 1, i));
    // a wheel that settles back on the same length changes nothing (the finished full moon used to reset here)
    if (!quiet && i === wheelIdx && wheelItems[i] && wheelItems[i].getAttribute('aria-pressed') === 'true') { return; }
    if (wheelItems[wheelIdx]) { wheelItems[wheelIdx].setAttribute('aria-pressed', 'false'); wheelItems[wheelIdx].tabIndex = -1; }
    wheelIdx = i;
    wheelItems[i].setAttribute('aria-pressed', 'true'); wheelItems[i].tabIndex = 0;
    if (med.mins !== MIN_OPTS[i]) { med.mins = MIN_OPTS[i]; saveMed(); }
    if (!med.running) { $('d-clock').textContent = med.mins + ':00'; if (!quiet) { $('d-sub').textContent = med.mins === 1 ? 'minute' : 'minutes'; paintMoon(IDLE_PHASE, 0); } }
  }
  function scrollWheelTo(i, smooth) {
    var top = i * ITEM;
    if (smooth && !reduceMotion && wheel.scrollTo) { wheel.scrollTo({ top: top, behavior: 'smooth' }); } else { wheel.scrollTop = top; paintWheel(); }
  }
  wheel.addEventListener('scroll', function () {
    if (!wheelTick) { wheelTick = true; requestAnimationFrame(function () { wheelTick = false; paintWheel(); }); }
    clearTimeout(wheelSettle);
    wheelSettle = setTimeout(function () { setWheelIdx(Math.round(wheel.scrollTop / ITEM)); }, 110);
  }, { passive: true });
  wheel.addEventListener('click', function (e) {
    var b = e.target.closest('.wheel-item');
    if (!b || med.running) { return; }
    var i = +b.getAttribute('data-i'); setWheelIdx(i); scrollWheelTo(i, true);
  });
  wheel.addEventListener('keydown', function (e) {
    var step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!step || med.running) { return; }
    e.preventDefault();
    setWheelIdx(wheelIdx + step); scrollWheelTo(wheelIdx, true);
    try { wheelItems[wheelIdx].focus({ preventScroll: true }); } catch (err) {}
  });

  function paintMed() {
    $('d-sound-val').textContent = med.sound;
    $('d-bell-val').textContent = med.bell;
    $('d-vol').value = med.vol;
    $('d-vol').style.setProperty('--v', med.vol + '%');
    $('d-run').textContent = med.running ? 'End early' : 'Begin';
    $('d-run').classList.toggle('running', med.running);
    $('d-shape').classList.toggle('breathing', med.running);
    paintSat();
    setWheelIdx(MIN_OPTS.indexOf(med.mins), true);
    if (current === 'meditate') { scrollWheelTo(wheelIdx, false); }
  }

  // sound: everything is made on the phone, so it works offline
  var AC = null, OUT = null, amb = null;
  function audio() {
    if (!AC) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) { return null; }
      AC = new C();
      var comp = AC.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.4;
      OUT = AC.createGain();
      OUT.connect(comp); comp.connect(AC.destination);
      setVolume();
    }
    if (AC.state === 'suspended') { AC.resume(); }
    return AC;
  }
  function setVolume() { if (OUT) { var v = med.vol / 100; OUT.gain.setTargetAtTime(v * v * 2.2, AC.currentTime, 0.05); } }
  $('d-vol').addEventListener('input', function () { med.vol = +this.value; this.style.setProperty('--v', med.vol + '%'); setVolume(); });
  $('d-vol').addEventListener('change', saveMed);
  var NOISE = {};
  function noise(kind) {
    if (NOISE[kind]) { return NOISE[kind]; }
    var len = 4 * AC.sampleRate, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else { d[i] = w; }
    }
    var fade = Math.floor(AC.sampleRate * 0.05);
    for (var j = 0; j < fade; j++) { var k = j / fade; d[j] *= k; d[len - 1 - j] *= k; }
    NOISE[kind] = buf;
    return buf;
  }
  function stopAmbient(fast) {
    if (!amb || !AC) { return; }
    var a = amb; amb = null;
    try { a.master.gain.cancelScheduledValues(AC.currentTime); a.master.gain.setTargetAtTime(0, AC.currentTime, fast ? 0.08 : 0.5); } catch (e) {}
    setTimeout(function () { a.nodes.forEach(function (n) { try { n.stop(); } catch (e) {} }); try { a.master.disconnect(); } catch (e) {} }, fast ? 600 : 2600);
  }
  function startAmbient(kind, fadeIn) {
    stopAmbient(true);
    var ac = audio();
    if (!ac || kind === 'Silence') { return; }
    var t = ac.currentTime, master = ac.createGain(), nodes = [];
    master.gain.setValueAtTime(0, t);
    master.gain.linearRampToValueAtTime(1, t + (fadeIn || 2.5));
    master.connect(OUT);
    function osc(type, f, g, dest) { var o = ac.createOscillator(), gn = ac.createGain(); o.type = type; o.frequency.value = f; gn.gain.value = g; o.connect(gn); gn.connect(dest || master); o.start(); nodes.push(o); return gn; }
    function src(buf) { var s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); nodes.push(s); return s; }
    function lfo(rate, depth, param) { var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); nodes.push(o); }
    if (kind === 'Deep hum') {
      var swell = ac.createGain(); swell.gain.value = 0.8; swell.connect(master);
      lfo(0.07, 0.18, swell.gain);
      osc('sine', 55, 0.16, swell); osc('sine', 110, 0.3, swell); osc('sine', 110.6, 0.16, swell); osc('sine', 165, 0.12, swell); osc('sine', 220, 0.06, swell); osc('triangle', 330, 0.02, swell);
    } else if (kind === 'Soft rain') {
      var hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g1 = ac.createGain();
      hp.type = 'highpass'; hp.frequency.value = 500; lp.type = 'lowpass'; lp.frequency.value = 7000; g1.gain.value = 0.32;
      src(noise('white')).connect(hp); hp.connect(lp); lp.connect(g1); g1.connect(master);
      var lp2 = ac.createBiquadFilter(), g2 = ac.createGain(); lp2.type = 'lowpass'; lp2.frequency.value = 900; g2.gain.value = 0.5;
      src(noise('brown')).connect(lp2); lp2.connect(g2); g2.connect(master);
    } else if (kind === 'Ocean waves') {
      var wl = ac.createBiquadFilter(), wg = ac.createGain();
      wl.type = 'lowpass'; wl.frequency.value = 650; wl.Q.value = 0.4; wg.gain.value = 0.5;
      src(noise('brown')).connect(wl); wl.connect(wg); wg.connect(master);
      lfo(0.09, 450, wl.frequency); lfo(0.09, 0.42, wg.gain);
      var foam = ac.createBiquadFilter(), fg = ac.createGain(); foam.type = 'bandpass'; foam.frequency.value = 2500; foam.Q.value = 0.5; fg.gain.value = 0.04;
      src(noise('white')).connect(foam); foam.connect(fg); fg.connect(master); lfo(0.09, 0.035, fg.gain);
    } else if (kind === 'Night wind') {
      var bp = ac.createBiquadFilter(), bg = ac.createGain();
      bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 1.6; bg.gain.value = 0.7;
      src(noise('brown')).connect(bp); bp.connect(bg); bg.connect(master);
      lfo(0.045, 260, bp.frequency); lfo(0.031, 0.3, bg.gain);
    }
    amb = { master: master, nodes: nodes };
  }
  function strike(t, parts, decay, attack) {
    parts.forEach(function (p) {
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine'; o.frequency.value = p[0];
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p[1], t + (attack || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + decay * (p[2] || 1));
      o.connect(g); g.connect(OUT); o.start(t); o.stop(t + decay * (p[2] || 1) + 0.1);
    });
  }
  function ring(kind, once) {
    var ac = audio();
    if (!ac || kind === 'No bell') { return; }
    var t = ac.currentTime + 0.05, n = once ? 1 : 3, i;
    for (i = 0; i < n; i++) {
      var at = t + i * (kind === 'Soft chimes' ? 2.4 : 4.5), lvl = 1 - i * 0.18;
      if (kind === 'Singing bowl') {
        strike(at, [[216, 0.42 * lvl], [216.8, 0.2 * lvl], [586, 0.16 * lvl, 0.7], [587.4, 0.08 * lvl, 0.7], [1112, 0.06 * lvl, 0.45], [1780, 0.025 * lvl, 0.3]], 12, 0.02);
      } else if (kind === 'Temple bell') {
        strike(at, [[196, 0.22 * lvl], [392, 0.36 * lvl, 0.8], [466, 0.14 * lvl, 0.6], [588, 0.12 * lvl, 0.5], [784, 0.1 * lvl, 0.4], [1176, 0.04 * lvl, 0.25]], 9, 0.004);
      } else if (kind === 'Soft chimes') {
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, j) { strike(at + j * 0.32, [[f, 0.2 * lvl], [f * 2.01, 0.05 * lvl, 0.5]], 4.5, 0.004); });
      } else if (kind === 'Deep gong') {
        strike(at, [[73, 0.4 * lvl], [111, 0.24 * lvl, 0.9], [148, 0.16 * lvl, 0.8], [200, 0.1 * lvl, 0.6], [248, 0.07 * lvl, 0.5], [391, 0.03 * lvl, 0.35]], 16, 0.12);
      }
    }
  }

  // choosing a sound or bell: tap one to hear it
  var pick = null, previewTimer = null;
  function openPicker(kind) {
    pick = kind;
    var list = kind === 'sound' ? SOUNDS : BELLS, cur = kind === 'sound' ? med.sound : med.bell;
    $('pick-title').textContent = kind === 'sound' ? 'Sound while you sit' : 'Bell at the end';
    $('pick-list').innerHTML = list.map(function (name) {
      var on = name === cur;
      return '<button type="button" class="pick-row" role="radio" aria-checked="' + on + '" data-name="' + esc(name) + '"><span class="pick-star" aria-hidden="true"></span><span>' + esc(name) + '</span></button>';
    }).join('');
    openSheet('sheet-pick');
  }
  function stopPreview() { clearTimeout(previewTimer); if (!med.running) { stopAmbient(true); } }
  $('pick-list').addEventListener('click', function (e) {
    var b = e.target.closest('.pick-row');
    if (!b) { return; }
    var name = b.getAttribute('data-name');
    Array.prototype.forEach.call($('pick-list').children, function (r) { r.setAttribute('aria-checked', String(r === b)); });
    if (pick === 'sound') {
      med.sound = name;
      if (med.running) { startAmbient(name, 1.2); }
      else { startAmbient(name, 0.6); clearTimeout(previewTimer); previewTimer = setTimeout(function () { if (!med.running) { stopAmbient(); } }, 5000); }
    } else {
      med.bell = name; ring(name, true);
    }
    saveMed(); paintMed();
  });
  Array.prototype.forEach.call(document.querySelectorAll('#sheet-pick [data-close]'), function (el) { el.addEventListener('click', stopPreview); });
  $('d-sound').addEventListener('click', function () { audio(); openPicker('sound'); });
  $('d-bell').addEventListener('click', function () { audio(); openPicker('bell'); });

  // a session: everything else fades away, just the circle and the countdown
  function focusShift() {
    var s = $('d-shape'), page = $('page-meditate');
    s.style.removeProperty('--fy');
    var sr = s.getBoundingClientRect(), pr = page.getBoundingClientRect();
    s.style.setProperty('--fy', Math.round((pr.top + pr.height * 0.45) - (sr.top + sr.height / 2)) + 'px');
  }
  function keepAwake() {
    try {
      if (!navigator.wakeLock) { return; }
      navigator.wakeLock.request('screen').then(function (l) {
        med.lock = l;
        l.addEventListener('release', function () { if (med.lock === l) { med.lock = null; } });
      }).catch(function () {});
    } catch (e) {}
  }
  function tick() {
    var total = med.mins * 60, leftMs = Math.max(0, med.end - Date.now()), left = Math.round(leftMs / 1000);
    var p = Math.min(1, 1 - leftMs / (total * 1000));
    $('d-clock').textContent = Math.floor(left / 60) + ':' + pad(left % 60);
    paintMoon(0.03 + 0.97 * p, p);
    if (left <= 0) { finishMed(true); }
  }
  function finishMed(done, fromBack) {
    if (!med.running) { return; }
    // the time you sat counts even when you end early, from the first full minute (version 32)
    var sat = done ? med.mins : Math.min(med.mins, Math.floor((Date.now() - (med.end - med.mins * 60000)) / 60000));
    clearInterval(med.timer); med.timer = null; med.running = false;
    stopAmbient();
    if (done) { ring(med.bell); }
    try { if (med.lock) { med.lock.release(); } } catch (e) {}
    med.lock = null;
    app.classList.remove('focus');
    if (!fromBack) { popLayer(); }
    paintMed();
    $('d-sub').textContent = med.mins === 1 ? 'minute' : 'minutes';
    $('d-clock').textContent = done ? '0:00' : med.mins + ':00';
    paintMoon(done ? 1 : IDLE_PHASE, done ? 1 : 0);
    if (sat >= 1) { stillness(sat, done); }
    paintSat();
  }
  // Stillness finished (version 25): when a session runs to its end, a light runs once round the 60 marks, a ring of
  // light leaves the full moon, and the words under it say how long you sat. Your first sit and each new full hour get their own
  // line. It clears after a few seconds or on Begin. Every sit is kept and backed up (version 32, DB.sits); the total shows on
  // Meditate and in Patterns.
  var MED_LOG = 'still2-med-log', stillTimer = null;
  function satTotal() { return live(DB.sits).reduce(function (t, s) { t.minutes += s.minutes || 0; t.sits += s.sits || 1; return t; }, { minutes: 0, sits: 0 }); }
  function satWords(m) { var h = Math.floor(m / 60), r = m % 60; return h ? plural(h, 'hour') + (r ? ' ' + plural(r, 'minute') : '') : plural(m, 'minute'); }
  function paintSat() { var t = satTotal(), el = $('d-total'); el.textContent = t.minutes ? satWords(t.minutes) + ' of stillness so far' : ''; }
  // what this phone had counted before version 32 comes along as one row
  (function () {
    if (DEMO) { return; }
    try {
      var old = JSON.parse(localStorage.getItem(MED_LOG) || 'null');
      if (!old || !(old.minutes > 0)) { return; }
      var now = new Date().toISOString();
      DB.sits.push({ id: uid(), at: now, minutes: Math.min(100000, Math.round(old.minutes)), sits: Math.max(1, Math.min(100000, old.sessions | 0)), updated_at: now, synced: false });
      if (persist()) { localStorage.removeItem(MED_LOG); } else { DB.sits.pop(); }
    } catch (e) {}
  })();
  function stillness(mins, full) {
    var was = satTotal(), now = new Date().toISOString();
    DB.sits.unshift({ id: uid(), at: now, minutes: mins, sits: 1, updated_at: now, synced: false });
    persist(); keepStorage(); dirtyAll(); syncSoon(400);
    var after = was.minutes + mins, hours = Math.floor(after / 60);
    $('d-cele-t').textContent = (mins === 1 ? '1 minute' : mins + ' minutes') + ' of stillness.';
    $('d-cele-s').textContent = !was.sits ? 'Your first sit.' : hours > Math.floor(was.minutes / 60) ? (hours === 1 ? 'That makes your first full hour.' : 'That makes ' + hours + ' hours of stillness.') : full ? 'Full moon. Well sat.' : 'It all counts.';
    var c = $('d-cele'), box = c.parentNode;
    c.hidden = false; box.classList.add('sat');
    if (canMove(c) && !full) { rise($('d-cele-t'), 500, 12); rise($('d-cele-s'), 640, 8); }
    else if (canMove(c)) {
      Array.prototype.forEach.call(tickEls, function (t, i) { move(t, [{ opacity: 0.2 }, { opacity: 1, offset: 0.6 }, { opacity: 0.9 }], { duration: 360, delay: 150 + i * 13, easing: 'ease', fill: 'backwards' }); });
      move($('d-wave'), [{ opacity: 0.9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.7)' }], { duration: 1200, delay: 950, easing: 'cubic-bezier(0, 0, .3, 1)', fill: 'none' });
      move($('d-moon').firstChild, [{ transform: 'scale(1)' }, { transform: 'scale(1.05)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 800, delay: 900, fill: 'none' });
      rise($('d-cele-t'), 1250, 12); rise($('d-cele-s'), 1400, 8);
    }
    clearTimeout(stillTimer);
    stillTimer = setTimeout(endStillness, 6000);
  }
  function endStillness() {
    clearTimeout(stillTimer);
    var c = $('d-cele');
    if (c.hidden) { return; }
    c.hidden = true; c.parentNode.classList.remove('sat');
  }
  $('d-run').addEventListener('click', function () {
    if (med.running) { finishMed(false); return; }
    endStillness();
    audio();
    focusShift();
    med.running = true; med.end = Date.now() + med.mins * 60000;
    app.classList.add('focus');
    pushLayer(function () { finishMed(false, true); });
    $('d-sub').textContent = 'Breathe in, and out';
    startAmbient(med.sound);
    keepAwake();
    med.timer = setInterval(tick, 250);
    paintMed(); tick();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && med.running && !med.lock) { keepAwake(); }
  });

  // Patterns (versions 30 and 32). On top, the last seven days as moons (each lit by that day's share of light: gratitude, thinking
  // of others, and the hard moments you sat with) and the days won; then the figures; then what came up, a star for every kind
  // and day, bigger the more there were, with the week's total beside each row.
  try { localStorage.removeItem('still2-pattern-view'); } catch (e) {}
  function weekDays() {
    var out = [], t = todayStart();
    var all = allCounts();
    for (var i = 6; i >= 0; i--) { var d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - i); out.push({ date: d, key: dayKey(d), c: all[dayKey(d)] || blankCounts(), today: !i }); }
    return out;
  }
  function weekRow(days, moonOf, size, label) {
    return '<div class="lw" role="img" aria-label="' + esc(label) + '">' + days.map(function (d) {
      var m = moonOf(d);
      return '<span class="lw-day' + (d.today ? ' today' : '') + '">' + (m ? moonHtml(share01(m[0], m[1]), size) : '<span class="lw-none"></span>') + '<span class="lw-d">' + WEEKDAYS[d.date.getDay()].slice(0, 3) + '</span></span>';
    }).join('') + '</div>';
  }
  function renderPatterns() {
    if (barsIO) { barsIO.disconnect(); barsIO = null; }
    var W = weekDays(), P = practiceStats(), html;
    var any = function (c) { return lightOf(c) + c.past; }, logged = W.filter(function (d) { return any(d.c); }), won = logged.filter(function (d) { return wonDay(d.c); }), lost = logged.filter(function (d) { return lightOf(d.c) < d.c.past; }), even = logged.length - won.length - lost.length;
    var name = function (d) { return d.today ? 'Today' : WEEKDAYS[d.date.getDay()]; };
    var say = !logged.length ? 'Nothing logged yet.' : !won.length ? 'No days won yet.' : capital(words(won.length)) + (won.length === 1 ? ' day won.' : ' days won.');
    var sub = !logged.length ? 'Write a few moments and this week fills in.' : won.length === logged.length ? (won.length === 7 ? 'The whole week went to the future.' : 'Every day you wrote on this week went to the future.') :
      lost.length && lost.length < 3 ? listOf(lost.map(name)) + ' went to the past' + (won.length ? '. The rest of the week went to the future.' : '.') :
      even && !lost.length ? 'The other ' + (even === 1 ? 'day was' : words(even) + ' were') + ' even.' : 'A day is won when it holds more light than past.';
    html = weekRow(W, function (d) { return any(d.c) ? [lightOf(d.c), d.c.past] : null; }, 36, 'The last seven days: ' + W.map(function (d) { return name(d) + (any(d.c) ? ' ' + lightOf(d.c) + ' to ' + d.c.past : ' nothing logged'); }).join('; ')) +
      '<p class="say">' + esc(say) + '</p><p class="say-sub">' + esc(sub) + '</p>';
    var fig = function (n, t) { return '<div class="pp-fig"><b>' + n + '</b><span>' + esc(t) + '</span></div>'; }, hrs = P.minutes >= 120, sat = hrs ? Math.floor(P.minutes / 60) : P.minutes;
    html += '<div class="pp-figs">' + fig(P.streak, (P.streak === 1 ? 'day in a row' : 'days in a row') + (P.streak && P.streak >= P.best ? ', your longest yet' : P.best ? '. Your longest is ' + P.best : '')) +
      fig(P.won, (P.won === 1 ? 'day won' : 'days won') + (P.logged ? ', of the ' + P.logged + ' you’ve logged' : '')) +
      (P.turned ? fig(P.turned, 'hard ' + (P.turned === 1 ? 'moment' : 'moments') + ' turned to light') : '') +
      (P.minutes ? fig(sat, (hrs ? 'hours' : sat === 1 ? 'minute' : 'minutes') + ' of stillness') : '') + '</div>';
    html += '<h2 class="pp-h">What came up this week</h2><div id="p-week" style="align-self:stretch"></div>';
    $('p-body').innerHTML = html;
    paintWeek(patAnim);
    if (patAnim) { patAnim = false; playPatterns(patDelay); }
  }
  function weekTotals() {
    var W = weekDays(), kinds = ['gratitude'].concat(KIND_ORDER);
    if (W.some(function (d) { return d.c.angry; })) { kinds.push('angry'); }
    return kinds.map(function (k) { return { k: k, name: k === 'others' ? 'Others' : KINDS[k].label, c: KINDS[k].color, days: W.map(function (d) { return d.c[k] || 0; }), n: W.reduce(function (n, d) { return n + (d.c[k] || 0); }, 0) }; });
  }
  // wait: true when it should start dark and fill in once you can see it
  function paintWeek(wait) {
    var box = $('p-week'), rows = weekTotals(), W = weekDays(), html;
    if (!box) { return; }
    wait = wait && canMove(box) && 'IntersectionObserver' in window;
    html = '<div class="pg" role="img" aria-label="' + esc(rows.map(function (r) { return r.name + ' ' + (r.n ? times(r.n) : 'not at all'); }).join('; ')) + '"><span></span>' + W.map(function (d) { return '<span class="pg-d' + (d.today ? ' today' : '') + '">' + WEEKDAYS[d.date.getDay()].charAt(0) + '</span>'; }).join('') + '<span></span>';
    rows.forEach(function (r) {
      html += '<span>' + esc(r.name) + '</span>' + r.days.map(function (n) { return '<span class="pg-c' + (n ? ' on' : '') + '"' + (n ? ' style="--c:' + r.c + ';--k:' + [0.6, 0.72, 0.84, 0.94, 1.04][Math.min(5, n) - 1] + '"><i></i>' : '>') + '</span>'; }).join('') + '<span class="pg-t" data-to="' + r.n + '">' + (wait ? 0 : r.n) + '</span>';
    });
    box.innerHTML = html + '</div>';
    if (!wait) { return; }
    Array.prototype.forEach.call(box.querySelectorAll('.pg-c i'), function (i) { i.style.opacity = 0; });
    if (barsIO) { barsIO.disconnect(); }
    barsIO = new IntersectionObserver(function (es) {
      if (!es.some(function (x) { return x.isIntersecting; })) { return; }
      barsIO.disconnect(); barsIO = null;
      playPatWeek(Math.max(0, (box._at || 0) - performance.now()));
    }, { threshold: 0.35 });
    barsIO.observe(box.firstChild);
  }
  // the week lights up a column at a time, like dusk moving across the sky; each row's count ticks up with it
  function playPatWeek(delay) {
    var box = $('p-week');
    Array.prototype.forEach.call(box.querySelectorAll('.pg-c'), function (c, i) {
      var star = c.querySelector('i');
      if (!star) { return; }
      var k = getComputedStyle(c).getPropertyValue('--k').trim() || '1', day = i % 7, row = Math.floor(i / 7);
      star.style.opacity = '';
      move(star, [{ opacity: 0, transform: 'scale(0) rotate(-80deg)' }, { opacity: 1, transform: 'scale(' + (k * 1.7).toFixed(2) + ') rotate(0deg)', offset: 0.42 }, { opacity: 1, transform: 'scale(' + k + ')' }], { duration: 640, delay: delay + day * 150 + row * 38 });
    });
    Array.prototype.forEach.call(box.querySelectorAll('.pg-t'), function (n, i) { var to = +n.getAttribute('data-to'); if (to) { countUp(n, to, delay + i * 38, 1150); } else { n.textContent = '0'; } });
  }
  // Opening Patterns (versions 26 and 30): the week's moons rise one by one and wane to their phase, the words follow, the
  // three figures count up, then the week below lights up once you can see it.
  var patAnim = false, patDelay = 0, barsIO = null;
  function playPatterns(delay) {
    var body = $('p-body');
    if (!canMove(body)) { return; }
    playWeekMoons(body.querySelector('.lw'), delay);
    rise(body.querySelector('.say'), delay + 620, 16); rise(body.querySelector('.say-sub'), delay + 740, 10);
    Array.prototype.forEach.call(body.querySelectorAll('.pp-fig'), function (d, i) {
      rise(d, delay + 860 + i * 130, 18);
      var b = d.querySelector('b'); countUp(b, parseInt(b.textContent, 10), delay + 860 + i * 130, 800);
    });
    var rest = Array.prototype.slice.call(body.children, 4);
    rest.forEach(function (el, i) { rise(el, delay + 1260 + i * 80, 14); el._at = performance.now() + delay + 1260 + i * 80 + 120; });
  }
  // a row of small moons: each comes up full, then the shadow slides in to the day's phase
  function playWeekMoons(row, delay) {
    if (!row || !canMove(row)) { return; }
    Array.prototype.forEach.call(row.children, function (d, i) {
      var at = delay + i * 85, svg = d.querySelector('.moonx svg');
      move(d, [{ opacity: 0, transform: 'translateY(16px) scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: at, easing: 'cubic-bezier(.2, 1.2, .4, 1)' });
      if (svg) { move(svg, [{ transform: 'translateX(105%)' }, { transform: 'none' }], { duration: 760, delay: at + 200, easing: 'cubic-bezier(.3, 0, .2, 1)' }); }
    });
  }

  // The practice in numbers (version 21), at the top of Patterns and in Settings. A day is won when it holds more
  // choosing the future (gratitude, thinking of others) than repeating the past (the hard kinds). The streak is the one
  // on the open eclipse (gratitude days, one rest day in any seven); the best streak follows the same rule.
  function practiceStats() {
    var days = allCounts(), keys = Object.keys(days), won = 0, turned = 0;
    keys.forEach(function (k) { if (wonDay(days[k])) { won++; } turned += days[k].turned; });
    var st = streakInfo(), sat = satTotal();
    return { logged: keys.length, won: won, turned: turned, minutes: sat.minutes, streak: st.count, best: Math.max(st.count, bestStreak(st.has)) };
  }
  // The longest streak (version 31): the streak as it would have read at the end of every day you wrote on, and the biggest
  // of those. The old forward count could spend a rest day differently from the streak, so "your longest" could shrink.
  function bestStreak(has) {
    var best = 0;
    Object.keys(has).forEach(function (k) {
      var e = keyDate(k), n = 0, last = -99;
      if (has[dayKey(new Date(e.getFullYear(), e.getMonth(), e.getDate() + 1))]) { return; } // a longer run ends later
      for (var i = 0; i < 4000; i++) {
        if (has[dayKey(new Date(e.getFullYear(), e.getMonth(), e.getDate() - i))]) { n++; continue; }
        if (i - last >= 7) { last = i; continue; }
        break;
      }
      best = Math.max(best, n);
    });
    return best;
  }

  /* ---------- Reflections (the nightly review) ---------- */
  // One moment a night (version 32). Tonight offers one moment, from the kind that came up most today, the hard kinds first; you
  // sit with it, ask for another, or just close the day. A hard moment you answer a question about turns to light: it stops
  // counting as repeating the past, and the shadow on tonight's moon pulls back. Logging something hard never costs you twice.
  // Log: every closed day, newest first, with its balance and answers. Answers live only here, not under the moments.
  // Closing a day saves a review (the day's counts); each reflection keeps a copy of the moment it was about.
  // Before 4 a.m. "tonight" is still the day before.
  // The questions: one for each kind, and two for the three kinds where asking why tends to keep people circling. There, the
  // concrete question and Andrew's own take turns; which one a moment gets never changes once it has been picked for it.
  var RQ = {
    gratitude: ['Why did this make you grateful?'],
    others: ['How did it feel to do this for them?'],
    resentful: ['In the future, how would you handle this differently?'],
    selfish: ['What could you have done instead?'],
    afraid: ['What exactly were you afraid would happen?', 'Why did this make you afraid?'],
    dishonest: ['What were you protecting by not saying it?', 'Why wasn’t the truth your first choice?'],
    judging: ['What did you assume, and what else could be true?', 'Why did you judge this the way you did?'],
    angry: ['Next time, how would you like to respond?']
  };
  function rqFor(e) {
    var was = reflMap()[e.id], L = RQ[e.kind] || RQ.gratitude, h = 0, s = String(e.id);
    if (was && was.question) { return was.question; }
    for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) >>> 0; }
    return L[h % L.length];
  }
  // step: pick (tonight's one moment) → step (its question) → turned (the moon answers) → done (the day folds into the moon)
  var RV = { tab: 'tonight', step: 'pick', id: null, day: null, drafts: {}, last: null, from: null, spark: null, fold: false, moving: false };
  function reviewDay() { return todayStart(); }
  function keyDate(k) { var p = String(k).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dayEntries(day) {
    var k = dayKey(day), out = [];
    live(DB.moments).forEach(function (m) { if (keyOf(m.at) === k) { out.push({ id: m.id, kind: 'gratitude', text: m.text, at: m.at }); } });
    live(DB.mind).forEach(function (m) { if (keyOf(m.at) === k && KINDS[m.kind]) { out.push({ id: m.id, kind: m.kind, text: m.text, at: m.at }); } });
    return out.sort(function (a, b) { return ms(a.at) - ms(b.at); });
  }
  // Choosing the future = gratitude + thinking of others. Repeating the past = the hard kinds. Turned = hard ones you sat with.
  function isHard(k) { return HARD.indexOf(k) >= 0; }
  function blankCounts() { var c = { future: 0, past: 0, turned: 0 }; COUNT_KINDS.forEach(function (k) { c[k] = 0; }); return c; }
  function bump(c, kind, id, refl) { c[kind]++; if (!isHard(kind)) { c.future++; } else if (refl[id]) { c.turned++; } else { c.past++; } }
  function dayCounts(day) {
    var c = blankCounts(), refl = reflMap();
    dayEntries(day).forEach(function (e) { bump(c, e.kind, e.id, refl); });
    return c;
  }
  // every day you wrote on, counted in one pass
  function allCounts() {
    var days = {}, refl = reflMap(), of = function (at) { var k = keyOf(at); return days[k] = days[k] || blankCounts(); };
    live(DB.moments).forEach(function (m) { bump(of(m.at), 'gratitude', m.id, refl); });
    live(DB.mind).forEach(function (m) { if (KINDS[m.kind]) { bump(of(m.at), m.kind, m.id, refl); } });
    return days;
  }
  function lightOf(c) { return c.future + c.turned; }
  function litOf(c) { return share01(lightOf(c), c.past); }
  function wonDay(c) { return lightOf(c) > c.past; }
  function reviewFor(key) {
    var best = null;
    DB.reviews.forEach(function (r) { if (r.day === key && !r.deleted_at && (!best || ms(r.updated_at) > ms(best.updated_at))) { best = r; } });
    return best;
  }
  function storedCounts(c) { var counts = { turned: c.turned }; COUNT_KINDS.forEach(function (k) { counts[k] = c[k]; }); return counts; }
  // Save the day's balance (one review per day; closing again refreshes it)
  function closeDay(day) {
    var key = dayKey(day), c = dayCounts(day), counts = storedCounts(c), now = new Date().toISOString(), r = reviewFor(key);
    if (r) { r.future = c.future; r.past = c.past; r.counts = counts; r.at = now; touch(r); return r; }
    r = { id: uid(), day: key, future: c.future, past: c.past, counts: counts, at: now, updated_at: now, synced: false };
    DB.reviews.unshift(r);
    persist(); keepStorage(); dirtyAll(); syncSoon(400);
    return r;
  }
  // A moment written, moved, deleted or sat with after its day was closed updates that day's numbers, so the Log and Tonight agree
  function freshenDay(at) { freshenKey(keyOf(at)); }
  function freshenKey(key) {
    var r = reviewFor(key);
    if (!r) { return; }
    var c = dayCounts(keyDate(key)), counts = storedCounts(c), was = r.counts || {};
    if (r.future === c.future && r.past === c.past && Object.keys(counts).every(function (k) { return (was[k] || 0) === counts[k]; })) { return; }
    r.future = c.future; r.past = c.past; r.counts = counts; r.updated_at = new Date().toISOString(); r.synced = false;
  }
  // the newest reflection for each entry
  function reflMap() {
    var map = {};
    DB.reflections.forEach(function (r) {
      if (r.deleted_at) { return; }
      var b = map[r.entry_id];
      if (!b || ms(r.updated_at) > ms(b.updated_at)) { map[r.entry_id] = r; }
    });
    return map;
  }
  function saveReflection(e, text) {
    var r = reflMap()[e.id], now = new Date().toISOString(), key = dayKey(RV.day), rev = reviewFor(key);
    if (r) {
      if (r.text === text && r.entry_text === e.text) { return true; }
      r.text = text; r.entry_text = e.text; if (rev) { r.review_id = rev.id; }
      return touch(r);
    }
    DB.reflections.unshift({ id: uid(), review_id: rev ? rev.id : null, entry_id: e.id, entry_kind: e.kind, entry_text: e.text, day: key, question: rqFor(e), text: text, at: now, updated_at: now, synced: false });
    freshenKey(key);
    if (!persist()) { DB.reflections.shift(); freshenKey(key); return false; }
    keepStorage(); dirtyAll(); syncSoon(400);
    return true;
  }
  // Tonight's moon (versions 22–23, Andrew's pick from "Still: Reflections balance ideas"): the day's balance as a moon.
  // It ends lit on the left, the way a waning moon is: the lit share is choosing the future out of everything you
  // logged today (hard moments you sat with count as light), and the dark right side is the rest. Each time Reflections opens it runs one way only, like a
  // real month in a couple of seconds: new moon, waxing (lit from the right) to full, then waning (the shadow comes in
  // from the right) until it reaches tonight's phase, slowing as it gets close (`playMoon`). The edge between light and
  // dark only ever moves right to left.
  // Version 30: it is the one moon the whole app uses (moonHtml), and the dark side is one path redrawn as it moves.
  var moonPlay = false, moonDelay = 0, moonUntil = 0, moonWait = 0;
  function balLine(c) { return capital(c.future ? words(c.future) : 'none') + ' for the future, ' + (c.turned ? words(c.turned) + ' turned, ' : '') + (c.past ? words(c.past) : 'none') + ' for the past.'; }
  function moonWords(c) { var q = litOf(c); return !lightOf(c) && !c.past ? 'A new moon so far.' : !c.past ? 'A full moon tonight.' : q > 0.6 ? 'Mostly lit tonight.' : q >= 0.4 ? 'Half lit tonight.' : 'Mostly in shadow tonight.'; }
  // the moon goes from one share of light to another
  function turnMoon(mx, from, to, dur, delay) {
    var path = mx && mx.querySelector('path');
    if (!path) { return; }
    var set = function (q) { path.setAttribute('d', moonDark(q, 'r')); if (mx.classList.contains('big')) { mx.style.setProperty('--mg', moonGlow(q)); } };
    if (reduceMotion) { set(to); return; }
    var t0 = performance.now() + (delay || 0);
    set(from);
    requestAnimationFrame(function step(t) {
      if (!path.isConnected) { return; }
      var u = Math.min(1, Math.max(0, (t - t0) / dur));
      set(from + (to - from) * (1 - Math.pow(1 - u, 3)));
      if (u < 1) { requestAnimationFrame(step); }
    });
  }
  function playMoon(delay) {
    var box = $('rv-body').querySelector('.moonbal'), mx = box && box.querySelector('.moonx');
    if (!mx || !canMove(box)) { return; }
    var path = mx.querySelector('path'), q = +box.getAttribute('data-q');
    // the path, in lit-fraction steps: 0 → 1 waxing to full, then 1 → q waning. One easing over the whole run, fast at
    // first and slowing right down as it reaches tonight's phase. With no gratitude yet it runs the whole month.
    var L = 2 - q, HOLD = 240, MOVE = Math.round(1100 + 520 * L), D = delay || 0, t0 = performance.now() + D + HOLD;
    moonUntil = t0 + MOVE;
    var draw = function (pos) {
      var wane = pos >= 1, lit = wane ? 2 - pos : pos;
      path.setAttribute('d', moonDark(lit, wane ? 'r' : 'l')); mx.style.setProperty('--mg', moonGlow(lit));
    };
    var step = function (t) {
      if (!path.isConnected) { return; }
      var u = Math.min(1, Math.max(0, (t - t0) / MOVE));
      draw(L * (1 - Math.pow(1 - u, 4)));
      if (u < 1) { requestAnimationFrame(step); }
    };
    draw(0); requestAnimationFrame(step);
    var full = L <= 1 ? 1 : 1 - Math.pow(1 - 1 / L, 0.25), T = HOLD + MOVE;
    // the moon comes forward a little as it fills and settles back as it wanes; the words arrive while it turns
    move(mx, [{ transform: 'scale(.94)' }, { transform: 'scale(.94)', offset: HOLD / T }, { transform: 'scale(1.06)', offset: (HOLD + full * MOVE) / T }, { transform: 'scale(1)' }], { duration: T, delay: D, easing: 'cubic-bezier(.25, .1, .25, 1)' });
    risePick(D + 520);
  }
  function risePick(at) {
    Array.prototype.forEach.call($('rv-body').querySelectorAll('.moonbal .say, .moonbal .say-sub, .tn-card, .tn-acts > *'), function (el, i) { rise(el, at + i * 90, i ? 8 : 12); });
  }
  function nightName(day) {
    var diff = Math.round((todayStart() - startOfDay(day)) / 86400000);
    return (diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : WEEKDAYS[day.getDay()]) + ', ' + MONTHS[day.getMonth()] + ' ' + day.getDate() + (day.getFullYear() !== new Date().getFullYear() ? ', ' + day.getFullYear() : '');
  }
  function nightShort(day) {
    var diff = Math.round((reviewDay() - startOfDay(day)) / 86400000);
    return diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : diff < 7 ? WEEKDAYS[day.getDay()] : MONTHS[day.getMonth()] + ' ' + day.getDate() + (day.getFullYear() !== new Date().getFullYear() ? ', ' + day.getFullYear() : '');
  }
  function closedAt(r) { var d = new Date(r.at || r.updated_at); try { return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); } }
  // Tabs glide (version 26): one star rolls along the line to the tab you pick (transform only), and the page slides in from
  // the side you went: Log from the right, Tonight from the left. Back between them glides too.
  var ulTab = null, rvShownTab = null;
  function paintTabs() {
    var on = null;
    Array.prototype.forEach.call($('rv-tabs').querySelectorAll('[data-tab]'), function (b) {
      var is = b.getAttribute('data-tab') === RV.tab;
      b.setAttribute('aria-pressed', String(is));
      if (is) { on = b; }
    });
    var u = $('rv-uline');
    if (!on || !on.offsetWidth) { return; }
    var tr = 'translateX(' + (on.offsetLeft + on.offsetWidth / 2 - 12) + 'px) rotate(' + (RV.tab === 'log' ? 180 : 0) + 'deg)';
    if (ulTab === RV.tab || ulTab === null) { u.style.transition = 'none'; u.style.transform = tr; void u.offsetWidth; u.style.transition = ''; }
    else { u.style.transform = tr; }
    ulTab = RV.tab;
  }
  // Tonight's moments still waiting, in the order they are offered: hard kinds first, the kind that came up most first, and
  // inside a kind the newest first. A moment you have already answered for isn't offered again.
  function tonightList(day) {
    var refl = reflMap(), n = {}, last = {}, list = dayEntries(day);
    list.forEach(function (e) { n[e.kind] = (n[e.kind] || 0) + 1; last[e.kind] = ms(e.at); });
    return list.filter(function (e) { return !refl[e.id]; }).sort(function (a, b) {
      var ha = isHard(a.kind), hb = isHard(b.kind);
      if (ha !== hb) { return ha ? -1 : 1; }
      if (a.kind !== b.kind) { return n[b.kind] - n[a.kind] || last[b.kind] - last[a.kind]; }
      return ms(b.at) - ms(a.at);
    });
  }
  function rvEntry() { var id = RV.id; return dayEntries(RV.day || reviewDay()).filter(function (e) { return e.id === id; })[0] || null; }
  function pickParts(e, list, c, rev) {
    var K = KINDS[e.kind], n = c[e.kind], left = list.filter(function (x) { return x.kind === e.kind; }).length;
    var say = K.label + ' came up ' + times(n) + ' today.';
    var sub = rev ? stop('Closed at ' + closedAt(rev)) + ' You can still sit with ' + (n === 1 ? 'it.' : 'one.') :
      n === 1 ? 'Want to sit with it?' : left === n ? 'Want to sit with one of them?' : left === 1 ? 'Want to sit with the other one?' : 'Want to sit with another?';
    return { say: say, sub: sub, card: '<span class="rv-kind"><i aria-hidden="true"></i>' + esc(K.label) + ', ' + esc(timeLabel(new Date(e.at))) + '</span><span class="tn-text">' + esc(e.text) + '</span>' };
  }
  function renderReview() {
    if (RV.step !== 'pick' && (!RV.day || dayKey(RV.day) !== dayKey(reviewDay()))) { RV.step = 'pick'; RV.id = null; RV.drafts = {}; }
    if (RV.step === 'pick') { RV.day = reviewDay(); }
    if (RV.step === 'step' && !rvEntry()) { RV.step = 'pick'; RV.id = null; }
    if (rvShownTab && rvShownTab !== RV.tab) { move($('rv-body'), [{ opacity: 0, transform: 'translateX(' + (RV.tab === 'log' ? 56 : -56) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 420 }); }
    rvShownTab = RV.tab;
    paintTabs();
    dropFold();
    $('rv-tabs').hidden = RV.step === 'step' || RV.step === 'turned';
    $('rv-body').classList.toggle('log', RV.tab === 'log');
    if (RV.tab === 'log') { $('rv-spill').style.setProperty('--sp', '#F6D58A'); renderLog(); return; }
    var day = RV.day, body = $('rv-body'), rev = reviewFor(dayKey(day)), c = dayCounts(day), e = rvEntry();
    $('rv-spill').style.setProperty('--sp', RV.step === 'step' && e ? KINDS[e.kind].color : '#F6D58A');
    if (RV.step === 'pick') {
      var list = tonightList(day), any = lightOf(c) + c.past, q = litOf(c);
      if (!list.some(function (x) { return x.id === RV.id; })) { RV.id = list.length ? list[0].id : null; }
      e = rvEntry();
      var P = e && pickParts(e, list, c, rev), moon = '<div class="moonbal" data-q="' + q.toFixed(4) + '">' + moonHtml(q, 116) + '<span class="sr-only">' + esc(moonWords(c) + ' ' + balLine(c)) + '</span></div>';
      if (!any) {
        body.innerHTML = '<div class="tn"><div class="moonbal" data-q="0">' + moonHtml(0, 116) + '<p class="say">A new moon so far.</p><p class="say-sub">As you write through the day, it all gathers here for tonight.</p></div><div class="tn-acts"><button type="button" class="pill-btn" data-go="write">Write something</button></div></div>';
      } else if (!e) {
        body.innerHTML = '<div class="tn"><div class="moonbal" data-q="' + q.toFixed(4) + '">' + moonHtml(q, 116) + '<p class="say">' + moonWords(c) + '</p><p class="say-sub">' + esc(rev ? balLine(c) + ' ' + stop('Closed at ' + closedAt(rev)) : 'You’ve sat with everything from today.') + '</p></div>' +
          '<div class="tn-acts">' + (rev ? '<button type="button" class="text-btn" id="rv-tolog">See the log</button>' : '<button type="button" class="pill-btn" id="rv-close">Close the day</button>') + '</div></div>';
      } else {
        body.innerHTML = '<div class="tn" style="--c:' + KINDS[e.kind].color + '">' + moon.replace('</div>', '') + '<p class="say">' + esc(P.say) + '</p><p class="say-sub">' + esc(P.sub) + '</p></div>' +
          '<button type="button" class="tn-card" id="rv-card">' + P.card + '</button>' +
          '<div class="tn-acts"><button type="button" class="pill-btn rv-next" id="rv-sit">Sit with this one</button>' +
          (list.length > 1 ? '<button type="button" class="text-btn" id="rv-another">Show me another</button>' : '') +
          (rev ? '' : '<button type="button" class="text-btn" id="rv-close">Just close the day</button>') + '</div></div>';
      }
      if (moonPlay) { moonPlay = false; playMoon(moonDelay); }
      return;
    }
    if (RV.step === 'step') {
      var K2 = KINDS[e.kind], draft = RV.drafts[e.id] || '';
      body.innerHTML = '<div class="rv-step" style="--c:' + K2.color + '">' +
        '<div class="rv-progress"><button type="button" class="icon-btn" id="rv-prev" aria-label="Back to tonight"><span class="msr">' + iconSvg('arrow_back') + '</span></button></div>' +
        '<div class="rv-entry"><span class="rv-kind"><i aria-hidden="true"></i>' + esc(K2.label) + '</span><p>' + esc(e.text) + '</p></div>' +
        '<h2 class="rv-q" id="rv-q">' + esc(rqFor(e)) + '</h2>' +
        '<label class="rv-field"><span class="sr-only">Your answer</span><textarea id="rv-text" rows="3" maxlength="4000" aria-labelledby="rv-q" placeholder="A sentence or two is plenty">' + esc(draft) + '</textarea></label>' +
        '<div class="rv-actions"><button type="button" class="pill-btn rv-next" id="rv-next"' + (draft.trim() ? '' : ' disabled') + '>Next</button></div></div>';
      fitReviewText();
      return;
    }
    if (RV.step === 'turned') {
      var hard = RV.last && isHard(RV.last.kind), more = tonightList(day).length;
      var first = hard && Object.keys(allCounts()).length && practiceStats().turned === 1;
      body.innerHTML = '<div class="rv-turned"><div class="tu-moon">' + moonHtml(litOf(c), 150) + '</div><p class="say">' + (hard ? capital(words(c.turned)) + (c.turned === 1 ? ' moment turned.' : ' moments turned.') : 'Kept in your log.') + '</p>' +
        '<p class="say-sub">' + (first ? 'A hard moment you sit with counts as light. ' : '') + esc(balLine(c)) + '</p></div>' +
        '<div class="rv-foot two">' + (rev ? '<button type="button" class="pill-btn" id="rv-finish">Done</button>' : '<button type="button" class="pill-btn" id="rv-close">Close the day</button>') + (more ? '<button type="button" class="text-btn" id="rv-more">Sit with another</button>' : '') + '</div>';
      if (RV.spark) { var from = RV.spark; RV.spark = null; playTurn(from, RV.from, litOf(c)); }
      return;
    }
    // done: the day is closed, and its moon sits in the week
    var sat = dayEntries(day).filter(function (x) { return reflMap()[x.id]; }).length;
    body.innerHTML = '<div class="rv-closed">' + closedRow() + '<p class="say">Day closed.</p><p class="say-sub">' + esc(balLine(c)) + '</p>' +
      '<p class="cl-note">' + (sat ? 'You sat with ' + (sat === 1 ? 'one moment' : words(sat) + ' moments') + '. ' + (sat === 1 ? 'Your answer is' : 'Your answers are') + ' in the log.' : 'No answers tonight, and that’s fine.') + '</p><p class="rv-night">Sleep well.</p></div>' +
      '<div class="rv-foot two"><button type="button" class="pill-btn" id="rv-finish">Done</button><button type="button" class="text-btn" id="rv-tolog">See the log</button></div>';
    if (RV.fold) { RV.fold = false; foldDay(litOf(c)); }
  }
  // the last seven days as moons, only the closed ones lit
  function closedRow(all) {
    var today = reviewDay(), W = [];
    all = all || allCounts();
    for (var i = 6; i >= 0; i--) { var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i); W.push({ date: d, key: dayKey(d), today: !i }); }
    return weekRow(W, function (x) { var r = reviewFor(x.key); return r ? reviewSides(x.key, r, all) : null; }, 36, 'This week: ' + W.map(function (x) { var r = reviewFor(x.key), s = r && reviewSides(x.key, r, all); return WEEKDAYS[x.date.getDay()] + (s ? ' closed, ' + s[0] + ' to ' + s[1] : ' not closed'); }).join('; '));
  }
  // a closed day's light and shadow: counted from its moments when they are on this phone, else from what was saved with it
  function reviewSides(key, r, all) { var c = all[key]; return c ? [lightOf(c), c.past] : [(r.future || 0) + ((r.counts || {}).turned || 0), r.past || 0]; }
  // A hard moment turns to light (version 32): your answer lifts off the line as a spark, flies into the moon, and the shadow
  // pulls back as far as that one moment is worth.
  function playTurn(from, q0, q1) {
    var body = $('rv-body'), page = $('page-review'), mx = body.querySelector('.tu-moon .moonx');
    if (!mx || !canMove(mx)) { return; }
    var pr = page.getBoundingClientRect(), r = mx.getBoundingClientRect(), x1 = r.left - pr.left + r.width / 2 - 6, y1 = r.top - pr.top + r.height / 2 - 6, x0 = from.x - pr.left - 6, y0 = from.y - pr.top - 6;
    var at = function (x, y, k) { return 'translate(' + x.toFixed(0) + 'px,' + y.toFixed(0) + 'px) scale(' + k + ')'; };
    var sp = document.createElement('span');
    sp.className = 'rv-spark2';
    sp.style.background = hexMix(from.c, '#FFFFFF', 0.7); sp.style.boxShadow = '0 0 14px 6px ' + rgba(from.c, 0.55);
    page.appendChild(sp);
    var fly = move(sp, [{ opacity: 0, transform: at(x0, y0, 0.4) }, { opacity: 1, transform: at(x0, y0 - 14, 1.4), offset: 0.2 }, { opacity: 1, transform: at((x0 + x1) / 2 + 46, (y0 + y1) / 2, 1), offset: 0.62 }, { opacity: 0, transform: at(x1, y1, 0.4) }], { duration: 900, easing: 'cubic-bezier(.4, 0, .3, 1)', fill: 'both' });
    if (fly) { fly.onfinish = fly.oncancel = function () { sp.remove(); }; } else { sp.remove(); }
    move(mx, [{ opacity: 0, transform: 'scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: 460 });
    turnMoon(mx, q0, q1, 1400, 820);
    move(mx, [{ transform: 'scale(1)' }, { transform: 'scale(1.07)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 1200, delay: 780, fill: 'none' });
    rise(body.querySelector('.say'), 1150, 14); rise(body.querySelector('.say-sub'), 1290, 8);
    Array.prototype.forEach.call(body.querySelectorAll('.rv-foot > *'), function (el, i) { rise(el, 1450 + i * 90, 8); });
    moonUntil = performance.now() + 2300;
  }
  // The day folds into the moon (version 32): the day's stars come out around a dark moon, glide into it one after another and
  // light it to tonight's phase; then the moon shrinks into its place in the week. A tap skips to the end.
  function dropFold() { var f = $('page-review').querySelector('.cl-fold'); if (f) { f.remove(); } }
  function foldDay(q) {
    var body = $('rv-body'), page = $('page-review'), wrap = body.querySelector('.rv-closed'), slot = wrap && wrap.querySelector('.lw-day.today .moonx');
    if (!slot || !canMove(slot)) { return; }
    var all = dayEntries(RV.day), list = all, MAX = 14;
    if (all.length > MAX) { list = []; for (var j = 0; j < MAX; j++) { list.push(all[Math.floor(j * all.length / MAX)]); } }
    var pr = page.getBoundingClientRect(), br = body.getBoundingClientRect(), sr = slot.getBoundingClientRect(), n = list.length, S = 108;
    var cx = pr.width / 2, cy = br.top - pr.top + br.height * 0.38, RX = Math.min(150, pr.width / 2 - 26), RY = Math.min(118, br.height * 0.3), step = Math.min(150, 1300 / Math.max(1, n)), GO = 640, T = GO + n * step + 760;
    var fold = document.createElement('div');
    fold.className = 'cl-fold';
    fold.innerHTML = '<span class="cl-big" style="left:' + (cx - S / 2) + 'px;top:' + (cy - S / 2) + 'px">' + moonHtml(0, S) + '</span>' + list.map(function (e, i) {
      var ang = i * 2.39996 + 0.6, k = 0.8 + 0.2 * ((i * 7) % 5) / 4, x = cx + Math.cos(ang) * RX * k, y = cy + Math.sin(ang) * RY * k;
      return '<i style="--c:' + KINDS[e.kind].color + ';left:' + (x - 13).toFixed(1) + 'px;top:' + (y - 13).toFixed(1) + 'px" data-x="' + (cx - x).toFixed(1) + '" data-y="' + (cy - y).toFixed(1) + '"></i>';
    }).join('') + '<b style="left:' + (sr.left - pr.left + sr.width / 2 - 24) + 'px;top:' + (sr.top - pr.top + sr.height / 2 - 24) + 'px"></b>';
    page.appendChild(fold);
    var big = fold.firstChild, mx = big.firstChild;
    move(mx, [{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 520 });
    Array.prototype.forEach.call(fold.querySelectorAll('i'), function (s, i) {
      var dx = +s.getAttribute('data-x'), dy = +s.getAttribute('data-y'), at = GO + i * step;
      move(s, [{ opacity: 0, transform: 'scale(0) rotate(-50deg)' }, { opacity: 1, transform: 'scale(1.35)', offset: 0.5 }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 80 + i * 34 });
      move(s, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translate(' + (dx * 0.86).toFixed(0) + 'px,' + (dy * 0.86).toFixed(0) + 'px) scale(.6)', offset: 0.86 }, { opacity: 0, transform: 'translate(' + dx.toFixed(0) + 'px,' + dy.toFixed(0) + 'px) scale(.15)' }], { duration: 680, delay: at, easing: 'cubic-bezier(.5, 0, .6, 1)', fill: 'forwards' });
    });
    turnMoon(mx, 0, q, n * step + 420, GO + 420);
    move(mx, [{ transform: 'scale(1)' }, { transform: 'scale(1.08)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 620, delay: T - 420, fill: 'none' });
    var home = move(big, [{ transform: 'none' }, { transform: 'translate(' + (sr.left - pr.left + sr.width / 2 - cx).toFixed(1) + 'px,' + (sr.top - pr.top + sr.height / 2 - cy).toFixed(1) + 'px) scale(' + (sr.width / S).toFixed(3) + ')' }], { duration: 820, delay: T + 120, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' });
    var END = T + 940;
    move(slot, [{ opacity: 0 }, { opacity: 0 }], { duration: END, fill: 'none' });
    Array.prototype.forEach.call(wrap.querySelectorAll('.lw-day'), function (d, i) { move(d, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: T + i * 30 }); });
    move(fold.querySelector('b'), [{ opacity: 0, transform: 'scale(.2) rotate(-45deg)' }, { opacity: 1, transform: 'scale(1.5) rotate(0deg)', offset: 0.4 }, { opacity: 0, transform: 'scale(.5) rotate(30deg)' }], { duration: 620, delay: END - 60, fill: 'both' });
    Array.prototype.forEach.call(wrap.querySelectorAll('.say, .say-sub, .cl-note, .rv-night'), function (el, i) { rise(el, END + 60 + i * 120, i ? 10 : 16); });
    Array.prototype.forEach.call(body.querySelectorAll('.rv-foot > *'), function (el, i) { rise(el, END + 480 + i * 80, 8); });
    if (home) { home.onfinish = function () { big.style.visibility = 'hidden'; setTimeout(function () { fold.remove(); }, 640); }; }
    moonUntil = performance.now() + END + 700;
    fold.addEventListener('click', function () {
      moonUntil = 0; fold.remove();
      [wrap].concat(Array.prototype.slice.call(body.querySelectorAll('*'))).forEach(function (el) { if (el.getAnimations) { el.getAnimations().forEach(function (x) { try { x.finish(); } catch (err) {} }); } });
    });
  }
  // The Log (version 25): a week of small moons on top, then one tidy row per night (its moon, the night, when it was
  // closed, how many answers and the two numbers). Tap a night to open its answers: each shows the moment in one quiet
  // line, the question small, and your answer. The newest night starts open.
  var logOpen = null;
  function renderLog() {
    var body = $('rv-body'), nights = {}, keys;
    DB.reviews.forEach(function (r) { if (r.deleted_at) { return; } var n = nights[r.day] = nights[r.day] || { items: [] }; if (!n.review || ms(r.updated_at) > ms(n.review.updated_at)) { n.review = r; } });
    DB.reflections.forEach(function (r) { if (r.deleted_at) { return; } (nights[r.day] = nights[r.day] || { items: [] }).items.push(r); });
    keys = Object.keys(nights).sort().reverse();
    if (!keys.length) {
      body.innerHTML = '<div class="log-top"><p class="say">No days closed yet.</p><p class="say-sub">Each day you close is kept here, with its moon and what you wrote.</p></div>';
      return;
    }
    if (!logOpen) { logOpen = {}; logOpen[keys[0]] = true; }
    var closed = keys.filter(function (k) { return nights[k].review; }), rev = reviewFor(dayKey(reviewDay())), all = allCounts();
    var html = '<div class="log-top">' + closedRow(all) +
      '<p class="say">' + capital(closed.length ? words(closed.length) : 'no') + (closed.length === 1 ? ' day closed.' : ' days closed.') + '</p><p class="say-sub">' + (rev ? stop('Today was closed at ' + esc(closedAt(rev))) : 'Today is still open.') + '</p></div><div class="lg">';
    keys.forEach(function (k) {
      var n = nights[k], day = keyDate(k), r = n.review, s = r && reviewSides(k, r, all), count = n.items.length, open = count && logOpen[k];
      n.items.sort(function (a, b) { return ms(a.at) - ms(b.at); });
      html += '<section class="lg-night' + (open ? ' open' : '') + '" aria-label="' + esc(nightName(day)) + '">' +
        '<button type="button" class="lg-head" data-night="' + k + '" aria-expanded="' + (open ? 'true' : 'false') + '"' + (count ? '' : ' disabled') + '>' +
          (r ? moonHtml(share01(s[0], s[1]), 38) : '<span class="lw-none"></span>') +
          '<span class="lg-t"><b>' + esc(nightShort(day)) + '</b><span>' + (r ? 'Closed at ' + esc(closedAt(r)) : 'Not closed') + (count ? ', ' + (count === 1 ? 'one answer' : words(count) + ' answers') : '') + '</span></span>' +
          (r ? '<span class="lg-n" aria-label="' + s[0] + ' light, ' + s[1] + ' past">' + s[0] + ' to ' + s[1] + '</span>' : '') +
        '</button>';
      if (open) {
        html += '<div class="lg-body">' + n.items.map(function (x) {
          var K = KINDS[x.entry_kind] || KINDS.gratitude;
          return '<div class="lg-a" style="--c:' + K.color + '"><i role="img" aria-label="' + esc(K.label) + '"></i><p class="lg-e">' + esc(x.entry_text) + '</p><p class="lg-q">' + esc(x.question) + '</p><p class="lg-ans">' + esc(x.text) + '</p></div>';
        }).join('') + '</div>';
      }
      html += '</section>';
    });
    body.innerHTML = html + '</div>';
  }
  $('rv-body').addEventListener('click', function (e) {
    var h = e.target.closest('.lg-head[data-night]');
    if (!h || h.disabled) { return; }
    var k = h.getAttribute('data-night');
    logOpen = logOpen || {};
    logOpen[k] = !logOpen[k];
    var y = $('rv-body').scrollTop;
    renderLog();
    $('rv-body').scrollTop = y;
    var sec = $('rv-body').querySelector('.lg-head[data-night="' + k + '"]');
    var b = sec && sec.parentNode.querySelector('.lg-body');
    if (b) { Array.prototype.forEach.call(b.children, function (el, i) { rise(el, i * 60, 8); }); }
  });
  function fitReviewText() { var t = $('rv-text'); if (!t) { return; } t.style.height = 'auto'; t.style.height = Math.min(220, Math.max(44, t.scrollHeight)) + 'px'; }
  // A question in progress is kept on the phone (version 31), so an answer survives the phone closing Still in the background
  var RV_KEY = 'still2-rv';
  function saveRV() {
    try {
      if (RV.step !== 'step') { localStorage.removeItem(RV_KEY); return; }
      localStorage.setItem(RV_KEY, JSON.stringify({ day: dayKey(RV.day || reviewDay()), step: 'step', id: RV.id, drafts: RV.drafts, owner: DB.owner || null, demo: DEMO }));
    } catch (e) {}
  }
  function clearRV() { RV.step = 'pick'; RV.id = null; RV.drafts = {}; RV.spark = null; RV.fold = false; try { localStorage.removeItem(RV_KEY); } catch (e) {} }
  function openRV() {
    var r = null;
    try { r = JSON.parse(localStorage.getItem(RV_KEY) || 'null'); } catch (e) {}
    if (!r || r.day !== dayKey(reviewDay()) || !!r.demo !== DEMO || (r.owner || null) !== (DB.owner || null)) { return; }
    // a question left open by version 31 kept its place as a list of picks and a number
    if (!r.id && Array.isArray(r.picked)) { r.id = dayEntries(reviewDay()).filter(function (x) { return r.picked.indexOf(x.id) >= 0; }).map(function (x) { return x.id; })[r.i | 0]; }
    RV.day = reviewDay(); RV.drafts = r.drafts && typeof r.drafts === 'object' ? r.drafts : {}; RV.id = r.id || null;
    if (r.step === 'step' && rvEntry()) { RV.step = 'step'; }
  }
  function keepDraft() { var t = $('rv-text'); if (t && RV.step === 'step') { RV.drafts[RV.id] = t.value; } saveRV(); }
  // Back inside Reflections (version 25): a question and a tab change each add their own back step, so back undoes them one at a
  // time (the question first, then Tonight from Log) and only then opens the eclipse. Steps are only ever added inside a tap (Chrome skips the others); finishing a night drops them.
  function rvStep(undo, tab) {
    var f = function () { if (current === 'review') { undo(); } };
    f.rv = true; f.tab = tab || null;
    pushLayer(f);
  }
  function rvTrim() { var n = 0; for (var i = layers.length - 1; i >= 0 && layers[i].rv; i--) { n++; } popLayers(n); }
  function toTop() { $('rv-body').scrollTop = 0; }
  // Sit with this one: the moment glides up to where its question will be, and the question rises in under it
  function sit() {
    var card = $('rv-card'), txt = card && card.querySelector('.tn-text'), y0 = txt ? txt.getBoundingClientRect().top : 0;
    if (!rvEntry()) { renderReview(); return; }
    moonUntil = 0;
    RV.step = 'step'; saveRV();
    rvStep(function () { RV.moving = false; keepDraft(); RV.step = 'pick'; saveRV(); renderReview(); risePick(0); toTop(); });
    renderReview(); toTop();
    var st = $('rv-body').querySelector('.rv-step'), en = st.querySelector('.rv-entry');
    if (y0) { move(en, [{ transform: 'translateY(' + (y0 - en.querySelector('p').getBoundingClientRect().top).toFixed(0) + 'px)' }, { transform: 'none' }], { duration: 520 }); }
    ['.rv-progress', '.rv-q', '.rv-field', '.rv-actions'].forEach(function (s, i) { rise(st.querySelector(s), 160 + i * 70, 12); });
    var t = $('rv-text'); if (t) { setTimeout(function () { try { t.focus({ preventScroll: true }); } catch (err) {} }, reduceMotion ? 0 : 80); }
  }
  // Show me another: the next moment in line slides in, and the words above it follow
  function another() {
    var list = tonightList(RV.day), i = 0, box = $('rv-body').querySelector('.tn'), card = $('rv-card');
    list.forEach(function (x, j) { if (x.id === RV.id) { i = j; } });
    var e = list[(i + 1) % list.length], was = rvEntry();
    if (!e || !card) { renderReview(); return; }
    RV.id = e.id;
    var P = pickParts(e, list, dayCounts(RV.day), reviewFor(dayKey(RV.day))), say = box.querySelector('.say'), sub = box.querySelector('.say-sub');
    box.style.setProperty('--c', KINDS[e.kind].color);
    if (say.textContent !== P.say) { say.textContent = P.say; rise(say, 60, 12); }
    if (sub.textContent !== P.sub) { sub.textContent = P.sub; rise(sub, 120, 8); }
    card.innerHTML = P.card;
    move(card, [{ opacity: 0, transform: 'translateX(44px)' }, { opacity: 1, transform: 'none' }], { duration: 420 });
    return was;
  }
  function answered() {
    var e = rvEntry(), t = $('rv-text'), text = t ? String(t.value || '').trim() : '';
    if (!e || !text) { return; }
    var r = t.getBoundingClientRect(), q0 = litOf(dayCounts(RV.day));
    if (!saveReflection(e, text)) { return; }
    delete RV.drafts[e.id];
    try { t.blur(); } catch (err) {}
    RV.last = e; RV.from = q0; RV.spark = { x: r.left + r.width / 2, y: r.top + 16, c: KINDS[e.kind].color };
    RV.step = 'turned'; saveRV();
    renderReview(); toTop();
  }
  function shutDay() {
    closeDay(RV.day || reviewDay());
    RV.step = 'done'; RV.fold = true; RV.spark = null; saveRV(); rvTrim();
    var rev = reviewFor(dayKey(RV.day)), map = reflMap();
    dayEntries(RV.day).forEach(function (x) { var r = map[x.id]; if (r && rev && r.review_id !== rev.id) { r.review_id = rev.id; touch(r); } });
    renderReview(); toTop();
  }
  // Leaving the screen keeps a question in progress; anything finished starts fresh next time
  function leaveReview() {
    RV.moving = false; moonUntil = 0;
    keepDraft(); dropFold();
    if (RV.step === 'done' || RV.step === 'turned') { RV.step = 'pick'; RV.id = null; }
  }
  $('rv-tabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]');
    if (!b || RV.step === 'step') { return; }
    var to = b.getAttribute('data-tab'), from = RV.tab, top = layers[layers.length - 1];
    if (to === from) { return; }
    if (RV.step === 'done') { RV.step = 'pick'; RV.id = null; }
    RV.tab = to; moonUntil = 0;
    // going back to the tab you came from takes its step away; anything else adds one
    if (top && top.rv && top.tab === to) { popLayer(); } else { rvStep(function () { RV.tab = from; renderReview(); $('rv-body').scrollTop = 0; }, from); }
    if (RV.tab === 'tonight') { moonPlay = true; moonDelay = 60; }
    renderReview();
    if (RV.tab === 'log') { playWeekMoons($('rv-body').querySelector('.lw'), 120); }
    $('rv-body').scrollTop = 0;
  });
  $('rv-body').addEventListener('click', function (e) {
    var b = e.target.closest('button'), id = b && b.id;
    if (id === 'rv-sit' || id === 'rv-card') { sit(); }
    else if (id === 'rv-another') { another(); }
    else if (id === 'rv-next') { answered(); }
    else if (id === 'rv-close') { shutDay(); }
    else if (id === 'rv-prev') {
      // the arrow does what back does
      var tp = layers[layers.length - 1];
      if (tp && tp.rv) { try { history.back(); } catch (err) {} } else { keepDraft(); RV.step = 'pick'; saveRV(); renderReview(); toTop(); }
    }
    else if (id === 'rv-more') {
      RV.step = 'pick'; RV.id = null; moonUntil = 0;
      var top = layers[layers.length - 1]; if (top && top.rv) { popLayer(); }
      renderReview(); risePick(0); toTop();
    }
    else if (id === 'rv-finish' || id === 'rv-tolog') {
      var up = layers[layers.length - 1]; if (id === 'rv-finish' && up && up.rv) { popLayer(); }
      RV.step = 'pick'; RV.id = null; RV.drafts = {}; moonUntil = 0;
      RV.tab = id === 'rv-tolog' ? 'log' : 'tonight';
      if (RV.tab === 'log') { rvStep(function () { RV.tab = 'tonight'; renderReview(); toTop(); }, 'tonight'); }
      renderReview(); toTop();
    }
  });
  $('rv-body').addEventListener('input', function (e) { if (e.target.id === 'rv-text') { fitReviewText(); $('rv-next').disabled = !e.target.value.trim(); keepDraft(); } });

  /* ---------- Streak, on the open eclipse ---------- */
  // Days in a row with at least one gratitude. One rest day in any seven keeps it alive (it doesn't add to the count);
  // a second missed day inside those seven ends it. Today counts once it has a gratitude; until then it stands on yesterday.
  function streakInfo() {
    var has = {};
    live(DB.moments).forEach(function (m) { has[keyOf(m.at)] = 1; });
    var today = todayStart(), todayLit = !!has[dayKey(today)], count = 0, rests = [], lastRest = -99, oldestLit = -1;
    for (var i = todayLit ? 0 : 1; i < 4000; i++) {
      var k = dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i));
      if (has[k]) { count++; oldestLit = i; continue; }
      if (i - lastRest >= 7) { rests.push(i); lastRest = i; continue; }
      break;
    }
    // a rest day only counts between two lit days
    var restDays = {};
    if (count) { rests.forEach(function (i) { if (i < oldestLit) { restDays[i] = true; } }); }
    return { count: count, todayLit: todayLit, has: has, restDays: restDays, today: today };
  }
  function restUsedOf(s) { var r = -1; for (var i = 1; i < 7; i++) { if (s.restDays[i]) { r = i; } } return r; }
  function restNote(s) { var r = restUsedOf(s); return r > 0 ? 'Rest day used on ' + WEEKDAYS[new Date(s.today.getFullYear(), s.today.getMonth(), s.today.getDate() - r).getDay()] : ''; }
  // The streak's corner on the open eclipse (version 30): the number inside a ring that fills towards the next milestone.
  // Tapping it opens Patterns.
  function nextStop(n) { for (var i = 0; i < STREAK_MS.length; i++) { if (STREAK_MS[i] > n) { return STREAK_MS[i]; } } return (Math.floor(n / 365) + 1) * 365; }
  function paintStreak() {
    var s = streakInfo(), el = $('nav-streak'), n = s.count, to = nextStop(n), unit = n === 1 ? 'day in a row' : 'days in a row';
    var note = !s.todayLit ? (n ? 'Write one today to keep it' : 'One gratitude lights it') : (to - n) + ' more to reach ' + to;
    var text = '<span class="st-label">' + (n ? unit : 'Start a streak') + '</span>';
    var k = Math.min(1, n / to);
    el.innerHTML = '<span class="st-ring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="none" stroke="#6F688A" stroke-width="1.2" opacity=".5"/>' +
      (n ? '<circle class="st-arc" cx="32" cy="32" r="29" pathLength="100" stroke-dasharray="' + (k * 100).toFixed(2) + ' 200" data-k="' + (k * 100).toFixed(2) + '"/>' : '') +
      '<g class="st-head" style="transform:rotate(' + (k * 360).toFixed(1) + 'deg)" data-a="' + (k * 360).toFixed(1) + '">' + (s.todayLit ? starGroup(32, 3, 11, '#FFF8E6') : '<circle class="st-todo" cx="32" cy="3" r="4" fill="#120F22" stroke="#F6D58A" stroke-width="1.3"/>') + '</g></svg><span class="st-num">' + n + '</span></span><span class="st-words">' + text + '<span class="st-note">' + note + '</span></span>';
    el.setAttribute('aria-label', (n ? n + ' ' + unit : 'No streak yet') + '. ' + note + '. ' + (restNote(s) || '1 rest day in hand') + '. Open Patterns.');
    // In the evening, a nudge to close the day (once there is something to reflect on)
    var rd = reviewDay();
    $('nav-close').innerHTML = moonHtml(litOf(dayCounts(rd)), 20) + '<span>Close the day</span>';
    $('nav-close').hidden = !(closeWindow() && !reviewFor(dayKey(rd)) && dayEntries(rd).length);
    $('nav-close-glow').hidden = $('nav-close').hidden;
  }
  // When the "Close today in Reflections" button shows (version 25, a setting): from the chosen time (6:00 PM unless
  // changed, kept on this phone as `still2-close-at`) until 4 AM, when the day turns over for Reflections.
  var CLOSE_KEY = 'still2-close-at';
  function closeAt() { var v = ''; try { v = localStorage.getItem(CLOSE_KEY) || ''; } catch (e) {} return /^\d\d:\d\d$/.test(v) ? v : '18:00'; }
  function closeWindow() {
    var d = new Date(), now = d.getHours() * 60 + d.getMinutes(), from = toMin(closeAt()), turn = 4 * 60;
    return from >= turn ? (now >= from || now < turn) : (now >= from && now < turn);
  }
  function paintCloseAt() {
    var at = closeAt(), label = remTimeLabel(at);
    $('s-close-label').textContent = label;
    if ($('s-close-at').value !== at) { $('s-close-at').value = at; }
    $('s-close-at').setAttribute('aria-label', 'Close the day from ' + label + '. Tap to change it.');
  }
  $('s-close-at').addEventListener('click', function () { var i = $('s-close-at'); if (i.showPicker) { try { i.showPicker(); } catch (err) {} } });
  $('s-close-at').addEventListener('change', function () {
    var v = hm($('s-close-at').value);
    if (!/^\d\d:\d\d$/.test(v)) { paintCloseAt(); return; }
    try { localStorage.setItem(CLOSE_KEY, v); } catch (e) {}
    paintCloseAt();
    toast(stop('Close the day shows from ' + remTimeLabel(v)));
  });
  $('nav-streak').addEventListener('click', function () { if (navOpen) { leaveNavTo('patterns', $('nav-streak')); } });
  $('nav-close').addEventListener('click', function () {
    if (!navOpen) { return; }
    if (RV.step !== 'step') { RV.tab = 'tonight'; }
    leaveNavTo('review', $('nav-close'));
  });

  /* ---------- Affirmations (version 30) ---------- */
  // Short lines in your own voice. A recording is made with MediaRecorder and kept in IndexedDB on this phone only
  // (`still2-voice`, store `lines`: {id, text, at, dur, peaks, blob, demo}). It is never synced and is not in Save a copy.
  // Its voice is drawn as a line of stars; playing it lights them one after another, with a star running along the front.
  var AF = { list: [], cur: null, state: 'idle', loaded: false, live: [], rec: null, stream: null, audio: null, url: '', raf: 0, t0: 0, edit: null, taken: 0 };
  var AF_MAX = 60, AF_PTS = 36;
  function afDb() {
    return new Promise(function (ok, no) {
      if (!window.indexedDB) { no(new Error('no storage')); return; }
      var r = indexedDB.open('still2-voice', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('lines', { keyPath: 'id' }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
  }
  function afDo(mode, run) {
    return afDb().then(function (db) {
      return new Promise(function (ok, no) {
        var tx = db.transaction('lines', mode), q = run(tx.objectStore('lines'));
        tx.oncomplete = function () { db.close(); ok(q && q.result); }; tx.onerror = tx.onabort = function () { db.close(); no(tx.error); };
      });
    });
  }
  function afLoad() {
    return afDo('readonly', function (st) { return st.getAll(); }).then(function (all) {
      AF.list = (all || []).sort(function (a, b) { return ms(b.at) - ms(a.at); }); AF.loaded = true;
    }, function () { AF.list = []; AF.loaded = true; });
  }
  // demo mode shows its own recordings, never yours
  function afMine() { return AF.list.filter(function (x) { return !!x.demo === DEMO && (DEMO || !x.owner || x.owner === DB.owner); }); }
  // when the journal changes hands, recordings made before owners were kept go with the person who made them
  function afStamp(id) { afLoad().then(function () { AF.list.forEach(function (x) { if (!x.owner && !x.demo) { x.owner = id; afDo('readwrite', function (st) { return st.put(x); }).catch(function () {}); } }); if (current === 'affirm') { afRender(); } }); }
  function afCur() { var l = afMine(); return l.filter(function (x) { return x.id === AF.cur; })[0] || l[0] || null; }
  function afSec(s) { return Math.max(1, Math.round(s)) + ' sec'; }
  function afWhen(at) {
    var d = new Date(at), k = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000), h = d.getHours();
    return k === 0 ? (h < 12 ? 'this morning' : h < 17 ? 'this afternoon' : 'this evening') : k === 1 ? 'yesterday' : 'on ' + MONTHS[d.getMonth()] + ' ' + d.getDate();
  }
  function afRender() {
    if (!AF.loaded) { afLoad().then(function () { if (current === 'affirm') { afRender(); } }); }
    var c = afCur(), st = AF.state, rec = st === 'rec', on = st === 'play', say = $('af-say');
    say.textContent = rec ? 'Listening.' : c ? c.text : AF.loaded ? 'Say it in your own voice.' : '';
    say.classList.toggle('long', say.textContent.length > 34);
    if (c && !rec) { say.tabIndex = 0; say.setAttribute('aria-roledescription', 'affirmation. Hold to rename or delete'); } else { say.removeAttribute('tabindex'); say.removeAttribute('aria-roledescription'); }
    if (!rec) { $('af-sub').textContent = c ? 'In your voice, recorded ' + afWhen(c.at) + '.' : AF.loaded ? 'Record a line you want to hear on a hard day.' : ''; }
    $('af-main').textContent = rec || on ? 'Stop' : c ? 'Play' : 'Record';
    $('af-second').hidden = !(rec || c) || on; $('af-second').textContent = rec ? 'Cancel' : 'Record another';
    var rest = rec ? [] : afMine().filter(function (x) { return c && x.id !== c.id; });
    $('af-list').innerHTML = rest.map(function (x) { return '<button type="button" class="aff-row" data-id="' + esc(x.id) + '" aria-label="' + esc(x.text) + ', ' + afSec(x.dur) + '. Tap to play, hold to rename or delete."><span class="pick-star" aria-hidden="true"></span><span>' + esc(x.text) + '</span><span>' + afSec(x.dur) + '</span></button>'; }).join('');
    $('af-list').hidden = !rest.length;
    $('af-note').textContent = rec ? '' : (c ? 'Hold one to rename or delete it. ' : '') + 'Recordings stay on this phone and aren’t backed up.';
    if (!rec && !on) { afDraw(c ? c.peaks : null, 0); }
  }
  // the voice as a line of stars; at: how far through it is lit (0 to 1); grow: how much of it has unfolded
  function afDraw(peaks, at, live, grow) {
    var cv = $('af-wave'), x = cv.getContext('2d'), n = live ? live.length : AF_PTS, i, g = grow == null ? 1 : grow;
    x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, 334, 132);
    var P = [];
    for (i = 0; i < AF_PTS; i++) {
      var v = live ? (live[n - AF_PTS + i] || 0) : peaks ? peaks[i] || 0 : 0.05 + 0.04 * Math.sin(i * 0.9);
      P.push([17 + i * (300 / (AF_PTS - 1)), 66 + (i % 2 ? -1 : 1) * Math.max(0.03, v) * 54 * g, v]);
    }
    var head = live ? AF_PTS - 1 : at * (AF_PTS - 1), lit = function (j) { return live ? n - AF_PTS + j >= 0 : at > 0 && j <= head; };
    var line = function (a, b, c, o) { if (b <= a) { return; } x.beginPath(); x.moveTo(P[a][0], P[a][1]); for (var j = a + 1; j <= b; j++) { x.lineTo(P[j][0], P[j][1]); } x.strokeStyle = rgba(c, o); x.lineWidth = 1.2; x.lineJoin = 'round'; x.stroke(); };
    var first = live ? Math.max(0, AF_PTS - n) : 0, h = Math.floor(head);
    if (live) { line(first, AF_PTS - 1, '#F6D58A', 0.6); } else if (at > 0) { line(0, h, '#F6D58A', 0.6); line(h, AF_PTS - 1, '#6F688A', 0.7); } else { line(0, AF_PTS - 1, peaks ? '#F6D58A' : '#6F688A', peaks ? 0.42 : 0.6); }
    for (i = first; i < AF_PTS; i++) {
      var on = lit(i) || (!live && !at && peaks), p = P[i], R = 2.6 + Math.min(1, p[2]) * 6.5;
      if (on && p[2] > 0.22) { var hl = x.createRadialGradient(p[0], p[1], 0, p[0], p[1], R * 1.5); hl.addColorStop(0, 'rgba(246,213,138,.45)'); hl.addColorStop(1, 'rgba(246,213,138,0)'); x.fillStyle = hl; x.beginPath(); x.arc(p[0], p[1], R * 1.5, 0, 7); x.fill(); }
      if (on) { starOn(x, p[0], p[1], R, '#FFE9B3'); } else { x.beginPath(); x.arc(p[0], p[1], 1.5, 0, 7); x.fillStyle = '#6F688A'; x.fill(); }
    }
    if ((at > 0 && at < 1) || live) {
      var f = head - h, a = P[h], b = P[Math.min(AF_PTS - 1, h + 1)], gx = a[0] + (b[0] - a[0]) * f, gy = a[1] + (b[1] - a[1]) * f, gl = x.createRadialGradient(gx, gy, 0, gx, gy, 16);
      gl.addColorStop(0, 'rgba(246,213,138,.75)'); gl.addColorStop(1, 'rgba(246,213,138,0)'); x.fillStyle = gl; x.beginPath(); x.arc(gx, gy, 16, 0, 7); x.fill();
      glintOn(x, gx, gy, 14, '#FFF8E6');
    }
  }
  // opening the screen, or picking another line: its voice unfolds from a still line
  function afUnfold(delay) {
    var c = afCur(), t0 = performance.now() + (delay || 0);
    if (!c || !canMove($('af-wave'))) { return; }
    var step = function (t) { if (AF.state !== 'idle' || afCur() !== c) { return; } var k = Math.min(1, Math.max(0, (t - t0) / 900)); afDraw(c.peaks, 0, null, 1 - Math.pow(1 - k, 3)); if (k < 1) { requestAnimationFrame(step); } };
    requestAnimationFrame(step);
  }
  function afRecord() {
    if (!window.MediaRecorder || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('This browser can’t record. Try Chrome.'); return; }
    if (AF.state !== 'idle') { return; }
    AF.state = 'ask';
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
      if (current !== 'affirm' || navOpen) { stream.getTracks().forEach(function (t) { t.stop(); }); AF.state = 'idle'; return; }
      var type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].filter(function (t) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0];
      var rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined), parts = [];
      AF.rec = rec; AF.stream = stream; AF.live = []; AF.keep = true; AF.state = 'rec'; AF.t0 = performance.now();
      rec.ondataavailable = function (e) { if (e.data && e.data.size) { parts.push(e.data); } };
      rec.onstop = function () { afDone(new Blob(parts, { type: rec.mimeType || type || 'audio/webm' })); };
      var an = null, buf = null, last = 0, ctx = audio();
      if (ctx) { an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an); buf = new Uint8Array(an.fftSize); }
      rec.start(250);
      afRender();
      var step = function (t) {
        if (AF.state !== 'rec') { return; }
        var s = (t - AF.t0) / 1000;
        if (t - last > 70) {
          last = t; var v = 0;
          if (an) { an.getByteTimeDomainData(buf); var sum = 0; for (var i = 0; i < buf.length; i++) { var d = (buf[i] - 128) / 128; sum += d * d; } v = Math.min(1, Math.sqrt(sum / buf.length) * 5.5); }
          AF.live.push(v); afDraw(null, 0, AF.live);
          $('af-sub').textContent = Math.floor(s / 60) + ':' + pad(Math.floor(s) % 60);
        }
        if (s >= AF_MAX) { afStopRec(true); return; }
        AF.raf = requestAnimationFrame(step);
      };
      AF.raf = requestAnimationFrame(step);
    }).catch(function (err) {
      AF.state = 'idle'; afRender();
      toast(err && err.name === 'NotAllowedError' ? 'Allow the microphone to record your voice.' : 'Could not start the microphone.');
    });
  }
  function afStopRec(keep) {
    if (AF.state !== 'rec') { return; }
    AF.keep = keep; AF.taken = (performance.now() - AF.t0) / 1000; AF.state = 'idle';
    cancelAnimationFrame(AF.raf);
    try { AF.rec.stop(); } catch (e) {}
    AF.stream.getTracks().forEach(function (t) { t.stop(); });
    AF.rec = AF.stream = null;
    if (!keep) { afRender(); }
  }
  // the loudest moment in each of 36 slices, scaled so a quiet voice still shows
  function afPeaks(live) {
    var out = [], n = live.length, max = 0;
    for (var i = 0; i < AF_PTS; i++) { var a = Math.floor(i * n / AF_PTS), b = Math.max(a + 1, Math.floor((i + 1) * n / AF_PTS)), m = 0; for (var j = a; j < b && j < n; j++) { m = Math.max(m, live[j]); } out.push(m); max = Math.max(max, m); }
    return out.map(function (v) { return +(max > 0.02 ? Math.min(1, v / max) : 0.05).toFixed(3); });
  }
  function afDone(blob) {
    if (!AF.keep) { return; }
    if (AF.taken < 0.6 || !blob.size) { afRender(); toast('That was too short. Tap Record and say your line.'); return; }
    var now = new Date(), row = { id: uid(), text: 'My line from ' + MONTHS[now.getMonth()] + ' ' + now.getDate(), at: now.toISOString(), dur: AF.taken, peaks: afPeaks(AF.live), blob: blob, demo: DEMO, owner: DB.owner || null };
    afDo('readwrite', function (st) { return st.put(row); }).then(function () {
      AF.list.unshift(row); AF.cur = row.id; keepStorage(); afRender();
      if (current === 'affirm' && !navOpen) { afUnfold(); afEdit(row, true); }
    }, function () { afRender(); toast('This phone has no room to keep the recording.'); });
  }
  function afStopPlay() {
    if (AF.state !== 'play') { return; }
    AF.state = 'idle'; cancelAnimationFrame(AF.raf);
    try { AF.audio.pause(); } catch (e) {}
    URL.revokeObjectURL(AF.url); AF.audio = null; afRender();
  }
  function afPlay() {
    var c = afCur();
    if (!c) { return; }
    afStopPlay();
    AF.url = URL.createObjectURL(c.blob); AF.audio = new Audio(AF.url); AF.state = 'play';
    var a = AF.audio, step = function () { if (AF.state !== 'play' || AF.audio !== a) { return; } afDraw(c.peaks, Math.min(0.999, Math.max(0.001, a.currentTime / Math.max(0.3, c.dur)))); AF.raf = requestAnimationFrame(step); };
    a.onended = function () { if (AF.audio === a) { afStopPlay(); } };
    a.play().then(function () { step(); }, function () { afStopPlay(); toast('Could not play it on this phone.'); });
    afRender();
  }
  function afLeave() { afStopRec(true); afStopPlay(); }
  function afEdit(row, fresh) {
    if (!row || AF.state === 'rec') { return; }
    afStopPlay();
    AF.edit = row.id;
    $('af-text').value = fresh ? '' : row.text; $('af-text').placeholder = fresh ? 'I have time.' : '';
    $('af-edit-label').textContent = fresh ? 'What did you say?' : 'The words you said';
    openSheet('sheet-aff', fresh ? 'af-text' : null);
  }
  $('af-save').addEventListener('click', function () {
    var row = AF.list.filter(function (x) { return x.id === AF.edit; })[0], t = String($('af-text').value || '').trim();
    closeSheet('sheet-aff');
    if (!row || !t || t === row.text) { return; }
    row.text = t.slice(0, 160);
    afDo('readwrite', function (st) { return st.put(row); }).then(null, function () { toast('Could not save that on this phone.'); });
    afRender(); rise($('af-say'), 0, 12);
  });
  $('af-del').addEventListener('click', function () {
    var row = AF.list.filter(function (x) { return x.id === AF.edit; })[0];
    closeSheet('sheet-aff');
    if (!row) { return; }
    AF.list = AF.list.filter(function (x) { return x !== row; }); afRender();
    afDo('readwrite', function (st) { return st.delete(row.id); }).catch(function () {});
    toast('Recording deleted.', { label: 'Undo', run: function () { AF.list.push(row); AF.list.sort(function (a, b) { return ms(b.at) - ms(a.at); }); AF.cur = row.id; afDo('readwrite', function (st) { return st.put(row); }).catch(function () {}); afRender(); afUnfold(); toast('Brought back.'); } });
  });
  $('af-main').addEventListener('click', function () { if (AF.state === 'rec') { afStopRec(true); } else if (AF.state === 'play') { afStopPlay(); } else if (afCur()) { afPlay(); } else { afRecord(); } });
  $('af-second').addEventListener('click', function () { if (AF.state === 'rec') { afStopRec(false); } else { afRecord(); } });
  // tap a line to hear it; hold one (or the one on top) to rename or delete it, like every entry in Still
  (function () {
    var timer = null, held = false, from = null;
    var rowOf = function (e) { var b = e.target.closest('.aff-row'); return b ? AF.list.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0] : e.target.closest('#af-say') ? afCur() : null; };
    var off = function () { clearTimeout(timer); if (from) { from.el.classList.remove('holding'); from = null; } };
    [$('af-list'), $('af-say')].forEach(function (box) {
      box.addEventListener('pointerdown', function (e) {
        var row = rowOf(e); held = false;
        if (!row || AF.state === 'rec') { return; }
        from = { el: e.target.closest('.aff-row') || box, x: e.clientX, y: e.clientY }; from.el.classList.add('holding');
        timer = setTimeout(function () { held = true; off(); try { if (navigator.vibrate) { navigator.vibrate(12); } } catch (err) {} afEdit(row); }, 520);
      });
      box.addEventListener('pointermove', function (e) { if (from && (Math.abs(e.clientX - from.x) > 10 || Math.abs(e.clientY - from.y) > 10)) { off(); } });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { box.addEventListener(n, off); });
      box.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
    $('af-list').addEventListener('click', function (e) { var row = rowOf(e); if (!row || held) { held = false; return; } afStopPlay(); AF.cur = row.id; afPlay(); $('af-list').parentNode.scrollTop = 0; });
    $('af-say').addEventListener('keydown', function (e) { if (e.key === 'Enter' && afCur()) { e.preventDefault(); afEdit(afCur()); } });
  })();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && AF.state === 'rec') { afStopRec(true); } });

  /* ---------- Settings ---------- */
  var EXPORT_KEY = 'still2-last-export';
  function paintSettings() {
    if (!$('s-local')) { return; }
    paintCloseAt();
    $('s-local').setAttribute('aria-checked', LOCAL ? 'true' : 'false');
    $('s-local').disabled = DEMO;
    $('s-local-sub').textContent = DEMO ? 'Paused for demo mode' : ''; $('s-local-sub').hidden = !DEMO;
    $('s-wipe').hidden = !(LOCAL && SYNC.user && sb && !DEMO);
    var last = null;
    try { var li = localStorage.getItem(EXPORT_KEY); if (li) { last = new Date(li); } } catch (e) {}
    $('s-export-sub').textContent = last ? (dayKey(last) === dayKey(new Date()) ? 'Saved today' : 'Last on ' + MONTHS[last.getMonth()] + ' ' + last.getDate()) : 'Not saved yet';
    paintCloud();
  }
  // The eclipse at the top of Settings and Account, with the diamond-ring flare it opens on
  $('s-ecl').innerHTML = $('acct-ecl').innerHTML = ECL_SVG('', '100%');
  function flareIn(box, delay) {
    var q = function (x) { return box.querySelector(x); };
    move(q('.c-body'), [{ transform: 'scale(.8)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, delay: delay });
    move(q('.c-flare'), [{ opacity: 0, transform: 'scale(0) rotate(-40deg)' }, { opacity: 1, transform: 'scale(1.7) rotate(0deg)', offset: 0.45 }, { opacity: 1, transform: 'scale(1) rotate(0deg)' }], { duration: 900, delay: delay + 320 });
    move(q('.c-sun'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: delay + 320 });
  }
  var confirmRun = null;
  function confirmSheet(o) {
    $('c-title').textContent = o.title; $('c-text').textContent = o.text; $('c-ok').textContent = o.ok;
    confirmRun = o.run;
    openSheet('sheet-confirm');
  }
  $('c-ok').addEventListener('click', function () { var run = confirmRun; confirmRun = null; closeSheet('sheet-confirm'); if (run) { run(); } });
  function allRows() { return DB.moments.concat(DB.mind, DB.reflections, DB.reviews, DB.sits); }
  // Everything here counts as not backed up, and the next sync starts from the beginning.
  function resendAll() {
    allRows().forEach(function (m) { m.synced = false; delete m.stuck; });
    persist();
    try { localStorage.removeItem(CURSORS); } catch (e) {}
  }
  $('s-local').addEventListener('click', function () {
    if (DEMO) { toast('Turn off demo mode first.'); return; }
    if (!LOCAL) {
      LOCAL = true; clearTimeout(syncTimer);
      try { localStorage.setItem(LOCAL_KEY, '1'); } catch (e) {}
      toast('Your journal now stays on this phone only.');
    } else {
      LOCAL = false;
      try { localStorage.removeItem(LOCAL_KEY); } catch (e) {}
      resendAll();
      toast(SYNC.user ? 'Backing up your journal again.' : 'Sign in to back up your journal.');
      syncSoon(150);
    }
    paintAccount();
  });
  function wipeCloud() {
    if (!sb || !SYNC.user || !LOCAL) { return; }
    if (SYNC.busy) { setTimeout(wipeCloud, 500); return; }
    var userId = SYNC.user.id, chain = Promise.resolve();
    $('s-wipe').disabled = true;
    toast('Deleting your journal from the cloud…');
    ['sits', 'reflections', 'reviews', 'mind_entries', 'moments'].forEach(function (t) {
      chain = chain.then(function () { return sb.from(t).delete().eq('user_id', userId).then(function (res) { if (res.error) { throw res.error; } }); });
    });
    chain.then(function () {
      resendAll();
      SYNC.last = null;
      try { localStorage.removeItem('still2-sync-last'); } catch (e) {}
      toast('Done. Your journal now lives only on this phone.');
    }).catch(function (err) { toast(errText(err)); }).then(function () { $('s-wipe').disabled = false; paintAccount(); });
  }
  $('s-wipe').addEventListener('click', function () {
    if (!SYNC.user) { return; }
    confirmSheet({
      title: 'Delete your journal from the cloud?',
      text: 'Every moment, reflection and sit backed up to ' + (SYNC.user.email || 'your account') + ' is erased from Still’s server, including moments the first Still app saved there. The copy on this phone stays exactly as it is. This can’t be undone, so save a copy first if you want one.',
      ok: 'Delete from the cloud',
      run: wipeCloud
    });
  });
  function cleanList(l) { return l.map(function (m) { var o = {}; Object.keys(m).forEach(function (k) { if (k !== 'synced') { o[k] = m[k]; } }); return o; }); }
  $('s-export').addEventListener('click', function () {
    if (DEMO) { toast('Turn off demo mode first, so the copy has your own moments.'); return; }
    var name = 'still-journal-' + dayKey(new Date()) + '.json';
    var data = { app: 'Still', format: 1, exported_at: new Date().toISOString(), moments: cleanList(DB.moments), mind: cleanList(DB.mind), reviews: cleanList(DB.reviews), reflections: cleanList(DB.reflections), sits: cleanList(DB.sits) };
    try {
      var blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      try { localStorage.setItem(EXPORT_KEY, new Date().toISOString()); } catch (e) {}
      toast('Saved ' + name + ' to your Downloads.');
      paintSettings();
    } catch (e) { toast('Could not save the file on this phone.'); }
  });
  $('s-import').addEventListener('click', function () {
    if (DEMO) { toast('Turn off demo mode first.'); return; }
    $('s-file').value = ''; $('s-file').click();
  });
  var UUIDISH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function okText(t) { return typeof t === 'string' && t.trim().length > 0 && t.length <= 4000; }
  function okWhen(t) { return typeof t === 'string' && !isNaN(Date.parse(t)); }
  // Adds what is missing and takes the newer copy of anything edited in both places. Never removes anything.
  function mergeIn(list, items, pick) {
    var n = 0;
    (Array.isArray(items) ? items : []).forEach(function (raw) {
      var it = raw && UUIDISH.test(String(raw.id || '')) && okWhen(raw.at) ? pick(raw) : null;
      if (!it) { return; }
      it.id = raw.id; it.at = raw.at; it.updated_at = okWhen(raw.updated_at) ? raw.updated_at : raw.at; it.deleted_at = okWhen(raw.deleted_at) ? raw.deleted_at : null; it.synced = false;
      for (var i = 0; i < list.length; i++) {
        if (list[i].id !== it.id) { continue; }
        if (ms(it.updated_at) > ms(list[i].updated_at)) { list[i] = it; n++; }
        return;
      }
      list.push(it); n++;
    });
    return n;
  }
  $('s-file').addEventListener('change', function () {
    var f = this.files && this.files[0];
    if (!f) { return; }
    f.text().then(function (txt) {
      var d = JSON.parse(txt);
      if (!d || d.app !== 'Still' || !Array.isArray(d.moments)) { throw new Error('not still'); }
      var n = mergeIn(DB.moments, d.moments, function (m) { return okText(m.text) ? { text: m.text, source: m.source === 'voice' ? 'voice' : 'typed' } : null; });
      n += mergeIn(DB.mind, d.mind, function (m) { return okText(m.text) && MIND_KINDS.indexOf(m.kind) >= 0 ? { kind: m.kind, text: m.text } : null; });
      var okDay = function (v) { return /^\d{4}-\d\d-\d\d$/.test(String(v || '')); }, okN = function (v) { return Math.max(0, Math.min(100000, parseInt(v, 10) || 0)); };
      mergeIn(DB.reviews, d.reviews, function (m) {
        if (!okDay(m.day)) { return null; }
        var c = {}; COUNT_KINDS.concat(['turned']).forEach(function (k) { c[k] = okN(m.counts && m.counts[k]); });
        return { day: m.day, future: okN(m.future), past: okN(m.past), counts: c };
      });
      n += mergeIn(DB.reflections, d.reflections, function (m) {
        return okText(m.text) && okText(m.entry_text) && UUIDISH.test(String(m.entry_id || '')) && KINDS[m.entry_kind] && typeof m.question === 'string' && m.question && okDay(m.day)
          ? { review_id: UUIDISH.test(String(m.review_id || '')) ? m.review_id : null, entry_id: m.entry_id, entry_kind: m.entry_kind, entry_text: m.entry_text, day: m.day, question: m.question.slice(0, 300), text: m.text } : null;
      });
      mergeIn(DB.sits, d.sits, function (m) { var n1 = okN(m.minutes); return n1 ? { minutes: n1, sits: okN(m.sits) || 1 } : null; });
      DB.moments.sort(function (a, b) { return ms(b.at) - ms(a.at); });
      DB.mind.sort(function (a, b) { return ms(b.at) - ms(a.at); });
      persist(); dirtyAll(); renderCurrent(); syncSoon(400);
      toast(n ? 'Brought back ' + plural(n, 'moment') + '.' : 'Everything in that file is already here.');
    }).catch(function () { toast('That file is not a Still copy.'); });
  });
  /* ---------- Search (version 32) ---------- */
  // Everything you have written, and your answers in Reflections, by any words in them, the kind, or the day ("fear", "coffee
  // november"). Every word has to match. Tapping a result opens that moment on its own line. Opened from Gratitude and Master your Mind.
  var SE = { rows: null, shown: 40 }, SE_STEP = 40;
  // lower case, without accents or curly quotes, and always the same length, so a match can be marked in the original words
  function foldText(s) {
    return String(s).toLowerCase().replace(/[^\x00-\x7f]/g, function (ch) {
      if (ch === '’' || ch === '‘') { return "'"; }
      if (ch === '“' || ch === '”') { return '"'; }
      var b = ch.normalize ? ch.normalize('NFD').charAt(0) : ch;
      return b || ch;
    });
  }
  function seBuild() {
    var refl = reflMap(), out = [];
    var add = function (m, table, kind) {
      var d = new Date(m.at), day = dayOf(d), K = KINDS[kind] || KINDS.others, r = refl[m.id];
      var when = MONTHS[day.getMonth()] + ' ' + day.getDate() + (day.getFullYear() !== new Date().getFullYear() ? ', ' + day.getFullYear() : '');
      out.push({ id: m.id, table: table, at: ms(m.at), text: m.text, ans: r ? r.text : '', color: K.color, label: K.label, when: when + ', ' + timeLabel(d), ft: foldText(m.text), fa: r ? foldText(r.text) : '', fx: foldText(K.label + ' ' + K.short + ' ' + when + ' ' + day.getFullYear() + ' ' + WEEKDAYS[day.getDay()]) });
    };
    live(DB.moments).forEach(function (m) { add(m, 'moments', 'gratitude'); });
    live(DB.mind).forEach(function (m) { add(m, 'mind_entries', m.kind); });
    return out.sort(function (a, b) { return b.at - a.at; });
  }
  // the words with every match marked; a long text starts a little before its first match
  function seMark(text, folded, words) {
    var hit = [], i, first = -1;
    words.forEach(function (w) { for (var p = folded.indexOf(w); p >= 0; p = folded.indexOf(w, p + w.length)) { hit.push([p, p + w.length]); if (first < 0 || p < first) { first = p; } } });
    hit.sort(function (a, b) { return a[0] - b[0]; });
    var from = first > 110 ? text.lastIndexOf(' ', first - 50) + 1 : 0, html = from ? '… ' : '', at = from;
    for (i = 0; i < hit.length; i++) { if (hit[i][1] <= at || hit[i][0] < from) { continue; } var s = Math.max(at, hit[i][0]); html += esc(text.slice(at, s)) + '<mark>' + esc(text.slice(s, hit[i][1])) + '</mark>'; at = hit[i][1]; }
    return html + esc(text.slice(at));
  }
  function paintSearch() {
    var words = foldText($('se-q').value).split(/\s+/).filter(Boolean), list = $('se-list');
    if (!SE.rows) { SE.rows = seBuild(); }
    $('se-x').hidden = !$('se-q').value;
    if (!words.length) {
      $('se-n').textContent = SE.rows.length ? 'Look through ' + (SE.rows.length === 1 ? 'one moment' : 'all ' + SE.rows.length.toLocaleString() + ' moments') + ' and your answers.' : 'Nothing written yet.';
      list.innerHTML = ''; return;
    }
    var found = SE.rows.filter(function (r) { return words.every(function (w) { return r.ft.indexOf(w) >= 0 || r.fa.indexOf(w) >= 0 || r.fx.indexOf(w) >= 0; }); });
    $('se-n').textContent = !found.length ? 'Nothing with that in it.' : found.length === 1 ? 'One moment.' : found.length.toLocaleString() + ' moments.';
    list.innerHTML = found.slice(0, SE.shown).map(function (r) {
      var ans = r.ans && words.some(function (w) { return r.fa.indexOf(w) >= 0; });
      return '<button type="button" class="se-row" data-t="' + r.table + '" data-id="' + esc(r.id) + '" style="--c:' + r.color + '"><i aria-hidden="true"></i><span><span class="tl-meta"><b>' + esc(r.label) + '</b>, ' + esc(r.when) + '</span><span class="se-text">' + seMark(r.text, r.ft, words) + '</span>' + (ans ? '<span class="se-ans">' + seMark(r.ans, r.fa, words) + '</span>' : '') + '</span></button>';
    }).join('') + (found.length > SE.shown ? '<button type="button" class="text-btn" id="se-more">Show more</button>' : '');
  }
  function openSearch() { SE.rows = null; SE.shown = SE_STEP; $('se-q').value = ''; paintSearch(); $('se-list').scrollTop = 0; openSheet('sheet-search', 'se-q'); }
  $('g-search').addEventListener('click', openSearch); $('m-search').addEventListener('click', openSearch);
  $('se-q').addEventListener('input', function () { SE.shown = SE_STEP; paintSearch(); $('se-list').scrollTop = 0; });
  $('se-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('se-q').blur(); } });
  $('se-x').addEventListener('click', function () { $('se-q').value = ''; paintSearch(); $('se-q').focus({ preventScroll: true }); });
  $('se-list').addEventListener('click', function (e) {
    if (e.target.closest('#se-more')) { SE.shown += SE_STEP; paintSearch(); return; }
    var b = e.target.closest('.se-row');
    if (b) { openMoment(b.getAttribute('data-t'), b.getAttribute('data-id')); }
  });
  // Go to one moment on its own line: its day is opened, it comes to the middle and its star flashes
  function openMoment(table, id) {
    var m = findEntry(table, id), page = table === 'moments' ? 'gratitude' : 'mind';
    closeSheet('sheet-search');
    if (!m || m.deleted_at) { return; }
    if (page === 'mind') { mFilter = 'all'; mOpen[keyOf(m.at)] = true; } else { gOpen[keyOf(m.at)] = true; }
    if (current !== page) { show(page); settle(page); }
    reachDay(m.at); dirty[page] = 0; RENDER[page]();
    var tl = page === 'mind' ? mTL : gTL, el = tlItem(tl, id);
    if (!el) { return; }
    document.getAnimations && tl.tl.getAnimations && tl.tl.getAnimations({ subtree: true }).forEach(function (x) { try { x.finish(); } catch (err) {} });
    var sr = tl.scroll.getBoundingClientRect(), r = el.getBoundingClientRect();
    tl.scroll.scrollTop += r.top - sr.top - sr.height * 0.36;
    tl.update();
    var dot = el.querySelector('.tl-dot');
    move(el, [{ transform: 'translateX(14px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: 160 });
    move(dot, [{ transform: 'scale(1)' }, { transform: 'scale(2.6)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 760, delay: 460, fill: 'none' });
    move(dot, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.7)', offset: 0.35 }, { opacity: 0, transform: 'scale(2.6)' }], { duration: 860, delay: 460, pseudoElement: '::after', fill: 'none' });
  }

  /* ---------- Lock (version 32) ---------- */
  // Still opens with your fingerprint (or face, or the phone's screen lock) when this is on: WebAuthn, checked by the phone itself.
  // Nothing about your fingerprint ever reaches Still. The lock is this phone's own (`still2-lock`: the key's id and the account's
  // email). It locks when Still opens and after a minute away, and covers the screen whenever Still is in the background.
  // Being signed in is needed to turn it on, so there is always a way back in: after two failed tries, a code by email.
  var LOCK_KEY = 'still2-lock', LOCK_AFTER = 60000, LK = { key: null, shut: false, cover: false, at: 0, tries: 0, busy: false, mail: false, can: false, ctl: null };
  try { var lk0 = JSON.parse(localStorage.getItem(LOCK_KEY) || 'null'); if (lk0 && lk0.id) { LK.key = lk0; } } catch (e) {}
  function rnd(n) { return crypto.getRandomValues(new Uint8Array(n)); }
  function toB64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
  function fromB64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  $('lk-ecl').innerHTML = ECL_SVG('', '100%');
  function paintLock() {
    var row = $('s-lock');
    row.hidden = !LK.can && !LK.key;
    row.setAttribute('aria-checked', LK.key ? 'true' : 'false');
  }
  if (window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable && navigator.credentials) {
    PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(function (ok) { LK.can = !!ok; paintLock(); }, function () {});
  }
  function lockSay(sub) { $('lk-sub').textContent = sub || ''; }
  function shutLock(ask) {
    LK.shut = true; LK.cover = false; LK.tries = 0; LK.mail = false;
    try { if (document.activeElement && document.activeElement.blur) { document.activeElement.blur(); } } catch (e) {}
    $('lock').hidden = false; $('lock').classList.remove('cover'); app.inert = true;
    $('lk-alt').hidden = true; $('lk-mail').hidden = true; $('lk-go').hidden = false; $('lk-code').value = '';
    lockSay('');
    if (ask) { setTimeout(function () { unlock(true); }, 260); }
  }
  function openLock() {
    var el = $('lock'), done = function () { el.hidden = true; };
    LK.shut = false; LK.cover = false; LK.mail = false; app.inert = false;
    var fade = el.classList.contains('cover') ? null : move(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: 'none', easing: 'ease' });
    if (fade) { fade.onfinish = fade.oncancel = done; } else { done(); }
  }
  // auto: Still asked by itself, so a prompt that never showed isn't counted as a failed try
  function unlock(auto) {
    if (!LK.shut || LK.mail || !LK.key || LK.busy && auto) { return; }
    // tapping Unlock always asks afresh, even if the phone's own prompt got lost on the way
    if (LK.ctl) { try { LK.ctl.abort(); } catch (e) {} LK.ctl = null; }
    if (!navigator.credentials || !window.PublicKeyCredential) { LK.tries = 2; lockSay('This phone can’t check your fingerprint right now.'); $('lk-alt').hidden = false; return; }
    var ctl = LK.ctl = window.AbortController ? new AbortController() : {};
    LK.busy = true; lockSay('');
    navigator.credentials.get({ signal: ctl.signal, publicKey: { challenge: rnd(32), timeout: 60000, userVerification: 'required', allowCredentials: [{ type: 'public-key', id: fromB64(LK.key.id), transports: ['internal'] }] } }).then(function (c) {
      if (LK.ctl !== ctl) { return; }
      LK.busy = false; LK.ctl = null;
      var flags = c && c.response && c.response.authenticatorData ? new Uint8Array(c.response.authenticatorData)[32] : 0;
      if (!(flags & 4)) { throw new Error('not verified'); }
      openLock();
    }).catch(function () {
      if (LK.ctl && LK.ctl !== ctl) { return; } // a newer prompt took over
      LK.busy = false; LK.ctl = null;
      if (!LK.shut) { return; }
      if (!auto) { LK.tries++; lockSay('That didn’t work. Try again.'); }
      if (LK.tries >= 2 && sb && LK.key.email) { $('lk-alt').hidden = false; }
    });
  }
  $('lk-go').addEventListener('click', function () { unlock(false); });
  $('lk-alt').addEventListener('click', function () {
    var b = $('lk-alt');
    if (LK.mail) { LK.mail = false; $('lk-mail').hidden = true; $('lk-go').hidden = false; b.textContent = 'Get a code by email'; lockSay(''); return; }
    b.disabled = true; lockSay('Sending…');
    sb.auth.signInWithOtp({ email: LK.key.email, options: { shouldCreateUser: false } }).then(function (res) {
      b.disabled = false;
      if (res.error) { lockSay(errText(res.error)); return; }
      LK.mail = true; $('lk-mail').hidden = false; $('lk-go').hidden = true; b.textContent = 'Use your fingerprint';
      lockSay('We sent a six-digit code to ' + LK.key.email + '.');
      setTimeout(function () { try { $('lk-code').focus({ preventScroll: true }); } catch (e) {} }, 60);
    }).catch(function (err) { b.disabled = false; lockSay(errText(err)); });
  });
  function lockCode() {
    var code = String($('lk-code').value || '').replace(/\D/g, '');
    if (code.length < 6 || LK.busy) { return; }
    LK.busy = true; lockSay('Checking…');
    sb.auth.verifyOtp({ email: LK.key.email, token: code, type: 'email' }).then(function (res) {
      LK.busy = false;
      if (res.error) { lockSay(errText(res.error)); return; }
      dropLock(); openLock(); toast('Unlocked. The lock is off now. You can turn it on again in Settings.');
    }).catch(function (err) { LK.busy = false; lockSay(errText(err)); });
  }
  $('lk-code').addEventListener('input', function () { if (String($('lk-code').value).replace(/\D/g, '').length >= 6) { lockCode(); } });
  $('lk-check').addEventListener('click', lockCode);
  function dropLock() { LK.key = null; try { localStorage.removeItem(LOCK_KEY); } catch (e) {} paintLock(); }
  $('s-lock').addEventListener('click', function () {
    if (LK.key) { dropLock(); toast('The lock is off.'); return; }
    if (!SYNC.user) { toast('Sign in first, so there’s always a way back in.', { label: 'Sign in', run: function () { openSheet('sheet-account'); } }); return; }
    if (LK.busy) { return; }
    LK.busy = true;
    navigator.credentials.create({ publicKey: {
      challenge: rnd(32), rp: { name: 'Still' }, user: { id: rnd(16), name: SYNC.user.email || 'Still', displayName: 'Still' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], timeout: 60000, attestation: 'none',
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged', requireResidentKey: false }
    } }).then(function (c) {
      LK.busy = false;
      var key = { id: toB64(c.rawId), email: SYNC.user ? SYNC.user.email || '' : '' };
      try { localStorage.setItem(LOCK_KEY, JSON.stringify(key)); } catch (e) { toast(NO_ROOM); return; }
      LK.key = key; paintLock(); toast('Still now opens with your fingerprint.');
    }).catch(function (err) {
      LK.busy = false;
      toast(/NotSupported|Constraint/.test(String(err && err.name)) ? 'Set up a screen lock on this phone first.' : 'Nothing changed. Your fingerprint wasn’t checked.');
    });
  });
  // a sit, a voice note or a recording carries on with the screen off, so those are never covered
  function lockIdle() { return !med.running && !listenOpen && AF.state !== 'rec'; }
  document.addEventListener('visibilitychange', function () {
    if (!LK.key || LK.busy) { return; }
    if (document.visibilityState === 'hidden') {
      LK.at = Date.now();
      if (!LK.shut && lockIdle()) { LK.cover = true; $('lock').hidden = false; $('lock').classList.add('cover'); }
      return;
    }
    if (LK.shut) { unlock(true); return; }
    if (LK.cover && Date.now() - LK.at > LOCK_AFTER) { shutLock(true); } else if (LK.cover) { openLock(); }
  });
  paintLock();

  /* ---------- Still Plus (coming soon) ---------- */
  // Customizing is the paid plan. Payments come with the native app; until then this sheet takes names for the waitlist
  // (on this phone, and in plus_waitlist when signed in).
  var PLUS_KEY = 'still2-plus-interest';
  function onPlusList() { try { return !!localStorage.getItem(PLUS_KEY); } catch (e) { return false; } }
  function openPlus() {
    if ($('sheet-plus').classList.contains('open')) { return; }
    var on = onPlusList();
    $('plus-go').textContent = on ? 'You’re on the list' : 'Join the waitlist';
    $('plus-go').disabled = on;
    openSheet('sheet-plus');
    Array.prototype.forEach.call(document.querySelectorAll('.plus-list li'), function (li, i) { popIn(li.firstElementChild, 260 + i * 160, 1.6); rise(li.lastElementChild, 240 + i * 160, 8); });
  }
  $('plus-go').addEventListener('click', function () {
    try { localStorage.setItem(PLUS_KEY, new Date().toISOString()); } catch (e) {}
    if (sb && SYNC.user) { sb.from('plus_waitlist').upsert({ user_id: SYNC.user.id }, { onConflict: 'user_id', ignoreDuplicates: true }).then(function () {}, function () {}); }
    closeSheet('sheet-plus');
    toast('You’re on the list for Still Plus.');
  });
  $('s-custom').addEventListener('click', openPlus);
  // back to the kind you were on before the wheel reached "Write your own", keeping its question
  function plusClosed() {
    clearTimeout(plusTimer);
    if (wKind !== 'own') { plusReturn = null; return; }
    var k = plusReturn && plusReturn !== 'own' ? plusReturn : KIND_ORDER[KIND_ORDER.length - 1];
    plusReturn = null; kwBack = k;
    setTimeout(function () { scrollKindTo(WRITE_ORDER.indexOf(k), true); }, reduceMotion ? 0 : 260);
  }

  var RENDER = { write: renderWrite, gratitude: renderGratitude, mind: renderMind, patterns: renderPatterns, meditate: paintMed, review: renderReview, settings: paintSettings, affirm: afRender };
  // A sync that lands while you are typing an answer waits: rebuilding the question took the keyboard and your next words away
  function busyAnswering() { var a = document.activeElement; return current === 'review' && (RV.step === 'step' && a && a.id === 'rv-text' || RV.moving); }
  function renderCurrent() {
    if (busyAnswering()) { return; }
    if (current === 'review' && performance.now() < moonUntil) { clearTimeout(moonWait); moonWait = setTimeout(renderCurrent, moonUntil - performance.now() + 30); return; }
    if (dirty[current] && RENDER[current]) { dirty[current] = 0; RENDER[current](); }
    else if (current === 'gratitude') { gTL.measure(); }
    else if (current === 'mind') { mTL.measure(); }
  }
  function show(id) {
    if (id !== current && current === 'review') { leaveReview(); }
    if (id !== current && daysShown[id]) { daysShown[id] = DAYS_STEP; }
    if (id !== current && current === 'affirm') { afLeave(); }
    if (id !== 'write') { endCele(true); }
    if (id === 'review' && id !== current) { moonPlay = true; moonDelay = app.classList.contains('via-orb') ? 760 : 120; }
    if (id === 'settings') { var sAt = app.classList.contains('via-orb') ? 620 : 80; flareIn($('s-ecl'), sAt); rise($('s-say'), sAt + 340, 14); rise($('s-say-sub'), sAt + 460, 8); }
    if (id === 'affirm') { afLoad().then(function () { if (current === 'affirm' && AF.state === 'idle') { afRender(); afUnfold(app.classList.contains('via-orb') ? 560 : 60); } }); }
    if (id === 'patterns') { patAnim = true; patDelay = app.classList.contains('via-orb') ? 700 : 80; }
    current = id;
    Array.prototype.forEach.call(document.querySelectorAll('.page'), function (p) { p.classList.toggle('active', p.id === 'page-' + id); });
    if (RENDER[id]) { dirty[id] = 1; }
    renderCurrent();
    paintOrbLabels();
    if (id === 'write') { placeKindWheel(); fitWrite(); }
    if (id === 'gratitude' || id === 'mind') { var inAt = app.classList.contains('via-orb') ? 760 : 80; if (id === 'gratitude') { playSky(Math.max(0, inAt - 240)); } else { playKinds(inAt - 60); } (id === 'gratitude' ? gTL : mTL).intro(inAt + 160); }
  }
  // Moving between screens from a button inside a screen
  function go(id) {
    if (id === current) { return; }
    if (navOpen) { leaveNavTo(id); return; }
    show(id);
    settle(id);
  }

  /* ---------- the eclipse and its moons ---------- */
  var PAGES = [
    { id: 'write', name: 'Write', icon: 'edit' },
    { id: 'gratitude', name: 'Gratitude', icon: 'auto_awesome' },
    { id: 'mind', name: 'Master your Mind', icon: 'psychology' },
    { id: 'review', name: 'Reflections', icon: 'bedtime' },
    { id: 'meditate', name: 'Meditate', icon: 'self_improvement' },
    { id: 'affirm', name: 'Affirmations', icon: 'favorite' },
    { id: 'patterns', name: 'Patterns', icon: 'insights' }
  ];
  // Seven moons, evenly spaced, starting with Write at the top
  var ANGLES = PAGES.map(function (p, i) { return -90 + i * 360 / PAGES.length; });
  var orbsEl = $('orbs'), ecl = $('eclipse'), navOpen = false;
  if (window.STILL_ECLIPSE) { ecl.insertAdjacentHTML('afterbegin', window.STILL_ECLIPSE.small() + window.STILL_ECLIPSE.big()); }
  orbsEl.innerHTML = PAGES.map(function (p, i) {
    return '<div class="orb" data-i="' + i + '" style="--delay:' + (140 + i * 40) + 'ms;--gdelay:' + (i * 45) + 'ms"><div class="orb-bob" style="--bob:' + (4.8 + (i * 0.9) % 2.4).toFixed(1) + 's;--bobd:' + (-i * 1.6).toFixed(1) + 's"><button type="button" class="moon" data-page="' + p.id + '" aria-label="Open ' + p.name + '" tabindex="-1"><span class="msr" aria-hidden="true">' + iconSvg(p.icon) + '</span></button><span class="orb-label" aria-hidden="true">' + p.name + '</span></div></div>';
  }).join('');
  var orbEls = orbsEl.querySelectorAll('.orb'), moonEls = orbsEl.querySelectorAll('.moon'), labelEls = orbsEl.querySelectorAll('.orb-label');
  var probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  var G = { cx: 0, cy: 0, R: 142, pos: [] };
  function layout() {
    var W = app.clientWidth, H = app.clientHeight, bottom = probe.offsetHeight || 0;
    G.cx = W / 2; G.cy = Math.round(H * 0.46); G.R = Math.min(142, W / 2 - 50);
    G.pos = ANGLES.map(function (deg, i) {
      var a = deg * Math.PI / 180, x = G.cx + G.R * Math.cos(a), y = G.cy + G.R * Math.sin(a);
      var el = orbEls[i];
      el.style.left = Math.round(x - 32) + 'px'; el.style.top = Math.round(y - 32) + 'px';
      el.style.setProperty('--dx', Math.round((G.cx - x) * 0.7) + 'px'); el.style.setProperty('--dy', Math.round((G.cy - y) * 0.7) + 'px');
      el.style.setProperty('--gx', Math.round(G.cx - x) + 'px'); el.style.setProperty('--gy', Math.round(G.cy - y) + 'px');
      return { x: x, y: y };
    });
    ecl.style.left = (G.cx - 150) + 'px'; ecl.style.top = (G.cy - 150) + 'px';
    var mx = W - 20 - 32, my = H - 24 - bottom - 32;
    ecl.style.setProperty('--mx', Math.round(mx - G.cx) + 'px'); ecl.style.setProperty('--my', Math.round(my - G.cy) + 'px');
    $('nav-hint').style.top = Math.round(G.cy + G.R + 76) + 'px';
    if (navOpen || reduceMotion) { light(); }
  }
  window.addEventListener('resize', layout);
  function pageName(id) { if (id === 'settings') { return 'Settings'; } for (var i = 0; i < PAGES.length; i++) { if (PAGES[i].id === id) { return PAGES[i].name; } } return ''; }
  function paintOrbLabels() {
    PAGES.forEach(function (p, i) { labelEls[i].style.fontWeight = p.id === current ? '600' : '500'; });
    $('nav-hint').textContent = 'Tap the eclipse to go back to ' + pageName(current);
    ecl.setAttribute('aria-label', navOpen ? 'Go back to ' + pageName(current) : 'Open the eclipse');
  }
  // fromBack: opened by back on a screen, so its step (eclipseStep) is already in place
  function openNav(fromBack) {
    if (navOpen) { return; }
    stopListening(true); afLeave();
    navOpen = true;
    clearTimeout(gatherT); app.classList.remove('nav-gather');
    app.classList.add('nav-open');
    $('nav').setAttribute('aria-hidden', 'false');
    Array.prototype.forEach.call(moonEls, function (m) { m.tabIndex = 0; });
    $('nav-settings').tabIndex = 0; $('nav-close').tabIndex = 0; $('nav-streak').tabIndex = 0;
    paintStreak();
    playWeek();
    playNudge();
    paintOrbLabels();
    if (!fromBack) { pushLayer(navBack); }
    light();
    sunRace();
    maybeShoot();
  }
  // The evening nudge (version 27): from the close-the-day time, the close-today button rises like a moonrise, its moon
  // turns in, and a warm glow breathes under it while the eclipse is open (the breathing is CSS, .close-glow).
  function playNudge() {
    var c = $('nav-close'), g = $('nav-close-glow');
    g.hidden = c.hidden;
    if (c.hidden || !canMove(c)) { return; }
    move(c, [{ opacity: 0, transform: 'translateY(34px)' }, { opacity: 1, transform: 'none' }], { duration: 760, delay: 900, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    setTimeout(function () { lapOnce(c); }, 1500);
    move(c.querySelector('.moonx'), [{ transform: 'rotate(-60deg) scale(.6)' }, { transform: 'rotate(8deg) scale(1.15)', offset: 0.6 }, { transform: 'none' }], { duration: 900, delay: 1050 });
    move(g, [{ opacity: 0, transform: 'translateY(30px) scale(.6)' }, { opacity: 0.85, transform: 'none' }], { duration: 900, delay: 900, easing: 'ease-out' });
  }
  // A shooting star (version 27): about one open in five, a shooting star streaks across the sky behind the moons.
  // Version 28: they also cross the night sky behind Write, Gratitude, Master your Mind, Reflections, Meditate (not
  // during a sit) and Patterns at a random moment every 20 to 70 seconds, never while you type, while a sheet, the voice
  // blob or a celebration is showing, or when the phone asks for less motion (skyNext, skyCalm, #sky-shoot).
  var SHOOT_ODDS = 0.2, SKY_PAGES = { write: 1, gratitude: 1, mind: 1, review: 1, meditate: 1, patterns: 1, affirm: 1 }, skyTimer = 0;
  function shootStar(s, delay, high) {
    if (!canMove(s)) { return; }
    var W = app.clientWidth, H = app.clientHeight, fromLeft = Math.random() < 0.5;
    var x0 = W * (fromLeft ? 0.06 + Math.random() * 0.22 : 0.72 + Math.random() * 0.22), y0 = H * (high ? 0.05 + Math.random() * 0.25 : 0.17 + Math.random() * 0.12);
    var ang = 16 + Math.random() * 16, dist = 220 + Math.random() * 120, rad = ang * Math.PI / 180;
    var dx = Math.cos(rad) * dist * (fromLeft ? 1 : -1), dy = Math.sin(rad) * dist, rot = fromLeft ? ang : 180 - ang;
    var at = function (k, sc) { return 'translate(' + (x0 + dx * k - 120).toFixed(0) + 'px,' + (y0 + dy * k).toFixed(0) + 'px) rotate(' + rot.toFixed(1) + 'deg) scaleX(' + sc + ')'; };
    move(s, [{ opacity: 0, transform: at(0, 0.2) }, { opacity: 1, transform: at(0.35, 1), offset: 0.35 }, { opacity: 0.9, transform: at(0.8, 0.9), offset: 0.8 }, { opacity: 0, transform: at(1, 0.3) }], { duration: 950, delay: delay, easing: 'cubic-bezier(.3, 0, .6, 1)', fill: 'none' });
  }
  function maybeShoot() { if (Math.random() < SHOOT_ODDS) { shootStar($('nav-shoot'), 1300 + Math.random() * 1800, false); } }
  function skyCalm() {
    if (reduceMotion || document.visibilityState !== 'visible' || navOpen || !SKY_PAGES[current] || document.getElementById('boot')) { return false; }
    if (document.querySelector('.sheet.open') || app.classList.contains('listening') || app.classList.contains('cele-on') || app.classList.contains('focus') || AF.state === 'rec') { return false; }
    var a = document.activeElement;
    return !(a && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT'));
  }
  function skyNext(ms) {
    clearTimeout(skyTimer);
    skyTimer = setTimeout(function () { if (skyCalm()) { shootStar($('sky-shoot'), 0, true); } skyNext(); }, ms || 20000 + Math.random() * 50000);
  }
  skyNext(12000 + Math.random() * 20000);
  // Opening the eclipse: the streak's number rises and its star runs round the ring, drawing it as it goes
  function playWeek() {
    var el = $('nav-streak'), arc = el.querySelector('.st-arc'), head = el.querySelector('.st-head');
    if (!canMove(el)) { return; }
    move(el.querySelector('.st-num'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 260 });
    if (arc) { move(arc, [{ strokeDashoffset: arc.getAttribute('data-k') }, { strokeDashoffset: 0 }], { duration: 1300, delay: 420, easing: 'cubic-bezier(.4, 0, .2, 1)' }); }
    move(head, [{ opacity: 0, transform: 'rotate(0deg)' }, { opacity: 1, transform: 'rotate(' + (head.getAttribute('data-a') * 0.06).toFixed(1) + 'deg)', offset: 0.08 }, { opacity: 1, transform: 'rotate(' + head.getAttribute('data-a') + 'deg)' }], { duration: 1300, delay: 420, easing: 'cubic-bezier(.4, 0, .2, 1)' });
    rise(el.querySelector('.st-label'), 420, 8); rise(el.querySelector('.st-note'), 1300, 6);
  }
  // Closing the eclipse (version 26): the moons drift home into it one by one, then it shrinks into its corner as
  // your screen comes back (the nav-gather styles). Not when a moon is tapped: that one grows into its screen.
  var gatherT = 0;
  function gatherHome() {
    if (reduceMotion) { return; }
    clearTimeout(gatherT);
    app.classList.add('nav-gather');
    gatherT = setTimeout(function () { app.classList.remove('nav-gather'); }, 1300);
  }
  // Back on an eclipse you opened with a tap: home to Write, dropping the screen's steps underneath
  function navBack() { gatherHome(); shutNav(); show('write'); settle('write'); }
  function shutNav() {
    if (!navOpen) { return false; }
    navOpen = false;
    app.classList.remove('nav-open');
    $('nav').setAttribute('aria-hidden', 'true');
    Array.prototype.forEach.call(moonEls, function (m) { m.tabIndex = -1; });
    $('nav-settings').tabIndex = -1; $('nav-close').tabIndex = -1; $('nav-streak').tabIndex = -1;
    paintOrbLabels();
    return true;
  }
  // Tapping the eclipse again: back to the screen you were on
  function closeNav() {
    if (!navOpen) { return; }
    var top = layers[layers.length - 1];
    gatherHome();
    shutNav();
    if (top === navBack) { popLayer(); } else { settle(current); }
  }
  // Tapping a moon (or the gear): go to that screen; the eclipse's back step goes with it
  // The moon you tap grows into the screen with its lit face, then the screen's title rises out of where the moon was
  // and the rest of the screen follows (version 20).
  function leaveNavTo(id, fromEl) {
    var r = null;
    if (fromEl) {
      r = fromEl.getBoundingClientRect();
      var ar = app.getBoundingClientRect(), grow = $('grow');
      grow.style.left = (r.left - ar.left + r.width / 2 - 32) + 'px'; grow.style.top = (r.top - ar.top + r.height / 2 - 32) + 'px';
      grow.style.setProperty('--moon', fromEl.classList.contains('moon') && fromEl.style.background ? fromEl.style.background : 'none');
      grow.classList.remove('go'); void grow.offsetWidth; grow.classList.add('go');
      app.classList.add('via-orb');
      setTimeout(function () { app.classList.remove('via-orb'); }, 950);
    }
    show(id);
    shutNav();
    settle(id);
    if (r) { arriveFrom(id, r); }
  }
  function arriveFrom(id, r) {
    var page = $('page-' + id);
    if (!page || !canMove(page)) { return; }
    var head = page.querySelector('.pagehead .title') || page.querySelector('.topbar .when');
    if (head) {
      var h = head.getBoundingClientRect();
      var dx = r.left + r.width / 2 - (h.left + h.width / 2), dy = r.top + r.height / 2 - (h.top + h.height / 2);
      move(head, [{ opacity: 0, transform: 'translate(' + dx.toFixed(0) + 'px,' + dy.toFixed(0) + 'px) scale(.42)' }, { opacity: 1, transform: 'translate(' + (dx * 0.5).toFixed(0) + 'px,' + (dy * 0.5).toFixed(0) + 'px) scale(.71)', offset: 0.3 }, { opacity: 1, transform: 'none' }], { duration: 760, delay: 330 });
    }
    var main = page.querySelector('.pill-btn');
    if (main && !main.disabled) { setTimeout(function () { lapOnce(main); }, 1200); }
    Array.prototype.forEach.call(page.children, function (el, i) {
      if (el.classList.contains('pagehead') || el.classList.contains('topbar') || el.classList.contains('scroller') || el.classList.contains('listen') || el.classList.contains('w-wash') || el.classList.contains('m-wash') || el.classList.contains('patterns') || el.classList.contains('spill') || el.classList.contains('m-glow') || el.classList.contains('w-today') || el.classList.contains('stage') || el.classList.contains('kstars') || el.classList.contains('review')) { return; }
      rise(el, 720 + i * 50, 18);
    });
  }
  ecl.addEventListener('click', function () { if (navOpen) { closeNav(); } else { openNav(); } });
  orbsEl.addEventListener('click', function (e) {
    var b = e.target.closest('.moon');
    if (!b || !navOpen) { return; }
    leaveNavTo(b.getAttribute('data-page'), b);
  });
  $('nav-settings').addEventListener('click', function () { if (navOpen) { leaveNavTo('settings', $('nav-settings')); } });

  // The bright point on the eclipse's edge is the sun. Circles near it light up; the far ones fall into shadow.
  var rot = 0, sunRot = 0, lastT = 0, rotEls = ecl.querySelectorAll('.e-rot');
  function mix(a, b, k) { return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * k) + ',' + Math.round(a[1] + (b[1] - a[1]) * k) + ',' + Math.round(a[2] + (b[2] - a[2]) * k) + ')'; }
  function light() {
    var sa = (225 + sunRot) * Math.PI / 180, sx = G.cx + 64 * Math.cos(sa), sy = G.cy + 64 * Math.sin(sa);
    for (var i = 0; i < G.pos.length; i++) {
      var p = G.pos[i], vx = sx - p.x, vy = sy - p.y, d = Math.sqrt(vx * vx + vy * vy) || 1, ux = vx / d, uy = vy / d;
      var k = Math.pow(Math.max(0, Math.min(1, (G.R + 64 - d) / 128)), 1.6);
      var m = moonEls[i];
      m.style.background = 'radial-gradient(circle at ' + (50 + ux * 32).toFixed(0) + '% ' + (50 + uy * 32).toFixed(0) + '%, ' + mix([30, 26, 36], [92, 78, 62], k) + ' 0%, ' + mix([14, 12, 20], [30, 26, 30], k) + ' 55%, #08070D 85%)';
      m.style.boxShadow = 'inset ' + (-ux * (2 + k * 2)).toFixed(1) + 'px ' + (-uy * (2 + k * 2)).toFixed(1) + 'px ' + (3 + k * 3).toFixed(1) + 'px -2px rgba(255,242,220,' + (0.1 + k * 0.8).toFixed(2) + '), inset 0 0 0 1px rgba(255,236,205,' + (0.03 + k * 0.16).toFixed(2) + '), ' + (ux * 6).toFixed(1) + 'px ' + (uy * 6).toFixed(1) + 'px 18px -6px rgba(246,214,150,' + (0.04 + k * 0.42).toFixed(2) + '), 0 10px 22px rgba(0,0,0,.6)';
      m.style.color = 'rgba(255,246,230,' + (0.6 + k * 0.4).toFixed(2) + ')';
      labelEls[i].style.color = 'rgba(226,219,240,' + (0.62 + k * 0.38).toFixed(2) + ')';
    }
  }
  // Opening the eclipse (version 26): once the moons are out, the sun races once round the rim (eased in and out) and
  // each moon lights up and swells a little as it passes; then it carries on at its usual pace.
  var race = null;
  function sunRace() { if (!reduceMotion) { race = { t0: performance.now() + 520, dur: 1400, prev: [], passed: [] }; } }
  // A backup that carried something new has landed (version 32): light runs once round the small eclipse's rim, quickly, and its
  // star flashes. It stays quiet while you type and while anything covers the eclipse.
  function backedUp() {
    if (reduceMotion || navOpen || race || !skyCalm()) { return; }
    race = { t0: performance.now() + 200, dur: 620, prev: [], passed: [], small: true };
    var svg = ecl.querySelector('.ecl-small');
    move(svg, [{ transform: 'scale(1.5)' }, { transform: 'scale(1.68)', offset: 0.35 }, { transform: 'scale(1.5)' }], { duration: 520, delay: 780, fill: 'none' });
    Array.prototype.forEach.call(svg.querySelectorAll('.e-spark'), function (g) { move(g, [{ transform: 'scale(1)' }, { transform: 'scale(1.9)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 560, delay: 760, fill: 'none' }); });
  }
  function easeIO(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
  function passMoons() {
    var sa = 225 + sunRot;
    for (var i = 0; i < ANGLES.length; i++) {
      var d = ((sa - ANGLES[i]) % 360 + 360) % 360, pd = race.prev[i];
      race.prev[i] = d;
      if (pd == null || race.passed[i] || !(pd > 270 && d < 90)) { continue; }
      race.passed[i] = true;
      move(moonEls[i], [{ transform: 'scale(1)' }, { transform: 'scale(1.14)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 600, fill: 'none' });
    }
  }
  function frame(t) {
    if (!reduceMotion && (race || t - lastT > 33)) {
      rot = (rot + (lastT ? (t - lastT) : 0) / 1000 * 18) % 360;
      lastT = t;
      var extra = 0, racing = false;
      if (race) {
        var p = (t - race.t0) / race.dur;
        if (p >= 1 || !navOpen && !race.small) { race = null; } else if (p > 0) { extra = 360 * easeIO(p); racing = true; }
      }
      sunRot = (rot + extra) % 360;
      var tr = 'rotate(' + sunRot.toFixed(2) + ' 150 150)';
      for (var ri = 0; ri < rotEls.length; ri++) { rotEls[ri].setAttribute('transform', tr); }
      if (navOpen) { light(); if (racing) { passMoons(); } }
    } else if (!lastT) { lastT = t; }
    requestAnimationFrame(frame);
  }

  // While you type, app.css gives the words the room when the screen is short (the keyboard is up)
  function typingNow() { var t = document.activeElement; app.classList.toggle('typing', !!(t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' && /^(text|search|email|)$/.test(t.type)) && app.contains(t))); }
  document.addEventListener('focusin', typingNow); document.addEventListener('focusout', function () { setTimeout(typingNow, 0); });
  app.addEventListener('scroll', function () { if (app.scrollTop || app.scrollLeft) { app.scrollTop = 0; app.scrollLeft = 0; } });
  /* ---------- start ---------- */
  if (LK.key) { shutLock(false); }
  layout();
  paintCloud();
  paintAccount();
  paintMed();
  try {
    var draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (draft && typeof draft.text === 'string' && draft.text.trim()) {
      $('w-text').value = draft.text.slice(0, 4000);
      if (WRITE_ORDER.indexOf(draft.kind) >= 0 && draft.kind !== 'own') { wKind = draft.kind; }
    }
  } catch (e) {}
  openRV();
  show('write');
  requestAnimationFrame(frame);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { layout(); fitWrite(); if (current === 'gratitude') { gTL.measure(); } if (current === 'mind') { mTL.measure(); } if (current === 'review') { paintTabs(); } }); }
  window.addEventListener('resize', function () { if (current === 'review') { ulTab = null; paintTabs(); } });
  // Opened from a reminder: go to Write (unless something is open mid-edit).
  // A check-in reminder's link says which kind and question it asked (?k=judging&q=0); Write opens on it.
  function reminderAsk(search) {
    var m = /[?&]k=([a-z]+)/.exec(search || ''), n = /[?&]q=(\d+)/.exec(search || '');
    return m ? { k: m[1], q: n ? +n[1] : -1 } : null;
  }
  function fromReminder(url) {
    if (document.querySelector('.sheet.open') || app.classList.contains('focus') || app.classList.contains('listening')) { return; }
    if (navOpen) { leaveNavTo('write'); } else { go('write'); }
    var ask = reminderAsk(url ? (url.split('?')[1] ? '?' + url.split('?')[1] : '') : '');
    if (ask) { showQuestion(ask.k, ask.q); }
  }
  if (/[?&]from=reminder/.test(location.search)) {
    var askAtStart = reminderAsk(location.search);
    if (askAtStart) { showQuestion(askAtStart.k, askAtStart.q); }
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'still-reminder') { fromReminder(e.data.url); } });
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  $('a-version').textContent = 'Still 2 · version ' + VERSION;
  // The app is ready: fade the opening eclipse away, but never before BOOT_MIN after the app was opened, so it always shows.
  (function () {
    var boot = document.getElementById('boot');
    if (!boot) { return; }
    // Timed from when the opening eclipse started (index.html). After Android's launch screen it holds a little longer,
    // so the hand-off (0.7s) finishes and the sun gets moving before the app fades in.
    var B = window.STILL_BOOT || { at: 0, hand: false }, BOOT_MIN = B.hand ? 1400 : 1300;
    var since = window.performance && performance.now ? performance.now() - B.at : BOOT_MIN;
    setTimeout(function () {
      boot.classList.add('done');
      setTimeout(function () { if (boot.parentNode) { boot.parentNode.removeChild(boot); } }, 420);
      if (LK.shut) { unlock(true); }
      if (dawnDue()) { playDawn(120); }
    }, Math.max(0, BOOT_MIN - since));
  })();
  window.Still2 = { version: VERSION, data: function () { return JSON.parse(JSON.stringify(DB)); }, sync: syncNow, show: go, layers: function () { return layers.length; } };
})();
