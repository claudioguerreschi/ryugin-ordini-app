/* Ryu Gin Ordini PWA - Logica applicazione */
'use strict';

const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxIwmYoXGMDMsByHfID7B5O0ZzrTZrtj2zH-iMNF4zO-vdlbwGdjOnwgDsevans2kMC/exec';
const STORAGE_PERSONS = 'ryugin_p';
const STORAGE_ORDERS = 'ryugin_orders_cache';
const STORAGE_VIEW = 'ryugin_view';
const STORAGE_OWNER = 'ryugin_owner';
const STORAGE_ADMIN = 'ryugin_admin_session';
const ADMIN_PIN = '8765';

let persons = safeJsonParse(localStorage.getItem(STORAGE_PERSONS), []);
let cachedOrders = safeJsonParse(localStorage.getItem(STORAGE_ORDERS), {});
let myPersonName = localStorage.getItem(STORAGE_OWNER) || '';
let isAdminMode = sessionStorage.getItem(STORAGE_ADMIN) === '1';
let currentPerson = null;
let currentRows = [];
let rid = 0;
let jc = 0;

let activeCategory = 'tutti';
let searchQuery = '';
let viewMode = localStorage.getItem(STORAGE_VIEW) === 'list' ? 'list' : 'grid';
let modalDishNum = null;
let deferredInstallPrompt = null;

function safeJsonParse(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed !== null && parsed !== undefined ? parsed : fallback;
  } catch (_) {
    return fallback;
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* --- Comunicazione backend (Google Apps Script) --- */
function jGet(params, cb) {
  const name = '__cb' + (++jc);
  const url = SCRIPT_URL + '?callback=' + name + (params ? '&' + params : '');
  const s = document.createElement('script');
  let settled = false;

  const timer = setTimeout(function () {
    if (settled) return;
    settled = true;
    cleanup();
    cb(new Error('timeout'), null);
  }, 10000);

  function cleanup() {
    clearTimeout(timer);
    delete window[name];
    if (s.parentNode) s.parentNode.removeChild(s);
  }

  window[name] = function (data) {
    if (settled) return;
    settled = true;
    cleanup();
    cb(null, data);
  };

  s.onerror = function () {
    if (settled) return;
    settled = true;
    cleanup();
    cb(new Error('network'), null);
  };

  s.src = url;
  document.head.appendChild(s);
}

function jPost(payload, cb) {
  fetch(SCRIPT_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(payload)
  })
    .then(function () {
      cb(null, { ok: true });
    })
    .catch(function (err) {
      cb(err, null);
    });
}

/* --- Stato connessione e notifiche --- */
function setStatus(state, text) {
  const dot = document.getElementById('sdot');
  const txt = document.getElementById('stxt');
  if (dot) dot.className = 'sdot ' + state;
  if (txt) txt.textContent = text;
}

function toast(msg, isError) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.className = 'toast' + (isError ? ' err-t' : '') + ' show';
  clearTimeout(t._timer);
  t._timer = setTimeout(function () {
    t.classList.remove('show');
  }, 2600);
}

/* --- Caricamento dati dal Foglio Google --- */
function loadData(cb) {
  if (!navigator.onLine) {
    setStatus('warn', 'Offline');
    updateSummaryBadge();
    renderTags();
    if (cb) cb(cachedOrders);
    return;
  }

  setStatus('spin', 'Carico dati...');
  jGet('', function (err, data) {
    if (err || !data || !data.ok) {
      setStatus('err', 'Errore rete');
      updateSummaryBadge();
      renderTags();
      if (cb) cb(cachedOrders);
      return;
    }

    setStatus('ok', 'Connesso');
    cachedOrders = data.orders || {};
    localStorage.setItem(STORAGE_ORDERS, JSON.stringify(cachedOrders));

    /* Sincronizza la lista nomi col Foglio Google: rimuove nomi cancellati (es. Roberto) */
    const remoteNames = Object.keys(cachedOrders).filter(function (n) {
      return cachedOrders[n] && cachedOrders[n].length > 0;
    });
    const nextPersons = remoteNames.slice();

    /* Mantieni eventuale nome appena creato in locale e non ancora salvato */
    if (currentPerson && !nextPersons.includes(currentPerson)) {
      if (currentRows.length > 0 || (myPersonName && myPersonName === currentPerson)) {
        nextPersons.push(currentPerson);
      } else {
        currentPerson = null;
        document.getElementById('oArea').hidden = true;
        document.getElementById('bottomBar').hidden = true;
        document.getElementById('nomsg').hidden = false;
      }
    }

    /* Se il proprio nome è stato cancellato dal foglio e non è in modifica attiva, libera il dispositivo */
    if (myPersonName && !nextPersons.includes(myPersonName) && currentPerson !== myPersonName) {
      myPersonName = '';
      localStorage.removeItem(STORAGE_OWNER);
    }

    persons = nextPersons;
    localStorage.setItem(STORAGE_PERSONS, JSON.stringify(persons));

    renderTags();
    updateSummaryBadge();
    if (cb) cb(cachedOrders);
  });
}

function updateSummaryBadge() {
  const badge = document.getElementById('summaryBadge');
  if (!badge) return;
  const count = Object.keys(cachedOrders).filter(function (p) {
    return cachedOrders[p] && cachedOrders[p].length > 0;
  }).length;
  badge.textContent = String(count);
  badge.hidden = count === 0;
}

/* --- Modalità Organizzatore & Blocco ordini per dispositivo --- */
function canEditPerson(name) {
  if (isAdminMode) return true;
  if (!myPersonName) return true;
  return myPersonName.toLowerCase() === String(name || '').toLowerCase();
}

function updateAdminButton() {
  const btn = document.getElementById('adminBtn');
  if (!btn) return;
  btn.textContent = isAdminMode ? '🔓' : '🔒';
  btn.classList.toggle('unlocked', isAdminMode);
  btn.title = isAdminMode
    ? 'Modalità Organizzatore attiva (tocca per bloccare)'
    : 'Modalità Organizzatore (PIN per sbloccare tutti gli ordini)';
  btn.setAttribute('aria-pressed', isAdminMode ? 'true' : 'false');
}

