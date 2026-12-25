(function () {
  'use strict';

  var KEY = 'daftar.v1';
  var SAVE_DELAY = 450;

  var el = {
    listView: document.getElementById('listView'),
    editView: document.getElementById('editView'),
    list: document.getElementById('list'),
    search: document.getElementById('search'),
    newBtn: document.getElementById('newBtn'),
    backBtn: document.getElementById('backBtn'),
    editor: document.getElementById('editor'),
    saveState: document.getElementById('saveState'),
    pasteBtn: document.getElementById('pasteBtn'),
    copyBtn: document.getElementById('copyBtn'),
    deleteBtn: document.getElementById('deleteBtn'),
    exportBtn: document.getElementById('exportBtn'),
    importBtn: document.getElementById('importBtn'),
    importFile: document.getElementById('importFile'),
    count: document.getElementById('count'),
    modal: document.getElementById('modal'),
    modalText: document.getElementById('modalText'),
    modalOk: document.getElementById('modalOk'),
    modalCancel: document.getElementById('modalCancel'),
    pasteModal: document.getElementById('pasteModal'),
    pasteArea: document.getElementById('pasteArea'),
    pasteOk: document.getElementById('pasteOk'),
    pasteCancel: document.getElementById('pasteCancel'),
    toast: document.getElementById('toast')
  };

  var notes = [];
  var currentId = null;
  var saveTimer = null;
  var toastTimer = null;
  var confirmResolve = null;

  /* ---------- storage ---------- */

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return [];
      var data = JSON.parse(raw);
      var arr = Array.isArray(data) ? data : (data && Array.isArray(data.notes) ? data.notes : []);
      return arr.filter(function (n) {
        return n && typeof n.body === 'string';
      }).map(function (n) {
        return {
          id: n.id || uid(),
          body: n.body,
          created: n.created || Date.now(),
          updated: n.updated || n.created || Date.now()
        };
      });
    } catch (e) {
      return [];
    }
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, notes: notes }));
      markSaved();
      return true;
    } catch (e) {
      setSaveState('مش قادر يحفظ', 'saving');
      toast('مش قادر يحفظ. يمكن مساحة التليفون مليانة.');
      return false;
    }
  }

  function askForPersistentStorage() {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(function () {});
    }
  }

  /* ---------- helpers ---------- */

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove('show');
    }, 1900);
  }

  function setSaveState(text, cls) {
    el.saveState.textContent = text;
    el.saveState.className = 'savestate' + (cls ? ' ' + cls : '');
  }

  function markSaved() {
    setSaveState('اتحفظ', 'saved');
  }

  function scheduleSave() {
    setSaveState('بيتحفظ…', 'saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      persist();
    }, SAVE_DELAY);
  }

  function flushSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (currentId) persist();
  }

  function formatTime(ts) {
    var d = new Date(ts);
    var now = new Date();
    var yest = new Date(now.getTime() - 86400000);
    var time = d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
    if (d.toDateString() === now.toDateString()) return 'النهاردة ' + time;
    if (d.toDateString() === yest.toDateString()) return 'امبارح ' + time;
    return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
  }

  function arNum(n) {
    try { return n.toLocaleString('ar-EG'); } catch (e) { return String(n); }
  }

  function currentNote() {
    for (var i = 0; i < notes.length; i++) if (notes[i].id === currentId) return notes[i];
    return null;
  }

  /* ---------- list ---------- */

  function renderList() {
    var q = el.search.value.trim().toLowerCase();
    var items = notes.slice().sort(function (a, b) { return b.updated - a.updated; });
    if (q) {
      items = items.filter(function (n) { return n.body.toLowerCase().indexOf(q) !== -1; });
    }

    el.list.innerHTML = '';

    if (!items.length) {
      var box = document.createElement('div');
      box.className = 'empty-state';
      if (notes.length && q) {
        box.innerHTML = '<div class="empty-icon"><svg viewBox="0 0 48 48" fill="none" stroke="#E9B949" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="21" cy="21" r="11"/><path d="M29 29l8 8"/></svg></div><p>مفيش ملاحظة فيها «' + escapeHtml(el.search.value.trim()) + '».</p>';
      } else {
        box.innerHTML = '<div class="empty-icon"><svg viewBox="0 0 48 48" fill="none" stroke="#E9B949" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="7" width="30" height="34" rx="5"/><path d="M31 7v34"/><path d="M15 17h10M15 24h10M15 31h6"/></svg></div><p>مفيش ملاحظات لسه.<br>دوس «+ ملاحظة» وابدأ تكتب أو تلصق.</p>';
      }
      el.list.appendChild(box);
    } else {
      items.forEach(function (n) {
        el.list.appendChild(cardFor(n));
      });
    }

    el.count.textContent = notes.length ? arNum(notes.length) + ' ملاحظات' : '';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function cardFor(n) {
    var card = document.createElement('article');
    card.className = 'card';
    card.setAttribute('role', 'button');
    card.tabIndex = 0;

    var lines = n.body.split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l.length; });
    var title = lines.length ? lines[0].slice(0, 90) : '';
    var rest = lines.slice(1).join(' ').slice(0, 160);

    var h = document.createElement('h2');
    h.className = 'card-title' + (title ? '' : ' empty');
    h.textContent = title || 'ملاحظة فاضية';
    card.appendChild(h);

    if (rest) {
      var p = document.createElement('p');
      p.className = 'card-snippet';
      p.textContent = rest;
      card.appendChild(p);
    }

    var foot = document.createElement('div');
    foot.className = 'card-foot';
    var dot = document.createElement('span');
    dot.className = 'dot';
    foot.appendChild(dot);
    var t = document.createElement('span');
    t.textContent = formatTime(n.updated);
    foot.appendChild(t);
    card.appendChild(foot);

    function open() { openNote(n.id); }
    card.addEventListener('click', open);
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
    return card;
  }

  /* ---------- editor ---------- */

  function openNote(id) {
    var n = null;
    for (var i = 0; i < notes.length; i++) if (notes[i].id === id) n = notes[i];
    if (!n) return;
    currentId = id;
    el.editor.value = n.body;
    markSaved();
    el.listView.classList.add('hidden');
    el.editView.classList.remove('hidden');
    setTimeout(function () {
      el.editor.focus();
      var len = el.editor.value.length;
      try { el.editor.setSelectionRange(len, len); } catch (e) {}
      el.editor.scrollTop = el.editor.scrollHeight;
    }, 60);
  }

  function closeEditor() {
    flushSave();
    var n = currentNote();
    if (n && !n.body.trim()) {
      notes = notes.filter(function (x) { return x.id !== n.id; });
      persist();
    }
    currentId = null;
    el.editView.classList.add('hidden');
    el.listView.classList.remove('hidden');
    renderList();
  }

  function onEditorInput() {
    var n = currentNote();
    if (!n) return;
    n.body = el.editor.value;
    n.updated = Date.now();
    scheduleSave();
  }

  function insertAtCursor(text) {
    var ta = el.editor;
    var start = typeof ta.selectionStart === 'number' ? ta.selectionStart : ta.value.length;
    var end = typeof ta.selectionEnd === 'number' ? ta.selectionEnd : ta.value.length;
    var before = ta.value.slice(0, start);
    var after = ta.value.slice(end);
    var glue = (before && !/\s$/.test(before) && text && !/^\s/.test(text)) ? '\n' : '';
    ta.value = before + glue + text + after;
    var pos = before.length + glue.length + text.length;
    try { ta.setSelectionRange(pos, pos); } catch (e) {}
    ta.focus();
    onEditorInput();
  }

  /* ---------- clipboard ---------- */

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function doCopy() {
    var text = el.editor.value;
    if (!text.trim()) { toast('مفيش كلام تنسخه'); return; }
    copyText(text).then(function (ok) {
      toast(ok ? 'الكلام اتنسخ' : 'مش قادر ينسخ لوحده، اضغط مطوّل على الكلام واختار «تحديد الكل»');
    });
  }

  function doPaste() {
    if (!(navigator.clipboard && navigator.clipboard.readText)) { openPasteModal(); return; }
    navigator.clipboard.readText().then(function (text) {
      if (!text) { toast('مفيش حاجة في الحافظة'); return; }
      insertAtCursor(text);
      toast('اتلصق');
    }).catch(function () {
      openPasteModal();
    });
  }

  function openPasteModal() {
    el.pasteArea.value = '';
    el.pasteModal.classList.remove('hidden');
    setTimeout(function () { el.pasteArea.focus(); }, 80);
  }

  function closePasteModal() {
    el.pasteModal.classList.add('hidden');
  }

  /* ---------- confirm ---------- */

  function askConfirm(text) {
    el.modalText.textContent = text;
    el.modal.classList.remove('hidden');
    return new Promise(function (resolve) {
      confirmResolve = resolve;
    });
  }

  function closeConfirm(answer) {
    el.modal.classList.add('hidden');
    if (confirmResolve) {
      var r = confirmResolve;
      confirmResolve = null;
      r(answer);
    }
  }

  /* ---------- export / import ---------- */

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function exportAll() {
    if (!notes.length) { toast('مفيش ملاحظات تتصدّر'); return; }
    flushSave();
    var data = {
      app: 'daftar',
      version: 1,
      exported_at: new Date().toISOString(),
      notes: notes.map(function (n) {
        return { id: n.id, body: n.body, created: n.created, updated: n.updated };
      })
    };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var d = new Date();
    var name = 'daftar-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.json';
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    toast('النسخة نزلت في التنزيلات');
  }

  function importFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var added = 0, updated = 0;
      try {
        var data = JSON.parse(String(reader.result));
        var arr = Array.isArray(data) ? data : (data && Array.isArray(data.notes) ? data.notes : []);
        arr.forEach(function (n) {
          if (!n || typeof n.body !== 'string') return;
          var body = n.body;
          var stamp = Number(n.updated) || Number(n.created) || Date.now();
          var existing = null;
          if (n.id) {
            for (var i = 0; i < notes.length; i++) if (notes[i].id === n.id) existing = notes[i];
          }
          if (!existing) {
            for (var j = 0; j < notes.length; j++) {
              if (notes[j].body === body) existing = notes[j];
            }
          }
          if (existing) {
            if (stamp > existing.updated) {
              existing.body = body;
              existing.updated = stamp;
              updated++;
            }
          } else {
            notes.push({ id: n.id || uid(), body: body, created: Number(n.created) || stamp, updated: stamp });
            added++;
          }
        });
        persist();
        renderList();
        toast(added || updated ? 'تم: ' + arNum(added) + ' جديدة و' + arNum(updated) + ' متحدّثة' : 'كل الملاحظات موجودة بالفعل');
      } catch (e) {
        toast('الملف ده مش ملف نسخة صالح');
      }
    };
    reader.readAsText(file);
  }

  /* ---------- wiring ---------- */

  el.newBtn.addEventListener('click', function () {
    var n = { id: uid(), body: '', created: Date.now(), updated: Date.now() };
    notes.unshift(n);
    persist();
    openNote(n.id);
  });

  el.backBtn.addEventListener('click', closeEditor);
  el.editor.addEventListener('input', onEditorInput);
  el.editor.addEventListener('blur', function () { if (saveTimer) { flushSave(); } });
  el.copyBtn.addEventListener('click', doCopy);
  el.pasteBtn.addEventListener('click', doPaste);
  el.deleteBtn.addEventListener('click', function () {
    var n = currentNote();
    if (!n) return;
    askConfirm('هتمسح الملاحظة دي خلاص؟').then(function (yes) {
      if (!yes) return;
      notes = notes.filter(function (x) { return x.id !== n.id; });
      currentId = null;
      persist();
      el.editView.classList.add('hidden');
      el.listView.classList.remove('hidden');
      renderList();
      toast('اتمسحت');
    });
  });

  el.search.addEventListener('input', renderList);
  el.exportBtn.addEventListener('click', exportAll);
  el.importBtn.addEventListener('click', function () { el.importFile.click(); });
  el.importFile.addEventListener('change', function () {
    var f = el.importFile.files && el.importFile.files[0];
    if (f) importFile(f);
    el.importFile.value = '';
  });

  el.modalOk.addEventListener('click', function () { closeConfirm(true); });
  el.modalCancel.addEventListener('click', function () { closeConfirm(false); });
  el.modal.addEventListener('click', function (e) { if (e.target === el.modal) closeConfirm(false); });

  el.pasteOk.addEventListener('click', function () {
    var v = el.pasteArea.value;
    closePasteModal();
    if (!v) { toast('مفيش كلام'); return; }
    insertAtCursor(v);
    toast('اتلصق');
  });
  el.pasteCancel.addEventListener('click', closePasteModal);
  el.pasteModal.addEventListener('click', function (e) { if (e.target === el.pasteModal) closePasteModal(); });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flushSave();
  });
  window.addEventListener('pagehide', flushSave);

  /* ---------- boot ---------- */

  notes = load();
  renderList();
  askForPersistentStorage();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () {});
    });
  }
})();