function toggleAdminMode() {
  if (isAdminMode) {
    isAdminMode = false;
    sessionStorage.removeItem(STORAGE_ADMIN);
    updateAdminButton();
    renderTags();
    renderSummary(cachedOrders);
    toast('Modalità Organizzatore disattivata');
    return;
  }

  const entered = prompt('Inserisci il PIN Organizzatore (4 cifre):');
  if (entered === null) return;
  if (entered.trim() === ADMIN_PIN) {
    isAdminMode = true;
    sessionStorage.setItem(STORAGE_ADMIN, '1');
    updateAdminButton();
    renderTags();
    renderSummary(cachedOrders);
    toast('Modalità Organizzatore attiva');
  } else {
    toast('PIN non valido', true);
  }
}

/* --- Gestione persone --- */
function renderTags() {
  const container = document.getElementById('ptags');
  const hint = document.getElementById('personCountHint');
  if (!container) return;
  container.innerHTML = '';

  persons.forEach(function (name) {
    const done = cachedOrders[name] && cachedOrders[name].length > 0;
    const isSel = name === currentPerson;
    const editable = canEditPerson(name);
    const locked = !editable;

    const wrap = document.createElement('div');
    wrap.className = 'ptag-wrap' + (isSel ? ' sel' : '') + (done ? ' done' : '') + (locked ? ' locked' : '');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ptag';
    if (locked) {
      btn.innerHTML = '<span class="ptag-lock" aria-hidden="true">🔒</span> ' + escapeHtml(name);
    } else {
      btn.textContent = name;
    }
    btn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
    btn.addEventListener('click', function () {
      if (locked) {
        toast('Ordine protetto: solo ' + name + ' o Organizzatore (🔒)', true);
        return;
      }
      if (!isAdminMode && !myPersonName && done) {
        if (!confirm('Sei tu "' + name + '"?\nUna volta scelto, questo telefono potrà modificare solo l\'ordine di ' + name + '.')) {
          return;
        }
        myPersonName = name;
        localStorage.setItem(STORAGE_OWNER, myPersonName);
      }
      selectPerson(name);
    });

    wrap.appendChild(btn);

    if (editable) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'ptag-del';
      del.textContent = '×';
      del.setAttribute('aria-label', 'Elimina ' + name);
      del.title = 'Elimina ' + name;
      del.addEventListener('click', function (e) {
        e.stopPropagation();
        deletePerson(name);
      });
      wrap.appendChild(del);
    }

    container.appendChild(wrap);
  });

  if (hint) {
    const orderedCount = persons.filter(function (n) {
      return cachedOrders[n] && cachedOrders[n].length > 0;
    }).length;
    hint.textContent = persons.length > 0 ? orderedCount + '/' + persons.length + ' pronti' : '';
  }
}

function addPerson() {
  const inp = document.getElementById('newName');
  const name = inp.value.trim();
  if (!name) return;

  if (!isAdminMode && myPersonName && myPersonName.toLowerCase() !== name.toLowerCase()) {
    toast('Su questo telefono stai già ordinando come ' + myPersonName, true);
    return;
  }

  const existing = persons.find(function (p) {
    return p.toLowerCase() === name.toLowerCase();
  });
  if (existing) {
    if (!canEditPerson(existing)) {
      toast('Ordine di ' + existing + ' protetto (🔒)', true);
      return;
    }
    toast('Nome già presente', true);
    selectPerson(existing);
    inp.value = '';
    return;
  }

  persons.push(name);
  localStorage.setItem(STORAGE_PERSONS, JSON.stringify(persons));
  if (!isAdminMode && !myPersonName) {
    myPersonName = name;
    localStorage.setItem(STORAGE_OWNER, myPersonName);
  }
  inp.value = '';
  renderTags();
  selectPerson(name);
}

function selectPerson(name) {
  currentPerson = name;
  renderTags();

  document.getElementById('nomsg').hidden = true;
  document.getElementById('oArea').hidden = false;
  document.getElementById('bottomBar').hidden = false;
  document.getElementById('bname').textContent = name;

  const existing = cachedOrders[name] || [];
  currentRows = existing.map(function (item) {
    return {
      id: ++rid,
      num: normalizeDishNum(item.num),
      qty: Math.max(1, parseInt(item.qty, 10) || 1)
    };
  });

  renderOrderRows();
  syncCatalogBadges();
}

/* --- Helpers anteprima immagine e segnaposto --- */
function createPlaceholderEl(num, hideNum) {
  const div = document.createElement('div');
  div.className = 'img-placeholder';
  const numSpan = document.createElement('span');
  numSpan.className = 'img-placeholder-num';
  numSpan.textContent = (!hideNum && num) ? '#' + num : 'RG';
  const txtSpan = document.createElement('span');
  txtSpan.className = 'img-placeholder-txt';
  txtSpan.textContent = 'Foto non disp.';
  div.appendChild(numSpan);
  div.appendChild(txtSpan);
  return div;
}

function populateDishMedia(container, num, altText, hideNum) {
  container.innerHTML = '';
  const path = getDishImagePath(num);
  if (!path) {
    container.appendChild(createPlaceholderEl(num, hideNum));
    return;
  }
  const img = document.createElement('img');
  img.src = path;
  img.alt = altText || ('Piatto #' + num);
  img.loading = 'lazy';
  img.decoding = 'async';
  img.onerror = function () {
    if (img.parentNode) {
      img.parentNode.replaceChild(createPlaceholderEl(num, hideNum), img);
    }
  };
  container.appendChild(img);
}

/* --- Righe ordine della persona attiva --- */
function getOrderQtyMap() {
  const map = {};
  currentRows.forEach(function (r) {
    const k = normalizeDishNum(r.num);
    if (k) {
      map[k] = (map[k] || 0) + (parseInt(r.qty, 10) || 1);
    }
  });
  return map;
}

function updateOrderCounters() {
  let totalPortions = 0;
  let validDishes = 0;
  currentRows.forEach(function (r) {
    if (normalizeDishNum(r.num)) {
      validDishes++;
      totalPortions += parseInt(r.qty, 10) || 1;
    }
  });

  const label = totalPortions === 1 ? '1 portata' : totalPortions + ' portate';
  const pill = document.getElementById('orderCountPill');
  const bottomCount = document.getElementById('bottomCount');
  const sub = document.getElementById('orderSub');

  if (pill) pill.textContent = label;
  if (bottomCount) bottomCount.textContent = label;
  if (sub) {
    sub.textContent = validDishes > 0
      ? validDishes + (validDishes === 1 ? ' piatto scelto' : ' piatti scelti') + ' · tocca la foto per ingrandire'
      : 'Tocca i piatti qui sotto oppure inserisci il numero';
  }
}

function renderOrderRows() {
  const container = document.getElementById('drows');
  if (!container) return;
  container.innerHTML = '';

  if (currentRows.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'drow-empty';
    empty.textContent = 'Nessun piatto ancora selezionato.';
    container.appendChild(empty);
    updateOrderCounters();
    return;
  }

  currentRows.forEach(function (row) {
    const el = document.createElement('div');
    el.className = 'drow';
    el.dataset.id = String(row.id);

    const thumbBtn = document.createElement('button');
    thumbBtn.type = 'button';
    thumbBtn.className = 'dthumb-btn';
    thumbBtn.setAttribute('aria-label', 'Ingrandisci foto piatto');
    populateDishMedia(thumbBtn, row.num, getDishName(row.num));
    thumbBtn.addEventListener('click', function () {
      const k = normalizeDishNum(row.num);
      if (k) openPhotoModal(k);
    });

    const info = document.createElement('div');
    info.className = 'dinfo';

    const numInput = document.createElement('input');
    numInput.type = 'number';
    numInput.inputMode = 'numeric';
    numInput.min = '1';
    numInput.max = '999';
    numInput.placeholder = 'N°';
    numInput.className = 'dnum';
    numInput.value = row.num;
    numInput.autocomplete = 'off';
    numInput.setAttribute('aria-label', 'Numero piatto');

    const nameSpan = document.createElement('span');
    nameSpan.className = 'dname';
    updateRowNameEl(nameSpan, row.num);

    const qctrl = document.createElement('div');
    qctrl.className = 'qctrl';

    const minusBtn = document.createElement('button');
    minusBtn.type = 'button';
    minusBtn.className = 'qbtn';
    minusBtn.textContent = '−';
    minusBtn.setAttribute('aria-label', 'Diminuisci quantità');

    const qval = document.createElement('span');
    qval.className = 'qval';

    const plusBtn = document.createElement('button');
    plusBtn.type = 'button';
    plusBtn.className = 'qbtn';
    plusBtn.textContent = '+';
    plusBtn.setAttribute('aria-label', 'Aumenta quantità');

    function syncRowLimitState() {
      const maxQty = getDishMaxQty(row.num);
      const overLimit = row.qty > maxQty;
      qval.textContent = String(row.qty);
      qval.classList.toggle('over-limit', overLimit);
      el.classList.toggle('drow-over-limit', overLimit);
      plusBtn.disabled = row.qty >= maxQty;
    }

    syncRowLimitState();

    numInput.addEventListener('input', function () {
      row.num = normalizeDishNum(numInput.value);
      updateRowNameEl(nameSpan, row.num);
      populateDishMedia(thumbBtn, row.num, getDishName(row.num));
      syncRowLimitState();
      updateOrderCounters();
      syncCatalogBadges();
    });

    info.appendChild(numInput);
    info.appendChild(nameSpan);

    minusBtn.addEventListener('click', function () {
      if (row.qty > 1) {
        row.qty--;
        syncRowLimitState();
        updateOrderCounters();
        syncCatalogBadges();
      } else {
        removeOrderRow(row.id);
      }
    });

    plusBtn.addEventListener('click', function () {
      const maxQty = getDishMaxQty(row.num);
      if (row.qty < maxQty) {
        row.qty++;
        syncRowLimitState();
        updateOrderCounters();
        syncCatalogBadges();
      } else {
        toast('Massimo ' + maxQty + ' a persona per questo piatto', true);
      }
    });

    qctrl.appendChild(minusBtn);
    qctrl.appendChild(qval);
    qctrl.appendChild(plusBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'delbtn';
    delBtn.textContent = '×';
    delBtn.setAttribute('aria-label', 'Rimuovi piatto');
    delBtn.addEventListener('click', function () {
      removeOrderRow(row.id);
    });

    const actions = document.createElement('div');
    actions.className = 'dactions';
    actions.appendChild(qctrl);
    actions.appendChild(delBtn);

    const rowMain = document.createElement('div');
    rowMain.className = 'drow-main';
    rowMain.appendChild(info);
    rowMain.appendChild(actions);

    el.appendChild(thumbBtn);
    el.appendChild(rowMain);
    container.appendChild(el);
  });

  updateOrderCounters();
}

function updateRowNameEl(el, rawNum) {
  const k = normalizeDishNum(rawNum);
  if (!k) {
    el.textContent = '';
    el.classList.remove('notfound');
    return;
  }
  const name = getDishName(k);
  const maxQty = getDishMaxQty(k);
  el.textContent = name ? (maxQty < 99 ? name + ' (max ' + maxQty + ')' : name) : 'non trovato';
  el.classList.toggle('notfound', !name);
}

function addManualRow() {
  const row = { id: ++rid, num: '', qty: 1 };
  currentRows.push(row);
  renderOrderRows();
  const lastInput = document.querySelector('#drows .drow:last-child .dnum');
  if (lastInput) lastInput.focus();
}

function removeOrderRow(rowId) {
  currentRows = currentRows.filter(function (r) {
    return r.id !== rowId;
  });
  renderOrderRows();
  syncCatalogBadges();
}

function removeDishOne(rawNum) {
  const k = normalizeDishNum(rawNum);
  if (!k) return;

  for (let i = currentRows.length - 1; i >= 0; i--) {
    if (normalizeDishNum(currentRows[i].num) === k) {
      if (currentRows[i].qty > 1) {
        currentRows[i].qty--;
      } else {
        currentRows.splice(i, 1);
      }
      renderOrderRows();
      syncCatalogBadges();
      return;
    }
  }
}

function addDishToOrder(rawNum, silent) {
  const k = normalizeDishNum(rawNum);
  if (!k) return false;

  const maxQty = getDishMaxQty(k);
  const qtyMap = getOrderQtyMap();
  const currentQty = qtyMap[k] || 0;

  if (currentQty >= maxQty) {
    toast('#' + k + ' — massimo ' + maxQty + ' a persona', true);
    return false;
  }

  const existing = currentRows.find(function (r) {
    return normalizeDishNum(r.num) === k;
  });

  if (existing) {
    existing.qty = Math.min(maxQty, existing.qty + 1);
  } else {
    const emptyRow = currentRows.find(function (r) {
      return !normalizeDishNum(r.num);
    });
    if (emptyRow) {
      emptyRow.num = k;
      emptyRow.qty = 1;
    } else {
      currentRows.push({ id: ++rid, num: k, qty: 1 });
    }
  }

  renderOrderRows();
  syncCatalogBadges();

  if (!silent) {
    const name = getDishName(k);
    toast('+1 #' + k + (name ? ' ' + name : ''));
  }
  return true;
}

/* --- Catalogo sfogliabile e ricerca --- */
function renderCategoryBar() {
  const bar = document.getElementById('catBar');
  if (!bar) return;
  bar.innerHTML = '';

  MENU_CATEGORIES.forEach(function (cat) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-pill' + (cat.id === activeCategory ? ' active' : '');
    btn.textContent = cat.label;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', cat.id === activeCategory ? 'true' : 'false');
    btn.addEventListener('click', function () {
      activeCategory = cat.id;
      renderCategoryBar();
      renderCatalog();
    });
    bar.appendChild(btn);
  });
}

function setViewMode(mode) {
  viewMode = mode === 'list' ? 'list' : 'grid';
  localStorage.setItem(STORAGE_VIEW, viewMode);

  const gridBtn = document.getElementById('viewGridBtn');
  const listBtn = document.getElementById('viewListBtn');
  const grid = document.getElementById('catalogGrid');

  if (gridBtn) {
    gridBtn.classList.toggle('active', viewMode === 'grid');
    gridBtn.setAttribute('aria-pressed', viewMode === 'grid' ? 'true' : 'false');
  }
  if (listBtn) {
    listBtn.classList.toggle('active', viewMode === 'list');
    listBtn.setAttribute('aria-pressed', viewMode === 'list' ? 'true' : 'false');
  }
  if (grid) {
    grid.classList.toggle('list-view', viewMode === 'list');
  }
}

function renderCatalog() {
  const grid = document.getElementById('catalogGrid');
  const quickWrap = document.getElementById('quickNumWrap');
  if (!grid) return;

  const q = normalizeSearchText(searchQuery);
  const qNum = /^\d+$/.test(q) ? normalizeDishNum(q) : '';

  const filtered = MENU_LIST.filter(function (dish) {
    if (!q && activeCategory !== 'tutti' && dish.category !== activeCategory) {
      return false;
    }
    if (!q) return true;
    if (qNum) {
      return dish.num === qNum || dish.num.indexOf(qNum) === 0 || dish.pad.indexOf(q) !== -1;
    }
    return dish.search.indexOf(q) !== -1;
  });

  /* Se l'utente digita un numero non presente nel dizionario, offri comunque aggiunta rapida */
  if (quickWrap) {
    if (qNum && !MENU[qNum]) {
      quickWrap.innerHTML = '';
      const qBtn = document.createElement('button');
      qBtn.type = 'button';
      qBtn.className = 'quick-num-btn';
      qBtn.textContent = '+ Aggiungi comunque il piatto #' + qNum;
      qBtn.addEventListener('click', function () {
        addDishToOrder(qNum);
      });
      quickWrap.appendChild(qBtn);
      quickWrap.hidden = false;
    } else {
      quickWrap.hidden = true;
      quickWrap.innerHTML = '';
    }
  }

  grid.innerHTML = '';
  grid.classList.toggle('list-view', viewMode === 'list');

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'catalog-empty';
    empty.textContent = 'Nessun piatto trovato per "' + searchQuery.trim() + '".';
    grid.appendChild(empty);
    return;
  }

  const qtyMap = getOrderQtyMap();
  const frag = document.createDocumentFragment();

  filtered.forEach(function (dish) {
    const qty = qtyMap[dish.num] || 0;
    const card = document.createElement('div');
    card.className = 'dish-card' + (qty > 0 ? ' in-order' : '');
    card.dataset.num = dish.num;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', 'Dettagli piatto ' + dish.num + ' ' + dish.name);

    const media = document.createElement('div');
    media.className = 'dish-media';
    populateDishMedia(media, dish.num, dish.name, true);

    const numBadge = document.createElement('span');
    numBadge.className = 'dish-badge-num';
    numBadge.textContent = '#' + dish.num;
    media.appendChild(numBadge);

    const qtyBadge = document.createElement('span');
    qtyBadge.className = 'dish-badge-qty';
    qtyBadge.textContent = '×' + qty;
    qtyBadge.hidden = qty === 0;

    const body = document.createElement('div');
    body.className = 'dish-body';
    const nameEl = document.createElement('span');
    nameEl.className = 'dish-name';
    nameEl.textContent = dish.name;
    body.appendChild(nameEl);

    if (dish.maxQty < 99) {
      const limitTag = document.createElement('span');
      limitTag.className = 'dish-limit-tag';
      limitTag.textContent = 'Max ' + dish.maxQty + ' a persona';
      body.appendChild(limitTag);
    }

    const quickAdd = document.createElement('button');
    quickAdd.type = 'button';
    quickAdd.className = 'dish-quick-add';
    quickAdd.textContent = '+';
    quickAdd.disabled = qty >= dish.maxQty;
    quickAdd.setAttribute('aria-label', 'Aggiungi subito piatto ' + dish.num + ' ' + dish.name);
    quickAdd.addEventListener('click', function (e) {
      e.stopPropagation();
      addDishToOrder(dish.num);
    });

    card.appendChild(media);
    card.appendChild(body);
    card.appendChild(qtyBadge);
    card.appendChild(quickAdd);

    card.addEventListener('click', function () {
      openPhotoModal(dish.num);
    });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPhotoModal(dish.num);
      }
    });

    frag.appendChild(card);
  });

  grid.appendChild(frag);
}

function syncCatalogBadges() {
  const qtyMap = getOrderQtyMap();
  const cards = document.querySelectorAll('#catalogGrid .dish-card');
  cards.forEach(function (card) {
    const num = card.dataset.num;
    const qty = qtyMap[num] || 0;
    const maxQty = getDishMaxQty(num);
    card.classList.toggle('in-order', qty > 0);
    const badge = card.querySelector('.dish-badge-qty');
    if (badge) {
      badge.textContent = '×' + qty;
      badge.hidden = qty === 0;
    }
    const quickAdd = card.querySelector('.dish-quick-add');
    if (quickAdd) {
      quickAdd.disabled = qty >= maxQty;
    }
  });
}

/* --- Modale dettaglio piatto con ingredienti e + / - --- */
function syncModalQty() {
  if (!modalDishNum) return;
  const maxQty = getDishMaxQty(modalDishNum);
  const curQty = getOrderQtyMap()[modalDishNum] || 0;
  const qtyVal = document.getElementById('modalQtyVal');
  const minusBtn = document.getElementById('modalMinusBtn');
  const plusBtn = document.getElementById('modalPlusBtn');
  const doneBtn = document.getElementById('modalDoneBtn');

  if (qtyVal) qtyVal.textContent = String(curQty);
  if (minusBtn) minusBtn.disabled = curQty <= 0;
  if (plusBtn) plusBtn.disabled = curQty >= maxQty;
  if (doneBtn) {
    doneBtn.textContent = curQty > 0
      ? 'Fatto (' + curQty + ' nell\'ordine)'
      : 'Chiudi';
  }
}

function openPhotoModal(num) {
  const k = normalizeDishNum(num);
  if (!k) return;
  modalDishNum = k;

  const modal = document.getElementById('photoModal');
  const title = document.getElementById('modalTitle');
  const portionEl = document.getElementById('modalPortion');
  const body = document.getElementById('modalBody');
  const limitBadge = document.getElementById('modalLimitBadge');
  const tagsEl = document.getElementById('modalTags');
  const descEl = document.getElementById('modalDesc');

  const name = getDishName(k);
  const info = getDishInfo(k);
  const maxQty = getDishMaxQty(k);

  title.textContent = '#' + k + (name ? ' — ' + name : '');

  if (portionEl) {
    portionEl.textContent = info.p || '';
    portionEl.hidden = !info.p;
  }

  populateDishMedia(body, k, name);

  if (limitBadge) {
    limitBadge.textContent = 'Max ' + maxQty + ' a persona';
    limitBadge.hidden = maxQty >= 99;
  }

  if (tagsEl) {
    tagsEl.innerHTML = '';
    if (info.spicy) {
      const sp = document.createElement('span');
      sp.className = 'modal-tag spicy';
      sp.textContent = 'Piccante';
      tagsEl.appendChild(sp);
    }
    if (info.veg) {
      const vg = document.createElement('span');
      vg.className = 'modal-tag veg';
      vg.textContent = 'Vegetariano';
      tagsEl.appendChild(vg);
    }
    tagsEl.hidden = tagsEl.children.length === 0;
  }

  if (descEl) {
    descEl.textContent = info.d || 'Nessuna descrizione aggiuntiva sul menu.';
  }

  syncModalQty();
  modal.hidden = false;
}

function closePhotoModal() {
  const modal = document.getElementById('photoModal');
  if (modal) modal.hidden = true;
  modalDishNum = null;
}

/* --- Salvataggio ordine --- */
function saveOrder() {
  if (!currentPerson) return;

  /* Normalizza, aggrega eventuali numeri ripetuti e applica il limite massimo per persona */
  const mergedMap = {};
  const orderOfKeys = [];
  let clampedAny = false;
  currentRows.forEach(function (r) {
    const k = normalizeDishNum(r.num);
    if (!k) return;
    const maxQty = getDishMaxQty(k);
    const q = Math.max(1, parseInt(r.qty, 10) || 1);
    if (!mergedMap[k]) {
      if (q > maxQty) clampedAny = true;
      mergedMap[k] = Math.min(maxQty, q);
      orderOfKeys.push(k);
    } else {
      if (mergedMap[k] + q > maxQty) clampedAny = true;
      mergedMap[k] = Math.min(maxQty, mergedMap[k] + q);
    }
  });
  if (clampedAny) {
    toast('Alcune quantità sono state ridotte al limite massimo del menu', true);
  }

  const items = orderOfKeys.map(function (k) {
    return { num: k, qty: mergedMap[k] };
  });

  if (items.length === 0) {
    toast('Inserisci almeno un piatto', true);
    return;
  }

  if (!navigator.onLine) {
    toast('Sei offline: riconnettiti per inviare l\'ordine', true);
    setStatus('warn', 'Offline');
    return;
  }

  const btn = document.getElementById('saveBtn');
  btn.disabled = true;
  btn.textContent = 'Salvataggio...';
  setStatus('spin', 'Invio...');

  jPost({ person: currentPerson, items: items }, function (err) {
    btn.disabled = false;
    btn.textContent = 'Salva il mio ordine';
    if (err) {
      setStatus('err', 'Errore invio');
      toast('Errore di invio, riprova', true);
      return;
    }

    cachedOrders[currentPerson] = items;
    localStorage.setItem(STORAGE_ORDERS, JSON.stringify(cachedOrders));
    currentRows = items.map(function (item) {
      return { id: ++rid, num: item.num, qty: item.qty };
    });
    renderOrderRows();
    renderTags();
    updateSummaryBadge();
    syncCatalogBadges();
    setStatus('ok', 'Salvato');
    toast('Ordine di ' + currentPerson + ' salvato');
  });
}

/* --- Riepilogo, eliminazione, azzeramento e stampa adattiva --- */
function applyPrintSizing(uniqueDishCount) {
  const rowsPerCol = Math.ceil(uniqueDishCount / 2);
  const root = document.documentElement.style;

  if (rowsPerCol <= 22) {
    root.setProperty('--print-font', '10pt');
    root.setProperty('--print-name-font', '9pt');
    root.setProperty('--print-pad', '4pt');
    root.setProperty('--print-gap', '22pt');
  } else if (rowsPerCol <= 30) {
    root.setProperty('--print-font', '9pt');
    root.setProperty('--print-name-font', '8pt');
    root.setProperty('--print-pad', '2.5pt');
    root.setProperty('--print-gap', '18pt');
  } else if (rowsPerCol <= 40) {
    root.setProperty('--print-font', '8pt');
    root.setProperty('--print-name-font', '7.2pt');
    root.setProperty('--print-pad', '1.5pt');
    root.setProperty('--print-gap', '14pt');
  } else {
    root.setProperty('--print-font', '7pt');
    root.setProperty('--print-name-font', '6.5pt');
    root.setProperty('--print-pad', '1pt');
    root.setProperty('--print-gap', '12pt');
  }
}

function renderSummary(orders) {
  const el = document.getElementById('sumContent');
  if (!el) return;

  const data = orders || {};
  const conf = Object.keys(data).filter(function (p) {
    return data[p] && data[p].length > 0;
  });

  if (conf.length === 0) {
    el.innerHTML = '<div class="empty-state"><p>Nessun ordine salvato al momento.</p></div>';
    return;
  }

  let html = '';
  conf.forEach(function (person, idx) {
    const items = data[person];
    const tot = items.reduce(function (sum, item) {
      return sum + (parseInt(item.qty, 10) || 0);
    }, 0);

    html += '<div class="pcard">';
    html += '<div class="pch">';
    html += '<span class="pcn">' + escapeHtml(person) + '</span>';
    html += '<span class="pch-right">';
    html += '<span class="pcc">' + tot + (tot === 1 ? ' portata' : ' portate') + '</span>';
    if (canEditPerson(person)) {
      html += '<button type="button" class="delperson" data-idx="' + idx + '" aria-label="Elimina ordine di ' + escapeHtml(person) + '">×</button>';
    }
    html += '</span></div>';
    html += '<div class="pcb">';
    items.forEach(function (item) {
      const k = normalizeDishNum(item.num);
      const name = getDishName(k);
      const qty = parseInt(item.qty, 10) || 1;
      const maxQty = getDishMaxQty(k);
      const over = qty > maxQty;
      html += '<div class="oi' + (over ? ' oi-over' : '') + '">';
      html += '<span class="oinum">#' + escapeHtml(k) + '</span>';
      html += '<span class="oiname">' + escapeHtml(name || 'Piatto #' + k) + (over ? ' <strong class="oi-warn">(max ' + maxQty + ')</strong>' : '') + '</span>';
      html += '<span class="oiqty">× ' + qty + '</span>';
      html += '</div>';
    });
    html += '</div></div>';
  });

  const totalsMap = {};
  conf.forEach(function (person) {
    data[person].forEach(function (item) {
      const k = normalizeDishNum(item.num);
      if (!k) return;
      totalsMap[k] = (totalsMap[k] || 0) + (parseInt(item.qty, 10) || 1);
    });
  });

  const sortedKeys = Object.keys(totalsMap).sort(function (a, b) {
    return (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0);
  });

  const grandTotal = sortedKeys.reduce(function (sum, k) {
    return sum + totalsMap[k];
  }, 0);

  applyPrintSizing(sortedKeys.length);

  const printMeta = document.getElementById('printMeta');
  if (printMeta) {
    const now = new Date();
    const dateStr = now.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const timeStr = now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    printMeta.textContent = dateStr + ' ' + timeStr + ' · ' + conf.length + (conf.length === 1 ? ' persona' : ' persone') + ' · ' + sortedKeys.length + ' piatti diversi';
  }

  html += '<div class="tcard">';
  html += '<div class="ttitle">Totale cumulativo per piatto</div>';
  html += '<div class="ti-grid">';
  sortedKeys.forEach(function (k) {
    const name = getDishName(k);
    html += '<div class="ti">';
    html += '<span class="tinum">#' + escapeHtml(k) + '</span>';
    html += '<span class="tiname">' + escapeHtml(name || 'Piatto #' + k) + '</span>';
    html += '<span class="tiqty">' + totalsMap[k] + '</span>';
    html += '</div>';
  });
  html += '</div>';
  html += '<div class="grand">';
  html += '<div><div class="glbl">Totale portate</div><div class="gsub">' + conf.length + (conf.length === 1 ? ' persona' : ' persone') + '</div></div>';
  html += '<div class="gnum">' + grandTotal + '</div>';
  html += '</div></div>';

  el.innerHTML = html;

  el.querySelectorAll('.delperson').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const idx = parseInt(btn.dataset.idx, 10);
      if (conf[idx]) deletePerson(conf[idx]);
    });
  });
}

function deletePerson(name) {
  if (!canEditPerson(name)) {
    toast('Solo ' + name + ' o Organizzatore (🔒) può eliminare questo ordine', true);
    return;
  }

  const hasOrder = cachedOrders[name] && cachedOrders[name].length > 0;
  const msg = hasOrder
    ? 'Eliminare ' + name + ' e il suo ordine salvato?'
    : 'Eliminare il nome "' + name + '"?';
  if (!confirm(msg)) return;

  function removeLocally() {
    delete cachedOrders[name];
    persons = persons.filter(function (n) {
      return n !== name;
    });
    localStorage.setItem(STORAGE_PERSONS, JSON.stringify(persons));
    localStorage.setItem(STORAGE_ORDERS, JSON.stringify(cachedOrders));

    if (myPersonName && myPersonName.toLowerCase() === name.toLowerCase()) {
      myPersonName = '';
      localStorage.removeItem(STORAGE_OWNER);
    }

    if (currentPerson === name) {
      currentPerson = null;
      currentRows = [];
      document.getElementById('oArea').hidden = true;
      document.getElementById('bottomBar').hidden = true;
      document.getElementById('nomsg').hidden = false;
    }

    renderTags();
    updateSummaryBadge();
    renderSummary(cachedOrders);
  }

  if (!hasOrder) {
    removeLocally();
    toast('Nome "' + name + '" eliminato');
    return;
  }

  if (!navigator.onLine) {
    toast('Sei offline: impossibile eliminare l\'ordine dal foglio ora', true);
    return;
  }

  setStatus('spin', 'Elimino...');
  jPost({ person: name, items: [] }, function (err) {
    if (err) {
      setStatus('err', 'Errore');
      toast('Errore durante l\'eliminazione', true);
      return;
    }

    removeLocally();
    setStatus('ok', 'Connesso');
    toast('Ordine di ' + name + ' eliminato');
  });
}

function doReset() {
  if (!isAdminMode) {
    const entered = prompt('Solo l\'Organizzatore può azzerare tutti gli ordini.\nInserisci il PIN Organizzatore:');
    if (entered === null) return;
    if (entered.trim() !== ADMIN_PIN) {
      toast('PIN non valido', true);
      return;
    }
    isAdminMode = true;
    sessionStorage.setItem(STORAGE_ADMIN, '1');
    updateAdminButton();
  }

  if (!confirm('Cancellare TUTTI gli ordini?')) return;
  if (!navigator.onLine) {
    toast('Sei offline: impossibile azzerare ora', true);
    return;
  }

  setStatus('spin', 'Azzeramento...');
  jGet('action=reset', function (err, data) {
    if (err || !data || !data.ok) {
      setStatus('err', 'Errore');
      toast('Errore durante l\'azzeramento', true);
      return;
    }

    cachedOrders = {};
    persons = [];
    currentPerson = null;
    currentRows = [];
    myPersonName = '';
    localStorage.removeItem(STORAGE_PERSONS);
    localStorage.removeItem(STORAGE_ORDERS);
    localStorage.removeItem(STORAGE_OWNER);

    renderTags();
    updateSummaryBadge();
    document.getElementById('oArea').hidden = true;
    document.getElementById('bottomBar').hidden = true;
    document.getElementById('nomsg').hidden = false;
    document.getElementById('sumContent').innerHTML = '<div class="empty-state"><p>Nessun ordine.</p></div>';
    setStatus('ok', 'Azzerato');
    toast('Tutti gli ordini cancellati');
  });
}

/* --- Generazione PDF A4 client-side (funziona anche su Android/iOS PWA) --- */
function pdfEscapeText(str) {
  let out = '';
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    let code = s.charCodeAt(i);
    if (code === 0x2014 || code === 0x2013) code = 0x2D; /* em/en dash -> - */
    else if (code === 0x00D7) code = 0x78; /* × -> x */
    else if (code === 0x00B7) code = 0x2D; /* · -> - */
    else if (code > 255) code = 0x3F;
    if (code === 0x28 || code === 0x29 || code === 0x5C) {
      out += '\\' + String.fromCharCode(code);
    } else if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    } else if (code >= 128 && code <= 255) {
      out += '\\' + code.toString(8).padStart(3, '0');
    } else {
      out += ' ';
    }
  }
  return out;
}

function buildTotalsPdfBlob(orders) {
  const data = orders || {};
  const conf = Object.keys(data).filter(function (p) {
    return data[p] && data[p].length > 0;
  });

  const totalsMap = {};
  conf.forEach(function (person) {
    data[person].forEach(function (item) {
      const k = normalizeDishNum(item.num);
      if (!k) return;
      totalsMap[k] = (totalsMap[k] || 0) + (parseInt(item.qty, 10) || 1);
    });
  });

  const sortedKeys = Object.keys(totalsMap).sort(function (a, b) {
    return (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0);
  });

  if (sortedKeys.length === 0) return null;

  const grandTotal = sortedKeys.reduce(function (sum, k) {
    return sum + totalsMap[k];
  }, 0);

  const pageW = 595.28;
  const pageH = 841.89;
  const marginX = 34;
  const marginTop = 36;
  const marginBottom = 34;
  const colGap = 20;
  const usableW = pageW - marginX * 2;
  const colW = (usableW - colGap) / 2;

  const now = new Date();
  const dateStr = now.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const timeStr = now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  const metaText = dateStr + ' ' + timeStr + '  -  ' + conf.length + (conf.length === 1 ? ' persona' : ' persone') + '  -  ' + sortedKeys.length + ' piatti diversi';

  const rowsPerCol = Math.ceil(sortedKeys.length / 2);
  const headerH = 58;
  const footerH = 44;
  const availH = pageH - marginTop - marginBottom - headerH - footerH;
  const rowH = Math.min(20, Math.max(10.5, Math.floor(availH / Math.max(1, rowsPerCol))));
  const fontSize = Math.min(10, Math.max(6.8, Number((rowH * 0.54).toFixed(1))));
  const nameFontSize = Number((fontSize * 0.9).toFixed(1));
  const maxNameChars = Math.max(16, Math.floor((colW - 62) / (nameFontSize * 0.56)));

  const cmds = [];
  cmds.push('0 0 0 RG 0 0 0 rg');

  /* Intestazione */
  const titleY = pageH - marginTop - 16;
  cmds.push('BT /F2 16 Tf ' + marginX.toFixed(2) + ' ' + titleY.toFixed(2) + ' Td (' + pdfEscapeText('Ryu Gin - Riepilogo Ordinazioni') + ') Tj ET');
  const metaY = titleY - 15;
  cmds.push('0.25 0.25 0.25 rg');
  cmds.push('BT /F1 9 Tf ' + marginX.toFixed(2) + ' ' + metaY.toFixed(2) + ' Td (' + pdfEscapeText(metaText) + ') Tj ET');
  cmds.push('0 0 0 rg');

  const ruleY = metaY - 9;
  cmds.push('1.2 w ' + marginX.toFixed(2) + ' ' + ruleY.toFixed(2) + ' m ' + (pageW - marginX).toFixed(2) + ' ' + ruleY.toFixed(2) + ' l S');

  const subHdrY = ruleY - 14;
  cmds.push('BT /F2 9 Tf ' + marginX.toFixed(2) + ' ' + subHdrY.toFixed(2) + ' Td (' + pdfEscapeText('TOTALE CUMULATIVO PER PIATTO') + ') Tj ET');

  /* Griglia 2 colonne */
  const startY = subHdrY - 10;
  for (let i = 0; i < sortedKeys.length; i++) {
    const k = sortedKeys[i];
    const col = i < rowsPerCol ? 0 : 1;
    const rowIdx = col === 0 ? i : i - rowsPerCol;
    const x = marginX + col * (colW + colGap);
    const yTop = startY - rowIdx * rowH;
    const textY = yTop - rowH * 0.72;
    const lineY = yTop - rowH;

    let name = getDishName(k) || ('Piatto #' + k);
    if (name.length > maxNameChars) {
      name = name.slice(0, maxNameChars - 1).trim() + '.';
    }
    const qtyStr = String(totalsMap[k]);
    const qtyX = x + colW - qtyStr.length * (fontSize * 0.62);

    cmds.push('0 0 0 rg');
    cmds.push('BT /F2 ' + fontSize + ' Tf ' + x.toFixed(2) + ' ' + textY.toFixed(2) + ' Td (' + pdfEscapeText('#' + k) + ') Tj ET');
    cmds.push('BT /F1 ' + nameFontSize + ' Tf ' + (x + 30).toFixed(2) + ' ' + textY.toFixed(2) + ' Td (' + pdfEscapeText(name) + ') Tj ET');
    cmds.push('BT /F2 ' + fontSize + ' Tf ' + qtyX.toFixed(2) + ' ' + textY.toFixed(2) + ' Td (' + pdfEscapeText(qtyStr) + ') Tj ET');

    cmds.push('0.78 0.78 0.78 RG 0.4 w ' + x.toFixed(2) + ' ' + lineY.toFixed(2) + ' m ' + (x + colW).toFixed(2) + ' ' + lineY.toFixed(2) + ' l S');
  }

  /* Box totale portate in fondo */
  const gridBottomY = startY - rowsPerCol * rowH;
  const boxH = 32;
  const boxY = Math.max(marginBottom, gridBottomY - boxH - 12);
  cmds.push('0 0 0 RG 1.4 w ' + marginX.toFixed(2) + ' ' + boxY.toFixed(2) + ' ' + usableW.toFixed(2) + ' ' + boxH.toFixed(2) + ' re S');
  cmds.push('0 0 0 rg');
  cmds.push('BT /F2 11 Tf ' + (marginX + 12).toFixed(2) + ' ' + (boxY + 11).toFixed(2) + ' Td (' + pdfEscapeText('TOTALE PORTATE (' + conf.length + (conf.length === 1 ? ' persona)' : ' persone)')) + ') Tj ET');
  const grandStr = String(grandTotal);
  const grandX = pageW - marginX - 12 - grandStr.length * 10;
  cmds.push('BT /F2 16 Tf ' + grandX.toFixed(2) + ' ' + (boxY + 9).toFixed(2) + ' Td (' + pdfEscapeText(grandStr) + ') Tj ET');

  const streamContent = cmds.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageW.toFixed(2) + ' ' + pageH.toFixed(2) + '] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    '6 0 obj\n<< /Length ' + streamContent.length + ' >>\nstream\n' + streamContent + '\nendstream\nendobj\n'
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach(function (obj) {
    offsets.push(pdf.length);
    pdf += obj;
  });

  const xrefPos = pdf.length;
  pdf += 'xref\n0 ' + (objects.length + 1) + '\n';
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\n';
  pdf += 'startxref\n' + xrefPos + '\n%%EOF\n';

  return new Blob([pdf], { type: 'application/pdf' });
}

function doDownloadPdf() {
  hideToast();
  const blob = buildTotalsPdfBlob(cachedOrders);
  if (!blob) {
    toast('Nessun ordine da esportare in PDF', true);
    return;
  }

  const now = new Date();
  const stamp = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  const filename = 'ryugin-ordini-' + stamp + '.pdf';

  /* Su smartphone con Web Share File API, apri il menu nativo (Stampa / Salva / Condividi) */
  try {
    const file = new File([blob], filename, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({
        title: 'Ryu Gin — Riepilogo Ordinazioni',
        files: [file]
      }).catch(function () {
        /* Utente ha annullato la condivisione */
      });
      return;
    }
  } catch (_) {
    /* Fallback al download diretto */
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 5000);
  toast('PDF scaricato: ' + filename);
}

function doPrint() {
  hideToast();
  renderSummary(cachedOrders);
  window.print();
}

function hideToast() {
  const t = document.getElementById('toast');
  if (!t) return;
  clearTimeout(t._timer);
  t.classList.remove('show');
}

/* --- Navigazione Tab --- */
function showTab(tabName) {
  hideToast();
  document.querySelectorAll('.panel').forEach(function (p) {
    p.classList.toggle('active', p.id === 'tab-' + tabName);
  });
  document.querySelectorAll('.tab-btn').forEach(function (b) {
    const active = b.dataset.tab === tabName;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  if (tabName === 'summary') {
    document.getElementById('sumContent').innerHTML = '<div class="loading-msg">Caricamento riepilogo...</div>';
    loadData(renderSummary);
  }
}

/* --- Registrazione Service Worker & Installazione PWA --- */
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    });

    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').then(function (reg) {
        if (reg && reg.update) reg.update();
      }).catch(function () {
        /* Ignora silenziosamente se non supportato o bloccato */
      });
    });
  }
}

function setupInstallPrompt() {
  const btn = document.getElementById('installBtn');
  if (!btn) return;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    btn.hidden = false;
  });

  btn.addEventListener('click', function () {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then(function () {
      deferredInstallPrompt = null;
      btn.hidden = true;
    });
  });

  window.addEventListener('appinstalled', function () {
    deferredInstallPrompt = null;
    btn.hidden = true;
    toast('App installata sulla schermata Home');
  });
}

/* --- Inizializzazione --- */
function init() {
  /* Tab */
  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      showTab(btn.dataset.tab);
    });
  });

  /* Persone */
  document.getElementById('addPersonBtn').addEventListener('click', addPerson);
  document.getElementById('newName').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') addPerson();
  });

  /* Ordine */
  document.getElementById('addRowBtn').addEventListener('click', addManualRow);
  document.getElementById('saveBtn').addEventListener('click', saveOrder);
  document.getElementById('scrollToOrderBtn').addEventListener('click', function () {
    const card = document.getElementById('orderCard');
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* Catalogo */
  document.getElementById('viewGridBtn').addEventListener('click', function () { setViewMode('grid'); });
  document.getElementById('viewListBtn').addEventListener('click', function () { setViewMode('list'); });

  const searchInp = document.getElementById('dishSearch');
  const clearBtn = document.getElementById('clearSearchBtn');
  searchInp.addEventListener('input', function () {
    searchQuery = searchInp.value;
    clearBtn.hidden = searchQuery.length === 0;
    renderCatalog();
  });
  searchInp.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      const qNum = normalizeDishNum(searchInp.value);
      if (qNum && /^\d+$/.test(searchInp.value.trim())) {
        e.preventDefault();
        addDishToOrder(qNum);
        searchInp.value = '';
        searchQuery = '';
        clearBtn.hidden = true;
        renderCatalog();
      }
    }
  });
  clearBtn.addEventListener('click', function () {
    searchInp.value = '';
    searchQuery = '';
    clearBtn.hidden = true;
    renderCatalog();
    searchInp.focus();
  });

  /* Riepilogo */
  document.getElementById('refreshBtn').addEventListener('click', function () {
    loadData(renderSummary);
  });
  document.getElementById('resetBtn').addEventListener('click', doReset);
  document.getElementById('pdfBtn').addEventListener('click', doDownloadPdf);
  document.getElementById('printBtn').addEventListener('click', doPrint);

  /* Organizzatore */
  document.getElementById('adminBtn').addEventListener('click', toggleAdminMode);
  updateAdminButton();

  /* Modale dettaglio piatto */
  document.getElementById('modalCloseBtn').addEventListener('click', closePhotoModal);
  document.getElementById('modalDoneBtn').addEventListener('click', closePhotoModal);
  document.getElementById('photoModal').addEventListener('click', function (e) {
    if (e.target.id === 'photoModal') closePhotoModal();
  });
  document.getElementById('modalMinusBtn').addEventListener('click', function () {
    if (!modalDishNum) return;
    removeDishOne(modalDishNum);
    syncModalQty();
  });
  document.getElementById('modalPlusBtn').addEventListener('click', function () {
    if (!modalDishNum) return;
    addDishToOrder(modalDishNum, true);
    syncModalQty();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closePhotoModal();
  });

  /* Eventi online/offline */
  window.addEventListener('online', function () {
    loadData();
  });
  window.addEventListener('offline', function () {
    setStatus('warn', 'Offline');
  });

  /* Primo rendering */
  renderCategoryBar();
  setViewMode(viewMode);
  renderCatalog();
  renderTags();
  updateSummaryBadge();
  registerServiceWorker();
  setupInstallPrompt();
  loadData();
}

document.addEventListener('DOMContentLoaded', init);
