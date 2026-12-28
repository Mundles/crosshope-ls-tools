// ==UserScript==
// @name         CrossHope LS Forms
// @namespace    https://crosshopetreatment.com/ls-tools
// @version      2.11.0
// @description  CrossHope helpers for LightningStep: Open a form, New patient (Teams VOB + prescreen PDF to an admitted chart), Ready for Assessment, Discharge, Change level of care, Group attendance, Review & sign (the clinician reads and signs open group notes one at a time), for C.A. (a day's group: attendance, one group note to everyone, individual notes), Treatment plans and New letter (CrossHope letterhead in Word). 2.6.0: keeps what she types on LightningStep's own note and form pages (saves each box when she pauses, warns before leaving, puts back what didn't save) and shows "Pick up where you left off". 2.7.0: Continued Stay button (opens the Continued Stay Review WebPass form for Jen's Lucet continued stay requests). 2.8.0: Continued Stay asks Mental health (LOCUS) or Substance use (ASAM) and opens the matching form. 2.8.1: a double-click on any of our buttons counts as one click. 2.9.0: for C.A. asks why someone wasn't there (a reason dropdown) and puts the reason on the absence note. 2.9.1: a reason someone else put on the note later (Tamara's Morning check) is shown and kept; step 1 shows the reason already on each saved absence. 2.9.2: review fixes (an excused reason never lands on an unexcused note, Keep mine keeps her reason, a step-1 pick saves at once). 2.9.3: three more excused reasons (Psychiatric or detox stay, Jail or lockup, Out of town (family visit)). 2.10.0: safeguards against the wrong day: for C.A. shows TODAY or PAST DAY with the weekday, warns when the last open day isn't finished (no group, people not marked, notes not written) with a button to go there, won't make a group on a day the clinic is closed, and can make the last open day's group itself. 2.11.0: Take attendance: today's PHP and IOP attendance in one list (one Start for both groups, reasons on the absence notes at once); notes later with for C.A.
// @author       CrossHope
// @match        https://chtc.lightningstep.com/*
// @match        https://restaurabh.sharepoint.com/sites/RestauraBH/*
// @noframes
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/Mundles/crosshope-ls-tools/main/ls-forms.user.js
// @downloadURL  https://raw.githubusercontent.com/Mundles/crosshope-ls-tools/main/ls-forms.user.js
// ==/UserScript==

// CrossHope LS Forms. No patient data is stored in this file or sent anywhere
// except LightningStep itself. It reads the census and the chart from
// LightningStep with the user's own sign-in, then opens the form's page.

(function () {
  'use strict';
  // New letter, part 2: runs on SharePoint only when the LightningStep button
  // opened it (?chletter=1). Copies the letterhead template into CrossHope
  // Letters with a new name, then opens the copy in Word for the web.
  // The template itself is never opened or changed.
  if (location.hostname !== 'restaurabh.sharepoint.com') return;
  if (!/[?&]chletter=1/.test(location.search)) return;
  var SITE = '/sites/RestauraBH';
  var FOLDER = SITE + '/Shared Documents/Arkansas Clinic/CrossHope Letters';
  var TEMPLATE = FOLDER + '/_Template (do not edit)/CrossHope Letterhead.docx';
  var H = { Accept: 'application/json;odata=nometadata', 'Content-Type': 'application/json;odata=nometadata' };
  function say(html, bad) {
    var d = document.getElementById('chletter-msg');
    if (!d) { d = document.createElement('div'); d.id = 'chletter-msg'; document.documentElement.appendChild(d); }
    d.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;border:3px solid ' + (bad ? '#b91c1c' : '#1a73e8') + ';border-radius:10px;padding:16px 20px;font:16px system-ui,"Segoe UI",sans-serif;max-width:560px;box-shadow:0 6px 24px rgba(0,0,0,.25)';
    d.innerHTML = html;
  }
  function stamp() {
    var n = new Date(), h = n.getHours(), ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12;
    var p = function (x) { return (x < 10 ? '0' : '') + x; };
    return n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()) + ' ' + h + '-' + p(n.getMinutes()) + '-' + p(n.getSeconds()) + ' ' + ap;
  }
  async function go() {
    say('<b>Making a new CrossHope letter...</b>');
    try {
      var ci = await fetch(SITE + '/_api/contextinfo', { method: 'POST', headers: H, credentials: 'include' });
      if (!ci.ok) throw new Error('no-access');
      var dg = (await ci.json()).FormDigestValue;
      var name = 'Letter ' + stamp() + '.docx';
      var dst = FOLDER + '/' + name;
      var r = await fetch(SITE + '/_api/SP.MoveCopyUtil.CopyFileByPath(overwrite=false)', { method: 'POST', credentials: 'include', headers: Object.assign({ 'X-RequestDigest': dg }, H),
        body: JSON.stringify({ srcPath: { DecodedUrl: location.origin + TEMPLATE }, destPath: { DecodedUrl: location.origin + dst } }) });
      if (r.status === 401 || r.status === 403) throw new Error('no-access');
      if (!r.ok) throw new Error('copy ' + r.status);
      var f = await fetch(SITE + "/_api/web/GetFileByServerRelativePath(decodedurl='" + encodeURIComponent(dst).replace(/'/g, "''") + "')?$select=UniqueId", { headers: H, credentials: 'include' });
      if (!f.ok) throw new Error('find ' + f.status);
      var id = (await f.json()).UniqueId;
      say('<b>Opening your letter in Word...</b><br>It saves itself in CrossHope Letters as "' + name + '". Rename it when you\'re done (use initials, not the full name).');
      location.replace(SITE + '/_layouts/15/Doc.aspx?sourcedoc={' + id + '}&action=edit');
    } catch (e) {
      if (e.message === 'no-access') say('<b>You don\'t have access to the CrossHope Letters folder yet.</b><br>Ask Mendy to share it with you, then click New letter again.', true);
      else say('<b>The letter didn\'t open.</b> (' + e.message + ')<br>Try New letter again. If it keeps happening, tell Mendy.', true);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();

(function () {
  'use strict';
  if (location.hostname !== 'chtc.lightningstep.com') return;

  // Only on signed-in pages.
  if (/^\/(login|password|session|logout)/i.test(location.pathname)) return;
  if (!document.querySelector('meta[name="csrf-token"]')) return;
  if (document.getElementById('lsfp-btn')) return;

  var FORMS = [
    ['MH Biopsych', 'Mental Health Biopsychosocial'],
    ['SUD Biopsych', 'Biopsychosocial Assessment AR'],
    ['LOCUS', 'LOCUS Assessment WebPass'],
    ['ASAM', 'ASAM Reassessment'],
    ['Continued Stay (MH)', 'Continued Stay Review WebPass'],
    ['Continued Stay (ASAM)', 'Continued Stay Review WebPass ASAM'],
    ['CIWA-Ar', 'Custom CIWA AR Assessment'],
    ['COWS', 'Custom COWS Assessment'],
    ['C-SSRS + Safety Plan', 'CSSRS Screener with Safety Plan'],
    ['Safety Plan', 'Stanley Brown Safety Plan'],
    ['Individual Note', '#note'],
    ['Treatment Plan Review', '#tpr']
  ];
  var sel = 'LOCUS Assessment WebPass';
  try { sel = localStorage.getItem('lsfp-form') || sel; } catch (e) {}
  var isCs = function (t) { return /^Continued Stay Review WebPass/.test(t); }; // 2.8.0: never the remembered form
  if (!FORMS.some(function (x) { return x[1] === sel; }) || isCs(sel)) sel = 'LOCUS Assessment WebPass';
  var remembered = sel; // 2.7.0: the form Open a form starts on (Continued Stay doesn't change it)

  // Never print the button or the box.
  var st = document.createElement('style');
  st.textContent = '@media print{#lsfp-bar,#lsfp,#lscs-choose,#lsnp,#lslc,#lslc-notebar,#lstp,#lstprd,#lsroi,#lsga,#lsca,#lsca-bar,#lsca-btn,#lsca-ta,#lsca-ta-btn,#lsrv,#lskw-status,#lskw-bar,.lskw-box{display:none!important}}';
  document.head.appendChild(st);

  var btn = document.createElement('button');
  btn.id = 'lsfp-btn';
  btn.type = 'button';
  btn.textContent = 'Open a form';
  btn.title = 'Pick a form, type the patient\'s name, and the form opens on their chart.';
  btn.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:2147483646;background:#1a73e8;color:#fff;border:0;border-radius:24px;padding:11px 18px;font:600 15px system-ui,"Segoe UI",sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25)';
  btn.onclick = function () { togglePicker(); };
  btn.style.position = 'static'; btn.style.boxShadow = 'none';
  var bar = document.createElement('div');
  bar.id = 'lsfp-bar';
  // 2.7.0: on a narrow screen the row wraps onto a second line above (Open a form stays bottom right).
  bar.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:2147483646;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;max-width:calc(100vw - 36px);border-radius:24px';
  var mk = function (id, label, color, fn) { var b = document.createElement('button'); b.id = id; b.type = 'button'; b.textContent = label; b.style.cssText = 'background:' + color + ';color:#fff;border:0;border-radius:24px;padding:11px 18px;font:600 15px system-ui,"Segoe UI",sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25);white-space:nowrap'; b.onclick = fn; return b; };
  if (/\/(client\/index|inquiry\/show)\/\d+/.test(location.pathname)) {
    bar.appendChild(mk('lsnp-ready', 'Ready for Assessment', '#7c3aed', function () { NP.readyCheck(); }));
    bar.appendChild(mk('lslc-loc', 'Level of care', '#b45309', function () { LC.openLoc(); }));
    bar.appendChild(mk('lslc-dc', 'Discharge', '#b91c1c', function () { LC.openDischarge(); }));
  }
  bar.appendChild(mk('lsroi-btn', 'ROI', '#4338ca', function () { openRoi(); }));
  bar.appendChild(mk('lsga-btn', 'Group attendance', '#15803d', function () { GA.open(); }));
  var rvBtn = mk('lsrv-btn', 'Review & sign', '#be185d', function () { RV.open(); });
  bar.appendChild(rvBtn);
  setTimeout(function () { try { RV.badge(rvBtn); } catch (e) {} }, 1700);
  setInterval(function () { try { RV.badge(rvBtn, true); } catch (e) {} }, 300000);
  var tpBtn = mk('lstp-btn', 'Treatment plans', '#0e7490', function () { TP.open(); });
  bar.appendChild(tpBtn);
  setTimeout(function () { try { TP.badge(tpBtn); } catch (e) {} }, 1500);
  // Continued Stay (2.7.0, 2.8.0): asks Mental health (LOCUS) or Substance use (ASAM), then opens the picker with
  // that Continued Stay Review WebPass form chosen, for Jen's Lucet continued stay requests. Lucet asks different
  // questions for the two, so there's a form for each. It doesn't change the form Open a form remembers.
  var CS_FORMS = [['Mental health (LOCUS)', 'Continued Stay Review WebPass'], ['Substance use (ASAM)', 'Continued Stay Review WebPass ASAM']];
  var csKey = null;
  // 2.8.0: one close for every path (x, Escape, a choice, the button again, Open a form), so the Escape listener always goes.
  function closeCsChooser() {
    var b = document.getElementById('lscs-choose');
    if (b) b.remove();
    if (csKey) { document.removeEventListener('keydown', csKey, true); csKey = null; }
  }
  function openCsChooser() {
    var prev = document.getElementById('lscs-choose');
    // A double-click on Continued Stay used to open the question and close it again.
    if (prev && Date.now() - Number(prev.getAttribute('data-t') || 0) < 600) return;
    var open = document.getElementById('lsfp');
    if (open) open.remove();
    if (prev) { closeCsChooser(); return; }
    var box = document.createElement('div');
    box.id = 'lscs-choose';
    box.setAttribute('data-t', String(Date.now()));
    box.style.cssText = 'position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;border:3px solid #0369a1;border-radius:12px;padding:16px;width:min(480px,94vw);font:16px system-ui,"Segoe UI",sans-serif;color:#111;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    var top = document.createElement('div');
    top.style.cssText = 'display:flex;justify-content:space-between;align-items:center';
    var ttl = document.createElement('b'); ttl.style.fontSize = '18px'; ttl.textContent = 'Continued stay: which form?';
    var x = document.createElement('button'); x.id = 'lscs-x'; x.type = 'button'; x.title = 'Close'; x.textContent = '\u00d7';
    x.style.cssText = 'font-size:22px;border:0;background:none;cursor:pointer';
    top.appendChild(ttl); top.appendChild(x);
    var help = document.createElement('div');
    help.style.cssText = 'margin:8px 0 12px;color:#444;font-size:14px';
    help.textContent = 'Pick the one that matches the patient\'s auth: LOCUS for mental health, ASAM for substance use.';
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap';
    var close = closeCsChooser;
    var onKey = function (e) { if (e.key === 'Escape') close(); };
    CS_FORMS.forEach(function (f, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'lscs-pick'; b.setAttribute('data-form', f[1]); b.textContent = f[0];
      b.style.cssText = 'flex:1 1 180px;padding:12px 14px;border-radius:10px;border:2px solid #0369a1;background:' + (i ? '#fff;color:#0369a1' : '#0369a1;color:#fff') + ';font:600 15px system-ui,"Segoe UI",sans-serif;cursor:pointer';
      b.onclick = function () { close(); sel = f[1]; openPicker(true); };
      row.appendChild(b);
    });
    x.onclick = close;
    csKey = onKey;
    document.addEventListener('keydown', onKey, true);
    box.appendChild(top); box.appendChild(help); box.appendChild(row);
    document.body.appendChild(box);
    try { row.firstChild.focus(); } catch (e) {}
  }
  var csBtn = mk('lscs-btn', 'Continued Stay', '#0369a1', function () { openCsChooser(); });
  csBtn.title = 'For Jen\'s Lucet continued stay requests. Pick Mental health or Substance use, type the patient\'s name, and that Continued Stay Review WebPass form opens on their chart.';
  bar.appendChild(csBtn);
  bar.appendChild(mk('lsltr-btn', 'New letter', '#1e3a8a', function () {
    // Opens a fresh copy of the CrossHope letterhead in Word for the web.
    window.open('https://restaurabh.sharepoint.com/sites/RestauraBH/Shared%20Documents/Forms/AllItems.aspx?chletter=1&id=' + encodeURIComponent('/sites/RestauraBH/Shared Documents/Arkansas Clinic/CrossHope Letters'), '_blank');
  }));
  bar.appendChild(mk('lsnp-btn', 'New patient', '#0f766e', function () { NP.openWizard(); }));
  btn.style.boxShadow = '0 4px 14px rgba(0,0,0,.25)';
  bar.appendChild(btn);
  document.body.appendChild(bar);
  // for C.A. sits on its own above the row, a little larger, so the clinical assistant finds it at once.
  if (!document.getElementById('lsca-btn')) {
  var caBtn = mk('lsca-btn', 'for C.A.', '#9333ea', function () { CA.open(); });
  caBtn.title = 'Run the day\'s group: attendance, one group note for everyone, then individual notes. Saves, never signs.';
  caBtn.style.cssText += ';position:fixed;right:18px;bottom:76px;z-index:2147483646;font-size:18px;padding:14px 26px;border-radius:28px';
  document.body.appendChild(caBtn);
  // 2.7.0: keep it just above the row, even when the row wraps onto two lines.
  // 2.11.0: Take attendance (PHP and IOP in one list, today) sits just above for C.A.
  var taBtnEl = null;
  if (!document.getElementById('lsca-ta-btn')) {
    taBtnEl = mk('lsca-ta-btn', 'Take attendance', '#047857', function () { CA.takeAttendance(); });
    taBtnEl.title = 'Today\'s PHP and IOP attendance in one list. Notes later with for C.A.';
    taBtnEl.style.cssText += ';position:fixed;right:18px;bottom:140px;z-index:2147483646;font-size:16px;padding:10px 20px;border-radius:24px';
    document.body.appendChild(taBtnEl);
  }
  var caPlace = function () { try { if (caBtn.parentNode !== document.body) return; var h = bar.offsetHeight; if (h) caBtn.style.bottom = (18 + h + 12) + 'px'; if (taBtnEl && taBtnEl.parentNode === document.body) taBtnEl.style.bottom = (parseInt(caBtn.style.bottom, 10) + caBtn.offsetHeight + 10) + 'px'; } catch (e) {} };
  caPlace(); setTimeout(caPlace, 600); window.addEventListener('resize', caPlace);
  }

  // ROI picker: type a patient's name, pick them, click Create ROI. That makes
  // LightningStep's own unsigned Release of Information for the patient (the
  // same form the built-in "Release of Information" link makes) and opens it
  // for staff to fill in and sign. Nothing is filled in or signed by this script.
  function openRoi() {
    var old = document.getElementById('lsroi');
    if (old) { old.remove(); return; }
    var box = document.createElement('div');
    box.id = 'lsroi';
    box.style.cssText = 'position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;border:3px solid #4338ca;border-radius:12px;padding:16px;width:min(560px,94vw);max-height:80vh;overflow:auto;font:16px system-ui,"Segoe UI",sans-serif;color:#111;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">Create a Release of Information</b><button id="lsroix" type="button" style="font-size:22px;border:0;background:none;cursor:pointer" title="Close">&times;</button></div>' +
      '<div style="margin:8px 0 6px;color:#333;font-size:14px">Type the patient\'s name, pick them, then click Create ROI. The form opens so you can fill in who it goes to and sign it.</div>' +
      '<div style="display:flex;gap:8px"><input id="lsroiq" placeholder="Patient name" autocomplete="off" style="flex:1;box-sizing:border-box;font-size:17px;padding:10px;border:2px solid #999;border-radius:8px">' +
      '<button id="lsroigo" type="button" disabled style="padding:10px 16px;border-radius:8px;border:0;background:#4338ca;color:#fff;font-weight:700;font-size:15px;cursor:pointer">Create ROI</button></div>' +
      '<div id="lsroim" style="margin:8px 0;color:#555;font-size:14px">Loading the census...</div><div id="lsroir"></div><div id="lsroierr" style="color:#b91c1c;font-size:14px;margin-top:6px"></div>';
    document.body.appendChild(box);
    var $ = function (id) { return document.getElementById(id); };
    var strip = function (s) { return String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
    var rows = [], pick = null, busy = false;
    var tok = document.querySelector('meta[name="csrf-token"]').content;
    $('lsroix').onclick = function () { if (busy) return; box.remove(); };

    fetch('/home/census', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'X-CSRF-TOKEN': tok, 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
      body: '_token=' + encodeURIComponent(tok) + '&draw=1&start=0&length=2000&programfilter%5B%5D=0&locationfilter%5B%5D=21'
    }).then(function (r) { return r.json(); }).then(function (j) {
      var seen = {};
      rows = (j.data || []).map(function (r) {
        var a = String(r.name || '').match(/<a\b[^>]*>([\s\S]*?)<\/a>/i);
        return { c: String(r.client_id || ''), i: String(r.inquiry_id || ''), n: strip(a ? a[1] : r.lnamefname), m: strip(r.mrn), p: strip(r.pgmname) };
      }).filter(function (r) { if (!r.c || !r.i || seen[r.c]) return false; seen[r.c] = 1; return true; });
      // On a patient's chart, start with that patient picked.
      var here = (location.pathname.match(/\/client\/index\/(\d+)/) || [])[1];
      var hereInq = (location.pathname.match(/\/inquiry\/show\/(\d+)/) || [])[1];
      var cur = rows.filter(function (r) { return (here && r.c === here) || (hereInq && r.i === hereInq); })[0];
      if (cur) { $('lsroiq').value = cur.n; draw(); }
      else $('lsroim').textContent = 'Type a name, then pick the patient from the list.';
      $('lsroiq').focus();
    }).catch(function () { $('lsroim').textContent = 'Could not load the census. Make sure you are signed in to LightningStep.'; });

    function words() { return $('lsroiq').value.toLowerCase().replace(/,/g, ' ').trim().split(/\s+/).filter(Boolean); }
    function matches() {
      var w = words();
      if (!w.length || w.join('').length < 2) return { exact: [], close: [] };
      var exact = rows.filter(function (r) { var s = (r.n + ' ' + r.m).toLowerCase(); return w.every(function (x) { return s.indexOf(x) > -1; }); }).slice(0, 15);
      var close = [];
      if (!exact.length) {
        // Spellings drift (Nicholas / Nickolas): suggest names sharing any word of 3+ letters, or its first 4 letters.
        close = rows.filter(function (r) {
          var s = r.n.toLowerCase();
          return w.some(function (x) { return x.length >= 3 && (s.indexOf(x) > -1 || (x.length >= 4 && s.indexOf(x.slice(0, 4)) > -1)); });
        }).slice(0, 10);
      }
      return { exact: exact, close: close };
    }
    function setPick(r, el) {
      pick = r;
      $('lsroigo').disabled = !r || busy;
      [].forEach.call($('lsroir').children, function (d) { d.style.borderColor = '#ccc'; d.style.background = ''; });
      if (el) { el.style.borderColor = '#4338ca'; el.style.background = '#eef2ff'; }
      $('lsroim').textContent = r ? 'Selected: ' + r.n + (r.p ? ' (' + r.p + ')' : '') + '. Click Create ROI.' : '';
    }
    function draw() {
      var out = $('lsroir'); out.innerHTML = ''; $('lsroierr').textContent = '';
      var mm = matches(), list = mm.exact.length ? mm.exact : mm.close;
      pick = null; $('lsroigo').disabled = true;
      list.forEach(function (r) {
        var d = document.createElement('div');
        d.style.cssText = 'padding:10px;border:2px solid #ccc;border-radius:8px;margin:5px 0;cursor:pointer';
        d.innerHTML = '<b></b> <span style="color:#555"></span>';
        d.querySelector('b').textContent = r.n;
        d.querySelector('span').textContent = 'MRN ' + r.m + ' · ' + r.p;
        d.onclick = function () { setPick(r, d); };
        out.appendChild(d);
      });
      if (!words().length) $('lsroim').textContent = 'Type a name, then pick the patient from the list.';
      else if (mm.exact.length === 1) setPick(mm.exact[0], out.firstChild);
      else if (mm.exact.length > 1) $('lsroim').textContent = mm.exact.length + ' matches. Click the right patient.';
      else if (mm.close.length) $('lsroim').textContent = 'No exact match. Did you mean one of these? Click the right patient.';
      else $('lsroim').textContent = 'No patient on the census matches that name.';
    }
    $('lsroiq').oninput = draw;
    $('lsroiq').onkeydown = function (e) {
      if (e.key === 'Enter' && pick) createRoi(pick);
      if (e.key === 'Escape' && !busy) box.remove();
    };
    $('lsroigo').onclick = function () { if (pick) createRoi(pick); };

    function fail(msg) { busy = false; $('lsroim').textContent = ''; $('lsroierr').textContent = msg; $('lsroigo').disabled = !pick; }

    function roiLink(c) {
      return new Promise(function (res) {
        var f = document.createElement('iframe');
        // On screen but invisible: LightningStep's Livewire menu only builds when the frame is in view.
        f.style.cssText = 'position:fixed;left:0;top:0;width:1200px;height:900px;border:0;opacity:0;pointer-events:none;z-index:-1';
        var done = false, t0 = Date.now();
        var finish = function (v) { if (done) return; done = true; try { f.remove(); } catch (e) {} res(v); };
        f.onload = function () {
          (function poll() {
            if (done) return;
            try {
              var d = f.contentDocument;
              var a = [].filter.call(d.querySelectorAll('#consentselect a[href*="/consent/create/"], a[href*="/consent/create/"]'), function (x) { return strip(x.textContent) === 'Release of Information'; })[0];
              if (a) return finish(a.getAttribute('href').replace(location.origin, ''));
              // The menu is there but has no ROI link: stop.
              var menu = d.getElementById('consentselect');
              if (menu && menu.querySelector('li a') && Date.now() - t0 > 3000) return finish(null);
              // LightningStep shows this (visible) when the patient has no active episode.
              var noEp = [].some.call(d.querySelectorAll('span,b,div,p'), function (x) { return x.offsetParent !== null && /Creation of New Consents is not Allowed without an Active Episode/i.test(x.textContent) && x.children.length < 3; });
              if (noEp && d.readyState === 'complete' && Date.now() - t0 > 1500) return finish('NOEPISODE');
            } catch (e) {}
            if (Date.now() - t0 > 20000) return finish(null);
            setTimeout(poll, 300);
          })();
        };
        f.src = '/client/index/' + encodeURIComponent(c) + '?section=consents';
        document.body.appendChild(f);
      });
    }

    async function createRoi(r) {
      if (busy) return;
      busy = true; $('lsroigo').disabled = true; $('lsroierr').textContent = '';
      $('lsroim').textContent = 'Finding the Release of Information link on ' + r.n + '\'s chart...';
      try {
        // Use the patient's own "Release of Information" link from Consents > Consent to Add,
        // so LightningStep's own rules apply (no link without an active episode).
        // That menu is a Livewire part built after the page loads, so load the page in a
        // hidden frame and wait for it.
        var a = await roiLink(r.c);
        if (a === 'NOEPISODE') return fail(r.n + ' has no active episode, so LightningStep won\'t allow a new consent. Ask Mendy to check the admission.');
        if (!a) return fail('There\'s no Release of Information option on ' + r.n + '\'s chart. Usually that means the patient has no active episode. Open the chart, go to Consents, and check Consent to Add, or ask Mendy.');
        var href = a;
        var mi = href.match(/\/consent\/create\/(\d+)\//);
        if (!mi || mi[1] !== r.i || href.indexOf('clientId=' + r.c) < 0) return fail('The chart\'s link points to a different record. Nothing was created. Tell Mendy.');
        $('lsroim').textContent = 'Creating the Release of Information for ' + r.n + '...';
        // Opening this link makes LightningStep's unsigned ROI draft and goes to its edit page.
        var res = await fetch(href, { credentials: 'same-origin' });
        var html = await res.text();
        var m = String(res.url).match(/\/consent\/consentroi2edit\/(\d+)/);
        if (!m) return fail('LightningStep didn\'t open its ROI form. Nothing was signed. Open the chart, go to Consents, and use Consent to Add.');
        var fd = new DOMParser().parseFromString(html, 'text/html');
        var inqField = fd.querySelector('[name="inquiry_id"]');
        if (!inqField || String(inqField.value) !== r.i) return fail('The new form doesn\'t show ' + r.n + '\'s record. Don\'t use it. Tell Mendy (draft ' + m[1] + ').');
        $('lsroim').textContent = 'Opening the form...';
        location.href = '/consent/consentroi2edit/' + m[1] + '?clientId=' + encodeURIComponent(r.c);
      } catch (e) {
        fail('The ROI could not be created. Check that you\'re still signed in, then try again.');
      }
    }
  }

  function togglePicker() {
    closeCsChooser(); // 2.8.0: Open a form closes a Continued Stay question that's still open
    var old = document.getElementById('lsfp');
    if (old) { old.remove(); return; }
    // 2.7.0: start from the remembered form, so a Continued Stay box that was closed doesn't stick on this page.
    sel = remembered;
    openPicker();
  }

  function openPicker(fromCs) {
    // 2.8.0: opened from a Continued Stay choice, the picker ignores form clicks for a moment, so the second
    // click of a double-click on the choice can't land on a form button and switch forms.
    var guardUntil = fromCs ? Date.now() + 600 : 0;
    var box = document.createElement('div');
    box.id = 'lsfp';
    box.style.cssText = 'position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;border:3px solid #1a73e8;border-radius:12px;padding:16px;width:min(560px,94vw);max-height:80vh;overflow:auto;font:16px system-ui,"Segoe UI",sans-serif;color:#111;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">Open a form for a patient</b><button id="lsfpx" type="button" style="font-size:22px;border:0;background:none;cursor:pointer" title="Close">&times;</button></div>' +
      '<div id="lsfpf" style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0"></div>' +
      '<input id="lsfpq" placeholder="Type the patient\'s name or MRN" autocomplete="off" style="width:100%;box-sizing:border-box;font-size:17px;padding:10px;border:2px solid #999;border-radius:8px">' +
      '<div id="lsfpm" style="margin:8px 0;color:#555;font-size:14px">Loading the census...</div><div id="lsfpr"></div>';
    document.body.appendChild(box);
    var $ = function (id) { return document.getElementById(id); };
    $('lsfpx').onclick = function () { box.remove(); };

    function drawForms() {
      var f = $('lsfpf'); f.innerHTML = '';
      FORMS.forEach(function (x) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = x[0];
        var on = x[1] === sel;
        b.style.cssText = 'padding:7px 10px;border-radius:8px;cursor:pointer;font-size:14px;border:2px solid #1a73e8;background:' + (on ? '#1a73e8;color:#fff' : '#fff;color:#1a73e8');
        b.onclick = function () {
          if (Date.now() < guardUntil) return; // second click of a double-click on a Continued Stay choice (2.8.0)
          if (sel === x[1]) { $('lsfpq').focus(); return; } // already chosen: nothing to remember (2.7.0)
          sel = x[1];
          if (!isCs(sel)) { // 2.8.0: switching to a Continued Stay form here doesn't become the remembered form
            remembered = sel;
            try { localStorage.setItem('lsfp-form', sel); } catch (e) {}
          }
          drawForms(); $('lsfpq').focus();
        };
        f.appendChild(b);
      });
    }
    drawForms();

    var strip = function (s) { return String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
    var rows = [];
    var t = document.querySelector('meta[name="csrf-token"]').content;
    fetch('/home/census', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'X-CSRF-TOKEN': t, 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
      body: '_token=' + encodeURIComponent(t) + '&draw=1&start=0&length=2000&programfilter%5B%5D=0'
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!box.isConnected) return; // closed or replaced while loading (2.7.0)
      rows = (j.data || []).map(function (r) {
        var a = String(r.name || '').match(/<a\b[^>]*>([\s\S]*?)<\/a>/i);
        return { c: r.client_id, n: strip(a ? a[1] : r.lnamefname), m: strip(r.mrn), p: strip(r.pgmname), l: strip(r.location) };
      });
      $('lsfpm').textContent = rows.length + ' patients on the census. Type a name, then click the patient (or press Enter).';
      draw();
    }).catch(function () { if (box.isConnected) $('lsfpm').textContent = 'Could not load the census. Make sure you are signed in to LightningStep.'; });

    function matches() {
      var q = $('lsfpq').value.toLowerCase().trim();
      if (q.length < 2) return [];
      var w = q.split(/\s+/);
      return rows.filter(function (r) { var s = (r.n + ' ' + r.m).toLowerCase(); return w.every(function (x) { return s.indexOf(x) > -1; }); }).slice(0, 15);
    }
    function draw() {
      var out = $('lsfpr'); out.innerHTML = '';
      matches().forEach(function (r) {
        var d = document.createElement('div');
        d.style.cssText = 'padding:10px;border:1px solid #ccc;border-radius:8px;margin:5px 0;cursor:pointer';
        d.innerHTML = '<b></b> <span style="color:#555"></span>';
        d.querySelector('b').textContent = r.n;
        d.querySelector('span').textContent = 'MRN ' + r.m + ' · ' + r.p + ' · ' + r.l;
        d.onmouseenter = function () { d.style.background = '#e8f0fe'; };
        d.onmouseleave = function () { d.style.background = ''; };
        d.onclick = function () { go(r); };
        out.appendChild(d);
      });
    }
    $('lsfpq').oninput = draw;
    $('lsfpq').onkeydown = function (e) {
      if (e.key === 'Enter') { var m = matches(); if (m.length) go(m[0]); }
      if (e.key === 'Escape') box.remove();
    };
    setTimeout(function () { $('lsfpq').focus(); }, 50);

    function go(r) {
      var form = sel; // 2.7.0: the form chosen when the patient is picked, even if the box changes while the chart loads
      var label = FORMS.filter(function (x) { return x[1] === form; })[0][0];
      $('lsfpm').textContent = 'Opening ' + label + ' for ' + r.n + '...';
      $('lsfpr').innerHTML = '';
      fetch('/client/index/' + r.c, { credentials: 'same-origin' }).then(function (x) { return x.text(); }).then(function (h) {
        if (!box.isConnected) return; // closed or replaced while the chart loaded: go nowhere
        var url = null;
        if (form === '#note') { url = (h.match(/\/listnote\/\d+\/create\/prognote\/edit\?episodeId=\d+/) || [])[0]; }
        else if (form === '#tpr') {
          url = (h.match(/\/txplan\/create\/\d+\/1\?episodeId=\d+/) || [])[0];
          if (!url) { $('lsfpm').textContent = r.n + ' has no treatment plan yet, so there is nothing to review. Start a Treatment Plan from the chart first.'; return; }
        } else {
          var d = new DOMParser().parseFromString(h, 'text/html');
          var el = [].slice.call(d.querySelectorAll('[data-url]')).filter(function (e) { return strip(e.textContent) === form; })[0];
          url = el && el.getAttribute('data-url');
        }
        if (!url) { $('lsfpm').textContent = 'Could not find ' + label + ' on ' + r.n + '\'s chart.'; return; }
        location.href = url;
      }).catch(function () { if (box.isConnected) $('lsfpm').textContent = 'Could not open the chart.'; });
    }
  }

// Minimal text extractor for Chrome/Skia PDFs (Jotform prescreen). No outside code.
// pdfText(bytes: Uint8Array, inflate: async (Uint8Array) => Uint8Array) -> array of lines,
// each line = array of {x, s} chunks sorted left to right; caller joins.
async function pdfText(bytes, inflate) {
  const latin = new TextDecoder('latin1').decode(bytes);
  const objs = {};
  const re = /(\d+)\s+0\s+obj\b/g;
  let m;
  const starts = [];
  while ((m = re.exec(latin))) starts.push([+m[1], m.index + m[0].length]);
  for (let i = 0; i < starts.length; i++) {
    const [num, s] = starts[i];
    const e = latin.indexOf('endobj', s);
    const body = latin.slice(s, e);
    const o = { dict: body, stream: null };
    const si = body.indexOf('stream');
    if (si >= 0 && /\/Length/.test(body.slice(0, si))) {
      let ds = s + si + 6;
      if (latin[ds] === '\r') ds++;
      if (latin[ds] === '\n') ds++;
      const lenM = body.slice(0, si).match(/\/Length\s+(\d+)(\s+0\s+R)?/);
      let len;
      if (lenM && !lenM[2]) len = +lenM[1];
      else len = latin.indexOf('endstream', ds) - ds;
      o.dict = body.slice(0, si);
      o.raw = bytes.subarray(ds, ds + len);
    }
    objs[num] = o;
  }
  const getStream = async (n) => {
    const o = objs[n];
    if (!o || !o.raw) return '';
    if (o.text != null) return o.text;
    let b = o.raw;
    if (/\/FlateDecode/.test(o.dict)) b = await inflate(b);
    o.text = new TextDecoder('latin1').decode(b);
    return o.text;
  };
  const hex2 = (h) => { const a = []; for (let i = 0; i + 1 < h.length; i += 2) a.push(parseInt(h.substr(i, 2), 16)); return a; };
  const cmapCache = {};
  const cmap = async (n) => {
    if (cmapCache[n]) return cmapCache[n];
    const t = await getStream(n);
    const map = {}; let bytesPer = 2;
    const cs = t.match(/begincodespacerange\s*<([0-9a-fA-F]+)>/); if (cs) bytesPer = cs[1].length / 2;
    t.replace(/beginbfchar([\s\S]*?)endbfchar/g, (_, blk) => {
      blk.replace(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g, (__, a, b) => { map[parseInt(a, 16)] = uni(b); return ''; });
      return '';
    });
    t.replace(/beginbfrange([\s\S]*?)endbfrange/g, (_, blk) => {
      blk.replace(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<([0-9a-fA-F]+)>|\[([^\]]*)\])/g, (__, a, b, c, d, arr) => {
        const lo = parseInt(a, 16), hi = parseInt(b, 16);
        if (d) { let base = parseInt(d, 16); for (let k = lo; k <= hi; k++) map[k] = String.fromCodePoint(base + k - lo); }
        else { const items = arr.match(/<([0-9a-fA-F]+)>/g) || []; items.forEach((it, j) => { map[lo + j] = uni(it.slice(1, -1)); }); }
        return '';
      });
      return '';
    });
    return (cmapCache[n] = { map, bytesPer });
  };
  function uni(h) { let s = ''; for (let i = 0; i + 3 < h.length + 1 && i < h.length; i += 4) s += String.fromCharCode(parseInt(h.substr(i, 4), 16)); return s; }
  const ref = (dict, key) => { const r = dict.match(new RegExp('/' + key + '\\s+(\\d+)\\s+0\\s+R')); return r ? +r[1] : null; };
  const dictOf = (txt, key) => { // inline dict after /Key << ... >>
    const i = txt.indexOf('/' + key); if (i < 0) return null;
    let j = txt.indexOf('<<', i); if (j < 0) return null;
    // if a ref comes first, follow it
    const between = txt.slice(i + key.length + 1, j);
    const r = between.match(/^\s*(\d+)\s+0\s+R/);
    if (r) return objs[+r[1]] ? objs[+r[1]].dict : null;
    let depth = 0, k = j;
    for (; k < txt.length; k++) { if (txt.startsWith('<<', k)) { depth++; k++; } else if (txt.startsWith('>>', k)) { depth--; k++; if (!depth) break; } }
    return txt.slice(j, k + 1);
  };
  // pages in order
  const pages = Object.keys(objs).map(Number).filter(n => /\/Type\s*\/Page\b(?!s)/.test(objs[n].dict)).sort((a, b) => a - b);
  // order by Kids if available
  const root = Object.values(objs).find(o => /\/Type\s*\/Pages\b/.test(o.dict) && !/\/Parent/.test(o.dict));
  let order = pages;
  if (root) {
    const flat = [];
    const walk = (d) => { const k = d.match(/\/Kids\s*\[([^\]]*)\]/); if (!k) return; (k[1].match(/(\d+)\s+0\s+R/g) || []).forEach(x => { const n = +x.split(/\s+/)[0]; const o = objs[n]; if (!o) return; if (/\/Type\s*\/Pages\b/.test(o.dict)) walk(o.dict); else flat.push(n); }); };
    walk(root.dict);
    if (flat.length) order = flat;
  }
  const lines = [];
  let pageOffset = 0;
  for (const pn of order) {
    const pd = objs[pn].dict;
    const res = dictOf(pd, 'Resources') || '';
    const fontDict = dictOf(res, 'Font') || '';
    const fonts = {};
    (fontDict.match(/\/([A-Za-z0-9_.+-]+)\s+(\d+)\s+0\s+R/g) || []).forEach(x => { const mm = x.match(/\/([A-Za-z0-9_.+-]+)\s+(\d+)/); const fo = objs[+mm[2]]; const tu = fo && ref(fo.dict, 'ToUnicode'); fonts[mm[1]] = tu; });
    const cRefs = [];
    const cm = pd.match(/\/Contents\s*(\[([^\]]*)\]|(\d+)\s+0\s+R)/);
    if (cm) { if (cm[3]) cRefs.push(+cm[3]); else (cm[2].match(/(\d+)\s+0\s+R/g) || []).forEach(x => cRefs.push(+x.split(/\s+/)[0])); }
    let content = '';
    for (const c of cRefs) content += (await getStream(c)) + '\n';
    // tokenize
    const toks = content.match(/<[0-9a-fA-F\s]*>|\((?:\\.|[^\\)])*\)|\[|\]|\/[^\s/\[\]()<>]+|-?\d*\.?\d+|[A-Za-z'"*]+/g) || [];
    let stack = [], arr = null, font = null, fsize = 10, ctm = [1, 0, 0, 1, 0, 0], tm = [1, 0, 0, 1, 0, 0], tlm = [1, 0, 0, 1, 0, 0];
    const gstack = [];
    const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
    const chunks = [];
    const emit = async (hexes) => {
      if (!font || !fonts[font]) return;
      const cmp = await cmap(fonts[font]);
      let s = '';
      for (const h of hexes) { const b = hex2(h.replace(/\s/g, '')); for (let i = 0; i + cmp.bytesPer <= b.length; i += cmp.bytesPer) { let code = 0; for (let k = 0; k < cmp.bytesPer; k++) code = code * 256 + b[i + k]; s += cmp.map[code] != null ? cmp.map[code] : ''; } }
      if (!s) return;
      const p = mul(tm, ctm);
      const sz = Math.abs(fsize * Math.hypot(p[0], p[1])) || 10;
      chunks.push({ x: p[4], y: pageOffset - p[5], s, sz });
    };
    for (const t of toks) {
      if (t === '[') { arr = []; continue; }
      if (t === ']') { stack.push(arr); arr = null; continue; }
      if (arr) { arr.push(t); continue; }
      if (/^[A-Za-z'"*]+$/.test(t)) {
        const op = t, a = stack; stack = [];
        if (op === 'q') gstack.push(ctm.slice());
        else if (op === 'Q') ctm = gstack.pop() || [1, 0, 0, 1, 0, 0];
        else if (op === 'cm') ctm = mul(a.slice(-6).map(Number), ctm);
        else if (op === 'BT') { tm = [1, 0, 0, 1, 0, 0]; tlm = tm.slice(); }
        else if (op === 'Tm') { tm = a.slice(-6).map(Number); tlm = tm.slice(); }
        else if (op === 'Td' || op === 'TD') { const [tx, ty] = a.slice(-2).map(Number); tlm = mul([1, 0, 0, 1, tx, ty], tlm); tm = tlm.slice(); }
        else if (op === 'Tf') { font = String(a[a.length - 2] || '').slice(1); fsize = +a[a.length - 1] || 10; }
        else if (op === 'Tj' || op === "'" || op === '"') { const h = a[a.length - 1]; if (h && h[0] === '<') await emit([h.slice(1, -1)]); }
        else if (op === 'TJ') { const ar = a[a.length - 1] || []; await emit(ar.filter(x => x[0] === '<').map(x => x.slice(1, -1))); }
        continue;
      }
      stack.push(t);
    }
    // group by y (Skia flips y: larger y = lower), page coordinates
    let maxY = -1e9;
    chunks.forEach(c => { if (c.y > maxY) maxY = c.y; });
    chunks.sort((a, b) => a.y - b.y || a.x - b.x);
    for (const c of chunks) {
      const L = lines.length && Math.abs(lines[lines.length - 1].y - c.y) < c.sz * 0.6 ? lines[lines.length - 1] : null;
      if (L) L.parts.push(c); else lines.push({ y: c.y, parts: [c] });
    }
    pageOffset = maxY + 2000;
  }
  const wid = (str) => { let w = 0; for (const ch of str) w += /[mwMW]/.test(ch) ? 0.86 : /[A-Z0-9]/.test(ch) ? 0.66 : /[iljI.,;:!|'ft]/.test(ch) ? 0.3 : ch === ' ' ? 0.26 : /[r]/.test(ch) ? 0.36 : 0.53; return w; };
  // merge glyphs into words and columns: returns array of lines, each an array of column strings
  return lines.map(l => {
    l.parts.sort((a, b) => a.x - b.x);
    const cols = []; let cur = '', end = -1e9;
    for (const c of l.parts) {
      const gap = c.x - end;
      if (cur && gap > c.sz * 2.2) { cols.push(cur); cur = ''; }
      else if (cur && gap > c.sz * 0.16) cur += ' ';
      cur += c.s;
      end = c.x + wid(c.s) * c.sz;
    }
    if (cur) cols.push(cur);
    return cols.map(x => x.replace(/\s+/g, ' ').trim());
  });
}

// ---------- New patient wizard and Ready for Assessment ----------
var NP = (function () {
  var $id = function (id) { return document.getElementById(id); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var tc = function (s) { return String(s || '').toLowerCase().replace(/(^|[\s'-])([a-z])/g, function (a, b, c) { return b + c.toUpperCase(); }); };
  var STAFF = { mikaila: '133', james: '167', jimmy: '167', connie: '218', mendy: '92' };
  var CT = function () {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    var g = function (t) { return (p.find(function (x) { return x.type === t; }) || {}).value; };
    return { date: g('year') + '-' + g('month') + '-' + g('day'), time: (g('hour') === '24' ? '00' : g('hour')) + ':' + g('minute') };
  };
  var isoDate = function (s) {
    s = String(s || '').trim();
    var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (m) { var y = +m[3]; if (y < 100) y += y > 30 ? 1900 : 2000; return y + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2); }
    var d = new Date(s.replace(/\s+\d{1,2}:\d{2}.*$/, ''));
    if (!isNaN(d)) return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    return '';
  };

  // ----- parse the Teams VOB -----
  function parseVob(raw) {
    var t = String(raw || '').replace(/\r/g, '').replace(/ /g, ' ');
    var line = function (re) { var m = t.match(re); return m ? m[1].replace(/\s+/g, ' ').trim() : ''; };
    var v = {};
    v.name = line(/^[ \t]*(?:CLIENT[ \t]+)?NAME[ \t]*:[ \t]*(.+)$/im);
    v.dob = line(/^[ \t]*DOB[ \t]*:?[ \t]*(\d{1,2}\/\d{1,2}\/\d{2,4})/im) || line(/DOB[ \t]*:?[ \t]*(\d{1,2}\/\d{1,2}\/\d{2,4})/i);
    v.phone = line(/^[ \t]*(?:PHONE|CELL|PHONE[ \t]*NUMBER)[ \t]*#?[ \t]*:[ \t]*(.+)$/im);
    v.address = line(/^[ \t]*ADDRESS[ \t]*:[ \t]*(.+)$/im);
    v.insurance = line(/^[ \t]*INSURANCE[ \t]+PROVIDER[ \t]*:[ \t]*(.+)$/im) || line(/^[ \t]*Primary[ \t]+Insurance[ \t]*:[ \t]*(.+)$/im) || line(/^[ \t]*INSURANCE[ \t]*:[ \t]*(.+)$/im);
    v.plan = line(/^[ \t]*PLAN[ \t]+NAME[ \t]*:[ \t]*(.+)$/im);
    v.planType = line(/^[ \t]*PLAN[ \t]+TYPE[ \t]*:[ \t]*(.+)$/im);
    v.medicaidId = line(/Medicaid[ \t]*(?:ID|#)[ \t]*#?[ \t]*:?[ \t]*(\d{10})\b/i);
    v.memberId = line(/MEMBER[ \t]*ID[ \t]*#?[ \t]*:?[ \t]*([A-Za-z0-9-]{5,})/i).replace(/-/g, '').toUpperCase();
    v.group = line(/^[ \t]*GROUP[ \t]*(?:#|NUMBER|NO\.?)[ \t]*:[ \t]*(.+)$/im);
    v.effective = line(/EFFECTIVE[ \t]+DATE[ \t]*:?[ \t]*(\d{1,2}\/\d{1,2}\/\d{4})/i);
    v.authReq = line(/AUTH(?:ORIZATION)?[ \t]+REQUIRED[ \t]*:?[ \t]*(Yes|No)/i);
    v.verified = line(/DATE[ \t]+VERIFIED[ \t]*:?[ \t]*(\d{1,2}\/\d{1,2}\/\d{4})/i);
    v.callRef = line(/CALL[ \t]+REF(?:ERENCE)?[ \t]*#?[ \t]*:?[ \t]*([A-Za-z0-9-]+)/i);
    v.rep = line(/INSURANCE[ \t]+REP[ \t]*:?[ \t]*(.+)/i);
    if (/^n\/?a$/i.test(v.phone)) v.phone = '';
    if (/^n\/?a$/i.test(v.group)) v.group = '';
    if (/^n\/?a$/i.test(v.address)) v.address = '';
    var am = v.address.match(/^(.*?)[ ,]+([A-Za-z .'-]+?)[ ,]+([A-Z]{2})[ ,]+(\d{5})(?:-\d{4})?$/);
    if (am) { v.street = tc(am[1].replace(/\s*,\s*$/, '')); v.city = tc(am[2]); v.state = am[3]; v.zip = am[4]; }
    else if (v.address) { v.street = v.address; }
    return v;
  }

  // ----- parse the prescreen (PDF lines or pasted text) -----
  function parsePrescreen(lines) {
    // lines: array of column arrays
    var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
    var get = function (label) {
      var k = norm(label);
      for (var i = 0; i < lines.length; i++) { var L = lines[i]; if (L.length > 1 && norm(L[0]).indexOf(k) === 0) return L.slice(1).join(' ').replace(/\s+/g, ' ').trim(); }
      return '';
    };
    var p = {};
    p.name = get('Client name'); p.dob = get('Date of birth'); p.insurance = get('Insurance');
    p.referral = get('Referral source'); p.screenedBy = get('Screened by'); p.housing = get('Housing'); p.bed = get('Confirm bed availability');
    p.program = get('Program wanted'); p.allergiesYN = get('Any allergies'); p.allergies = get('Which allergies') || get('Allergies');
    p.substances = get('Used in the last'); p.lastUse = get('Date of last use'); p.symptoms = get('Symptoms affecting daily life');
    p.pregnant = get('Pregnant or possibly'); p.phone = get('Client phone') || get('Phone');
    var g = (p.housing + ' ' + p.bed).toLowerCase();
    p.gender = /\bfemale\b/.test(g) ? 'F' : /\bmale\b/.test(g) ? 'M' : '';
    return p;
  }
  function textToLines(txt) {
    return String(txt || '').replace(/\r/g, '').split('\n').map(function (l) {
      var parts = l.split(/\t| {2,}| \| /).map(function (x) { return x.trim(); }).filter(Boolean);
      return parts;
    }).filter(function (x) { return x.length; });
  }

  // ----- contract map (Mendy's table, tenant findings 23 Nov 2026) -----
  function pickContract(v, demo) {
    var t = (v.insurance + ' ' + v.plan + ' ' + v.planType).toLowerCase();
    var res = { id: '', name: '', program: '', flags: [] };
    if (/medicare|empower|summit|\buhc\b|united|optum|\bumr\b|aetna|cigna|anthem/.test(t)) { res.stop = 'This plan (' + v.insurance + ') isn\'t in the contract table yet. Ask Mendy which contract to use.'; return res; }
    if (/caresource/.test(t)) { res.id = '70'; res.name = 'Caresource Arkansas'; res.program = 'PHP'; }
    else if (/total\s*care|\batc\b/.test(t)) { res.id = '60'; res.name = 'Arkansas Total Care'; res.program = 'PHP'; }
    else if (/ambetter|celtic|qualchoice/.test(t)) { res.id = '27'; res.name = 'Ambetter of Arkansas'; res.program = 'PHP'; }
    else if (/health\s*advantage|arkansas\s*blue|blue\s*cross.*arkansas|arkansas.*blue\s*cross|bcbs\s*(of\s*)?(ar|arkansas)\b|arhome.*(bcbs|blue)/.test(t)) { res.id = '3'; res.name = 'BCBS Arkansas'; res.program = 'PHP'; }
    else if (/medicaid|fee.for.service|\barkids\b/.test(t)) { res.id = '43'; res.name = 'Medicaid Arkansas'; res.program = 'IOP'; res.flags.push('The VOB says Medicaid only. A PASSE or ARHOME carrier would show in MMIS, not the VOB. If one shows up, the payer and program change (PHP).'); }
    else { res.stop = 'The VOB insurance (' + (v.insurance || 'blank') + ') doesn\'t match the contract table. Ask Mendy which contract to use.'; return res; }
    return res;
  }
  var PROGRAMS = { IOP: '2', PHP: '7' };

  // ----- UI -----
  var state = null;
  function box(html) {
    var b = $id('lsnp');
    if (!b) {
      b = document.createElement('div'); b.id = 'lsnp';
      b.style.cssText = 'position:fixed;top:40px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;border:3px solid #0f766e;border-radius:12px;padding:16px;width:min(720px,96vw);max-height:88vh;overflow:auto;font:15px system-ui,"Segoe UI",sans-serif;color:#111;box-shadow:0 8px 30px rgba(0,0,0,.3)';
      document.body.appendChild(b);
    }
    b.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">New patient</b><button type="button" id="lsnpx" style="font-size:22px;border:0;background:none;cursor:pointer" title="Close">&times;</button></div>' + html;
    $id('lsnpx').onclick = function () { if (state && state.running) { alert('Still working. Please wait until it finishes.'); return; } b.remove(); };
    return b;
  }
  var btnCss = 'padding:9px 16px;border-radius:8px;border:0;background:#0f766e;color:#fff;font-weight:600;cursor:pointer;font-size:15px';

  function openWizard() {
    state = { vob: null, pre: null, running: false };
    box('<p style="margin:8px 0">1. In Teams, open the VOB reply in <b>Crosshope VOB-Insurance-Billing</b>, select the whole message, copy it, and paste it here.</p>' +
      '<textarea id="lsnpv" rows="5" style="width:100%;box-sizing:border-box;border:2px solid #99f6e4;border-radius:8px;padding:8px" placeholder="Paste the VOB here (Ctrl+V)"></textarea>' +
      '<p style="margin:12px 0 6px">2. Drop the prescreen PDF here (from the Outlook email or OneDrive).</p>' +
      '<div id="lsnpd" style="border:2px dashed #0f766e;border-radius:8px;padding:18px;text-align:center;color:#0f766e;cursor:pointer">Drop the prescreen PDF here, or click to pick it</div>' +
      '<input type="file" id="lsnpf" accept="application/pdf" style="display:none">' +
      '<div id="lsnpm" style="margin:10px 0;color:#555;font-size:14px">The VOB is used for name, date of birth, address and payer. The prescreen is used for everything else.</div>' +
      '<button type="button" id="lsnpgo" style="' + btnCss + '">Check and review</button>');
    var drop = $id('lsnpd'), file = $id('lsnpf');
    drop.onclick = function () { file.click(); };
    drop.ondragover = function (e) { e.preventDefault(); drop.style.background = '#f0fdfa'; };
    drop.ondragleave = function () { drop.style.background = ''; };
    drop.ondrop = function (e) { e.preventDefault(); drop.style.background = ''; if (e.dataTransfer.files[0]) readPdf(e.dataTransfer.files[0]); };
    file.onchange = function () { if (file.files[0]) readPdf(file.files[0]); };
    $id('lsnpgo').onclick = review;
  }
  async function readPdf(f) {
    var drop = $id('lsnpd');
    drop.textContent = 'Reading ' + f.name + '...';
    try {
      var buf = new Uint8Array(await f.arrayBuffer());
      var inflate = async function (u) { var ds = new DecompressionStream('deflate'); var out = new Response(new Blob([u]).stream().pipeThrough(ds)); return new Uint8Array(await out.arrayBuffer()); };
      var lines = await pdfText(buf, inflate);
      state.pre = parsePrescreen(lines);
      if (!state.pre.name && !state.pre.screenedBy) throw new Error('not a prescreen');
      drop.textContent = 'Prescreen read: ' + (state.pre.name || '(no name)') + ', screened by ' + (state.pre.screenedBy || '?') + '.';
      drop.style.borderStyle = 'solid';
    } catch (e) {
      state.pre = null;
      drop.innerHTML = 'Couldn\'t read that file as a prescreen. Open the PDF in Chrome, press Ctrl+A then Ctrl+C, and paste it here instead:<textarea id="lsnpt" rows="3" style="width:100%;margin-top:8px"></textarea>';
      $id('lsnpt').oninput = function () { state.pre = parsePrescreen(textToLines($id('lsnpt').value)); };
    }
  }

  async function review() {
    var v = parseVob($id('lsnpv').value);
    var m = $id('lsnpm');
    if (!v.name || !v.dob) { m.innerHTML = '<span style="color:#b91c1c">The VOB paste needs at least NAME and DOB lines. Copy the whole VOB reply from Teams.</span>'; return; }
    var pre = state.pre || {};
    var nm = v.name.split(/\s+/);
    var first = tc(nm[0]), last = tc(nm[nm.length - 1]);
    var demo = /^demo$/i.test(first);
    var c = pickContract(v, demo);
    var warn = [];
    if (!state.pre) warn.push('No prescreen was read. Gender, allergies and referral source must be filled in below.');
    if (pre.name && pre.name.toLowerCase().replace(/[^a-z]/g, '').indexOf(last.toLowerCase().replace(/[^a-z]/g, '')) < 0) warn.push('The prescreen name (' + pre.name + ') doesn\'t match the VOB. The VOB spelling is used.');
    if (pre.dob && isoDate(pre.dob) && isoDate(pre.dob) !== isoDate(v.dob)) warn.push('The prescreen date of birth doesn\'t match the VOB. The VOB date is used.');
    if (/yes/i.test(v.authReq)) warn.push('The VOB says authorization is required. Get it before services.');
    c.flags.forEach(function (f) { warn.push(f); });
    // duplicate check (census and open inquiries, by name)
    m.textContent = 'Checking for an existing record...';
    var dups = [];
    try {
      var t = document.querySelector('meta[name="csrf-token"]').content;
      var post = async function (u, o) { var b = new URLSearchParams(Object.assign({ _token: t }, o)); var r = await fetch(u, { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-TOKEN': t, 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' }, body: b }); return r.json(); };
      var strip = function (s) { return String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
      var cen = await post('/home/census', { draw: 1, start: 0, length: 2000, 'programfilter[]': 0 });
      var inq = await post('/home/inquirys', { draw: 1, start: 0, length: 1000 });
      var L = last.toLowerCase(), F = first.toLowerCase();
      (cen.data || []).forEach(function (r) { var s = strip(r.lnamefname || r.name).toLowerCase(); if (s.indexOf(L) > -1 && s.indexOf(F.slice(0, 3)) > -1) dups.push('On the census: ' + strip(r.lnamefname || r.name) + ' (MRN ' + strip(r.mrn) + ', ' + strip(r.pgmname) + ')'); });
      (inq.data || []).forEach(function (r) { var s = strip(r.fnamelname || r.name).toLowerCase(); if (s.indexOf(L) > -1 && s.indexOf(F.slice(0, 3)) > -1) dups.push('Open inquiry: ' + strip(r.fnamelname || r.name) + ' (inquiry ' + r.id + ')'); });
    } catch (e) { warn.push('Couldn\'t check the census for a duplicate. LightningStep will still check on save.'); }
    var now = CT();
    var gender = pre.gender || '';
    var allergies = /^\s*no\b/i.test(pre.allergiesYN || '') ? 'NKDA' : (pre.allergies || '');
    var suggestSud = !!(pre.substances && !/^\s*none|^\s*no\b/i.test(pre.substances));
    state.data = { first: first, last: last, demo: demo, v: v, pre: pre, contract: c, suggestSud: suggestSud };
    var row = function (label, html) { return '<tr><td style="padding:4px 8px 4px 0;color:#555;white-space:nowrap;vertical-align:top">' + label + '</td><td style="padding:4px 0">' + html + '</td></tr>'; };
    var inp = function (id, val, w) { return '<input id="' + id + '" value="' + esc(val) + '" style="width:' + (w || '100%') + ';box-sizing:border-box;padding:5px;border:1px solid #bbb;border-radius:6px">'; };
    var dupHtml = dups.length ? '<div style="background:#fef2f2;border:2px solid #b91c1c;border-radius:8px;padding:10px;margin:8px 0"><b>This person may already be in LightningStep:</b><br>' + dups.map(esc).join('<br>') + '<br><label><input type="checkbox" id="lsnpdupok"> I checked. This is a different person.</label></div>' : '';
    var stopHtml = c.stop ? '<div style="background:#fef2f2;border:2px solid #b91c1c;border-radius:8px;padding:10px;margin:8px 0"><b>Stopped:</b> ' + esc(c.stop) + '</div>' : '';
    box(dupHtml + stopHtml +
      (warn.length ? '<div style="background:#fffbeb;border:1px solid #d97706;border-radius:8px;padding:8px 10px;margin:8px 0;font-size:14px">' + warn.map(function (w) { return '&bull; ' + esc(w); }).join('<br>') + '</div>' : '') +
      '<p style="margin:6px 0;font-size:14px;color:#555">Check everything. Fix anything here. Nothing is saved until you click <b>Save to LightningStep</b>.</p>' +
      '<table style="width:100%;border-collapse:collapse;font-size:14px">' +
      row('First name', inp('np_first', first)) + row('Last name', inp('np_last', last)) +
      row('Date of birth', '<input id="np_dob" type="date" value="' + esc(isoDate(v.dob)) + '" style="padding:5px">') +
      row('Gender', '<select id="np_gender" style="padding:5px"><option value="">Pick one</option><option value="F"' + (gender === 'F' ? ' selected' : '') + '>Female</option><option value="M"' + (gender === 'M' ? ' selected' : '') + '>Male</option></select>' + (gender ? ' <span style="color:#555">(from the prescreen housing answer)</span>' : '')) +
      row('Phone', inp('np_phone', (v.phone || pre.phone || '').replace(/[^\d]/g, ''), '160px')) +
      row('Street', inp('np_street', v.street || '')) +
      row('City, state, ZIP', inp('np_city', v.city || '', '45%') + ' ' + inp('np_state', v.state || 'AR', '60px') + ' ' + inp('np_zip', v.zip || '', '90px')) +
      row('Payer', c.stop ? '<b style="color:#b91c1c">Not set</b>' : '<b>' + esc(c.name) + '</b> (contract ' + c.id + ') <span style="color:#555">from the VOB: ' + esc(v.insurance) + (v.plan ? ', ' + esc(v.plan) : '') + '</span>') +
      row(c.id === '43' ? 'Medicaid ID' : 'Member ID', inp('np_member', c.id === '43' ? (v.medicaidId || v.memberId) : (v.memberId || v.medicaidId), '220px')) +
      row('Group number', inp('np_group', v.group || '', '220px')) +
      row('Effective date', '<input id="np_eff" type="date" value="' + esc(isoDate(v.effective)) + '" style="padding:5px">') +
      row('Auth required', '<select id="np_auth" style="padding:5px"><option' + (/yes/i.test(v.authReq) ? ' selected' : '') + '>Yes</option><option' + (/yes/i.test(v.authReq) ? '' : ' selected') + '>No</option></select>') +
      row('Program', '<select id="np_prog" style="padding:5px"><option value="IOP"' + (c.program === 'IOP' ? ' selected' : '') + '>IOP</option><option value="PHP"' + (c.program === 'PHP' ? ' selected' : '') + '>PHP</option></select> <span style="color:#555">' + (c.program ? 'CrossHope rule: ' + (c.id === '43' ? 'Arkansas Medicaid goes to IOP' : 'this payer goes to PHP') : '') + (pre.program ? '. Prescreen asked for: ' + esc(pre.program) : '') + '</span>' + (demo ? ' <b style="color:#0f766e">(test patient: no-charge test programs)</b>' : '')) +
      row('Admission', '<input id="np_adate" type="date" value="' + now.date + '" style="padding:5px"> <input id="np_atime" type="time" value="' + now.time + '" style="padding:5px"> <span style="color:#555">Can\'t be changed after saving.</span>') +
      row('Allergies', inp('np_allergy', allergies) + '<div style="color:#555;font-size:12px">NKDA, or a list separated by commas. Each one is saved as a medication allergy with reaction "Unknown": fix the type and reaction on the chart if you know them.</div>') +
      row('Referral source', inp('np_ref', pre.referral || '')) +
      row('Screened by', inp('np_screen', pre.screenedBy || '')) +
      row('Emergency contact', inp('np_ecname', '', '45%') + ' ' + inp('np_ecrel', '', '25%') + ' ' + inp('np_ecphone', '', '25%') + '<div style="color:#555;font-size:12px">Optional: name, relationship, phone.</div>') +
      '</table>' +
      '<div id="lsnpm" style="margin:10px 0;font-size:14px"></div>' +
      '<button type="button" id="lsnpback" style="padding:9px 14px;border-radius:8px;border:1px solid #999;background:#fff;cursor:pointer">Back</button> ' +
      (c.stop ? '' : '<button type="button" id="lsnprun" style="' + btnCss + '">Save to LightningStep</button>'));
    $id('lsnpback').onclick = openWizard;
    if ($id('lsnprun')) $id('lsnprun').onclick = function () {
      if (dups.length && !($id('lsnpdupok') && $id('lsnpdupok').checked)) { $id('lsnpm').innerHTML = '<span style="color:#b91c1c">Tick the box in the red section first, or close this and open the existing record.</span>'; return; }
      run();
    };
  }

  // ----- the run -----
  function frame(url) {
    return new Promise(function (res, rej) {
      var f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;left:-4000px;top:0;width:1280px;height:1000px;border:0';
      var t = setTimeout(function () { rej(new Error('LightningStep didn\'t load ' + url)); }, 60000);
      f.onload = function () { clearTimeout(t); res(f); };
      f.src = url; document.body.appendChild(f);
    });
  }
  function waitUrl(f, re, ms) {
    return new Promise(function (res, rej) {
      var end = Date.now() + (ms || 60000);
      (function poll() {
        var u = ''; try { u = f.contentWindow.location.pathname + f.contentWindow.location.search; } catch (e) {}
        var mm = u.match(re); if (mm) { setTimeout(function () { res(mm); }, 800); return; }
        if (Date.now() > end) { rej(new Error('Save didn\'t finish (page: ' + u + ')')); return; }
        setTimeout(poll, 400);
      })();
    });
  }
  async function idle(w, ms) { var end = Date.now() + (ms || 15000); await sleep(300); while (Date.now() < end && w.jQuery && w.jQuery.active > 0) await sleep(250); await sleep(300); }
  function setv(w, sel, val, root) {
    var $ = w.jQuery; var el = root ? $(root).find(sel) : $(sel);
    if (!el.length) throw new Error('missing field ' + sel);
    el.val(val).trigger('input').trigger('change').trigger('blur');
    return el.val();
  }
  function popupNo(w) {
    var d = w.document; var p = d.querySelector('.swal2-popup');
    if (p && getComputedStyle(p).display !== 'none') { var b = p.querySelector('.swal2-cancel') || p.querySelector('.swal2-deny'); if (b && getComputedStyle(b).display !== 'none') { b.click(); return true; } }
    return false;
  }

  async function run() {
    var D = state.data, g = function (id) { return ($id(id).value || '').trim(); };
    var f = {
      first: tc(g('np_first')), last: tc(g('np_last')), dob: g('np_dob'), gender: g('np_gender'), phone: g('np_phone').replace(/\D/g, ''),
      street: g('np_street'), city: g('np_city'), state: g('np_state').toUpperCase(), zip: g('np_zip'),
      member: g('np_member').replace(/[\s-]/g, '').toUpperCase(), group: g('np_group'), eff: g('np_eff'), auth: g('np_auth'), prog: g('np_prog'),
      adate: g('np_adate'), atime: g('np_atime'), allergy: g('np_allergy'), ref: g('np_ref'), screen: g('np_screen'),
      ecname: g('np_ecname'), ecrel: g('np_ecrel'), ecphone: g('np_ecphone').replace(/\D/g, '')
    };
    var miss = [];
    ['first', 'last', 'dob', 'gender', 'member', 'eff', 'adate', 'atime'].forEach(function (k) { if (!f[k]) miss.push(k); });
    if (miss.length) { $id('lsnpm').innerHTML = '<span style="color:#b91c1c">Fill in: ' + miss.join(', ') + '</span>'; return; }
    var demo = /^demo$/i.test(f.first);
    var sub = PROGRAMS[f.prog];
    var daysBack = (new Date(CT().date) - new Date(f.adate)) / 864e5;
    if (daysBack < 0 || daysBack > 14) { $id('lsnpm').innerHTML = '<span style="color:#b91c1c">The admission date must be today or within the last 14 days.</span>'; return; }
    state.running = true;
    var steps = ['Inquiry with name, date of birth, gender, phone and address', 'Payer (' + D.contract.name + ')', 'Admission to ' + f.prog, 'Allergies'];
    if (f.ecname) steps.push('Emergency contact');
    steps.push('Read back');
    var made = {};
    box('<p style="margin:6px 0">Saving. Don\'t close this box or leave the page.</p><ol id="lsnps" style="margin:8px 0 8px 18px;padding:0;line-height:1.8">' + steps.map(function (s, i) { return '<li id="lsnps' + i + '">' + esc(s) + ' <span></span></li>'; }).join('') + '</ol><div id="lsnpm" style="margin:10px 0"></div>');
    var mark = function (i, ok, note) { var li = $id('lsnps' + i); if (!li) return; li.style.color = ok === true ? '#166534' : ok === false ? '#b91c1c' : '#111'; li.querySelector('span').textContent = ok === true ? '✓ ' + (note || '') : ok === false ? '✗ ' + (note || '') : '… ' + (note || ''); };
    var note = 'Entered with LS Forms from the Teams VOB' + (D.v.verified ? ' (verified ' + D.v.verified + ')' : '') + ' and the prescreen' + (f.screen ? ' by ' + f.screen : '') + '. Referral: ' + (f.ref || 'not given') + '.' + (D.contract.flags.length ? ' ' + D.contract.flags.join(' ') : '');
    var i = 0, fr;
    try {
      // 1. inquiry
      mark(i, null, 'working');
      fr = await frame('/ice/create');
      var w = fr.contentWindow; await idle(w);
      var sc = (f.screen || 'CrossHope Staff').split(/\s+/);
      setv(w, '#callerfname', tc(sc[0])); setv(w, '#callerlname', tc(sc.slice(1).join(' ') || 'Staff'));
      setv(w, '#reltoclient', 'Other'); await sleep(300); setv(w, '#reltoclientother', 'CrossHope staff (prescreen)');
      setv(w, '#staffreferral_id', STAFF[(sc[0] || '').toLowerCase()] || '0');
      setv(w, '#fname', f.first); setv(w, '#lname', f.last); setv(w, '#dob', f.dob);
      setv(w, '#gender_id', f.gender === 'F' ? '93' : '92'); setv(w, '#legal_sex', f.gender);
      if (f.phone) { w.jQuery('#cphone').val(f.phone).trigger('input').trigger('change').trigger('blur'); setv(w, '#compref', 'Cell Phone'); }
      if (f.street) { setv(w, '#address', f.street); setv(w, '#city', f.city); setv(w, '#usstate', f.state || 'AR'); setv(w, '#zip', f.zip); }
      setv(w, '#location_id', '21'); await sleep(1200);
      for (var k = 0; k < 30 && !w.document.querySelector('#potentialpgm_id option[value="' + sub + '"]'); k++) await sleep(300);
      setv(w, '#potentialpgm_id', sub); setv(w, '#projdtadmission', f.adate); setv(w, '#additionalnote', note);
      await sleep(2000); await idle(w);
      var fd = new FormData(w.document.querySelector('#frmice'));
      var want = { fname: f.first, lname: f.last, dob: f.dob, legal_sex: f.gender, location_id: '21', potentialpgm_id: sub };
      var bad = Object.keys(want).filter(function (k2) { return (fd.get(k2) || '').trim() !== want[k2]; });
      if (fd.get('fundingsrc')) bad.push('funding source set');
      if (bad.length) throw new Error('Inquiry form check failed: ' + bad.join(', '));
      var dupRows = [].filter.call(w.document.querySelectorAll('#tbldups tbody tr'), function (tr) { return tr.cells.length > 1 && !/no data|no matching/i.test(tr.textContent); }).length;
      if (dupRows && !($id('lsnpdupok') || {}).checked) throw new Error('LightningStep found a possible duplicate. Nothing was saved.');
      if (w.document.getElementById('btnsave').disabled) throw new Error('LightningStep blocked the save (possible duplicate). Nothing was saved.');
      w.document.getElementById('btnsave').click();
      for (var k3 = 0; k3 < 20; k3++) { await sleep(500); if (popupNo(w)) break; if (!w.document.getElementById('btnsave')) break; }
      var mInq = await waitUrl(fr, /\/inquiry\/show\/(\d+)/);
      made.inquiry = mInq[1];
      var html = w.document.documentElement.innerHTML;
      var pc = html.match(/\/payor\/create\/(\d+)\/(\d+)/);
      made.episode = pc ? pc[2] : '';
      fr.remove(); mark(i, true, 'inquiry ' + made.inquiry); i++;
      if (!made.episode) throw new Error('Couldn\'t find the new episode for the payer.');

      // 2. payer
      mark(i, null, 'working');
      fr = await frame('/payor/create/' + made.inquiry + '/' + made.episode);
      w = fr.contentWindow; await idle(w);
      var $ = w.jQuery;
      var frm = [].find.call(w.document.forms, function (x) { return /\/payor$/.test(x.getAttribute('action') || ''); });
      if (!frm) throw new Error('No payer form');
      $('#collapseOne,#collapseThree,#bvf').collapse('show');
      setv(w, '#insreltoclient', 'Self', frm); for (var k4 = 0; k4 < 25 && !$('#insfname').val(); k4++) await sleep(300);
      setv(w, '#fundingsrc', 'Insurance', frm); await sleep(900);
      setv(w, '#mccontract_id', D.contract.id, frm); for (var k5 = 0; k5 < 30 && !($('#payorname').val() && $.active === 0); k5++) await sleep(300); await sleep(600);
      setv(w, '#planpriority', '1', frm); await sleep(500);
      var sw = w.document.querySelector('.swal2-popup'); if (sw && getComputedStyle(sw).display !== 'none') { var cf = sw.querySelector('.swal2-confirm'); if (cf) cf.click(); }
      setv(w, '#policyhomestate', 'AR', frm);
      $('#memberidnumber').val(f.member).trigger('input').trigger('change').trigger('blur');
      setv(w, '#dateeffective', f.eff, frm);
      if (f.group && frm.querySelector('#groupnumber')) $(frm).find('#groupnumber').val(f.group).trigger('change');
      var o = function (n, val) { var el = frm.querySelector('#' + n); if (el) $(el).val(val).trigger('change'); };
      o('contractyn', 'Yes'); o('eligibleyn', 'Yes'); o('preauthyn', f.auth); o('groupnumreq', f.group ? 'Yes' : 'No'); o('labyn', 'Yes'); o('otherpayoryn', 'No');
      $(frm.querySelector('select#vstatus')).val('Verified').trigger('change');
      var iv = frm.querySelector('[name=isverified][type=checkbox]'); if (iv && !iv.checked) iv.click();
      setv(w, '#verifyresult', 'Teams VOB' + (D.v.verified ? ' verified ' + D.v.verified : '') + (D.v.rep ? ' by ' + D.v.rep : '') + (D.v.callRef ? ', call ref ' + D.v.callRef : '') + '. Entered with LS Forms.', frm);
      var sober = frm.querySelector('[name=issoberliving]'); if (sober && sober.checked) sober.click();
      await sleep(600);
      var pfd = new FormData(frm), pg = function (k6) { return (pfd.get(k6) || '').trim(); };
      var pbad = [];
      if (pg('mccontract_id') !== D.contract.id) pbad.push('contract'); if (pg('planpriority') !== '1') pbad.push('priority');
      if (pg('memberidnumber') !== f.member) pbad.push('member id'); if (pg('insreltoclient') !== 'Self') pbad.push('relationship');
      if (!pg('insdob')) pbad.push('insured date of birth'); if (pfd.has('issoberliving')) pbad.push('sober living');
      if (pbad.length) throw new Error('Payer form check failed: ' + pbad.join(', '));
      var payList = async function () { var ph = await (await fetch('/inquiry/show/' + made.inquiry + '?section=payors', { credentials: 'same-origin' })).text(); return (ph.match(/\/payor\/(\d+)\/edit/g) || []).map(function (x) { return x.match(/\d+/)[0]; }); };
      var p0 = await payList();
      frm.querySelector('.SavePayor').click();
      var newPayer = null;
      for (var k7 = 0; k7 < 60 && !newPayer; k7++) { await sleep(700); popupNo(w); var p1 = await payList(); newPayer = p1.filter(function (x) { return p0.indexOf(x) < 0; })[0] || null; }
      if (!newPayer) throw new Error('The payer didn\'t save. Check the Payers tab before trying again.');
      made.payer = newPayer;
      fr.remove(); mark(i, true, 'payer ' + newPayer); i++;

      // 3. admission
      mark(i, null, 'working');
      fr = await frame('/admission/create/' + made.inquiry);
      w = fr.contentWindow; await idle(w);
      var af = [].find.call(w.document.forms, function (x) { return /\/admission\/store$/.test(x.getAttribute('action') || ''); });
      if (!af) { var bodyTxt = w.document.body.innerText.slice(0, 200); throw new Error('Admission page didn\'t open: ' + bodyTxt); }
      var subSel = af.querySelector('[name=subprogram_id]');
      if (!subSel || subSel.value !== sub) throw new Error('The admission page shows a different program (' + (subSel ? subSel.value : 'none') + '). Nothing was admitted.');
      if (demo) throw new Error('Test patient: stopped before the admission. Test patients are admitted through the connector to the no-charge test program.');
      var dEl = af.querySelector('[name=dateadmission]'), tEl = af.querySelector('[name=timeadmission]');
      if (dEl) w.jQuery(dEl).val(f.adate).trigger('change');
      if (tEl) w.jQuery(tEl).val(f.atime).trigger('change');
      await idle(w);
      var afd = new FormData(af);
      var pgmVal = afd.get('subprogram_id') || afd.get('potentialpgm_id') || afd.get('program_id');
      made.admitProgram = pgmVal;
      var saveBtn = [].find.call(af.querySelectorAll('button,input[type=submit]'), function (b) { return /save/i.test(b.textContent || b.value); });
      if (!saveBtn) throw new Error('No Save button on the admission page');
      saveBtn.click();
      for (var k8 = 0; k8 < 40; k8++) {
        await sleep(500);
        var u8 = ''; try { u8 = w.location.pathname; } catch (e) {}
        if (/\/client\/index\//.test(u8)) break;
        var ap = [].find.call(w.document.querySelectorAll('button,a'), function (b) { return /approve change/i.test(b.textContent) && b.offsetParent; });
        if (ap) ap.click();
        var err = w.document.querySelector('.alert-danger:not(.hidden), .help-block.with-errors li');
        if (err && err.offsetParent && /required/i.test(err.textContent)) throw new Error('Admission refused: ' + err.textContent.trim().slice(0, 160));
      }
      var mCl = await waitUrl(fr, /\/client\/index\/(\d+)/);
      made.client = mCl[1];
      fr.remove(); mark(i, true, 'chart ' + made.client); i++;

      // 4. allergies
      mark(i, null, 'working');
      fr = await frame('/client/index/' + made.client + '?section=medicalassess');
      w = fr.contentWindow; await idle(w); $ = w.jQuery;
      var rows = function () { return [].filter.call(w.document.querySelectorAll('#taballergies table tbody tr'), function (tr) { return !/No allergies to display/i.test(tr.textContent); }).map(function (tr) { return tr.textContent.replace(/\s+/g, ' ').trim(); }); };
      var items = /^(nkda|none|no)$/i.test(f.allergy) || !f.allergy ? ['NKDA'] : f.allergy.split(/\s*[,;]\s*/).filter(Boolean);
      for (var a = 0; a < items.length; a++) {
        w.document.querySelector('#btnaddallergy').click();
        var shown = function () { var mo = w.document.querySelector('#mdl_allergy_add'); return mo && $(mo).is(':visible') && /\b(in|show)\b/.test(mo.className) && w.getComputedStyle(mo).opacity === '1'; };
        for (var k9 = 0; k9 < 40 && !shown(); k9++) await sleep(250); await sleep(800);
        var n0 = rows().length;
        if (items[a] === 'NKDA') { $('#mdl_allergy_add_allergytype').val('NKDA').trigger('change'); }
        else {
          $('#mdl_allergy_add_allergytype').val('Medication').trigger('change'); await sleep(300);
          $('#mdl_allergy_add_substance').val(items[a]).trigger('input').trigger('change');
          $('#mdl_allergy_add_reaction').val('Unknown (from prescreen)').trigger('input').trigger('change');
          $('#mdl_allergy_add_howaddress').val('Ask the patient at intake').trigger('input').trigger('change');
        }
        await sleep(300);
        w.document.querySelector('#btn_mdl_allergy_add_save').click();
        for (var k10 = 0; k10 < 50 && rows().length <= n0; k10++) await sleep(300);
        if (rows().length <= n0) throw new Error('Allergy "' + items[a] + '" didn\'t save. Add it on the chart.');
      }
      fr.remove(); mark(i, true, items.join(', ')); i++;

      // 5. emergency contact (optional)
      if (f.ecname) {
        mark(i, null, 'working');
        fr = await frame('/contact/create/' + made.inquiry);
        w = fr.contentWindow; await idle(w); $ = w.jQuery;
        var cf2 = [].find.call(w.document.forms, function (x) { return /\/contact$/.test(x.getAttribute('action') || ''); });
        if (!cf2) throw new Error('No contact form');
        var en = f.ecname.split(/\s+/);
        var sv = function (n, val) { var el = cf2.querySelector('[name="' + n + '"]'); if (el) $(el).val(val).trigger('input').trigger('change'); return !!el; };
        sv('fname', tc(en[0])); sv('lname', tc(en.slice(1).join(' ')));
        sv('hphone', f.ecphone); sv('cphone', f.ecphone); sv('usstate', 'AR');
        sv('reltoclient', tc(f.ecrel || 'Emergency contact'));
        var ec = cf2.querySelector('[name=isemergencycontact]'); if (ec && !ec.checked) ec.click();
        var csb = [].find.call(cf2.querySelectorAll('button,input[type=submit]'), function (b) { return /save/i.test(b.textContent || b.value); });
        csb.click();
        await waitUrl(fr, /\/client\/index\/\d+|\/inquiry\/show\/\d+/);
        fr.remove(); mark(i, true); i++;
      }

      // 6. read back
      mark(i, null, 'working');
      var ch = await (await fetch('/client/index/' + made.client, { credentials: 'same-origin' })).text();
      var okName = ch.indexOf(f.last) > -1;
      mark(i, okName, okName ? 'chart opens' : 'check the chart');
      state.running = false;
      sessionStorage.setItem('lsnp-last', JSON.stringify(made));
      var sudFirst = D.suggestSud;
      $id('lsnpm').innerHTML = '<div style="background:#f0fdf4;border:2px solid #166534;border-radius:8px;padding:12px"><b>Done. ' + esc(f.first + ' ' + f.last) + ' is admitted to ' + f.prog + '.</b><br>Next: the primary diagnosis, then the Biopsych.' +
        '<div style="margin-top:10px"><b>Ready for Assessment:</b> ' +
        '<button type="button" id="lsnpmh" style="' + btnCss + ';background:' + (sudFirst ? '#64748b' : '#0f766e') + '">MH Biopsych</button> ' +
        '<button type="button" id="lsnpsud" style="' + btnCss + ';background:' + (sudFirst ? '#0f766e' : '#64748b') + '">SUD Biopsych</button>' +
        '<div style="font-size:13px;color:#555;margin-top:6px">' + (sudFirst ? 'The prescreen lists recent substance use, so SUD is suggested.' : 'No recent substance use on the prescreen, so MH is suggested.') + ' Opening one starts its draft.</div></div>' +
        '<div style="margin-top:8px"><a href="/client/index/' + made.client + '">Open the chart</a></div></div>';
      $id('lsnpmh').onclick = function () { openForm(made.client, 'Mental Health Biopsychosocial'); };
      $id('lsnpsud').onclick = function () { openForm(made.client, 'Biopsychosocial Assessment AR'); };
    } catch (e) {
      state.running = false;
      try { if (fr) fr.remove(); } catch (x) {}
      mark(i, false, e.message);
      var list = Object.keys(made).map(function (k11) { return k11 + ' ' + made[k11]; }).join(', ');
      $id('lsnpm').innerHTML = '<div style="background:#fef2f2;border:2px solid #b91c1c;border-radius:8px;padding:12px"><b>Stopped.</b> ' + esc(e.message) + '<br>' + (list ? 'Already saved: ' + esc(list) + '. <b>Don\'t run New patient again for this person.</b> Finish the rest on the chart or ask Mendy.' : 'Nothing was saved.') + '</div>';
    }
  }

  async function openForm(client, title) {
    var h = await (await fetch('/client/index/' + client, { credentials: 'same-origin' })).text();
    var d = new DOMParser().parseFromString(h, 'text/html');
    var el = [].filter.call(d.querySelectorAll('[data-url]'), function (e) { return e.textContent.replace(/\s+/g, ' ').trim() === title; })[0];
    if (!el) { alert('Couldn\'t find ' + title + ' on this chart.'); return; }
    location.href = el.getAttribute('data-url');
  }

  // Ready for Assessment on a chart or inquiry page
  async function readyCheck() {
    var path = location.pathname, client = (path.match(/\/client\/index\/(\d+)/) || [])[1];
    if (!client) {
      var inq = (path.match(/\/inquiry\/show\/(\d+)/) || [])[1];
      if (inq) { var ih = await (await fetch('/inquiry/show/' + inq, { credentials: 'same-origin' })).text(); client = (ih.match(/\/client\/index\/(\d+)/) || [])[1];
        if (!client) { box('<p>This person isn\'t admitted yet, so the Biopsych can\'t open. ' + (/gender/i.test(ih) ? '' : '') + 'Admit them first (an admission needs gender and date of birth on the record).</p>'); return; } }
    }
    if (!client) { box('<p>Open the patient\'s chart first, then click Ready for Assessment.</p>'); return; }
    var h = await (await fetch('/client/index/' + client, { credentials: 'same-origin' })).text();
    var d = new DOMParser().parseFromString(h, 'text/html');
    var has = function (t) { return [].some.call(d.querySelectorAll('[data-url]'), function (e) { return e.textContent.replace(/\s+/g, ' ').trim() === t; }); };
    box('<p style="margin:8px 0"><b>Ready for Assessment</b>: pick the Biopsych. Opening one starts its draft on this chart.</p>' +
      (has('Mental Health Biopsychosocial') ? '<button type="button" id="lsnpmh" style="' + btnCss + '">MH Biopsych</button> ' : '') +
      (has('Biopsychosocial Assessment AR') ? '<button type="button" id="lsnpsud" style="' + btnCss + '">SUD Biopsych</button>' : '') +
      '<div style="font-size:13px;color:#555;margin-top:8px">MH Biopsych for a mental health primary diagnosis, SUD Biopsych for substance use.</div>');
    if ($id('lsnpmh')) $id('lsnpmh').onclick = function () { openForm(client, 'Mental Health Biopsychosocial'); };
    if ($id('lsnpsud')) $id('lsnpsud').onclick = function () { openForm(client, 'Biopsychosocial Assessment AR'); };
  }

  return { openWizard: openWizard, readyCheck: readyCheck, parseVob: parseVob, parsePrescreen: parsePrescreen, pickContract: pickContract };
})();


// ---------- Discharge and Level of care ----------
var LC = (function () {
  var $id = function (id) { return document.getElementById(id); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var strip = function (s) { return String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
  var tok = function () { return document.querySelector('meta[name="csrf-token"]').content; };
  var H = { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' };
  var post = async function (u, o) { var t = tok(); var r = await fetch(u, { method: 'POST', credentials: 'same-origin', headers: Object.assign({ 'X-CSRF-TOKEN': t }, H), body: new URLSearchParams(Object.assign({ _token: t }, o)) }); return r.json(); };
  var getJ = async function (u) { var r = await fetch(u, { credentials: 'same-origin', headers: H }); return r.json(); };
  var CT = function (addDays) {
    var d = new Date(Date.now() + (addDays || 0) * 864e5);
    var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
    var g = function (t) { return (p.find(function (x) { return x.type === t; }) || {}).value; };
    return { date: g('year') + '-' + g('month') + '-' + g('day'), time: (g('hour') === '24' ? '00' : g('hour')) + ':' + g('minute') };
  };
  var mdy = function (iso) { var p = String(iso).split('-'); return p[1] + '/' + p[2] + '/' + p[0]; };
  var PROG = { '2': { name: 'IOP', svc: '20' }, '7': { name: 'PHP', svc: '219' }, '10': { name: 'IOP. 1 (test)', svc: '230' }, '13': { name: 'PHP. (test)', svc: '233' } };
  var btnCss = 'padding:9px 16px;border-radius:8px;border:0;background:#0f766e;color:#fff;font-weight:600;cursor:pointer;font-size:15px';
  var state = { running: false };

  function box(title, html, color) {
    var b = $id('lslc');
    if (!b) {
      b = document.createElement('div'); b.id = 'lslc';
      b.style.cssText = 'position:fixed;top:40px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;border:3px solid ' + (color || '#b45309') + ';border-radius:12px;padding:16px;width:min(680px,96vw);max-height:88vh;overflow:auto;font:15px system-ui,"Segoe UI",sans-serif;color:#111;box-shadow:0 8px 30px rgba(0,0,0,.3)';
      document.body.appendChild(b);
    }
    b.style.borderColor = color || '#b45309';
    b.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">' + esc(title) + '</b><button type="button" id="lslcx" style="font-size:22px;border:0;background:none;cursor:pointer" title="Close">&times;</button></div>' + html;
    $id('lslcx').onclick = function () { if (state.running) { alert('Still working. Please wait until it finishes.'); return; } b.remove(); };
    return b;
  }
  function frame(url) {
    return new Promise(function (res, rej) {
      var f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;left:-4000px;top:0;width:1440px;height:1000px;border:0';
      var t = setTimeout(function () { rej(new Error('LightningStep didn\'t load ' + url)); }, 60000);
      f.onload = function () { clearTimeout(t); res(f); };
      f.src = url; document.body.appendChild(f);
    });
  }
  async function idle(w, ms) { var end = Date.now() + (ms || 15000); await sleep(400); while (Date.now() < end && w.jQuery && w.jQuery.active > 0) await sleep(250); await sleep(300); }
  var vis = function (w, el) { return el && w.getComputedStyle(el).display !== 'none' && w.getComputedStyle(el).visibility !== 'hidden' && (el.offsetWidth || el.offsetHeight || el.getClientRects().length); };
  var href = function (w) { try { return w.location.pathname + w.location.search; } catch (e) { return ''; } };

  // Has the frame LEFT the admission page it was on? editPath is that page's address ("/admission/<id>/edit",
  // or ".../poweredit"). After a save LightningStep sends the frame on to the last full page this sign-in
  // loaded. That can be any LightningStep page: on a real discharge (6 Dec 2026) it was the chart, not the
  // inquiry, and the old wait for "/inquiry/show/" ran out and called a good save a failure. So only "it left"
  // is read from the address. Where it went means nothing.
  // A frame with no page in it yet (blank), or one whose address can't be read, has not left.
  var leftPage = function (w, editPath) {
    try {
      if (!/^https?:$/.test(String(w.location.protocol))) return false;
      var p = String(w.location.pathname || '').replace(/\/+$/, ''), edit = String(editPath || '').replace(/\/+$/, '');
      return !!p && (edit ? p !== edit : !/\/admission\/\d+\/edit$/.test(p));
    } catch (e) { return false; }
  };

  // The LightningStep review and approval steps after Save on an admission.
  // Returns 'left' when the frame has left the page it was on (LightningStep took the save and moved on), and
  // 'unsure' when it is still there after all the waiting. Neither is proof: the caller looks at the
  // admissions list, and that decides. It never says "the save failed" by itself.
  async function approveFlow(w, reason, log, editPath) {
    // Everything is looked up afresh in the frame's CURRENT page, every time. A document or a jQuery kept from
    // before the frame moved on is stale: it is never read, and nothing in it is trusted. None of these throws.
    var gone = function () { return leftPage(w, editPath); };
    var one = function (sel) { try { return w.document.querySelector(sel); } catch (e) { return null; } };
    var all = function (sel) { try { return [].slice.call(w.document.querySelectorAll(sel)); } catch (e) { return []; } };
    var shown = function (el) { try { return !!(el && vis(w, el)); } catch (e) { return false; } };
    for (var k = 0; k < 60; k++) {
      await sleep(500);
      if (gone()) return 'left';
      var ap = all('button,a').filter(function (b) { return /approve change/i.test(b.textContent) && shown(b); })[0];
      if (ap) { log('Approving the change'); ap.click(); break; }
      if (shown(one('#approvalReason'))) break;
      var err = all('.alert-danger,.help-block').filter(function (e) { return shown(e) && strip(e.textContent).length > 3; })[0];
      if (err && k > 6) throw new Error('LightningStep said: ' + strip(err.textContent).slice(0, 200));
    }
    if (gone()) return 'left';
    // approval modal
    for (var k2 = 0; k2 < 30 && !gone() && !shown(one('#approvalReason')); k2++) await sleep(300);
    await sleep(800);
    if (gone()) return 'left';
    var yes = one('#approvalYes'), jq = w.jQuery, okBtn = one('#approvalButton');
    if (!yes || !okBtn) throw new Error('The approval box didn\'t open.');
    if (!yes.checked) { var lab = one('label[for="approvalYes"]'); if (lab) lab.click(); if (!yes.checked) { yes.checked = true; jq(yes).trigger('change'); } }
    if (!yes.checked) throw new Error('Couldn\'t tick "update the affected items".');
    jq('#approvalReason').val(reason).trigger('input').trigger('change');
    okBtn.click();
    // SweetAlert: type CONFIRM
    // 2.5.13: seen live 9 Dec 2026 (Office Tools 0.5.0 test, admission 355): the box to type CONFIRM in is
    // LightningStep's own #finalConfirm inside the pop-up; the pop-up's standard .swal2-input is there but hidden.
    // Before this fix the tool waited for .swal2-input, never typed CONFIRM, and nothing was saved.
    var typed = false;
    for (var k3 = 0; k3 < 30; k3++) {
      await sleep(400);
      if (gone()) return 'left';
      var inp = [one('#finalConfirm'), one('.swal2-input')].concat(all('.swal2-popup input[type="text"]')).filter(function (x) { return x && shown(x); })[0];
      if (inp) {
        inp.value = 'CONFIRM';
        ['input', 'keyup', 'change'].forEach(function (ev) { inp.dispatchEvent(new w.Event(ev, { bubbles: true })); });
        await sleep(300);
        if (gone()) return 'left';
        var sure = one('.swal2-confirm');
        if (!sure) throw new Error('The CONFIRM box closed before it could be confirmed.');
        sure.click(); typed = true; break;
      }
    }
    if (!typed && !gone()) throw new Error('The box to type CONFIRM in didn\'t show.');
    for (var k4 = 0; k4 < 60; k4++) { await sleep(500); if (gone()) return 'left'; }
    // Still on the same page. The save may have gone through all the same: the admissions list will tell.
    return 'unsure';
  }
  // The small grey line under a message, when something went wrong after Save had been clicked.
  var sawLine = function (e) { return e && e.message ? '<div style="margin-top:6px;font-size:13px;color:#555">What the tool saw: ' + esc(e.message) + '</div>' : ''; };

  // Who is this chart?
  async function patient() {
    var cid = (location.pathname.match(/\/client\/index\/(\d+)/) || [])[1];
    var inq = (location.pathname.match(/\/inquiry\/show\/(\d+)/) || [])[1];
    if (!cid && inq) { var ih = await (await fetch('/inquiry/show/' + inq, { credentials: 'same-origin' })).text(); cid = (ih.match(/\/client\/index\/(\d+)/) || [])[1]; }
    if (!cid) throw new Error('Open the patient\'s chart first.');
    var cen = await post('/home/census', { draw: 1, start: 0, length: 2000, 'programfilter[]': 0 });
    var row = (cen.data || []).find(function (r) { return String(r.client_id) === String(cid) && /Cross Hope/i.test(strip(r.location)); });
    if (!row) throw new Error('This patient isn\'t on today\'s CrossHope census, so there\'s no active admission to change.');
    inq = inq || String(row.inquiry_id);
    var adm = await post('/admission/getadmissionsdatatable', { inquiry_id: inq, client_id: cid, profile: 'client', draw: 1 });
    var cur = (adm.data || []).find(function (a) { return /admitted/i.test(strip(a.status)); });
    if (!cur) throw new Error('Couldn\'t find an open admission for this patient.');
    var nm = String(row.lnamefname || '').split('|');
    return { cid: cid, inq: inq, adm: String(cur.id), program: strip(row.pgmname), payer: strip(row.payor), name: (nm[1] || '') + ' ' + (nm[0] || ''), short: (nm[1] || '').replace(/^./, function (c) { return c.toUpperCase(); }) + ' ' + (nm[0] || '').slice(0, 1).toUpperCase() + '.', since: row.datepgmadmission || '', admDate: String(cur.datetimeadmission || '') };
  }

  // Charges already built for this patient on or after a date
  async function chargesFrom(inq, fromIso) {
    try {
      var j = await getJ('/account/insurancecharges/datatables/' + inq + '?draw=1&start=0&length=500');
      return (j.data || []).filter(function (c) { var p = String(c.servicedate).split('/'); var iso = p[2] + '-' + p[0] + '-' + p[1]; return iso >= fromIso; })
        .map(function (c) { return c.servicedate + ' ' + strip(c.servicename) + ' ' + strip(c.billingcode) + ' $' + c.amount + (c.claim_id ? ' (claim ' + c.claim_id + ')' : ' (no claim yet)'); });
    } catch (e) { return ['Couldn\'t read charges: check the Financial tab.']; }
  }

  // ---------------- Discharge ----------------
  var DC = {
    done: { label: 'Completed the program', type: '1', code: '01' },
    left: { label: 'Left on their own / against advice', type: '3', code: '07' },
    staff: { label: 'Staff discharged them', type: '2', code: '01' },
    hosp: { label: 'Went to a medical hospital', type: '5', code: '02' },
    psych: { label: 'Went to a psychiatric hospital', type: '5', code: '65' }
  };
  async function openDischarge() {
    var P;
    box('Discharge', '<p>Loading...</p>');
    try { P = await patient(); } catch (e) { box('Discharge', '<p style="color:#b91c1c">' + esc(e.message) + '</p>'); return; }
    var now = CT();
    box('Discharge ' + P.short, '<p style="margin:6px 0">' + esc(P.name) + ' is in <b>' + esc(P.program) + '</b>' + (P.payer ? ' (' + esc(P.payer) + ')' : '') + '.</p>' +
      '<p style="margin:10px 0 4px"><b>Why are they leaving?</b></p>' +
      Object.keys(DC).map(function (k) { return '<label style="display:block;margin:4px 0"><input type="radio" name="lcwhy" value="' + k + '"> ' + esc(DC[k].label) + '</label>'; }).join('') +
      '<p style="margin:10px 0 4px"><b>When did they leave?</b> <input id="lc_d" type="date" value="' + now.date + '"> <input id="lc_t" type="time" value="' + now.time + '"></p>' +
      '<div style="font-size:13px;color:#555">"Last night" means 8:00 PM, "this morning" 9:00 AM. Use the last day they were here.</div>' +
      '<p style="margin:10px 0 4px"><b>What happened</b> (one line, it goes in the discharge reason)</p><input id="lc_r" style="width:100%;box-sizing:border-box;padding:6px" placeholder="e.g. Left after group, told staff she was going home">' +
      '<div id="lclog" style="margin:10px 0;font-size:14px"></div><button type="button" id="lc_go" style="' + btnCss + '">Check and discharge</button>', '#b91c1c');
    $id('lc_go').onclick = async function () {
      var why = (document.querySelector('input[name=lcwhy]:checked') || {}).value;
      var dd = $id('lc_d').value, tt = $id('lc_t').value, rr = $id('lc_r').value.trim();
      var lg = $id('lclog');
      if (!why || !dd || !tt || rr.length < 5) { lg.innerHTML = '<span style="color:#b91c1c">Pick a reason, the date and time, and write what happened.</span>'; return; }
      if (dd > CT().date) { lg.innerHTML = '<span style="color:#b91c1c">The date can\'t be in the future.</span>'; return; }
      // look for attendance after the discharge date
      lg.textContent = 'Checking attendance after ' + mdy(dd) + '...';
      var later = [];
      var dt = new Date(dd + 'T12:00:00');
      for (var i = 1; i <= 7; i++) {
        var x = new Date(dt.getTime() + i * 864e5); var iso = x.toISOString().slice(0, 10); if (iso > CT().date) break;
        try { var a = await post('/attendance/attendeddatatable', { location_id: 21, datechosen: iso, service_id: 0, draw: 1, start: 0, length: 1000 }); if ((a.data || []).some(function (r) { return strip(r.name).toLowerCase().indexOf(P.name.split(' ').slice(-1)[0].toLowerCase()) > -1 && strip(r.name).toLowerCase().indexOf(P.name.split(' ')[0].toLowerCase()) > -1; })) later.push(mdy(iso)); } catch (e) {}
      }
      if (later.length) { lg.innerHTML = '<span style="color:#b91c1c">Stopped. ' + esc(P.short) + ' has attendance marked after the discharge date (' + later.join(', ') + '). Check the date, or ask Mendy.</span>'; return; }
      if (!confirm('Discharge ' + P.name + ' on ' + mdy(dd) + ' at ' + tt + ' (' + DC[why].label + ')? This can\'t be undone here.')) return;
      state.running = true; $id('lc_go').disabled = true;
      // `pressed` turns true once LightningStep's Save has been clicked. From then on the discharge may have gone
      // through whatever happens next, so nothing is said until the admissions list has been read.
      var fr, pressed = false, trouble = null;
      try {
        lg.textContent = 'Opening the admission...';
        fr = await frame('/admission/' + P.adm + '/edit');
        var w = fr.contentWindow, $ = w.jQuery, d = w.document; await idle(w);
        var radio = d.querySelector('input[name=status][value=Discharged]');
        if (!radio) throw new Error('No Discharged option on the admission page.');
        radio.click(); $(radio).trigger('change'); await sleep(600);
        var S = function (n, v) { var el = d.querySelector('[name="' + n + '"]'); if (!el) throw new Error('missing ' + n); $(el).val(v).trigger('input').trigger('change'); };
        S('datedischarge', dd); S('timedischarge', tt); S('dctype_id', DC[why].type); await sleep(300); S('dcstatuscode', DC[why].code); S('dcreason', rr + ' (entered with LS Forms)');
        var fu = d.getElementById('isfollowup'); if (fu && fu.checked) { var fl = d.querySelector('label[for="isfollowup"]'); if (fl) fl.click(); if (fu.checked) { fu.checked = false; $(fu).trigger('change'); } }
        await sleep(400);
        var chk = { date: d.querySelector('[name=datedischarge]').value, time: d.querySelector('[name=timedischarge]').value, type: d.querySelector('[name=dctype_id]').value, code: d.querySelector('[name=dcstatuscode]').value, follow: fu ? fu.checked : false };
        if (chk.date !== dd || chk.time.slice(0, 5) !== tt || chk.type !== DC[why].type || chk.code !== DC[why].code || chk.follow) throw new Error('The form didn\'t take the values (' + JSON.stringify(chk) + '). Nothing was saved.');
        lg.textContent = 'Saving the discharge...';
        d.getElementById('btnsubmit').click();
        pressed = true;
        await approveFlow(w, 'Discharge entered with LS Forms: ' + rr, function (m) { lg.textContent = m + '...'; }, '/admission/' + P.adm + '/edit');
      } catch (e) {
        if (!pressed) {
          state.running = false; try { if (fr) fr.remove(); } catch (x) {}
          lg.innerHTML = '<div style="background:#fef2f2;border:2px solid #b91c1c;border-radius:8px;padding:10px"><b>Stopped.</b> ' + esc(e.message) + '<br>Check the Admissions tab before trying again.</div>';
          return;
        }
        // After Save: the save may have worked all the same. Keep what went wrong, and look before saying anything.
        trouble = e;
      }
      // LightningStep's own admissions list decides, not where the frame ended up: up to 10 reads, 1.5 seconds
      // apart, until this admission says Discharged. The frame stays until then, so a save still on its way is not cut off.
      lg.textContent = 'Checking that LightningStep shows the discharge...';
      var ok = false;
      for (var n = 0; n < 10 && !ok; n++) {
        if (n) await sleep(1500);
        try {
          var adm = await post('/admission/getadmissionsdatatable', { inquiry_id: P.inq, client_id: P.cid, profile: 'client', draw: 1 });
          var row = (adm.data || []).find(function (a) { return String(a.id) === P.adm; });
          ok = !!(row && /discharg/i.test(strip(row.status)));
        } catch (x) {}
      }
      try { if (fr) fr.remove(); } catch (x) {}
      state.running = false;
      lg.innerHTML = ok ? '<div style="background:#f0fdf4;border:2px solid #166534;border-radius:8px;padding:10px"><b>Done.</b> ' + esc(P.short) + ' is discharged as of ' + mdy(dd) + ' at ' + esc(tt) + ' (' + esc(DC[why].label) + ').<br>Unity Living: tell Jason the discharge date if they live there.</div>'
        : '<div style="background:#fef2f2;border:2px solid #b91c1c;border-radius:8px;padding:10px"><b>LightningStep didn\'t confirm the discharge.</b> Open the Admissions tab and look before you try again.' + sawLine(trouble) + '</div>';
    };
  }

  // ---------------- Level of care ----------------
  async function openLoc() {
    var P;
    box('Change level of care', '<p>Loading...</p>');
    try { P = await patient(); } catch (e) { box('Change level of care', '<p style="color:#b91c1c">' + esc(e.message) + '</p>'); return; }
    var curSub = { 'IOP': '2', 'PHP': '7', 'IOP. 1': '10', 'PHP.': '13' }[P.program.trim()];
    if (!curSub) { box('Change level of care', '<p>' + esc(P.short) + ' is in ' + esc(P.program) + '. This button only moves patients between IOP and PHP. Ask Mendy.</p>'); return; }
    var target = curSub === '2' ? '7' : curSub === '7' ? '2' : curSub === '10' ? '13' : '10';
    var medicaid = /medicaid/i.test(P.payer) && !/passe|caresource|total care|ambetter|blue/i.test(P.payer);
    var ruleWarn = (PROG[target].name.indexOf('PHP') === 0 && medicaid) ? 'CrossHope rule: Arkansas Medicaid patients go to IOP. Moving to PHP needs Mendy\'s OK.' : (PROG[target].name.indexOf('IOP') === 0 && P.payer && !medicaid) ? 'CrossHope rule: payers other than Arkansas Medicaid go to PHP. Moving to IOP needs Mendy\'s OK.' : '';
    box('Change level of care: ' + P.short, '<p style="margin:6px 0">' + esc(P.name) + ' is in <b>' + esc(P.program) + '</b>' + (P.payer ? ' with ' + esc(P.payer) : '') + '. Move to <b>' + esc(PROG[target].name) + '</b>.</p>' +
      (ruleWarn ? '<div style="background:#fffbeb;border:1px solid #d97706;border-radius:8px;padding:8px;margin:8px 0">' + esc(ruleWarn) + '</div>' : '') +
      '<p style="margin:10px 0 4px"><b>Which is it?</b></p>' +
      '<label style="display:block;margin:6px 0"><input type="radio" name="lckind" value="step"> <b>Step ' + (/PHP/.test(PROG[target].name) ? 'up' : 'down') + '</b>: their care is changing now. Past days stay as they are; ' + esc(PROG[target].name) + ' starts tomorrow.</label>' +
      '<label style="display:block;margin:6px 0"><input type="radio" name="lckind" value="fix"> <b>Entered in the wrong program</b>: it was a mistake from the first day. The whole stay moves to ' + esc(PROG[target].name) + ', and past attendance and group notes are fixed too.</label>' +
      '<p style="margin:10px 0 4px"><b>Why</b> (one line, it goes in the record)</p><input id="lc_r" style="width:100%;box-sizing:border-box;padding:6px" placeholder="e.g. Stepped down to IOP per treatment team 11/23">' +
      '<div id="lclog" style="margin:10px 0;font-size:14px"></div><button type="button" id="lc_go" style="' + btnCss + '">Check and change</button>', '#b45309');
    $id('lc_go').onclick = async function () {
      var kind = (document.querySelector('input[name=lckind]:checked') || {}).value, rr = $id('lc_r').value.trim(), lg = $id('lclog');
      if (!kind || rr.length < 5) { lg.innerHTML = '<span style="color:#b91c1c">Pick which it is and write why.</span>'; return; }
      if (ruleWarn && !confirm(ruleWarn + '\n\nDid Mendy OK this?')) return;
      if (kind === 'step') return stepChange(P, target, rr, lg);
      return wrongFix(P, curSub, target, rr, lg);
    };
  }

  async function stepChange(P, target, rr, lg) {
    var today = CT().date, tomorrow = CT(1).date;
    if (!confirm('Move ' + P.name + ' to ' + PROG[target].name + ' starting ' + mdy(tomorrow) + '? Today stays in ' + P.program + '.')) return;
    state.running = true; $id('lc_go').disabled = true;
    // `pressed` turns true once LightningStep's Save has been clicked. From then on the change may have gone
    // through whatever happens next, so nothing is said until the admissions list has been read.
    var fr, pressed = false, trouble = null, ids0 = {}, st0 = '';
    try {
      // The admissions list as it is before anything is changed: the ids, and this admission's status.
      var was = await post('/admission/getadmissionsdatatable', { inquiry_id: P.inq, client_id: P.cid, profile: 'client', draw: 1 });
      if (!was || !Array.isArray(was.data)) throw new Error('Couldn\'t read the admissions list. Nothing was changed.');
      was.data.forEach(function (a) { ids0[String(a.id)] = 1; if (String(a.id) === P.adm) st0 = strip(a.status); });
      lg.textContent = 'Opening the admission...';
      fr = await frame('/admission/' + P.adm + '/edit');
      var w = fr.contentWindow, $ = w.jQuery, d = w.document; await idle(w);
      var radio = d.querySelector('input[name=status][value=Transfer]');
      radio.click(); $(radio).trigger('change'); await sleep(600);
      var S = function (n, v) { var el = d.querySelector('[name="' + n + '"]'); if (!el) throw new Error('missing ' + n); $(el).val(v).trigger('input').trigger('change'); };
      S('datetransfer', today); S('timetransfer', '09:00'); S('dateadmit_transfer', tomorrow);
      S('transferlocation_id', '21');
      for (var k = 0; k < 30 && !d.querySelector('[name=transferto_id] option[value="' + target + '"]'); k++) await sleep(300);
      if (!d.querySelector('[name=transferto_id] option[value="' + target + '"]')) throw new Error(PROG[target].name + ' isn\'t offered as a transfer program. Nothing was changed.');
      S('transferto_id', target); S('jfc', rr + ' (entered with LS Forms)');
      var ne = d.querySelector('[name=isnewepisode]'); if (ne && ne.checked) { ne.checked = false; $(ne).trigger('change'); }
      await sleep(400);
      var chk = { dt: d.querySelector('[name=datetransfer]').value, na: d.querySelector('[name=dateadmit_transfer]').value, to: d.querySelector('[name=transferto_id]').value };
      if (chk.dt !== today || chk.na !== tomorrow || chk.to !== target) throw new Error('The form didn\'t take the values. Nothing was saved.');
      lg.textContent = 'Saving the transfer...';
      d.getElementById('btnsubmit').click();
      pressed = true;
      await approveFlow(w, 'Level of care change entered with LS Forms: ' + rr, function (m) { lg.textContent = m + '...'; }, '/admission/' + P.adm + '/edit');
    } catch (e) {
      if (!pressed) {
        state.running = false; try { if (fr) fr.remove(); } catch (x) {}
        lg.innerHTML = '<div style="background:#fef2f2;border:2px solid #b91c1c;border-radius:8px;padding:10px"><b>Stopped.</b> ' + esc(e.message) + '<br>Check the Admissions tab before trying again.</div>';
        return;
      }
      // After Save: the save may have worked all the same. Keep what went wrong, and look before saying anything.
      trouble = e;
    }
    // LightningStep's own admissions list decides: up to 10 reads, 1.5 seconds apart, until it shows an admission
    // that was not there before, or this admission's status has changed. The frame stays until then.
    lg.textContent = 'Checking that LightningStep shows the change...';
    var ok = false, newRow;
    for (var n = 0; n < 10 && !ok; n++) {
      if (n) await sleep(1500);
      try {
        var adm = await post('/admission/getadmissionsdatatable', { inquiry_id: P.inq, client_id: P.cid, profile: 'client', draw: 1 });
        var fresh = (adm.data || []).filter(function (a) { return !ids0[String(a.id)]; });
        newRow = fresh.filter(function (a) { return /admitted/i.test(strip(a.status)); })[0] || fresh[0];
        var cur = (adm.data || []).find(function (a) { return String(a.id) === P.adm; });
        ok = !!newRow || !!(cur && strip(cur.status) !== st0);
      } catch (x) {}
    }
    try { if (fr) fr.remove(); } catch (x) {}
    if (!ok) {
      state.running = false;
      lg.innerHTML = '<div style="background:#fef2f2;border:2px solid #b91c1c;border-radius:8px;padding:10px"><b>LightningStep didn\'t confirm the level of care change.</b> Open the Admissions tab and look before you try again.' + sawLine(trouble) + '</div>';
      return;
    }
    var ch = await chargesFrom(P.inq, tomorrow);
    state.running = false;
    lg.innerHTML = '<div style="background:#f0fdf4;border:2px solid #166534;border-radius:8px;padding:10px"><b>Done.</b> ' + esc(P.short) + ' moves to ' + esc(PROG[target].name) + ' on ' + mdy(tomorrow) + (newRow ? ' (new admission ' + newRow.id + ', ' + esc(strip(newRow.subprogram)) + ')' : '') + '.' +
      '<br>LightningStep adds them to the new program\'s group on the calendar by itself. <b>Tell Mendy</b> to check they\'re off the old program\'s group from tomorrow.' +
      (ch.length ? '<br><b>Charges already built from ' + mdy(tomorrow) + ':</b><br>' + ch.map(esc).join('<br>') : '') + '</div>' + billingNote(P, 'stepped to ' + PROG[target].name + ' from ' + mdy(tomorrow), rr, ch);
    wireCopy();
  }

  function billingNote(P, what, rr, ch) {
    var txt = 'Hi Malky, ' + P.short + ' ' + what + '. Reason: ' + rr + '.' + (ch.length ? ' Charges already built for those dates: ' + ch.join('; ') + '.' : ' No charges were built for those dates yet.') + ' Entered by LS Forms.';
    return '<div style="margin-top:10px"><b>Message for billing</b> (paste it to Malky in Teams):<textarea id="lcbill" rows="4" style="width:100%;box-sizing:border-box;margin-top:4px">' + esc(txt) + '</textarea><button type="button" id="lccopy" style="' + btnCss + ';background:#475569;margin-top:4px">Copy message</button></div>';
  }
  function wireCopy() { var b = $id('lccopy'); if (b) b.onclick = function () { var t = $id('lcbill'); t.select(); try { navigator.clipboard.writeText(t.value); } catch (e) { document.execCommand('copy'); } b.textContent = 'Copied'; }; }

  async function wrongFix(P, curSub, target, rr, lg) {
    var admIso = (P.admDate.match(/(\d{2})\/(\d{2})\/(\d{4})/) || []);
    var startIso = admIso.length ? admIso[3] + '-' + admIso[1] + '-' + admIso[2] : '';
    if (!confirm('Change ' + P.name + '\'s whole stay' + (startIso ? ' (from ' + mdy(startIso) + ')' : '') + ' from ' + P.program + ' to ' + PROG[target].name + '? Past attendance gets relabeled and group notes will need redoing.')) return;
    state.running = true; $id('lc_go').disabled = true;
    var fr;
    try {
      // 1. Power Edit: send the request
      lg.textContent = 'Opening Power Edit...';
      fr = await frame('/admission/' + P.adm + '/poweredit');
      var w = fr.contentWindow, $ = w.jQuery, d = w.document; await idle(w);
      var sp = d.querySelector('[name=subprogram_id]');
      if (!sp || !sp.querySelector('option[value="' + target + '"]')) throw new Error(PROG[target].name + ' isn\'t offered in Power Edit. Nothing was changed.');
      $(sp).val(target).trigger('change'); await sleep(500);
      var saveBtn = d.getElementById('admissionDetailsBtn');
      if (!saveBtn) throw new Error('No Save button on Power Edit.');
      saveBtn.click();
      // reason prompt then Send Request (or it applies at once)
      var sent = false;
      for (var k = 0; k < 40 && !sent; k++) {
        await sleep(500);
        var reason = [].find.call(d.querySelectorAll('textarea,input[type=text]'), function (x) { return vis(w, x) && ['approvalReason', 'dcreason', 'jfc'].indexOf(x.id) < 0 && x.name !== 'jfc' && x.name !== 'dcreason' && /reason for change/i.test(strip((x.closest('div') || {}).textContent || '') + ' ' + strip(((x.closest('form') || d.body).textContent || '').slice(0, 0))); }) || [].find.call(d.querySelectorAll('textarea'), function (x) { return vis(w, x) && ['approvalReason', 'dcreason', 'jfc'].indexOf(x.id) < 0 && x.name !== 'jfc'; });
        if (reason && !reason.value) { reason.value = rr + ' (entered with LS Forms)'; reason.dispatchEvent(new w.Event('input', { bubbles: true })); $(reason).trigger('change'); }
        var send = [].find.call(d.querySelectorAll('button'), function (b) { return /send request/i.test(b.textContent) && vis(w, b); });
        if (send && reason && reason.value) { send.click(); sent = true; for (var k9 = 0; k9 < 10; k9++) { await sleep(400); var ok9 = d.querySelector('.swal2-confirm'); if (ok9 && vis(w, ok9)) { ok9.click(); break; } } }
        if (/\/inquiry\/show|\/client\/index/.test(href(w))) sent = true;
      }
      if (!sent) throw new Error('The Power Edit request didn\'t send. Nothing was changed.');
      await sleep(2500); fr.remove();
      // 2. reload and approve (Connie approves her own if LightningStep lets her)
      lg.textContent = 'Approving the change...';
      fr = await frame('/admission/' + P.adm + '/poweredit');
      w = fr.contentWindow; $ = w.jQuery; d = w.document; await idle(w);
      var apb = [].find.call(d.querySelectorAll('button,a'), function (b) { return /^approve$/i.test(strip(b.textContent)) && vis(w, b); });
      var applied = false, trouble = null;
      if (apb) {
        apb.click();
        // Approve was clicked, so the change may go through whatever happens next. Keep what went wrong, and let the admissions list decide.
        try { await approveFlow(w, 'Wrong program from the first day, fixed with LS Forms: ' + rr, function (m) { lg.textContent = m + '...'; }, '/admission/' + P.adm + '/poweredit'); } catch (e2) { trouble = e2; }
        applied = true;
      }
      // Has the new program landed in the admissions list? After an approval: up to 5 reads, 1.5 seconds apart, and
      // a read that fails is tried again. With no approval: one read, as before. The frame stays until then.
      var landed = false;
      for (var n = 0; n < (applied ? 5 : 1) && !landed; n++) {
        if (n) await sleep(1500);
        try {
          var adm = await post('/admission/getadmissionsdatatable', { inquiry_id: P.inq, client_id: P.cid, profile: 'client', draw: 1 });
          var row = (adm.data || []).find(function (a) { return String(a.id) === P.adm; });
          var nowProg = row ? strip(row.subprogram) : '';
          landed = new RegExp(PROG[target].name.split(' ')[0].replace('.', '\\.'), 'i').test(nowProg) && !new RegExp('^' + P.program.replace(/[.()]/g, '\\$&') + '$', 'i').test(nowProg);
        } catch (x) { if (!applied) throw x; }
      }
      fr.remove();
      if (!landed) {
        state.running = false;
        lg.innerHTML = '<div style="background:#fffbeb;border:2px solid #d97706;border-radius:8px;padding:10px"><b>Request sent, waiting for approval.</b> LightningStep didn\'t let this login approve its own Power Edit' + (applied ? ' (or it hasn\'t applied yet)' : '') + '. Ask Mendy or Abigail to approve it. Then open this chart and click <b>Change level of care</b> again: it will pick up at fixing attendance and notes.' + sawLine(trouble) + '</div>';
        sessionStorage.setItem('lslc-pending-' + P.cid, JSON.stringify({ target: target, from: curSub, rr: rr }));
        return;
      }
      await fixPast(P, curSub, target, rr, lg, startIso);
    } catch (e) {
      state.running = false; try { if (fr) fr.remove(); } catch (x) {}
      lg.innerHTML = '<div style="background:#fef2f2;border:2px solid #b91c1c;border-radius:8px;padding:10px"><b>Stopped.</b> ' + esc(e.message) + '<br>Check the Admissions tab before trying again.</div>';
    }
  }

  // After the program is fixed: relabel attendance, list group notes to redo, billing note
  async function fixPast(P, fromSub, target, rr, lg, startIso) {
    state.running = true;
    var today = CT().date;
    var start = startIso || today;
    var last = P.name.split(' ').slice(-1)[0].toLowerCase(), first = P.name.split(' ')[0].toLowerCase();
    var mine = function (r) { var n = strip(r.name).toLowerCase(); return n.indexOf(last) > -1 && n.indexOf(first) > -1; };
    lg.textContent = 'Relabeling attendance...';
    var relabeled = [], skipped = [];
    for (var t = new Date(start + 'T12:00:00'); t.toISOString().slice(0, 10) <= today; t = new Date(t.getTime() + 864e5)) {
      var iso = t.toISOString().slice(0, 10);
      var att;
      try { att = await post('/attendance/attendeddatatable', { location_id: 21, datechosen: iso, service_id: 0, draw: 1, start: 0, length: 1000 }); } catch (e) { continue; }
      var r = (att.data || []).find(mine);
      if (!r) continue;
      if (new RegExp(PROG[target].name.split(' ')[0], 'i').test(strip(r.programname))) continue;
      var cid = r.census_id || r.id;
      if (!cid) { skipped.push(mdy(iso)); continue; }
      var t1 = tok();
      var u = await fetch('/attendance/unmarkattended/' + cid, { method: 'DELETE', credentials: 'same-origin', headers: Object.assign({ 'X-CSRF-TOKEN': t1 }, H) });
      if (!u.ok) { skipped.push(mdy(iso)); continue; }
      await post('/attendance/markattended', { census_id: cid, modifierkey: '', service_id: PROG[target].svc });
      relabeled.push(mdy(iso));
    }
    // group sessions the patient is in under the old program
    lg.textContent = 'Looking for group notes to redo...';
    var redo = [];
    try {
      var gs = await post('/groupsession/listsupervisor', { datestart: start, dateend: today, provider_id: 0, location_id: 21, subprogram_id: 0 });
      for (var g of (gs.groupsessions || [])) {
        var h = await (await fetch('/groupsession/' + g.id + '/edit', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } })).text();
        var re = /var at = "(\d+)";\s*var cid = "(\d+)";/g, mm, present = false;
        while ((mm = re.exec(h))) if (mm[2] === String(P.cid) && mm[1] === '1') present = true;
        if (!present) continue;
        var isTarget = new RegExp(PROG[target].name.split(' ')[0], 'i').test(g.groupname);
        if (isTarget) continue;
        var note = (h.match(new RegExp('btngoedit' + P.cid + '[^>]*data-note_id="(\\d+)"')) || h.match(new RegExp('data-note_id="(\\d+)"[^>]*btngoedit' + P.cid)) || [])[1];
        redo.push({ date: g.datedoc, session: g.id, group: g.groupname, note: note });
      }
    } catch (e) { redo.push({ error: true }); }
    var ch = await chargesFrom(P.inq, start);
    state.running = false;
    sessionStorage.removeItem('lslc-pending-' + P.cid);
    sessionStorage.setItem('lslc-redo-' + P.cid, JSON.stringify({ target: target, rr: rr, redo: redo }));
    lg.innerHTML = '<div style="background:#f0fdf4;border:2px solid #166534;border-radius:8px;padding:10px"><b>Program fixed:</b> ' + esc(P.short) + ' is now in ' + esc(PROG[target].name) + ' for the whole stay.' +
      '<br><b>Attendance relabeled:</b> ' + (relabeled.length ? relabeled.join(', ') : 'none needed') + (skipped.length ? '<br><span style="color:#b91c1c">Couldn\'t relabel: ' + skipped.join(', ') + '. Ask Mendy.</span>' : '') +
      '<br><b>Calendar:</b> Power Edit doesn\'t move them between the program groups. <b>Tell Mendy</b> to move them to the ' + esc(PROG[target].name) + ' group from the next group day.</div>' +
      (redo.length ? '<div style="margin-top:10px"><b>Group notes to redo (' + redo.filter(function (x) { return !x.error; }).length + '):</b> these were written in the old program\'s group. Do them one at a time:' +
        '<ol style="margin:6px 0 0 18px;padding:0">' + redo.map(function (x, i) { return x.error ? '<li style="color:#b91c1c">Couldn\'t read the group sessions. Ask Mendy.</li>' : '<li style="margin:6px 0">' + esc(x.date) + ' ' + esc(x.group) + ' <button type="button" class="lcredo" data-i="' + i + '" style="' + btnCss + ';padding:4px 10px;font-size:13px">Redo this note</button></li>'; }).join('') + '</ol></div>' : '<p>No group notes to redo.</p>') +
      billingNote(P, 'was entered in the wrong program and is now ' + PROG[target].name + ' for the whole stay from ' + mdy(start), rr, ch);
    wireCopy();
    [].forEach.call(document.querySelectorAll('.lcredo'), function (b) { b.onclick = function () { redoNote(P, target, redo[+b.getAttribute('data-i')], b); }; });
  }

  // True when the group session edit page lists this client (any attendance state)
  function sessionHasClient(sessionHtml, cid) {
    var re = /var at = "(\d+)";\s*var cid = "(\d+)";/g, m;
    while ((m = re.exec(sessionHtml))) if (m[2] === String(cid)) return true;
    return false;
  }

  // One note: copy old text, put her in the right session, mark Present, open the new note
  async function redoNote(P, target, x, b) {
    b.disabled = true; b.textContent = 'Working...';
    try {
      var oldText = '';
      if (x.note) { var nh = await (await fetch('/groupnote/' + x.note + '/edit', { credentials: 'same-origin' })).text(); var nd = new DOMParser().parseFromString(nh, 'text/html'); var ta = nd.querySelector('textarea[name=data]'); oldText = ta ? ta.value || ta.textContent : ''; }
      var gs = await post('/groupsession/listsupervisor', { datestart: x.date.replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$3-$1-$2'), dateend: x.date.replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$3-$1-$2'), provider_id: 0, location_id: 21, subprogram_id: 0 });
      var right = (gs.groupsessions || []).find(function (g) { return new RegExp(PROG[target].name.split(' ')[0], 'i').test(g.groupname); });
      if (!right) throw new Error('No ' + PROG[target].name + ' group session on ' + x.date + '. Ask Mendy.');
      // Enrolled? The enrollment page's rows are numbered by ENROLLMENT id (rowenr15407), not client id,
      // and carry no client id at all. The session edit page lists every enrolled client as
      // `var at = "N"; var cid = "<client id>";`, so check there (verified 2 Dec 2026, session 1607).
      var sh = await (await fetch('/groupsession/' + right.id + '/edit', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } })).text();
      if (!sessionHasClient(sh, P.cid)) {
        var eh = await (await fetch('/groupsession/enrollment/' + right.id, { credentials: 'same-origin' })).text();
        var defid = (eh.match(/name="groupdef_id"[^>]*value="(\d+)"/) || eh.match(/groupdef_id["']?\s*[:=]\s*["']?(\d+)/) || [])[1] || '';
        await post('/groupsession/enrollclient', { groupsession_id: right.id, client_id: P.cid, groupdef_id: defid, groupname: right.groupname });
        await sleep(800);
        sh = await (await fetch('/groupsession/' + right.id + '/edit', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } })).text();
        if (!sessionHasClient(sh, P.cid)) throw new Error('Couldn\'t add ' + P.short + ' to the ' + PROG[target].name + ' session on ' + x.date + '. Nothing else was changed. Ask Mendy.');
      }
      var re = /var at = "(\d+)";\s*var cid = "(\d+)";/g, mm, at = '0';
      while ((mm = re.exec(sh))) if (mm[2] === String(P.cid)) at = mm[1];
      if (at !== '1') {
        // 2.4.0: the screen sends 0 for a new mark and the note's own id when it changes a mark (recorded 7 Dec 2026).
        var docId = at !== '0' ? ((sh.match(new RegExp('id="btnpart' + P.cid + '"[^>]*data-note_id="(\\d+)"')) || [])[1] || '0') : '0';
        await post('/groupsession/markattendii', { attendancetype_id: 1, groupsession_id: right.id, secprovider_id: 0, client_id: P.cid, doc_id: docId });
        await sleep(1200);
        sh = await (await fetch('/groupsession/' + right.id + '/edit', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } })).text();
      }
      var newNote = (sh.match(new RegExp('btngoedit' + P.cid + '[^>]*data-note_id="(\\d+)"')) || sh.match(new RegExp('data-note_id="(\\d+)"[^>]*btngoedit' + P.cid)) || [])[1];
      if (!newNote) throw new Error('Couldn\'t find the new note in the ' + PROG[target].name + ' session. Open the session from the calendar.');
      sessionStorage.setItem('lslc-note', JSON.stringify({ newNote: newNote, oldNote: x.note, text: oldText, date: x.date, who: P.short }));
      b.textContent = 'Opening...';
      location.href = '/groupnote/' + newNote + '/edit';
    } catch (e) { b.disabled = false; b.textContent = 'Redo this note'; alert(e.message); }
  }

  // Runs on every page: helper banners for the note redo
  function notePages() {
    var s; try { s = JSON.parse(sessionStorage.getItem('lslc-note') || 'null'); } catch (e) {}
    if (!s) return;
    var m = location.pathname.match(/\/groupnote\/(\d+)\/edit/);
    if (!m) return;
    var bar = document.createElement('div');
    bar.id = 'lslc-notebar'; // 2.8.1: so the double-click guard covers it and print hides it
    bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483645;padding:10px 16px;font:600 15px system-ui,"Segoe UI",sans-serif;color:#fff;display:flex;gap:10px;align-items:center;flex-wrap:wrap';
    if (m[1] === String(s.newNote)) {
      bar.style.background = '#166534';
      bar.innerHTML = '<span>NEW note for ' + esc(s.who) + ', ' + esc(s.date) + '. 1. Click Copy old text, then click into the note box and press Ctrl+V. 2. Check it, tick Sign and Lock, and Save.</span>';
      var cp = document.createElement('button'); cp.textContent = 'Copy old text'; cp.style.cssText = 'padding:6px 12px;border:0;border-radius:6px;font-weight:700;cursor:pointer';
      cp.onclick = function () { var t = document.createElement('textarea'); t.value = s.text || ''; document.body.appendChild(t); t.select(); try { navigator.clipboard.writeText(s.text || ''); } catch (e) {} document.execCommand('copy'); t.remove(); cp.textContent = 'Copied'; };
      bar.appendChild(cp);
      if (s.oldNote) { var go = document.createElement('a'); go.href = '/groupnote/' + s.oldNote + '/edit'; go.textContent = 'After saving: open the OLD note'; go.style.cssText = 'color:#fff;text-decoration:underline;margin-left:8px'; bar.appendChild(go); }
    } else if (s.oldNote && m[1] === String(s.oldNote)) {
      bar.style.background = '#b91c1c';
      bar.innerHTML = '<span>OLD note (wrong program) for ' + esc(s.who) + ', ' + esc(s.date) + '. Only do this after the new note is signed: scroll to the bottom, tick Entered in Error, type "Moved to the right program\'s group note", and click Mark as Error.</span>';
      var dn = document.createElement('button'); dn.textContent = 'Done with this note'; dn.style.cssText = 'padding:6px 12px;border:0;border-radius:6px;font-weight:700;cursor:pointer';
      dn.onclick = function () { sessionStorage.removeItem('lslc-note'); bar.remove(); history.back(); };
      bar.appendChild(dn);
    } else return;
    document.body.appendChild(bar);
  }

  async function openLocOrResume() {
    var cid = (location.pathname.match(/\/client\/index\/(\d+)/) || [])[1];
    var pend = cid && sessionStorage.getItem('lslc-pending-' + cid);
    if (pend) {
      var P; try { P = await patient(); } catch (e) { return openLoc(); }
      var pp = JSON.parse(pend);
      if (new RegExp(PROG[pp.target].name.split(' ')[0], 'i').test(P.program)) {
        box('Change level of care: ' + P.short, '<p>The Power Edit was approved. Finishing attendance and notes...</p><div id="lclog"></div><button id="lc_go" style="display:none"></button>');
        return fixPast(P, pp.from, pp.target, pp.rr, $id('lclog'), '');
      }
    }
    var redo = cid && sessionStorage.getItem('lslc-redo-' + cid);
    if (redo) {
      var R = JSON.parse(redo), P2;
      try { P2 = await patient(); } catch (e) { return openLoc(); }
      if (R.redo && R.redo.length) {
        box('Group notes to redo: ' + P2.short, '<ol style="margin:6px 0 0 18px;padding:0">' + R.redo.map(function (x, i) { return x.error ? '' : '<li style="margin:6px 0">' + esc(x.date) + ' ' + esc(x.group) + ' <button type="button" class="lcredo" data-i="' + i + '" style="' + btnCss + ';padding:4px 10px;font-size:13px">Redo this note</button></li>'; }).join('') + '</ol><p style="font-size:13px;color:#555">Done with all of them? <a href="#" id="lcclear">Clear this list</a>. Want a different change? <a href="#" id="lcnew">Change level of care</a>.</p>', '#b45309');
        [].forEach.call(document.querySelectorAll('.lcredo'), function (b) { b.onclick = function () { redoNote(P2, R.target, R.redo[+b.getAttribute('data-i')], b); }; });
        $id('lcclear').onclick = function (e) { e.preventDefault(); sessionStorage.removeItem('lslc-redo-' + cid); $id('lslc').remove(); };
        $id('lcnew').onclick = function (e) { e.preventDefault(); openLoc(); };
        return;
      }
    }
    return openLoc();
  }

  return { openDischarge: openDischarge, openLoc: openLocOrResume, notePages: notePages };
})();

// ---------- Treatment plans: who needs a plan or a review ----------
var TP = (function () {
  'use strict';
  // House rules (change here). PHP: DHS Partial Hospitalization rule says review
  // every 20 days of service; counted here as 20 weekdays. IOP: every 30 days
  // (CrossHope's usual "Date Next Review" pattern).
  var RULE = { PHP: { workdays: 20, label: 'every 20 service days' }, IOP: { days: 30, label: 'every 30 days' } };
  var SOON = 7; // "Due this week" window, in days
  var CACHE = 'lstp-cache-v1', TTL = 60 * 60 * 1000;
  var strip = function (s) { return String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); };
  var tok = function () { return document.querySelector('meta[name="csrf-token"]').content; };
  async function post(u, body) {
    var t = tok();
    var r = await fetch(u, { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-TOKEN': t, 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' }, body: '_token=' + encodeURIComponent(t) + '&' + body });
    if (!r.ok) throw new Error('LightningStep answered ' + r.status);
    return r.json();
  }
  function day(s) { var m = String(s || '').match(/(\d{4})-(\d{2})-(\d{2})/) || []; if (m[1]) return new Date(+m[1], m[2] - 1, +m[3]); m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? new Date(+m[3], m[1] - 1, +m[2]) : null; }
  function today() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function addWorkdays(d, n) { var x = new Date(d); while (n > 0) { x.setDate(x.getDate() + 1); if (x.getDay() % 6) n--; } return x; }
  function diff(a, b) { return Math.round((a - b) / 86400000); }
  function fmt(d) { return d ? (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear() : ''; }
  function shortName(n) { var p = n.split(/,\s*/); return p.length > 1 ? (p[1] + ' ' + p[0].charAt(0) + '.') : n; }

  async function load(force) {
    if (!force) { try { var c = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (c && Date.now() - c.t < TTL) return c.list; } catch (e) {} }
    var cen = await post('/home/census', 'draw=1&start=0&length=2000&programfilter%5B%5D=0');
    var pts = (cen.data || []).filter(function (r) {
      var p = strip(r.pgmname);
      return /cross/i.test(r.location || '') && /^(PHP|IOP)$/.test(p) && String(r.isdc) !== '1';
    }).map(function (r) {
      var a = String(r.name || '').match(/<a\b[^>]*>([\s\S]*?)<\/a>/i);
      return { c: r.client_id, n: strip(a ? a[1] : r.lnamefname), p: strip(r.pgmname), adm: day(r.datepgmadmission_for_sort || r.dateagencyadmission_for_sort), ep: day(r.current_episode_for_sort) };
    }).filter(function (r) { return !/^demo\b|,\s*demo\b/i.test(r.n); });
    var out = [], i = 0;
    async function one(r) {
      var j = await post('/txplan/datatable', 'client_id=' + r.c + '&draw=1&start=0&length=100');
      var since = r.ep || r.adm;
      var plans = (j.data || []).map(function (x) { return { id: x.id, d: day(x.datedoc), tpr: String(x.istpr) === '1', st: strip(x.status) }; })
        .filter(function (x) { return x.d && (!since || x.d >= addDays(since, -3)); })
        .sort(function (a, b) { return b.d - a.d || b.id - a.id; });
      var last = plans[0] || null, t = today(), o = { c: r.c, n: r.n, p: r.p, adm: r.adm && r.adm.getTime() };
      if (!last) { o.g = 'none'; o.days = r.adm ? diff(t, r.adm) : null; }
      else {
        var due = r.p === 'PHP' ? addWorkdays(last.d, RULE.PHP.workdays) : addDays(last.d, RULE.IOP.days);
        o.last = last.d.getTime(); o.kind = last.tpr ? 'Review' : 'Plan'; o.unsigned = last.st === 'Active';
        o.due = due.getTime(); o.days = diff(t, last.d); o.left = diff(due, t);
        o.g = o.left < 0 ? 'over' : (o.left <= SOON ? 'soon' : 'ok');
      }
      out.push(o);
    }
    var queue = pts.slice();
    async function worker() { while (queue.length) { var r = queue.shift(); try { await one(r); } catch (e) { out.push({ c: r.c, n: r.n, p: r.p, g: 'err' }); } } }
    await Promise.all([worker(), worker(), worker(), worker()]);
    try { localStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), list: out })); } catch (e) {}
    return out;
  }
  function count(list) { return list.filter(function (x) { return x.g === 'none' || x.g === 'over'; }).length; }

  async function badge(btn) {
    try { var l = await load(false); var n = count(l); btn.textContent = n ? 'Treatment plans (' + n + ')' : 'Treatment plans'; btn.style.background = n ? '#dc2626' : '#0e7490'; } catch (e) {}
  }

  async function startReview(o, msg) {
    msg.textContent = 'Opening ' + shortName(o.n) + '...';
    var h = await (await fetch('/client/index/' + o.c, { credentials: 'same-origin' })).text();
    var url = (h.match(/\/txplan\/create\/\d+\/1\?episodeId=\d+/) || [])[0];
    if (!url) { location.href = '/client/index/' + o.c + '?section=txplan'; return; }
    try { localStorage.removeItem(CACHE); } catch (e) {}
    location.href = url.replace(/&amp;/g, '&');
  }

  function open() {
    var old = document.getElementById('lstp'); if (old) { old.remove(); return; }
    var b = document.createElement('div'); b.id = 'lstp';
    b.style.cssText = 'position:fixed;right:18px;bottom:74px;z-index:2147483647;background:#fff;border:2px solid #0e7490;border-radius:12px;padding:16px;width:640px;max-width:calc(100vw - 40px);max-height:78vh;overflow:auto;font:15px system-ui,"Segoe UI",sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    b.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">Treatment plans</b><span><button type="button" id="lstpr" style="border:1px solid #ccc;background:#fff;border-radius:6px;padding:4px 10px;cursor:pointer;margin-right:6px">Refresh</button><button type="button" id="lstpx" style="font-size:22px;border:0;background:none;cursor:pointer" title="Close">&times;</button></span></div>' +
      '<div id="lstpm" style="margin:6px 0 10px;color:#555;font-size:13px">Checking every PHP and IOP patient on the census...</div><div id="lstpl"></div>';
    document.body.appendChild(b);
    b.querySelector('#lstpx').onclick = function () { b.remove(); };
    b.querySelector('#lstpr').onclick = function () { draw(true); };
    var msg = b.querySelector('#lstpm'), L = b.querySelector('#lstpl');
    async function draw(force) {
      L.innerHTML = ''; msg.textContent = 'Checking every PHP and IOP patient on the census...';
      var list;
      try { list = await load(force); } catch (e) { msg.textContent = 'Couldn\'t load the list (' + e.message + '). Make sure you\'re signed in, then click Refresh.'; return; }
      msg.textContent = list.length + ' PHP and IOP patients checked. PHP plans are reviewed ' + RULE.PHP.label + ', IOP ' + RULE.IOP.label + '. Oldest first.';
      var groups = [
        ['none', 'No plan yet', '#b91c1c', function (a, b) { return (a.adm || 0) - (b.adm || 0); }],
        ['over', 'Review overdue', '#dc2626', function (a, b) { return a.left - b.left; }],
        ['soon', 'Due this week', '#b45309', function (a, b) { return a.left - b.left; }],
        ['err', 'Couldn\'t check', '#555', null]
      ];
      var any = false;
      groups.forEach(function (g) {
        var rows = list.filter(function (x) { return x.g === g[0]; }); if (!rows.length) return; any = true;
        if (g[3]) rows.sort(g[3]);
        var h = document.createElement('div'); h.style.cssText = 'font-weight:700;color:' + g[2] + ';margin:12px 0 4px'; h.textContent = g[1] + ' (' + rows.length + ')'; L.appendChild(h);
        rows.forEach(function (o) {
          var d = document.createElement('div'); d.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 10px;border:1px solid #e5e7eb;border-left:4px solid ' + g[2] + ';border-radius:8px;margin:4px 0';
          var info = document.createElement('div');
          var nm = document.createElement('b'); nm.textContent = o.n; info.appendChild(nm);
          var sub = document.createElement('div'); sub.style.cssText = 'color:#555;font-size:13px';
          if (o.g === 'none') sub.textContent = o.p + ' · admitted ' + fmt(o.adm ? new Date(o.adm) : null) + (o.days != null ? ' (' + o.days + ' days ago)' : '') + ' · no treatment plan';
          else if (o.g === 'err') sub.textContent = o.p + ' · open the chart to check';
          else sub.textContent = o.p + ' · last ' + o.kind.toLowerCase() + ' ' + fmt(new Date(o.last)) + ' (' + o.days + ' days ago) · ' + (o.left < 0 ? 'was due ' + fmt(new Date(o.due)) : 'due ' + fmt(new Date(o.due))) + (o.unsigned ? ' · not signed yet' : '');
          info.appendChild(sub); d.appendChild(info);
          var btn = document.createElement('button'); btn.type = 'button';
          btn.style.cssText = 'white-space:nowrap;background:' + g[2] + ';color:#fff;border:0;border-radius:8px;padding:8px 12px;font-weight:600;cursor:pointer';
          if (o.g === 'none' || o.g === 'err' || o.unsigned) { btn.textContent = o.unsigned ? 'Finish and sign' : (o.g === 'none' ? 'Open plans' : 'Open chart'); btn.onclick = function () { location.href = '/client/index/' + o.c + '?section=txplan'; }; }
          else { btn.textContent = 'Update plan now'; btn.onclick = function () { startReview(o, msg).catch(function () { location.href = '/client/index/' + o.c + '?section=txplan'; }); }; }
          d.appendChild(btn); L.appendChild(d);
        });
      });
      if (!any) L.innerHTML = '<div style="padding:12px;background:#ecfdf5;border-radius:8px">Every PHP and IOP patient has a current plan. Nothing is due this week.</div>';
    }
    draw(false);
  }
  // Treatment plan page: check "Date Next Review" so LightningStep's own
  // "Treatment Plan Review Due Today" notification fires on the right day.
  // Shows a note under the field; nothing changes until staff click the button.
  async function program(cid) {
    try { var c = JSON.parse(localStorage.getItem(CACHE) || 'null'); var hit = c && (c.list || []).filter(function (x) { return String(x.c) === String(cid); })[0]; if (hit) return hit.p; } catch (e) {}
    var cen = await post('/home/census', 'draw=1&start=0&length=2000&programfilter%5B%5D=0');
    var row = (cen.data || []).filter(function (r) { return String(r.client_id) === String(cid) && String(r.isdc) !== '1'; })[0];
    if (!row) return '';
    var p = strip(row.pgmname);
    return /PHP/i.test(p) ? 'PHP' : (/IOP/i.test(p) ? 'IOP' : '');
  }
  function iso(d) { var m = d.getMonth() + 1, x = d.getDate(); return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (x < 10 ? '0' : '') + x; }
  function expected(p, plan) { return p === 'PHP' ? addWorkdays(plan, RULE.PHP.workdays) : (p === 'IOP' ? addDays(plan, RULE.IOP.days) : null); }
  async function reviewDate(doc) {
    doc = doc || document;
    var dd = doc.getElementById('datedoc'), dr = doc.getElementById('datereview');
    if (!dd || !dr || dr.disabled || dr.readOnly) return 'no-field';
    var cidEl = doc.querySelector('[name="client_id"]'); var cid = cidEl && cidEl.value;
    if (!cid) return 'no-client';
    var p = ''; try { p = await program(cid); } catch (e) {}
    if (!p) return 'no-program';
    var note = doc.getElementById('lstprd');
    if (!note) { note = doc.createElement('div'); note.id = 'lstprd'; dr.parentNode.appendChild(note); }
    function check() {
      var plan = day(dd.value), want = plan && expected(p, plan), have = day(dr.value);
      note.innerHTML = '';
      if (!want) { note.style.display = 'none'; return 'no-plan-date'; }
      note.style.cssText = 'margin-top:6px;padding:8px 10px;border-radius:8px;font:14px system-ui,"Segoe UI",sans-serif';
      var label = p + ' plans are reviewed ' + RULE[p].label + ', so the next review is due ' + fmt(want) + '.';
      var bad = !have || have <= plan;
      var t = doc.createElement('span');
      if (bad) {
        note.style.background = '#fef3c7'; note.style.border = '1px solid #f59e0b';
        t.textContent = (have ? 'Date Next Review is the same as the plan date. ' : 'Date Next Review is blank. ') + label + ' LightningStep reminds Connie on that date. ';
        note.appendChild(t);
        var b = doc.createElement('button'); b.type = 'button'; b.textContent = 'Set it to ' + fmt(want);
        b.style.cssText = 'background:#b45309;color:#fff;border:0;border-radius:6px;padding:5px 12px;font-weight:600;cursor:pointer';
        b.onclick = function () {
          dr.value = iso(want);
          dr.dispatchEvent(new Event('input', { bubbles: true })); dr.dispatchEvent(new Event('change', { bubbles: true }));
          var jq = doc.defaultView && doc.defaultView.jQuery; if (jq) { try { jq(dr).trigger('change'); } catch (e) {} }
          check();
        };
        note.appendChild(b);
        return 'flagged';
      }
      note.style.background = '#ecfdf5'; note.style.border = '1px solid #10b981';
      t.textContent = label + (have > want ? ' The date entered is later than that.' : ' LightningStep reminds Connie on the Date Next Review.');
      note.appendChild(t);
      return 'ok';
    }
    if (!dd.__lstprd) { dd.__lstprd = 1; dd.addEventListener('change', check); dr.addEventListener('change', check); }
    return check();
  }

  return { open: open, badge: badge, load: load, reviewDate: reviewDate, expected: expected };
})();

// ---------- Group attendance (2.4.0) ----------
// For the clinician. Marks PHP or IOP group attendance on LightningStep's own session screen route, under her own
// sign-in, so the group notes carry her name. Recorded and verified 7 Dec 2026 (Playwright, Demo patient):
//   POST /groupsession/markattendii {attendancetype_id 1 Present | 2 Absent, Excused | 3 Absent, Unexcused,
//     groupsession_id, secprovider_id 0, client_id, doc_id}. doc_id is 0 for a new mark (LightningStep makes the
//     group note) and the note's own id when a mark is changed (the same note is kept).
//   Present also marks the census day attended and makes the attendance row the biller sees (or reuses the one the
//   front desk made at check-in). Absent takes the census mark and that attendance row away, even when the front desk
//   checked the person in. Absent back to Present makes a new attendance row and keeps the note.
//   POST /groupsession/enrollclient {groupsession_id, client_id, groupdef_id, groupname} adds someone to the group list.
//   GET /groupsession/create/<groupdef> (37 PHP, 2 IOP) makes TODAY's session at once, with the right times and
//     length, the clicker as Provider #1 and today's census on its list. Only today: there is no date on it.
// Absent is refused here once the day is billed (the Attendance page shows "Charged"): the attendance row would go
// and leave the charge with nothing behind it. Tell Malky and Mendy instead.
var GA = (function () {
  var $id = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var tok = function () { return document.querySelector('meta[name="csrf-token"]').content; };
  var t12 = function (hm) { var m = String(hm || '').match(/^(\d{1,2}):(\d{2})/); if (!m) return String(hm || ''); var h = +m[1] % 24; return (h % 12 || 12) + ':' + m[2] + ' ' + (h < 12 ? 'AM' : 'PM'); };
  var usDate = function (iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[2] + '/' + m[3] + '/' + m[1] : String(iso || ''); };
  // 2.10.0 (Mendy, 24 Dec 2026, after Wednesday's attendance went on Christmas Eve's date): the clinic's closed days,
  // the list Tamara's Morning check (Office Tools 0.6.3, mcHolidays) and Abigail's dashboard use, except that those two
  // still count the day after Thanksgiving as closed until their own update: New Year's Day,
  // Memorial Day, July 4, Labor Day, Thanksgiving, Christmas Eve (weekdays only) and Christmas. A
  // Saturday holiday is kept the Friday before, a Sunday one the Monday after. Christmas on a Saturday is kept Friday
  // the 24th and Christmas Eve moves to Thursday the 23rd (Mendy, 17 Dec 2026). The day after Thanksgiving is open:
  // 11/27/2026 had both groups (Mendy, 24 Dec 2026), so it isn't on this list.
  function holidaysOf(y) {
    var nth = function (mo, dow, n) { if (n > 0) { var f = new Date(Date.UTC(y, mo, 1)); return new Date(Date.UTC(y, mo, 1 + (dow - f.getUTCDay() + 7) % 7 + 7 * (n - 1))); } var l = new Date(Date.UTC(y, mo + 1, 0)); return new Date(Date.UTC(y, mo, l.getUTCDate() - (l.getUTCDay() - dow + 7) % 7)); };
    var kept = function (d) { var w = d.getUTCDay(); if (w === 6) d.setUTCDate(d.getUTCDate() - 1); if (w === 0) d.setUTCDate(d.getUTCDate() + 1); return d; };
    var iso = function (d) { return d.toISOString().slice(0, 10); };
    var L = {}; L[iso(kept(new Date(Date.UTC(y, 0, 1))))] = 'New Year\'s Day'; L[iso(nth(4, 1, -1))] = 'Memorial Day'; L[iso(kept(new Date(Date.UTC(y, 6, 4))))] = 'Independence Day'; L[iso(nth(8, 1, 1))] = 'Labor Day';
    L[iso(nth(10, 4, 4))] = 'Thanksgiving';
    var ce = new Date(Date.UTC(y, 11, 24)); if (new Date(Date.UTC(y, 11, 25)).getUTCDay() === 6) L[iso(new Date(Date.UTC(y, 11, 23)))] = 'Christmas Eve'; else if (ce.getUTCDay() > 0 && ce.getUTCDay() < 6) L[iso(ce)] = 'Christmas Eve';
    L[iso(kept(new Date(Date.UTC(y, 11, 25))))] = 'Christmas';
    return L;
  }
  var holidayName = function (iso) { var y = +String(iso || '').slice(0, 4); return y ? holidaysOf(y)[iso] || holidaysOf(y + 1)[iso] || '' : ''; };
  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var isoDay = function (iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
  var weekdayName = function (iso) { var d = isoDay(iso); return d ? WEEKDAYS[d.getUTCDay()] : ''; };
  // "Wednesday 12/23/2026"
  var dayLabel = function (iso) { var w = weekdayName(iso); return (w ? w + ' ' : '') + usDate(iso); };
  // Why the clinic is closed on a day, '' when it's open: the holiday's name, or Saturday or Sunday.
  var closedWhy = function (iso) { var d = isoDay(iso); if (!d) return ''; var h = holidayName(iso); if (h) return h; var w = d.getUTCDay(); return w === 0 || w === 6 ? WEEKDAYS[w] : ''; };
  // The last open day before a day: Monday's is the Friday before, and a closed day is skipped. "YYYY-MM-DD" in and out.
  var lastOpenDay = function (iso) { var d = isoDay(iso); if (!d) return ''; for (var i = 0; i < 15; i++) { d.setUTCDate(d.getUTCDate() - 1); var s = d.toISOString().slice(0, 10); if (!closedWhy(s)) return s; } return ''; };
  var COLOR = '#15803d';
  var LOC = 21;
  var PKEY = 'lsga-program';
    var ATT_PROGRAMS = { PHP: { service: 219, groupdef: 37 }, IOP: { service: 20, groupdef: 2 } };
    var ATT_MARK = { 0: '', 1: 'Present', 2: 'Absent, excused', 3: 'Absent, unexcused' };
    var attStrip = function (s) { return String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#039;|&#39;/g, "'").replace(/\s+/g, ' ').trim(); };
    // "PHP", "IOP" or '' for any program name ("PHP.", "IOP. 1", "IOP (Cross Hope by Restaura)", "OBOT/OP" -> '')
    var attProgram = function (name) { var m = String(name || '').trim().match(/^(PHP|IOP)\b/i); return m ? m[1].toUpperCase() : ''; };
    // One key for a person's name, whatever the order: "Wizardtest, Demo", "demo wizardtest", "wizardtest|demo" -> "demo|wizardtest"
    var attNameKey = function (name) {
      var s = String(name || '').toLowerCase();
      var parts;
      if (s.indexOf('|') > -1) parts = s.split('|').reverse();
      else if (s.indexOf(',') > -1) { var c = s.split(','); parts = [c.slice(1).join(' '), c[0]]; }
      else parts = s.split(/\s+/);
      var w = parts.join(' ').replace(/[^a-z\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
      return w.length ? w[0] + '|' + w[w.length - 1] : '';
    };
    // "Wizardtest, Demo" -> "Demo W."
    var attShort = function (name) {
      var s = attStrip(name), first, last;
      if (s.indexOf(',') > -1) { last = s.split(',')[0].trim(); first = s.split(',').slice(1).join(' ').trim(); }
      else { var w = s.split(/\s+/); first = w[0] || ''; last = w[w.length - 1] || ''; }
      first = first.split(/\s+/)[0] || '';
      return (first + ' ' + (last ? last.charAt(0).toUpperCase() + '.' : '')).trim();
    };
    function parseEnrolledRows(rows) {
      return (rows || []).map(function (r) {
        var sel = String(r.program || '');
        var svc = (sel.match(/<option value='(\d+)'[^>]*selected/) || sel.match(/value='(\d+)'/) || [])[1];
        return { censusId: Number(r.census_id) || Number((String(r.enrollbutton || '').match(/value='(\d+)'/) || [])[1]) || 0, name: attStrip(r.name), program: attProgram(r.programname), programName: attStrip(r.programname), serviceId: Number(svc) || 0, attended: false, charged: false };
      }).filter(function (x) { return x.censusId; });
    }
    function parseAttendedRows(rows) {
      return (rows || []).map(function (r) {
        var b = String(r.unenrollbutton || '');
        return { censusId: Number((b.match(/value='(\d+)'/) || [])[1]) || 0, name: attStrip(r.name), program: attProgram(r.programname), programName: attStrip(r.programname), hours: attStrip(r.totalhours), attended: true, charged: /Charged/i.test(b) || /\bdisabled\b/.test(b.split('>')[0]) };
      }).filter(function (x) { return x.censusId; });
    }
    // The day's PHP and IOP sessions at one location, from listsupervisor's answer.
    function pickSessions(answer, locationId) {
      var list = (answer && answer.groupsessions) || [];
      if (!Array.isArray(list)) list = Object.keys(list).map(function (k) { return list[k]; });
      var out = { PHP: [], IOP: [] };
      list.forEach(function (s) {
        if (locationId && Number(s.location_id) !== Number(locationId)) return;
        var p = attProgram(s.groupname);
        if (p) out[p].push({ id: Number(s.id), date: String(s.datedoc || '').slice(0, 10), start: String(s.timestart || ''), stop: String(s.timestop || ''), groupName: attStrip(s.groupname), provider: attStrip(s.providername) });
      });
      return out;
    }
    // Everyone enrolled in a session, from the session page's html.
    function parseSessionRoster(html) {
      html = String(html || '');
      var out = [], seen = {}, re = /var at = "(\d+)";\s*var cid = "(\d+)";/g, m;
      while ((m = re.exec(html))) {
        var cid = m[2]; if (seen[cid]) continue; seen[cid] = 1;
        var nm = '', a, reA = new RegExp('<a href="/client/index/' + cid + '\\?section=notes">([^<]*)</a>', 'g');
        while ((a = reA.exec(html))) { if (attStrip(a[1])) { nm = attStrip(a[1]); break; } }
        var inq = (html.match(new RegExp('data-client_id="' + cid + '" data-inquiry_id="(\\d+)"')) || [])[1] || '';
        // The note's id: once a note exists the page has <input type="hidden" id="note_id<client>" name="note_id" value="<note>">
        // and the Participation button loses its data-note_id (seen 7 Dec 2026 after a mark); before that, btnpart<client> carries it (0).
        var note = (html.match(new RegExp('id="note_id' + cid + '"[^>]*value="(\\d+)"')) || html.match(new RegExp('data-note_id="(\\d+)"[^>]*data-client_id="' + cid + '"')) || html.match(new RegExp('id="btnpart' + cid + '"[^>]*data-note_id="(\\d+)"')) || html.match(new RegExp('btngoedit' + cid + '"[^>]*data-note_id="(\\d+)"')) || [])[1] || '0';
        out.push({ clientId: Number(cid), inquiryId: Number(inq) || 0, name: nm, mark: Number(m[1]), noteId: Number(note) || 0 });
      }
      return out;
    }
    // One row per person for a day and program: the census (marked or not) joined to the session's roster by name.
    function joinAttendance(enrolled, attended, roster, program) {
      var rows = [], byKey = {};
      enrolled.concat(attended).forEach(function (c) {
        if (program && c.program !== program) return;
        var k = attNameKey(c.name);
        if (byKey[k]) return; // the same person can't be both: the first answer wins
        var r = { key: k, name: c.name, short: attShort(c.name), program: c.program, censusId: c.censusId, serviceId: c.serviceId || 0, attended: c.attended, charged: c.charged, hours: c.hours || '', clientId: 0, inquiryId: 0, mark: 0, noteId: 0, enrolled: false };
        byKey[k] = r; rows.push(r);
      });
      (roster || []).forEach(function (p) {
        var k = attNameKey(p.name), r = byKey[k];
        if (!r) { r = { key: k, name: p.name, short: attShort(p.name), program: program || '', censusId: 0, serviceId: 0, attended: false, charged: false, hours: '', notOnCensus: true }; byKey[k] = r; rows.push(r); }
        r.clientId = p.clientId; r.inquiryId = p.inquiryId; r.mark = p.mark; r.noteId = p.noteId; r.enrolled = true;
      });
      rows.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0; });
      return rows;
    }
    // A past day is only safe to mark when the patient's newest admission had already started by then. LightningStep
    // files a new group note on the patient's CURRENT admission (seen 3 Dec 2026: Nickolas C.'s October notes landed on
    // his November admission), so a day from an earlier admission would get its note on the wrong one.
    // rows: /admission/getadmissionsdatatable's data (dateadmission 'YYYY-MM-DD', status). Returns the later start date, or ''.
    function admissionStartedAfter(rows, day) {
      var later = (rows || []).filter(function (a) { return !/error/i.test(attStrip(a.status)) && /^\d{4}-\d{2}-\d{2}/.test(String(a.dateadmission || '')) && String(a.dateadmission).slice(0, 10) > day; })
        .map(function (a) { return String(a.dateadmission).slice(0, 10); }).sort();
      return later.length ? later[later.length - 1] : '';
    }
  var state = { running: false, gen: 0, date: '', program: 'PHP', rows: [], sessions: { PHP: [], IOP: [] }, msg: '' };
  try { var sp = localStorage.getItem(PKEY); if (sp === 'PHP' || sp === 'IOP') state.program = sp; } catch (e) {}

  function todayCT() {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    var g = function (t) { return (p.find(function (x) { return x.type === t; }) || {}).value; };
    return g('year') + '-' + g('month') + '-' + g('day');
  }
  async function send(method, url, body) {
    var t = tok();
    var r = await fetch(url, { method: method, credentials: 'same-origin', headers: { 'X-CSRF-TOKEN': t, 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' }, body: body ? new URLSearchParams(Object.assign({ _token: t }, body)) : undefined });
    var txt = ''; try { txt = await r.text(); } catch (e) {}
    var j = null; try { j = JSON.parse(txt); } catch (e) {}
    return { ok: r.ok, status: r.status, json: j };
  }
  async function readJson(url, body) {
    var r = await send('POST', url, body);
    if (!r.ok || !r.json) throw new Error('LightningStep didn\'t answer ' + url + ' (' + (r.status || 'no answer') + ').');
    return r.json;
  }
  function session() { return (state.sessions[state.program] || [])[0] || null; }

  // Reads one day and program. reload() keeps the answer only if that day and program are still the chosen ones,
  // so a slow earlier read can't overwrite a newer one (seen in the 7 Dec test).
  async function reload() {
    var gen = ++state.gen, date = state.date, p = state.program;
    var r = await load(date, p);
    if (gen !== state.gen || date !== state.date || p !== state.program) return false;
    state.sessions = r.sessions; state.rows = r.rows; return true;
  }
  async function load(date, p) {
    var body = { location_id: LOC, datechosen: date, service_id: 0, draw: 1, start: 0, length: 2000 };
    var res = await Promise.all([
      readJson('/attendance/enrolleddatatable', body),
      readJson('/attendance/attendeddatatable', body),
      readJson('/groupsession/listsupervisor', { datestart: date, dateend: date, provider_id: 0, location_id: LOC, subprogram_id: 0 })
    ]);
    var sessions = pickSessions(res[2], LOC);
    var s = (sessions[p] || [])[0], roster = [];
    if (s) {
      var h = await (await fetch('/groupsession/' + s.id + '/edit', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } })).text();
      roster = parseSessionRoster(h);
    }
    var rows = joinAttendance(parseEnrolledRows(res[0].data), parseAttendedRows(res[1].data), roster, p);
    // 2.10.0 review: any day, not just today: a group made for a past day lists today's census, so someone on that day's
    // census who isn't on the group's list (they switched program since) still gets a client id and can be added.
    if (rows.some(function (r) { return !r.clientId && !r.notOnCensus; })) {
      try {
        var c = await readJson('/home/census', { draw: 1, start: 0, length: 2000, 'programfilter[]': 0 });
        var ids = {};
        // 2.11.0 (review): a name two people share on the census is never matched (the wrong person could be marked), as in Morning check 0.6.2.
        (c.data || []).forEach(function (r) { if (/cross\s*hope/i.test(String(r.location || ''))) { var k = attNameKey(r.lnamefname), v = { clientId: Number(r.client_id), inquiryId: Number(r.inquiry_id) }; ids[k] = ids[k] && ids[k].clientId !== v.clientId ? { dup: true } : v; } });
        rows.forEach(function (r) { var x = ids[r.key]; if (!r.clientId && x && !x.dup) { r.clientId = x.clientId; r.inquiryId = x.inquiryId; } });
      } catch (e) {}
    }
    return { sessions: sessions, rows: rows };
  }

  function markBtn(r, t, label) {
    var on = r.mark === t;
    var col = t === 1 ? '#15803d' : t === 2 ? '#b45309' : '#b91c1c';
    return '<button type="button" data-cid="' + r.clientId + '" data-t="' + t + '" style="padding:5px 10px;border-radius:6px;cursor:pointer;font-weight:600;border:2px solid ' + col + ';' + (on ? 'background:' + col + ';color:#fff' : 'background:#fff;color:' + col) + '"' + (on ? ' disabled' : '') + '>' + label + '</button>';
  }
  function rowHtml(r) {
    var who = esc(r.short) + (r.attended && !r.mark ? ' <span style="font-size:12px;color:#0369a1">(checked in)</span>' : '') + (r.charged ? ' <span style="font-size:12px;background:#fee2e2;color:#991b1b;border-radius:4px;padding:0 5px">Billed</span>' : '');
    var cells;
    if (r.notOnCensus) cells = r.mark || r.noteId ? '<td colspan="3" style="color:#b91c1c;padding:6px 4px">Not on the ' + esc(state.program) + ' census that day. Ask Mendy.</td>' : '<td colspan="3" style="color:#6b7280;padding:6px 4px">Not on the ' + esc(state.program) + ' census that day, so there is nothing to mark.</td>'; // 2.10.0
    else if (!r.enrolled) cells = '<td colspan="3" style="padding:6px 4px">' + (r.clientId && session() ? '<button type="button" data-add="' + r.clientId + '" style="padding:5px 10px;border-radius:6px;border:1px solid #0369a1;background:#fff;color:#0369a1;cursor:pointer">Add to this group</button>' : '<span style="color:#b45309">Not on this group\'s list. Ask Mendy.</span>') + '</td>';
    else cells = '<td style="padding:6px 4px">' + markBtn(r, 1, 'Present') + '</td><td style="padding:6px 4px">' + markBtn(r, 2, 'Absent excused') + '</td><td style="padding:6px 4px">' + markBtn(r, 3, 'Absent unexcused') + '</td>';
    var note = r.noteId ? '<a href="/groupnote/' + r.noteId + '/edit" target="_blank" rel="noopener" style="color:#1a73e8">Open note</a>' : '';
    return '<tr style="border-top:1px solid #e5e7eb"><td style="padding:6px 4px">' + who + '</td>' + cells + '<td style="padding:6px 4px">' + note + '</td></tr>';
  }
  // 2.4.2: read-only row while two groups exist for the day.
  function lockedRowHtml(r) {
    return '<tr style="border-top:1px solid #e5e7eb"><td style="padding:6px 4px">' + esc(r.short) + '</td><td colspan="3" style="padding:6px 4px;color:#555">' + (r.notOnCensus ? 'Not on the census that day' : r.mark ? esc(ATT_MARK[r.mark]) : 'Not marked') + '</td><td></td></tr>';
  }
  function tooManyGroups() { return (state.sessions[state.program] || []).length > 1; }
  function draw() {
    var body = $id('lsga-body'); if (!body) return;
    var p = state.program, s = state.sessions[p] || [], today = state.date === todayCT();
    [].forEach.call(document.querySelectorAll('#lsga [data-prog]'), function (b) { var on = b.getAttribute('data-prog') === p; b.style.background = on ? COLOR : '#fff'; b.style.color = on ? '#fff' : COLOR; });
    var why = closedWhy(state.date); // 2.10.0: the weekday, TODAY or PAST DAY, and a closed day, like the C.A. box
    var html = '<div id="lsga-day" data-day="' + esc(state.date) + '" data-prog="' + p + '" style="margin-top:6px">Showing <b>' + p + ', ' + esc(dayLabel(state.date)) + '</b> <b style="color:' + (today ? '#166534">TODAY' : '#92400e">PAST DAY') + '</b>' + (why ? ' <b style="color:#991b1b">Clinic closed: ' + esc(why) + '</b>' : '') + '</div>';
    // 2.5.8: the message stays in view at the top of the panel while scrolling a long list (a click at the bottom of a
    // 19-person PHP list used to answer 3,000 px above, out of sight).
    html += state.msg ? '<div id="lsga-msg" style="margin:6px 0;padding:8px 10px;border-radius:8px;background:#f1f5f9;position:sticky;top:-16px;z-index:3;border:2px solid #94a3b8;box-shadow:0 2px 6px rgba(0,0,0,.15);">' + state.msg + '</div>' : '';
    if (!s.length) {
      html += '<div style="margin-top:10px;padding:10px;border-radius:8px;background:#fffbeb;border:1px solid #f59e0b">No ' + p + ' group is set up for ' + esc(dayLabel(state.date)) + '.' +
        (today && why ? ' The clinic is closed today (' + esc(why) + '), so there is no group to make. Doing an earlier day? Pick that day above.' : today ? ' <button type="button" id="lsga-make" style="margin-left:6px;padding:6px 12px;border-radius:6px;border:0;background:' + COLOR + ';color:#fff;font-weight:600;cursor:pointer">Make today\'s ' + p + ' group</button><div style="font-size:13px;color:#555;margin-top:4px">It makes the new group with you as the provider and today\'s ' + p + ' patients on its list. This window stays open.</div>' : ' Only today\'s group can be made here. Ask Mendy for a past day.') + '</div>';
    } else if (s.length > 1) {
      // 2.4.2: two or more groups for one program and day. Marking is locked (7 Dec 2026: a second set of notes was made this way).
      html += '<div id="lsga-locked" style="margin-top:10px;padding:10px;border-radius:8px;background:#fef2f2;border:2px solid #b91c1c;color:#7f1d1d"><b>There are ' + s.length + ' ' + p + ' groups for ' + esc(usDate(state.date)) + '. Marking is locked.</b> Marking here would make a second note for the same patients. Tell Mendy which group stays.<ul style="margin:6px 0 0 18px;padding:0">' +
        s.map(function (x) { return '<li>' + esc(x.groupName) + ', ' + esc(t12(x.start)) + ' to ' + esc(t12(x.stop)) + ', provider ' + esc(x.provider || 'none') + ' <a href="/groupsession/' + x.id + '/edit" target="_blank" rel="noopener" style="color:#1a73e8">Open group ' + x.id + '</a></li>'; }).join('') + '</ul></div>';
    } else {
      var x = s[0];
      html += '<div style="margin-top:8px;color:#444">' + esc(x.groupName) + ', ' + esc(t12(x.start)) + ' to ' + esc(t12(x.stop)) + '. Provider: ' + esc(x.provider || 'none') + '. <a href="/groupsession/' + x.id + '/edit" target="_blank" rel="noopener" style="color:#1a73e8">Open the group</a></div>';
    }
    var locked = s.length > 1;
    var rows = state.rows || [];
    var unmarked = rows.filter(function (r) { return r.enrolled && !r.notOnCensus && !r.mark; });
    var marked = rows.filter(function (r) { return r.mark; }).length;
    html += '<div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><span style="color:#555">' + marked + ' of ' + rows.filter(function (r) { return !r.notOnCensus; }).length + ' marked</span>' +
      (s.length && !locked && unmarked.length ? '<button type="button" id="lsga-all" style="padding:6px 12px;border-radius:6px;border:0;background:' + COLOR + ';color:#fff;font-weight:600;cursor:pointer">Mark the ' + unmarked.length + ' not marked Present</button>' : '') + '</div>';
    html += rows.length ? '<table style="width:100%;border-collapse:collapse;margin-top:4px;font-size:15px">' + rows.map(locked ? lockedRowHtml : rowHtml).join('') + '</table>' : '<div style="color:#777;margin-top:8px">Nobody on the ' + p + ' census that day.</div>';
    body.innerHTML = html;
    var mk = $id('lsga-make'); if (mk) mk.onclick = makeToday;
    var all = $id('lsga-all'); if (all) all.onclick = function () { markAll(unmarked); };
    [].forEach.call(body.querySelectorAll('button[data-t]'), function (b) { b.onclick = function () { mark(Number(b.getAttribute('data-cid')), Number(b.getAttribute('data-t'))); }; });
    [].forEach.call(body.querySelectorAll('button[data-add]'), function (b) { b.onclick = function () { add(Number(b.getAttribute('data-add'))); }; });
  }
  async function refresh(msg) {
    var body = $id('lsga-body'); if (!body) return;
    if (msg !== undefined) state.msg = msg;
    body.innerHTML = '<div style="color:#555;margin-top:10px">Reading LightningStep...</div>';
    try { if (await reload()) draw(); }
    catch (e) { body.innerHTML = '<div style="color:#b91c1c;margin-top:10px">' + esc(e.message) + ' Make sure you are signed in, then click Check again.</div>'; }
  }
  function byClient(cid) { return (state.rows || []).filter(function (r) { return r.clientId === cid; })[0]; }

  // One mark, read back from the session page. Returns '' when it took, or the problem.
  async function markOne(r, t) {
    var s = session();
    if (!s) return 'no group that day';
    if (tooManyGroups()) return 'There are two ' + state.program + ' groups that day. Marking is locked until Mendy says which one stays.';
    if (t !== 1 && r.charged) return r.short + '\'s day is already billed. Tell Malky and Mendy before changing it.';
    if (state.date < todayCT()) {
      // A past day: only when the patient's newest admission had started by then (see admissionStartedAfter). Fails closed.
      var adm = await send('POST', '/admission/getadmissionsdatatable', { inquiry_id: r.inquiryId, client_id: r.clientId, profile: 'client', draw: 1 });
      if (!adm.ok || !adm.json || !Array.isArray(adm.json.data)) return 'Couldn\'t read ' + r.short + '\'s admissions, so this past day wasn\'t marked. Try again, or ask Mendy.';
      var later = admissionStartedAfter(adm.json.data, state.date);
      if (later) return r.short + ' has a newer admission (from ' + usDate(later) + '). LightningStep would put this day\'s note on the newer admission, so it wasn\'t marked. Ask Mendy.';
    }
    var a = await send('POST', '/groupsession/markattendii', { attendancetype_id: t, groupsession_id: s.id, secprovider_id: 0, client_id: r.clientId, doc_id: r.mark ? (r.noteId || 0) : 0 });
    if (!a.ok) return 'LightningStep didn\'t take the mark for ' + r.short + ' (' + a.status + ').';
    return '';
  }
  // 2.5.9: the marks on screen can be stale (someone else marked the same group meanwhile: the C.A. panel, another
  // computer). Read the group again right before saving; anyone whose mark changed is not touched and is shown in yellow.
  async function liveMarks() { var f = await load(state.date, state.program), m = {}; (f.rows || []).forEach(function (x) { if (x.clientId) m[x.clientId] = { mark: x.mark || 0, noteId: x.noteId }; }); return m; }
  var WARN = 'margin:6px 0;padding:8px 10px;border-radius:8px;background:#fef9c3;border:2px solid #ca8a04;color:#713f12';
  async function mark(cid, t) {
    if (state.running) return;
    var r = byClient(cid); if (!r || r.mark === t) return;
    if (t !== 1 && r.charged) { state.msg = '<span style="color:#b91c1c">' + esc(r.short) + '\'s day is already billed. Tell Malky and Mendy before changing it.</span>'; draw(); return; }
    if (r.mark && !confirm('Change ' + r.short + ' from ' + ATT_MARK[r.mark] + ' to ' + ATT_MARK[t] + '? The same note is kept.' + (t !== 1 ? ' The day comes off the census and out of billing.' : ''))) return;
    state.running = true;
    try {
      var live = (await liveMarks())[cid];
      if (live && live.mark !== (r.mark || 0)) {
        await reload(); state.msg = '<span style="' + WARN + '">⚠ ' + esc(r.short) + ' was just marked ' + esc(ATT_MARK[live.mark] || 'not marked') + ' by someone else (another screen). Nothing was changed. Look at the list again and click if you still want to change it.</span>'; draw(); return;
      }
      var err = await markOne(r, t);
      await reload();
      var now = byClient(cid);
      if (err) state.msg = '<span style="color:#b91c1c">' + esc(err) + '</span>';
      else if (now && now.mark === t) state.msg = '<b style="color:#15803d">' + esc(r.short) + ': ' + esc(ATT_MARK[t]) + '.</b>' + (now.noteId ? ' <a href="/groupnote/' + now.noteId + '/edit" target="_blank" rel="noopener" style="color:#1a73e8">Open the note</a> to write and sign it.' : '');
      else state.msg = '<span style="color:#b91c1c">' + esc(r.short) + ' doesn\'t show as ' + esc(ATT_MARK[t]) + ' yet. Click Check again, then tell Mendy if it still doesn\'t.</span>';
      draw();
    } catch (e) { state.msg = '<span style="color:#b91c1c">' + esc(e.message || e) + '</span>'; draw(); }
    finally { state.running = false; }
  }
  async function markAll(list) {
    if (state.running || !list.length) return;
    if (!confirm('Mark these ' + list.length + ' Present in the ' + state.program + ' group on ' + usDate(state.date) + '?\n\n' + list.map(function (r) { return r.short; }).join(', '))) return;
    state.running = true;
    var bad = [];
    try {
      var live = await liveMarks(), taken = list.filter(function (r) { return live[r.clientId] && live[r.clientId].mark !== (r.mark || 0); });
      if (taken.length) bad.push('Not touched, someone else marked them meanwhile: ' + taken.map(function (r) { return r.short; }).join(', ') + '.');
      list = list.filter(function (r) { return taken.indexOf(r) < 0; });
      for (var i = 0; i < list.length; i++) {
        state.msg = 'Marking ' + (i + 1) + ' of ' + list.length + '...'; draw();
        var err = await markOne(list[i], 1); if (err) bad.push(err);
      }
      await reload();
      var missed = list.filter(function (r) { var n = byClient(r.clientId); return !n || n.mark !== 1; });
      state.msg = missed.length || bad.length ? '<span style="color:#b91c1c">' + (list.length ? (list.length - missed.length) + ' of ' + list.length + ' marked Present. ' : '') + (missed.length ? 'Not marked: ' + esc(missed.map(function (r) { return r.short; }).join(', ')) + '. ' : '') + esc(bad.join(' ')) + '</span>' : '<b style="color:#15803d">All ' + list.length + ' marked Present.</b> Open each note to write and sign it.';
      draw();
    } catch (e) { state.msg = '<span style="color:#b91c1c">' + esc(e.message || e) + '</span>'; draw(); }
    finally { state.running = false; }
  }
  async function add(cid) {
    if (state.running) return;
    var r = byClient(cid), s = session(); if (!r || !s) return;
    if (tooManyGroups()) { state.msg = '<span style="color:#b91c1c">There are two ' + esc(state.program) + ' groups that day. Tell Mendy which one stays.</span>'; draw(); return; }
    state.running = true;
    try {
      var a = await send('POST', '/groupsession/enrollclient', { groupsession_id: s.id, client_id: cid, groupdef_id: ATT_PROGRAMS[state.program].groupdef, groupname: s.groupName });
      await reload();
      var now = byClient(cid);
      state.msg = now && now.enrolled ? esc(r.short) + ' is on the group list. Mark them now.' : '<span style="color:#b91c1c">Couldn\'t add ' + esc(r.short) + ' (' + a.status + '). Tell Mendy.</span>';
      draw();
    } catch (e) { state.msg = '<span style="color:#b91c1c">' + esc(e.message || e) + '</span>'; draw(); }
    finally { state.running = false; }
  }
  // 2.5.11: makes today's group without leaving the page. LightningStep's own address for it (the one its side menu
  // opens) makes the group and answers with the new group's page; its address carries the new group's id.
  // 2.5.12 (review of 2.5.11): the answer is only a hint. makeGroupToday below calls the group made only when today's
  // list shows exactly that group. A sign-in page means nothing was made; no answer at all means it may have been.
  async function createToday(p) {
    var MAYBE = ' Click Check again before trying again: the group may have been made anyway.';
    var r, h = '';
    try { r = await fetch('/groupsession/create/' + ATT_PROGRAMS[p].groupdef, { credentials: 'same-origin', cache: 'no-store' }); }
    catch (e) { throw new Error('LightningStep didn\'t answer (' + (e.message || e) + ').' + MAYBE); }
    var url = String(r.url || '');
    try { h = await r.text(); } catch (e) {}
    if (/\/(auth\/)?login(\/|\?|$)/i.test(url.replace(/^https?:\/\/[^\/]+/, '')) || (/name=["']password["']/i.test(h) && /login/i.test(url + h.slice(0, 4000)))) {
      var so = new Error('You\'re signed out of LightningStep, so no group was made. Sign in, then click Check again.'); so.signedOut = true; throw so;
    }
    if (!r.ok) throw new Error('LightningStep answered ' + r.status + '.' + MAYBE);
    var m = r.redirected ? url.match(/\/groupsession\/(\d+)\/edit(?:[?#]|$)/) : null; // live: the answer is the new group's page
    if (!m && (/id=["']groupsession_form["']/.test(h) || /action=["'][^"']*\/groupsession\/\d+["']/.test(h))) m = h.match(/name="groupsession_id"[^>]*value="(\d+)"/) || h.match(/value="(\d+)"[^>]*name="groupsession_id"/);
    if (!m) throw new Error('LightningStep didn\'t show a new group (no group page came back).' + MAYBE);
    return Number(m[1]);
  }
  // 2.5.12: one Make for both windows (C.A. box and Group attendance). Checks LightningStep before and again after the
  // question, makes the group in the background, and calls it made only when today's list shows exactly that group.
  // If LightningStep named a group that isn't in today's list, Make stays refused in every tab of this browser for the
  // day (a marker in localStorage), so a second click can't make a second group.
  var MADE_KEY = 'lsca-made|';
  // 2.10.0 second review: a marker is {id, kind, at, before}. id > 0: the group LightningStep named; -1: a group may
  // have been made and its number isn't known (before: today's group ids read just before the create). kind 't': made
  // by Make today; 'p': made for the last open day (it starts on today until its date moves). An older marker is just
  // the number (kind 't').
  function madeInfo(d, p) {
    try {
      var v = localStorage.getItem(MADE_KEY + d + '|' + p); if (!v) return null;
      if (/^-?\d+$/.test(v)) return Number(v) ? { id: Number(v), kind: 't', at: 0, before: null } : null;
      var o = JSON.parse(v); return o && o.id ? o : null;
    } catch (e) { return null; }
  }
  function madeGet(d, p) { var o = madeInfo(d, p); return o ? o.id : 0; }
  // 2.11.0 (review): a group made here for the last open day that still shows on today (its date hasn't moved yet), or a
  // Make whose group number isn't known. ids: today's group ids for p. Take attendance never marks into such a group.
  function madeWaiting(p, ids) { var o = madeInfo(todayCT(), p); return !!o && o.kind === 'p' && (o.id === -1 || (ids || []).indexOf(o.id) > -1); }
  function madeSet(d, p, id, kind, before) { try { if (id) localStorage.setItem(MADE_KEY + d + '|' + p, JSON.stringify({ id: id, kind: kind || 't', at: Date.now(), before: before || null })); else localStorage.removeItem(MADE_KEY + d + '|' + p); } catch (e) {} }
  function madeAge(o) { return o && o.at ? Date.now() - o.at : Infinity; }
  function pauseMs(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  function redText(t) { return '<span style="color:#b91c1c">' + esc(t) + '</span>'; }
  // ui: { date(): the window's chosen day, reload(): fresh read (false if the day or group changed), list(): that day's
  // groups for p, say(html): show a message }. Returns true only when the group is made and showing.
  async function makeGroupToday(p, ui) {
    var d = todayCT();
    if (ui.date() !== d) { ui.say(redText('Make works only for today. Pick today\'s date first.')); return false; }
    // 2.10.0: never on a day the clinic is closed (24 Dec 2026: Wednesday's attendance was put on a group made on Christmas Eve).
    var why = closedWhy(d);
    if (why) { ui.say(redText('The clinic is closed today (' + why + '), so no group is made here. Taking attendance for an earlier day? Pick that day first. If there really was a ' + p + ' group today, ask Mendy.')); return false; }
    async function check(after) {
      ui.say('Checking LightningStep...');
      if (!(await ui.reload()) || ui.date() !== d) { ui.say(redText('The day or group changed while checking. Nothing was made.')); return false; }
      await settleMade([d, lastOpenDay(d)], p); // second review 2: a -1 left by a past-day Make is settled here too
      var list = ui.list(), mk = madeGet(d, p);
      if (mk > 0 && list.some(function (s) { return s.id === mk; })) { madeSet(d, p, 0); mk = 0; }
      // 2.10.0 review: a group made here for the last open day keeps today's marker until it shows on that day
      if (mk > 0) { var lo = lastOpenDay(d); try { var los = pickSessions(await readJson('/groupsession/listsupervisor', { datestart: lo, dateend: lo, provider_id: 0, location_id: LOC, subprogram_id: 0 }), LOC)[p] || []; if (los.some(function (s) { return s.id === mk; })) { madeSet(d, p, 0); madeSet(lo, p, 0); mk = 0; } } catch (e) {} }
      if (mk === -1) { ui.say(redText(waitText(madeInfo(d, p) || madeInfo(lastOpenDay(d), p)))); return false; }
      if (mk) { ui.say(redText('A ' + p + ' group was made for today a short while ago ' + markerText(mk) + ', but it isn\'t showing in today\'s list. Don\'t make another one. Tell Mendy.')); return false; }
      if (list.length) { ui.say('Today\'s ' + p + ' group is already there' + (after ? ' (someone made it a moment ago)' : '') + '. Nothing new was made.'); return false; }
      return true;
    }
    if (!(await check(false))) return false;
    // 2.10.0: the day and date in the question, and a warning first when the last open day isn't finished.
    var warn = ''; if (ui.ask !== false && ui.lastDayWarn) { try { warn = (await ui.lastDayWarn(p)) || ''; } catch (e) { warn = ''; } }
    ui.say('');
    // 2.11.0: Take attendance asks once for both groups (ui.ask false) before it calls this for each one.
    if (ui.ask !== false && !confirm((warn ? 'WAIT: ' + warn + '\nIf you are taking attendance for that day, click Cancel and pick it first.\n\n' : '') +
      'Make the ' + p + ' group for TODAY, ' + dayLabel(d) + '?\n\nYou will be its provider.' + (warn ? '' : '\n\nTaking attendance for an earlier day? Click Cancel and pick that day first.'))) return false;
    if (!(await check(true))) return false; // the question can sit open for minutes: check again right before making
    ui.say('Making today\'s ' + p + ' group...');
    var id;
    try { id = await createToday(p); }
    catch (e) { if (!e.signedOut) { try { await ui.reload(); } catch (e2) {} } ui.say(redText(e.message || e)); return false; }
    madeSet(d, p, id); // cleared once today's list shows it
    var list = [];
    for (var i = 0; i < 2; i++) {
      try { await ui.reload(); } catch (e3) {}
      list = ui.list();
      if (list.some(function (s) { return s.id === id; })) break;
      if (i === 0) await new Promise(function (res) { setTimeout(res, 2000); });
    }
    var has = list.some(function (s) { return s.id === id; });
    if (has && list.length === 1) { madeSet(d, p, 0); return true; }
    if (list.length > 1) { madeSet(d, p, 0); ui.say(redText('There are now ' + list.length + ' ' + p + ' groups for today. Don\'t mark anyone yet. Tell Mendy which one stays.')); return false; }
    ui.say(redText('LightningStep answered with group ' + id + ', but it isn\'t showing for today at Cross Hope. Don\'t click Make again. Tell Mendy.'));
    return false;
  }
  // 2.10.0 review: today's group ids for p, or null when they couldn't be read.
  async function todayIds(p) {
    try { var d = todayCT(); return (pickSessions(await readJson('/groupsession/listsupervisor', { datestart: d, dateend: d, provider_id: 0, location_id: LOC, subprogram_id: 0 }), LOC)[p] || []).map(function (s) { return s.id; }); } catch (e) { return null; }
  }
  // A marker of -1: a group may have been made and its number isn't known.
  function markerText(mk) { return mk > 0 ? '(LightningStep group ' + mk + ')' : '(LightningStep didn\'t answer, so its number isn\'t known)'; }
  // Second review 2: a -1 marker is settled by a later look at today's groups. A group that wasn't there before the
  // create is the one; nothing new 2 minutes after the create means nothing was made.
  async function settleMade(days, p) {
    var o = null; days.forEach(function (k) { var x = madeInfo(k, p); if (x && x.id === -1 && !o) o = x; });
    if (!o || !o.before) return;
    var now = await todayIds(p); if (!now) return;
    var fresh = now.filter(function (x) { return o.before.indexOf(x) < 0; });
    days.forEach(function (k) {
      var x = madeInfo(k, p); if (!x || x.id !== -1) return;
      if (fresh.length) madeSet(k, p, fresh[0], x.kind, x.before);
      else if (madeAge(x) > 120000) madeSet(k, p, 0);
    });
  }
  function waitText(o) {
    return madeAge(o) <= 120000 ? 'LightningStep may still be making the group from a moment ago. Wait 2 minutes, then click Make again: the box looks first and won\'t make a second one.'
      : 'A group may have been made a while ago and today\'s groups couldn\'t be checked. Click Check again. If this stays, tell Mendy.';
  }
  // 2.10.0: the last open day's group, made the way LightningStep's own group page does it (recorded 24 Dec 2026 on
  // demo patients, docs/recording-past-day-group-2026-12-24.md): the group is made for today (create, as above), then its
  // date box saves the day: POST /groupsession/autoupdategrpsession {doc_id, fieldname datedoc, fieldval} answers
  // {"responseText":"Success","fieldname":"datedoc",...}. Notes and attendance marked in it land on that day.
  // Only for the last open day before today, only when that day has no group, and never for a closed day.
  // ui: as makeGroupToday's. Returns true only when that day's list shows exactly the new group.
  async function makeGroupFor(day, p, ui) {
    var today = todayCT(), last = lastOpenDay(today);
    if (ui.date() !== day) { ui.say(redText('The day changed. Nothing was made.')); return false; }
    if (day !== last || closedWhy(day)) { ui.say(redText('Only the last open day\'s group (' + dayLabel(last) + ') can be made here. Ask Mendy for ' + dayLabel(day) + '.')); return false; }
    async function check(after) {
      ui.say('Checking LightningStep...');
      if (!(await ui.reload()) || ui.date() !== day) { ui.say(redText('The day or group changed while checking. Nothing was made.')); return false; }
      await settleMade([day, today], p);
      // second review 5: a marker Make today left is done once that group shows on today
      var mt = madeInfo(today, p);
      if (mt && mt.kind === 't' && mt.id > 0) { var tl = await todayIds(p); if (tl && tl.indexOf(mt.id) >= 0) madeSet(today, p, 0); }
      var list = ui.list(), mk = madeGet(day, p) || madeGet(today, p);
      // review: a group has one date, so once the marked group shows on this day both markers are done
      if (mk > 0 && list.some(function (s) { return s.id === mk; })) { madeSet(day, p, 0); madeSet(today, p, 0); mk = 0; }
      if (mk === -1) { ui.say(redText(waitText(madeInfo(day, p) || madeInfo(today, p)))); return false; }
      if (mk) { ui.say(redText('A ' + p + ' group was made a short while ago ' + markerText(mk) + ', but it isn\'t showing on ' + dayLabel(day) + '. Don\'t make another one. Tell Mendy.')); return false; }
      if (list.length) { ui.say(dayLabel(day) + '\'s ' + p + ' group is already there' + (after ? ' (someone made it a moment ago)' : '') + '. Nothing new was made.'); return false; }
      return true;
    }
    if (!(await check(false))) return false;
    ui.say('');
    if (!confirm('Make the ' + p + ' group for ' + dayLabel(day).toUpperCase() + ', a past day?\n\nOnly do this if that group met and nobody made it in LightningStep. You will be its provider.')) return false;
    if (!(await check(true))) return false;
    // review 1 and 2: today's groups first, so a group made without an answer, or an old group handed back, is caught.
    var before = await todayIds(p);
    if (!before) { ui.say(redText('Couldn\'t read today\'s groups, so nothing was made. Click Check again.')); return false; }
    madeSet(day, p, -1, 'p', before); madeSet(today, p, -1, 'p', before); // held shut from before the create, in every tab of this browser
    ui.say('Making ' + dayLabel(day) + '\'s ' + p + ' group...');
    var id, after, fresh;
    try { id = await createToday(p); }
    catch (e) {
      if (e.signedOut) { madeSet(day, p, 0); madeSet(today, p, 0); ui.say(redText(e.message || e)); return false; }
      // second review 1: LightningStep can still make the group after its answer is lost (a slow 504), so look twice
      for (var k = 0; k < 2; k++) {
        if (k) await pauseMs(3000);
        after = await todayIds(p); fresh = after ? after.filter(function (x) { return before.indexOf(x) < 0; }) : null;
        if (fresh && fresh.length) break;
      }
      try { await ui.reload(); } catch (e2) {}
      if (fresh && fresh.length) { madeSet(day, p, fresh[0], 'p', before); madeSet(today, p, fresh[0], 'p', before); ui.say(redText('LightningStep made a ' + p + ' group on TODAY, ' + dayLabel(today) + ' (group ' + fresh[0] + '), but didn\'t answer the box. Don\'t mark anyone in it. Tell Mendy.')); return false; }
      // nothing new yet: the hold (-1) stays; the next click looks again and clears it after 2 minutes with nothing new
      ui.say(redText('LightningStep didn\'t answer (' + String(e.message || e).split('.')[0] + ')' + (fresh ? ' and no new group shows on today yet.' : ' and today\'s groups couldn\'t be read.') + ' It may still be making one. Wait 2 minutes, then click Make again: the box looks first and won\'t make a second group.'));
      return false;
    }
    if (before.indexOf(id) >= 0) {
      after = await todayIds(p); fresh = after ? after.filter(function (x) { return before.indexOf(x) < 0; }) : null;
      if (fresh && fresh.length) { madeSet(day, p, fresh[0], 'p', before); madeSet(today, p, fresh[0], 'p', before); } else if (fresh) { madeSet(day, p, 0); madeSet(today, p, 0); }
      ui.say(redText('LightningStep answered with today\'s existing ' + p + ' group (group ' + id + ') instead of a new one. Nothing was moved. Tell Mendy.'));
      return false;
    }
    madeSet(day, p, id, 'p', before); madeSet(today, p, id, 'p', before);
    // second review 6: only a group that is new in today's Cross Hope list for this program is moved
    var tnow = null;
    for (var k2 = 0; k2 < 2; k2++) { if (k2) await pauseMs(2000); tnow = await todayIds(p); if (tnow && tnow.indexOf(id) >= 0) break; }
    if (!tnow || tnow.indexOf(id) < 0) { try { await ui.reload(); } catch (e7) {} ui.say(redText('LightningStep answered with group ' + id + ', but it isn\'t in today\'s ' + p + ' list at Cross Hope, so nothing was moved. Don\'t click Make again. Tell Mendy.')); return false; }
    // review 2: only a new, empty group is moved.
    var roster = null;
    try { var gr = await fetch('/groupsession/' + id + '/edit', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } }); if (gr.ok) roster = parseSessionRoster(await gr.text()); } catch (e3) { roster = null; }
    if (!roster) { ui.say(redText('LightningStep made group ' + id + ' on today, but its page couldn\'t be read, so its date wasn\'t moved. Don\'t mark anyone in it. Tell Mendy.')); return false; }
    if (roster.some(function (r) { return r.mark || r.noteId; })) { ui.say(redText('Group ' + id + ' already has people marked in it, so its date wasn\'t moved. Don\'t mark anyone in it. Tell Mendy.')); return false; }
    var mv = null;
    try { mv = await send('POST', '/groupsession/autoupdategrpsession', { doc_id: id, fieldname: 'datedoc', fieldval: day }); } catch (e4) { mv = null; }
    var moved = !!(mv && mv.ok && mv.json && /^success$/i.test(String(mv.json.responseText || '')));
    if (!moved) {
      var why = mv && mv.json && mv.json.message ? ' LightningStep said: ' + attStrip(mv.json.message) + '.' : '';
      ui.say(redText('LightningStep made a ' + p + ' group (group ' + id + '), but it is still on today, ' + dayLabel(today) + ', not ' + dayLabel(day) + '.' + why + ' Don\'t mark anyone in it. Tell Mendy.'));
      try { await ui.reload(); } catch (e5) {}
      return false;
    }
    var list = [];
    for (var i = 0; i < 2; i++) {
      try { await ui.reload(); } catch (e6) {}
      list = ui.list();
      if (list.some(function (s) { return s.id === id; })) break;
      if (i === 0) await new Promise(function (res) { setTimeout(res, 2000); });
    }
    var has = list.some(function (s) { return s.id === id; });
    if (has) { madeSet(day, p, 0); madeSet(today, p, 0); } // review 5: it shows on its day, so neither day stays shut
    if (has && list.length === 1) return true;
    if (list.length > 1) { ui.say(redText('There are now ' + list.length + ' ' + p + ' groups for ' + dayLabel(day) + '. Don\'t mark anyone yet. Tell Mendy which one stays.')); return false; }
    ui.say(redText('LightningStep moved group ' + id + ' to ' + dayLabel(day) + ', but it isn\'t showing there. Don\'t click Make again. Tell Mendy.'));
    return false;
  }
  async function makeToday() {
    if (state.running) return;
    var p = state.program;
    state.running = true;
    try {
      var ok = await makeGroupToday(p, { date: function () { return state.date; }, reload: reload, list: function () { return state.sessions[p] || []; }, say: function (h) { state.msg = h; draw(); } });
      if (ok) state.msg = '<b style="color:#15803d">Today\'s ' + p + ' group is made, with you as its provider.</b>';
    } catch (e) { state.msg = redText(e.message || e); }
    finally { state.running = false; draw(); }
  }

  function open() {
    var old = $id('lsga');
    if (old) { if (!state.running) old.remove(); return; }
    state.date = todayCT(); state.msg = '';
    var b = document.createElement('div'); b.id = 'lsga';
    b.style.cssText = 'position:fixed;top:40px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;border:3px solid ' + COLOR + ';border-radius:12px;padding:16px;width:min(820px,96vw);max-height:88vh;overflow:auto;font:15px system-ui,"Segoe UI",sans-serif;color:#111;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    b.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">Group attendance</b><span><button type="button" id="lsga-again" style="border:1px solid #ccc;background:#fff;border-radius:6px;padding:4px 10px;cursor:pointer;margin-right:6px">Check again</button><button type="button" id="lsga-x" style="font-size:22px;border:0;background:none;cursor:pointer" title="Close">&times;</button></span></div>' +
      '<div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">Day: <input type="date" id="lsga-date" max="' + state.date + '" value="' + state.date + '" style="font-size:15px;padding:3px 6px">' +
      '<button type="button" data-prog="PHP" style="padding:5px 14px;border-radius:16px;border:2px solid ' + COLOR + ';font-weight:600;cursor:pointer">PHP</button><button type="button" data-prog="IOP" style="padding:5px 14px;border-radius:16px;border:2px solid ' + COLOR + ';font-weight:600;cursor:pointer">IOP</button></div>' +
      '<div id="lsga-body"></div>' +
      '<div style="margin-top:12px;color:#555;font-size:13px">Present makes the group note for you to write and sign (Open note), and counts the day for billing. Absent takes the day off the census and out of billing. "(checked in)" means the front desk checked them in. Mark them here too.</div>';
    document.body.appendChild(b);
    $id('lsga-x').onclick = function () { if (state.running) { alert('Still working. Please wait until it finishes.'); return; } b.remove(); };
    $id('lsga-again').onclick = function () { if (!state.running) refresh(''); };
    $id('lsga-date').onchange = function () {
      var v = this.value;
      if (state.running || !/^\d{4}-\d{2}-\d{2}$/.test(v) || v > todayCT()) { this.value = state.date; return; } // 2.5.12: not while working
      state.date = v; refresh('');
    };
    [].forEach.call(b.querySelectorAll('[data-prog]'), function (x) { x.onclick = function () {
      if (state.running) return;
      state.program = x.getAttribute('data-prog');
      try { localStorage.setItem(PKEY, state.program); } catch (e) {}
      refresh('');
    }; });
    refresh('');
  }

  return { open: open, busy: function () { return !!state.running; }, api: { load: load, send: send, readJson: readJson, createToday: createToday, makeGroupToday: makeGroupToday, makeGroupFor: makeGroupFor, madeWaiting: madeWaiting, holidayName: holidayName, closedWhy: closedWhy, lastOpenDay: lastOpenDay, dayLabel: dayLabel, weekdayName: weekdayName, todayCT: todayCT, admissionStartedAfter: admissionStartedAfter, usDate: usDate, t12: t12, esc: esc, ATT_MARK: ATT_MARK, ATT_PROGRAMS: ATT_PROGRAMS, attStrip: attStrip }, _t: { attNameKey: attNameKey, attShort: attShort, parseEnrolledRows: parseEnrolledRows, parseAttendedRows: parseAttendedRows, pickSessions: pickSessions, parseSessionRoster: parseSessionRoster, joinAttendance: joinAttendance } };
})();

// ---------- for C.A. (2.5.0, 8 Dec 2026) ----------
// One panel that runs a day's PHP or IOP group from start to finish, for a clinical assistant (C.A.):
//   1. Attendance: everyone here by default, a quick "who wasn't there" pick, then one Save.
//   2. Group note: the topic, the overall summary and the group text are written once and go into every
//      present patient's note, with each patient's participation, own line and treatment plan objectives.
//      Absent patients get the absence line. Each note is SAVED but never signed: Sign and Lock is the
//      clinician's (LightningStep refuses it for anyone who isn't the group's provider anyway).
//   3. Individual notes: opens each patient's Individual Note, dated for the group's day, ready to write.
// Routes, recorded 8 Dec 2026 on Demo Wizardtest in session 1644 (Playwright, Mendy's login):
//   POST /groupsession/markattendii {attendancetype_id, groupsession_id, secprovider_id 0, client_id, doc_id}
//   GET  /groupnote/<id>/edit -> form #frmgroup; Save = POST that form (_method PUT) without dss. Saved unsigned.
//        The note's own ognote is overwritten on save from the session's ognote (seen: set, then cleared), so the
//        overall summary is written on the session: POST /groupsession/autoupdategrpsession {doc_id, fieldname, fieldval}.
//   POST /txplan/addaddressed {note_id, objective_id, modelname groupnote, client_id} (LightningStep's own + button)
//   GET  /listnote/<client>/create/prognote/edit?episodeId=<ep> makes an Individual Note draft and opens it.
var CA = (function () {
  var A = GA.api, esc = A.esc;
  var $id = function (id) { return document.getElementById(id); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var strip = A.attStrip;
  var COLOR = '#9333ea', LOC = 21;
  var PARTS = ['Active/Engaged', 'Passive', 'Inattentive', 'Inactive/Disengaged', 'N/A'];
  var ABS_TEXT = { 2: 'Client was absent from group today (excused).', 3: 'Client was absent from group today (unexcused).' };
  var LINE = 'Individual participation and response: ';
  // 2.9.0 (Abigail, through Mendy, 17 Dec 2026): why someone wasn't there. The C.A. picks it when she marks them absent,
  // and it goes on the absence note before the provider signs: "Client was absent from group today (excused). Reason:
  // Hospital." Tamara's morning check (Office Tools) reads it back and fills the gaps.
  // 2.9.3 (Mendy, 22 Dec 2026): three more excused reasons for a stay away the person comes back from. The CEO
  // dashboard leaves these days out of the attendance rate (away days). Same list and order as its ceo-web/daycheck.js.
  var REASONS = { 2: ['Sick or medical', 'Hospital', 'Court or legal', 'Family emergency', 'Transportation', 'Work', 'Psychiatric or detox stay', 'Jail or lockup', 'Out of town (family visit)'], 3: ['No call, no show', 'Left early', 'Refused group'] };
  var ABS_RE = /^Client was absent from group today \((excused|unexcused)\)\.(?:\s*Reason:\s*(.{1,120}?)\.?)?$/i;
  // Text this panel wrote: the absence line (with or without a reason), or a group note with the individual line in it.
  function isAbs(d) { return ABS_RE.test(strip(d)); }
  function absMark(d) { var m = strip(d).match(ABS_RE); return m ? (/^un/i.test(m[1]) ? 3 : 2) : 0; }
  function absReason(d) { var m = strip(d).match(ABS_RE); return m && m[2] ? m[2].trim() : ''; }
  function cleanReason(v) { return String(v == null ? '' : v).replace(/[<>]/g, '').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim().slice(0, 100); } // 2.9.2: no < > (they don't come back)
  // The reason for someone not there: a pick in this panel that hasn't reached the note yet (blank = picked "Not known
  // yet"), else what their note says for the same mark (so a reason Tamara added is never wiped).
  // 2.9.1 (live test 17 Dec 2026): a pick waits only until it is on the note. Then the note is what counts, so a reason
  // someone changes later (Tamara's Morning check) is shown, and an old pick kept in this tab never writes over it.
  //   reasons[cid]  the pick waiting to go on the note
  //   rwas[cid]     the reason the note had when she first picked (a different reason put on after that wins)
  //   rmark[cid]    the mark she picked it for (a mark changed somewhere else drops the pick)
  var own = function (o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); };
  // What the note says: read in step 2 (info), or looked at in step 1 (peek). null = not read.
  function noteData(cid) { var n = st.notes[cid]; return n && n.info ? n.info.data : n && typeof n.peek === 'string' ? n.peek : null; }
  function reasonOf(cid, mark, dr) {
    var d = dr || draft(), R = d.reasons || {};
    // 2.9.2 (review): a pick made for another mark, or an excused reason on someone unexcused (and the other way), is
    // never used: the note's own reason counts then.
    if (own(R, cid) && !(own(d.rmark, cid) && d.rmark[cid] && d.rmark[cid] !== mark) && (REASONS[mark === 2 ? 3 : 2] || []).indexOf(cleanReason(R[cid])) < 0) return cleanReason(R[cid]);
    var t = noteData(cid); return t !== null && absMark(t) === mark ? absReason(t) : '';
  }
  function markOf(cid) { if (st.want[cid]) return st.want[cid]; var r = people().filter(function (x) { return x.clientId === cid; })[0]; return r ? r.mark || 0 : 0; }
  function dropPick(d, cid) { if (d.reasons) delete d.reasons[cid]; if (d.rwas) delete d.rwas[cid]; if (d.rmark) delete d.rmark[cid]; }
  // A preset reason of the other kind (an excused reason on someone now unexcused) is dropped when the mark changes.
  function fitReason(cid, t) {
    var d = draft(); if (!own(d.reasons, cid)) return;
    var v = d.reasons[cid];
    if (t === 1 || (REASONS[t === 2 ? 3 : 2] || []).indexOf(v) >= 0) dropPick(d, cid); else { d.rmark = d.rmark || {}; d.rmark[cid] = t; }
    saveDraft(d);
  }
  // 2.9.1: the note now says what she picked: the pick is done.
  function donePick(cid, data, mark) {
    var d = draft(); if (!own(d.reasons, cid)) return;
    if (absMark(data) === mark && absReason(data) === cleanReason(d.reasons[cid])) { dropPick(d, cid); saveDraft(d); }
  }
  // 2.9.1: before a pick goes on the note: if someone else changed the mark or put a different reason on the note after
  // she picked, theirs wins and her pick is dropped (she sees theirs in the box, and a line says so).
  function stalePick(r, info, dr) {
    var d = draft(), cid = r.clientId; if (!own(d.reasons, cid)) return '';
    var pick = cleanReason(d.reasons[cid]), was = own(d.rwas, cid) && d.rwas[cid] !== null ? cleanReason(d.rwas[cid]) : '';
    var cur = isAbs(info.data) ? cleanReason(absReason(info.data)) : '';
    var why = own(d.rmark, cid) && d.rmark[cid] && d.rmark[cid] !== r.mark ? 'was changed to ' + LBL[r.mark] + ' by someone else' :
      cur && cur !== pick && cur !== was ? 'got the reason "' + cur + '" from someone else' : '';
    if (!why) return '';
    dropPick(d, cid); saveDraft(d); if (dr) dropPick(dr, cid);
    return r.short + ' ' + why + ' after you picked "' + (pick || 'Not known yet') + '". Theirs is kept. Pick again if yours is right.';
  }
  function reasonPick(cid, t) {
    var cur = reasonOf(cid, t), list = REASONS[t] || [], other = !!cur && list.indexOf(cur) < 0, typing = other || !!st.otherOpen[cid];
    // 2.9.2 (review): step 1 waits until it has read what the note says, so a pick is never made against a reason it hasn't seen
    var r0 = byClient(cid), reading = st.step === 1 && r0 && r0.noteId && (r0.mark === 2 || r0.mark === 3) && noteData(cid) === null && !(st.notes[cid] || {}).peekErr;
    var n0 = st.notes[cid] || {};
    if (st.step === 1 && r0 && r0.mark === t && n0.peekSigned) { var w0 = cur || absReason(noteData(cid) || ''); return '<span style="font-size:14px;color:#374151">Signed. ' + (w0 ? 'Reason on it: ' + esc(w0) : 'No reason on it') + '</span>'; }
    return '<span style="font-size:14px;color:#374151">Reason <select data-reason="' + cid + '" data-mark="' + t + '"' + (reading ? ' disabled title="Reading the note..."' : '') + ' style="font-size:14px">' +
      '<option value="">Not known yet</option>' + list.map(function (o) { return '<option' + (o === cur ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') +
      '<option value="*"' + (typing ? ' selected' : '') + '>Other (type it)</option></select>' +
      (typing ? ' <input data-reason-other="' + cid + '" data-mark="' + t + '" maxlength="100" value="' + esc(other ? cur : '') + '" placeholder="Type the reason" style="font-size:14px;padding:3px 6px;border:1px solid #bbb;border-radius:6px;min-width:220px">' : '') + (reading ? ' <span style="font-size:12px;color:#777">reading the note...</span>' : '') + '</span>';
  }
  // Step 1 keeps the pick for the day (it goes on the note in step 2); step 2 saves it to the note at once.
  function setReason(cid, v, saveNow, shown) {
    var d = draft(); d.reasons = d.reasons || {}; d.rwas = d.rwas || {}; d.rmark = d.rmark || {};
    if (!own(d.rwas, cid)) { var t = noteData(cid); d.rwas[cid] = t === null ? null : absReason(t); } // 2.9.1
    d.reasons[cid] = cleanReason(v); d.rmark[cid] = shown || markOf(cid); // 2.9.2: the mark the box was shown for, not an unsaved click
    AS.keptMsg = ''; // 2.9.2: a new pick clears the "Theirs is kept" line
    saveDraft(d);
    if (saveNow) { queueSave(cid, 300); return; }
    draw();
    // 2.9.2 (review): in step 1, a pick for someone already saved absent (no new mark waiting) goes on the note now,
    // so closing the panel or changing the day can't lose it. A pick for a new mark waits for Save attendance.
    var r = byClient(cid);
    if (r && r.noteId && (r.mark === 2 || r.mark === 3) && (!st.want[cid] || st.want[cid] === r.mark) && (shown || r.mark) === r.mark) savePickNow(cid);
  }
  async function savePickNow(cid) {
    var n = st.notes[cid] = st.notes[cid] || {};
    if (!n.info) { await refill(); if (!n.info) { st.msg = '<span style="color:#b91c1c">' + esc((byClient(cid) || {}).short || '') + ': couldn\'t read the note, so the reason wasn\'t saved yet. Click Check again.</span>'; draw(); return; } }
    if (n.part === undefined) n.part = 'N/A';
    queueSave(cid, 0);
  }
  // 2.9.1: step 1 shows the reason already on each saved absence's note (Tamara's, or one picked earlier). A light read:
  // only the text, kept apart from step 2's own reads.
  async function peekAbsent() {
    var gen = st.gen, list = absent().filter(function (r) { var n = st.notes[r.clientId]; return r.noteId && !(n && (n.info || typeof n.peek === 'string')); });
    if (!list.length) return;
    for (var i = 0; i < list.length; i++) {
      var n = st.notes[list[i].clientId] = st.notes[list[i].clientId] || {};
      try { var info = await readNote(list[i].noteId); if (gen !== st.gen) return; n.peek = info.data; n.peekSigned = info.signed; n.peekErr = ''; } catch (e) { n.peekErr = e.message || String(e); } // 2.9.2: an unread note doesn't hold the box shut
    }
    if (gen === st.gen && st.step === 1) draw();
  }
  function wireReasons(saveNow) {
    [].forEach.call(document.querySelectorAll('#lsca [data-reason]'), function (sel) { sel.onchange = function () {
      var cid = Number(sel.getAttribute('data-reason'));
      if (sel.value === '*') { st.otherOpen[cid] = true; draw(); var i = document.querySelector('#lsca [data-reason-other="' + cid + '"]'); if (i) i.focus(); return; }
      st.otherOpen[cid] = false; setReason(cid, sel.value, saveNow, Number(sel.getAttribute('data-mark')) || 0); if (saveNow) draw();
    }; });
    [].forEach.call(document.querySelectorAll('#lsca [data-reason-other]'), function (i) { i.onchange = function () { setReason(Number(i.getAttribute('data-reason-other')), i.value, saveNow, Number(i.getAttribute('data-mark')) || 0); }; });
  }
  var OURS = /Individual participation and response\s*:/i;
  // A note in this panel's shape: the group part, then "Individual participation and response:" and the patient's line.
  function splitOurs(d) { var t = String(d || ''), i = t.search(OURS); if (i < 0) return null; return { group: t.slice(0, i).trim(), line: t.slice(i).replace(OURS, '').trim() }; }
  // The note must belong to this group and carry this program's service (IOP 20, PHP 219).
  function wrongGroup(info, s) {
    if (!s || !info) return '';
    if (info.gsid && Number(info.gsid) !== Number(s.id)) return 'belongs to another group';
    var want = A.ATT_PROGRAMS[st.program].service;
    // Real PHP notes store service 0 (seen 8 Dec 2026 on notes 6263, 6267, 6294, 6295; IOP notes store 20), so 0 or blank
    // says nothing. Only a note that names the other program's service is refused.
    var svc = Number(info.svc) || 0;
    if (svc > 0 && svc !== Number(want)) return 'is set up as ' + (svc === A.ATT_PROGRAMS.PHP.service ? 'PHP' : svc === A.ATT_PROGRAMS.IOP.service ? 'IOP' : 'service ' + svc) + ', but this is the ' + st.program + ' group';
    return '';
  }
  var st = { date: '', program: 'PHP', step: 1, busy: false, gen: 0, rows: [], sessions: { PHP: [], IOP: [] }, want: {}, notes: {}, sess: null, msg: '', who: false, absType: 2, otherOpen: {} };
  try { var sp = localStorage.getItem('lsca-program'); if (sp === 'PHP' || sp === 'IOP') st.program = sp; } catch (e) {}

  // 2.5.11: the box remembers, for this tab, that it's open and where she is (day, group, step). If the page changes
  // (a LightningStep link, a reload), it opens again in the same place. Closing it with × forgets that.
  var PANEL_KEY = 'lsca-panel';
  // 2.5.12 (review of 2.5.11): the place counts only on the Central day she chose it (never the next morning), only in
  // the tab that saved it (a pop-up or copied tab gets a copy of sessionStorage, not the tab's name), and only for the
  // same login (someone else signed in on this tab must not have her writing reopen and save under their name).
  function tabName() { try { if (!window.name) window.name = 'lsca-' + Math.random().toString(36).slice(2, 10); return window.name; } catch (e) { return ''; } }
  function rememberPanel() { try { sessionStorage.setItem(PANEL_KEY, JSON.stringify({ date: st.date, program: st.program, step: st.step, at: Date.now(), day: st.chosenOn || '', tab: tabName(), uid: st.uid || '' })); } catch (e) {} }
  function forgetPanel() { try { sessionStorage.removeItem(PANEL_KEY); } catch (e) {} }
  function savedPanel(uid) {
    try {
      var o = JSON.parse(sessionStorage.getItem(PANEL_KEY) || 'null');
      if (o && /^\d{4}-\d{2}-\d{2}$/.test(o.date) && (o.program === 'PHP' || o.program === 'IOP') && Date.now() - o.at < 12 * 3600 * 1000 &&
          o.day === A.todayCT() && o.date <= o.day && o.tab && o.tab === window.name && uid && o.uid === uid) return o;
    } catch (e) {}
    return null;
  }
  // This page's login (the same read as the Review & sign count), once per page.
  var uidP = null;
  function readUid() {
    if (!uidP) uidP = fetch('/home/getunsigned', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' } })
      .then(function (r) { return r.text(); }).then(function (v) { var m = v.match(/userId\s*=\s*\\?["'](\d+)/); return m ? m[1] : ''; }).catch(function () { return ''; });
    return uidP;
  }
  function draftKey() { return 'lsca-draft|' + st.date + '|' + st.program; }
  // 2.6.0: the draft lives in this tab (sessionStorage), so closing the tab while something typed hadn't reached
  // LightningStep lost it. While the draft is marked unsaved, a rescue copy is kept on this computer for this login
  // (localStorage, 7 days); a new tab opening the same day and group takes it up and saves it (the 2.5.10 resume, with
  // its overwrite guard). It is removed as soon as everything is saved. "Pick up where you left off" lists it.
  function rescueKey() { return 'lsca-rescue|' + (st.uid || '') + '|' + st.date + '|' + st.program; }
  // 2.6.1 review: a tab that still has the day open (its box on screen, something unsaved) says so every 5 seconds, and
  // says goodbye when it closes; another tab takes up its rescue copy only when that tab has gone quiet for 15 seconds.
  function aliveKey() { return 'lsca-alive|' + (st.uid || '') + '|' + st.date + '|' + st.program; }
  function otherTabAlive() { try { var a = Number(localStorage.getItem(aliveKey()) || 0); return !!a && Date.now() - a < 15000; } catch (e) { return false; } }
  setInterval(function () { try { if ($id('lsca') && st.uid && st.date && st.program && sessionStorage.getItem(draftKey()) != null && draft().dirty) localStorage.setItem(aliveKey(), String(Date.now())); } catch (e) {} }, 5000);
  // (No goodbye on pagehide: it also fires on a link inside LightningStep, and the box reopens on the next page. The
  // 15-second staleness is the signal. 2.6.1 review 2.)
  function draft() {
    try {
      var s = sessionStorage.getItem(draftKey());
      if (s == null && adoptRescue()) s = sessionStorage.getItem(draftKey());
      return JSON.parse(s || '{}');
    } catch (e) { return {}; }
  }
  // 2.6.1 review 2: the rescue copy names the tab that owns it (window.name). Only that tab removes it, so a second tab
  // that is only reading the same day can't delete the first tab's unsaved writing.
  function rescueMine(o) { return !o || !o._tab || o._tab === tabName(); }
  function adoptRescue() { // a quiet tab's unsaved writing, taken up here when this tab has nothing unsaved for that day
    try {
      if (!st.uid || otherTabAlive()) return false;
      var r = localStorage.getItem(rescueKey()), o = r ? JSON.parse(r) : null;
      if (!o || !o.dirty || rescueMine(o) && sessionStorage.getItem(draftKey()) != null || Date.now() - (o._at || 0) > 7 * 86400000) return false;
      var mine = sessionStorage.getItem(draftKey()); if (mine && JSON.parse(mine).dirty) return false;
      o._tab = tabName(); o._at = Date.now();
      localStorage.setItem(rescueKey(), JSON.stringify(o)); sessionStorage.setItem(draftKey(), JSON.stringify(o));
      return true;
    } catch (e) { return false; }
  }
  function saveDraft(d) {
    try {
      sessionStorage.setItem(draftKey(), JSON.stringify(d));
      if (st.uid) {
        if (d.dirty) { var o = JSON.parse(JSON.stringify(d)); o._at = Date.now(); o._tab = tabName(); localStorage.setItem(rescueKey(), JSON.stringify(o)); }
        else { var cur = localStorage.getItem(rescueKey()); if (cur && rescueMine(JSON.parse(cur))) localStorage.removeItem(rescueKey()); }
      }
    } catch (e) {}
  }
  function session() { var s = st.sessions[st.program] || []; return s.length === 1 ? s[0] : null; }
  // 2.5.7: the message also shows right above the Save button and is scrolled into view. On a 19-patient PHP day the
  // top message was about 3,300 px above the button, so a refused Save looked like nothing happened (9 Dec 2026).
  function msgNear() { return st.msg ? '<div id="lsca-msg-near" style="margin-top:12px;padding:8px 10px;border-radius:8px;background:#f1f5f9;border:2px solid ' + COLOR + '">' + st.msg + '</div>' : ''; }
  function showNear() { var n = $id('lsca-msg-near'); if (n && n.scrollIntoView) n.scrollIntoView({ block: 'center' }); }
  function toTop() { var pb = $id('lsca'); if (pb) pb.scrollTop = 0; }
  function byClient(cid) { return st.rows.filter(function (r) { return r.clientId === cid; })[0]; }
  function people() { return st.rows.filter(function (r) { return !r.notOnCensus && r.clientId; }); }
  function present() { return people().filter(function (r) { return r.mark === 1; }); }
  function absent() { return people().filter(function (r) { return r.mark === 2 || r.mark === 3; }); }
  function tok() { return document.querySelector('meta[name="csrf-token"]').content; }

  async function reload() {
    var gen = ++st.gen, d = st.date, p = st.program;
    var r = await A.load(d, p);
    if (gen !== st.gen || d !== st.date || p !== st.program) return false;
    st.rows = r.rows; st.sessions = r.sessions;
    // Nobody is pre-picked: Everyone here (or a pick per person) is an explicit choice.
    st.rows.forEach(function (x) { if (st.want[x.clientId] === undefined || x.mark) st.want[x.clientId] = x.mark || 0; });
    return true;
  }

  // ---------- panel ----------
  // 2.5.10: switching day or program asks first when a yellow box is open, and starts the status fresh (2.10.0: shared with Go to).
  var leaveOk = function () {
    if (confCount()) return confirm('Not saved because someone else changed it: ' + Object.keys(AS.conf).map(function (k) { return AS.conf[k].what; }).join(', ') + '.\nYour writing for those stays in this tab for this day, unsaved.\n\nSwitch anyway?');
    if (AS.err || draft().dirty) return confirm('Some writing for this day isn\'t saved yet' + (AS.err ? ':\n' + AS.err : '.') + '\nIt stays in this tab for this day.\n\nSwitch anyway?');
    return true;
    };
  var freshStatus = function () { AS.conf = {}; AS.err = ''; AS.lastOk = 0; AS.kept = []; AS.keptMsg = ''; st.shown = null; };
  function shell() {
    var b = document.createElement('div'); b.id = 'lsca';
    // 2.5.4: when the button is in the top bar (C.A. Tools), the panel opens just below it, so the button stays in view.
    var top = 30, hb = $id('lsca-btn');
    if (hb && hb.parentElement && hb.parentElement.id === 'header-middle') { var hr = hb.getBoundingClientRect(); if (hr.bottom > 0 && hr.bottom < 160) top = Math.round(hr.bottom + 10); }
    b.style.cssText = 'position:fixed;top:' + top + 'px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;border:3px solid ' + COLOR + ';border-radius:12px;padding:16px;width:min(900px,96vw);max-height:calc(100vh - ' + (top + 16) + 'px);overflow:auto;font:15px system-ui,"Segoe UI",sans-serif;color:#111;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    b.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">for C.A.: the day\'s group</b><span><button type="button" id="lsca-again" style="border:1px solid #ccc;background:#fff;border-radius:6px;padding:4px 10px;cursor:pointer;margin-right:6px">Check again</button><button type="button" id="lsca-x" style="font-size:22px;border:0;background:none;cursor:pointer" title="Close">&times;</button></span></div>' +
      '<div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">Day: <input type="date" id="lsca-date" max="' + A.todayCT() + '" value="' + st.date + '" style="font-size:15px;padding:3px 6px">' +
      '<button type="button" data-prog="PHP" style="padding:5px 14px;border-radius:16px;border:2px solid ' + COLOR + ';font-weight:600;cursor:pointer">PHP</button><button type="button" data-prog="IOP" style="padding:5px 14px;border-radius:16px;border:2px solid ' + COLOR + ';font-weight:600;cursor:pointer">IOP</button></div>' +
      '<div id="lsca-steps" style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"></div><div id="lsca-body"></div>';
    document.body.appendChild(b);
    $id('lsca-x').onclick = async function () {
      if (st.busy) { alert('Still working. Please wait until it finishes.'); return; }
      // 2.5.7: closing saves first.
      if (st.step === 2) collect(); // 2.5.10: on any step, waiting saves go first and anything unsaved asks
      { if (pending()) { asStatus(); await flush(); } if ((AS.err || confCount()) && !confirm((confCount() ? confCount() + ' change(s) were not saved because someone else changed the same note. Use the yellow boxes first.' : 'Some notes didn\'t save:\n' + AS.err) + '\n\nClose anyway? What you typed stays in this Chrome tab until you close the tab.')) return; }
      forgetPanel(); // 2.5.11: closed on purpose, so it doesn't reopen by itself
      b.remove();
    };
    $id('lsca-again').onclick = async function () {
      if (st.busy) return; await flush();
      // 2.5.10: Check again loads their version where a yellow box is open; it asks first, since her text there goes away.
      if (confCount() && !confirm('Check again loads the other person\'s version for: ' + Object.keys(AS.conf).map(function (k) { return AS.conf[k].what; }).join(', ') + '.\nWhat you wrote there goes away.\n\nCheck again?')) return;
      Object.keys(AS.conf).forEach(theirs); forgetLast(); refresh(''); // 2.10.0: Check again reads the last open day fresh too
    };
    // 2.5.10: switching day or program asks first when a yellow box is open, and starts the status fresh.
    $id('lsca-date').onchange = async function () { var el = this, v = el.value; if (st.busy || !/^\d{4}-\d{2}-\d{2}$/.test(v) || v > A.todayCT()) { el.value = st.date; return; } await flush(); if (!leaveOk()) { el.value = st.date; return; } freshStatus(); st.date = v; st.chosenOn = A.todayCT(); st.want = {}; st.notes = {}; st.step = 1; refresh(''); };
    [].forEach.call(b.querySelectorAll('[data-prog]'), function (x) { x.onclick = async function () { if (st.busy) return; await flush(); if (!leaveOk()) return; freshStatus(); st.program = x.getAttribute('data-prog'); try { localStorage.setItem('lsca-program', st.program); } catch (e) {} st.want = {}; st.notes = {}; st.step = 1; refresh(''); }; });
  }
  function stepsBar() {
    var el = $id('lsca-steps'); if (!el) return;
    var names = ['1. Attendance', '2. Group note', '3. Individual notes'];
    el.innerHTML = names.map(function (n, i) { var on = st.step === i + 1; return '<button type="button" data-step="' + (i + 1) + '" style="padding:6px 12px;border-radius:8px;cursor:pointer;font-weight:600;border:2px solid ' + COLOR + ';' + (on ? 'background:' + COLOR + ';color:#fff' : 'background:#fff;color:' + COLOR) + '">' + n + '</button>'; }).join('');
    [].forEach.call(el.querySelectorAll('[data-step]'), function (x) { x.onclick = function () { if (st.busy) return; go(Number(x.getAttribute('data-step'))); }; });
    [].forEach.call(document.querySelectorAll('#lsca [data-prog]'), function (b) { var on = b.getAttribute('data-prog') === st.program; b.style.background = on ? COLOR : '#fff'; b.style.color = on ? '#fff' : COLOR; });
  }
  function go(n) {
    if (st.step === 2 && n !== 2) { collect(); flush(); } // 2.5.7: leaving step 2 saves what's waiting
    if (n > 1 && session() && !present().length && !absent().length) { st.msg = '<span style="color:#b91c1c">Save attendance first (step 1).</span>'; n = 1; }
    st.step = n; st.msg = st.msg || ''; draw();
    if (n === 2) loadNotes(); else if (n === 1) peekAbsent(); // 2.9.1
  }
  async function refresh(msg) {
    if (msg !== undefined) st.msg = msg;
    var body = $id('lsca-body'); if (!body) return;
    body.innerHTML = '<div style="color:#555;margin-top:10px">Reading LightningStep...</div>';
    // Check again reads every note fresh (choices like participation and objectives are kept).
    Object.keys(st.notes).forEach(function (k) { delete st.notes[k].info; delete st.notes[k].peek; delete st.notes[k].peekSigned; delete st.notes[k].peekErr; }); st.sess = null; st.shown = null; AS.err = ''; // 2.5.10 (2.9.1: and step 1's peeks)
    adoptRescue(); // 2.6.1 review 2: another tab's unsaved writing for this day, if that tab has gone quiet
    try {
      if (await reload()) {
        updateLast(false); // 2.10.0: is the last open day before this one finished? (background, kept 2 minutes)
        if (st.resumeStep) { var rs = st.resumeStep; st.resumeStep = 0; if ((st.sessions[st.program] || []).length === 1) { go(rs); return; } } // 2.5.12
        draw(); if (st.step === 2) loadNotes(); else if (st.step === 1) peekAbsent(); // 2.9.1
      }
    } catch (e) { body.innerHTML = '<div style="color:#b91c1c;margin-top:10px">' + esc(e.message) + ' Make sure you are signed in, then click Check again.</div>'; }
  }
  // 2.10.0 (Mendy, 24 Dec 2026): Wednesday's attendance went on a group made on Christmas Eve. The box now says which day
  // it shows (TODAY or PAST DAY, with the weekday), warns when the last open day before it isn't finished, and can make
  // the last open day's group itself (A.makeGroupFor).
  function dayBadge() {
    var today = st.date === A.todayCT(), why = A.closedWhy(st.date);
    return ' <span style="display:inline-block;margin-left:6px;padding:2px 10px;border-radius:12px;font-size:14px;font-weight:700;' + (today ? 'background:#dcfce7;color:#166534;border:2px solid #16a34a">TODAY' : 'background:#fef3c7;color:#92400e;border:2px solid #d97706">PAST DAY') + '</span>' +
      (why ? ' <span style="display:inline-block;margin-left:6px;padding:2px 10px;border-radius:12px;font-size:14px;font-weight:700;background:#fee2e2;color:#991b1b;border:2px solid #dc2626">Clinic closed: ' + esc(why) + '</span>' : '');
  }
  function lastBanner() {
    var L = st.last;
    if (L && L.forDate === st.date && L.error) return '<div id="lsca-lastday" style="margin-top:10px;padding:8px 12px;border-radius:8px;background:#f1f5f9;border:2px solid #94a3b8;color:#334155">Couldn\'t check whether ' + esc(A.dayLabel(L.day)) + ' is finished (' + esc(L.error) + '). Click Check again.</div>';
    if (!L || L.forDate !== st.date || !L.items.length) return '';
    return '<div id="lsca-lastday" style="margin-top:10px;padding:10px 12px;border-radius:8px;background:#fef3c7;border:3px solid #d97706;color:#78350f">' +
      '<b style="font-size:16px">' + esc(A.dayLabel(L.day)) + ' isn\'t finished.</b> ' + L.items.map(function (i) { return '<b>' + esc(i.p) + ':</b> ' + esc(i.text); }).join('. ') + '.' +
      '<div style="margin-top:6px">Doing that day? Go there first, so nothing lands on the wrong day. <button type="button" id="lsca-golast" style="margin-left:6px;padding:5px 12px;border-radius:6px;border:0;background:#b45309;color:#fff;font-weight:700;cursor:pointer">Go to ' + esc(A.dayLabel(L.day)) + '</button></div></div>';
  }
  function head() {
    var s = st.sessions[st.program] || [], today = st.date === A.todayCT(), why = A.closedWhy(st.date);
    var canPast = !today && !why && st.date === A.lastOpenDay(A.todayCT()) && st.rows.some(function (r) { return !r.notOnCensus; });
    var h = '<div style="margin-top:8px;font-size:16px">Showing <b>' + st.program + ', ' + esc(A.dayLabel(st.date)) + '</b>' + dayBadge() + '</div>' +
      (s.length === 1 ? '<div style="margin-top:4px">' + esc(s[0].groupName) + ', ' + esc(A.t12(s[0].start)) + ' to ' + esc(A.t12(s[0].stop)) + '. Provider (signs the notes): <b>' + esc(s[0].provider || 'none') + '</b>. <a href="/groupsession/' + s[0].id + '/edit" target="_blank" rel="noopener" style="color:#1a73e8">Open the group</a></div>' : '');
    var lb = lastBanner(); h += '<div id="lsca-lastwrap" data-html="' + esc(lb) + '">' + lb + '</div>';
    if (st.msg) h += '<div id="lsca-msg" style="margin:8px 0;padding:8px 10px;border-radius:8px;background:#f1f5f9">' + st.msg + '</div>';
    if (s.length === 1) h += statusHtml(); // 2.5.10: the save status shows on every step, so nothing unsaved hides on step 1 or 3
    var mkNote = '<div style="font-size:13px;color:#555;margin-top:4px">The person signed in becomes the group\'s provider. Use Connie\'s login, so she can sign the notes.</div>';
    if (!s.length) h += '<div style="margin-top:10px;padding:10px;border-radius:8px;background:#fffbeb;border:1px solid #f59e0b">No ' + st.program + ' group is set up for ' + esc(A.dayLabel(st.date)) + '.' +
      (today && why ? ' The clinic is closed today (' + esc(why) + '), so there is no group to make. Taking attendance for an earlier day? Pick that day above.' :
       today ? ' <button type="button" id="lsca-make" style="margin-left:6px;padding:6px 12px;border-radius:6px;border:0;background:' + COLOR + ';color:#fff;font-weight:600;cursor:pointer">Make TODAY\'s ' + st.program + ' group (' + esc(A.dayLabel(st.date)) + ')</button>' + mkNote :
       canPast ? ' <button type="button" id="lsca-makepast" style="margin-left:6px;padding:6px 12px;border-radius:6px;border:0;background:#b45309;color:#fff;font-weight:600;cursor:pointer">Make ' + esc(A.dayLabel(st.date)) + '\'s ' + st.program + ' group</button><div style="font-size:13px;color:#555;margin-top:4px">Only if that group met and nobody made it in LightningStep. The person signed in becomes the group\'s provider. Use Connie\'s login, so she can sign the notes.</div>' :
       ' Only today\'s group and the last open day\'s group (' + esc(A.dayLabel(A.lastOpenDay(A.todayCT()))) + ') can be made here. Ask Mendy for this day.') + '</div>';
    else if (s.length > 1) h += '<div style="margin-top:10px;padding:10px;border-radius:8px;background:#fef2f2;border:2px solid #b91c1c;color:#7f1d1d"><b>There are ' + s.length + ' ' + st.program + ' groups for ' + esc(A.usDate(st.date)) + '. Everything is locked.</b> Working here would make a second note for the same patients. Tell Mendy which group stays.</div>';
    return h;
  }
  function draw() {
    stepsBar();
    var body = $id('lsca-body'); if (!body) return;
    rememberPanel(); // 2.5.11
    var h = head();
    var locked = !session();
    if (!locked) h += st.step === 1 ? attHtml() : st.step === 2 ? noteHtml() : indHtml();
    body.innerHTML = h;
    asStatus();
    var mk = $id('lsca-make'); if (mk) mk.onclick = makeToday;
    var mp = $id('lsca-makepast'); if (mp) mp.onclick = makePast; // 2.10.0
    var gl = $id('lsca-golast'); if (gl) gl.onclick = goLast; // 2.10.0
    if (locked) return;
    if (st.step === 1) wireAtt(); else if (st.step === 2) wireNote(); else wireInd();
  }

  // ---------- 1. attendance ----------
  var LBL = { 1: 'Here', 2: 'Absent excused', 3: 'Absent unexcused' };
  function attHtml() {
    var list = st.rows;
    var h = '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
      '<button type="button" id="lsca-all" style="padding:6px 12px;border-radius:6px;border:0;background:#15803d;color:#fff;font-weight:600;cursor:pointer">Everyone here</button>' +
      '<button type="button" id="lsca-who" style="padding:6px 12px;border-radius:6px;border:2px solid #b45309;background:' + (st.who ? '#b45309;color:#fff' : '#fff;color:#b45309') + ';font-weight:600;cursor:pointer">Who wasn\'t there?</button>' +
      (st.who ? '<span>Tap each person who wasn\'t there. Mark them as <select id="lsca-abstype" style="font-size:15px"><option value="2"' + (st.absType === 2 ? ' selected' : '') + '>Absent excused</option><option value="3"' + (st.absType === 3 ? ' selected' : '') + '>Absent unexcused</option></select></span>' : '') + '</div>';
    if (st.who) {
      h += '<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px">' + people().filter(function (r) { return r.enrolled || r.clientId; }).map(function (r) {
        var off = st.want[r.clientId] !== 1;
        return '<button type="button" data-chip="' + r.clientId + '" style="padding:6px 12px;border-radius:16px;cursor:pointer;font-weight:600;border:2px solid ' + (off ? '#b45309' : '#15803d') + ';background:' + (off ? '#fef3c7' : '#f0fdf4') + '">' + esc(r.short) + (off ? ' ✗' : ' ✓') + '</button>';
      }).join('') + '</div>';
    }
    h += '<table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:15px">' + list.map(function (r) {
      var who = esc(r.short) + (r.charged ? ' <span style="font-size:12px;background:#fee2e2;color:#991b1b;border-radius:4px;padding:0 5px">Billed</span>' : '') + (r.mark ? ' <span style="font-size:12px;color:#555">(saved: ' + esc(LBL[r.mark]) + ')</span>' : '');
      // 2.10.0: a group made for a past day lists today's census, so someone who started after that day is on its list.
      // Not marked and no note: nothing to do. Marked or with a note while not on the census: a real problem.
      if (r.notOnCensus) return '<tr style="border-top:1px solid #e5e7eb"><td style="padding:6px 4px">' + who + '</td><td colspan="3" style="color:' + (r.mark || r.noteId ? '#b91c1c">Not on the ' + st.program + ' census that day. Ask Mendy.' : '#6b7280">Not on the ' + st.program + ' census that day, so there is nothing to mark.') + '</td></tr>';
      if (!r.clientId) return '<tr style="border-top:1px solid #e5e7eb"><td style="padding:6px 4px">' + who + '</td><td colspan="3" style="color:#b45309">Not on this group\'s list. Ask Mendy.</td></tr>';
      return '<tr style="border-top:1px solid #e5e7eb"><td style="padding:6px 4px">' + who + (!r.enrolled ? ' <span style="font-size:12px;color:#0369a1">(gets added to the group)</span>' : '') + '</td>' + [1, 2, 3].map(function (t) {
        var on = st.want[r.clientId] === t, col = t === 1 ? '#15803d' : t === 2 ? '#b45309' : '#b91c1c';
        return '<td style="padding:4px"><button type="button" data-cid="' + r.clientId + '" data-t="' + t + '" style="padding:5px 10px;border-radius:6px;cursor:pointer;font-weight:600;border:2px solid ' + col + ';' + (on ? 'background:' + col + ';color:#fff' : 'background:#fff;color:' + col) + '">' + LBL[t] + '</button></td>';
      }).join('') + '</tr>' + reasonRow(r);
    }).join('') + '</table>';
    var ch = changes();
    var notPicked = people().filter(function (r) { return !r.mark && !st.want[r.clientId]; }).length;
    h += msgNear();
    h += '<div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><span style="color:#555">' + ch.length + ' to save' + (notPicked ? ' <b style="color:#b45309">(' + notPicked + ' not picked yet)</b>' : '') + '</span><span>' +
      (ch.length ? '<button type="button" id="lsca-saveatt" style="padding:8px 16px;border-radius:8px;border:0;background:' + COLOR + ';color:#fff;font-weight:700;cursor:pointer">Save attendance</button>' : '<button type="button" id="lsca-next1" style="padding:8px 16px;border-radius:8px;border:0;background:' + COLOR + ';color:#fff;font-weight:700;cursor:pointer">Next: group note →</button>') + '</span></div>' +
      '<div style="margin-top:8px;font-size:13px;color:#555">Only patients on the ' + st.program + ' census that day are listed. Here makes the patient\'s ' + st.program + ' group note and counts the day for billing. Absent takes the day off the census and out of billing. Pick a reason for anyone not there: it goes on their note in step 2, before the provider signs.</div>';
    return h;
  }
  // 2.9.0: someone picked (or saved) as absent gets a reason line under their row.
  function reasonRow(r) { var t = st.want[r.clientId] || r.mark; return t === 2 || t === 3 ? '<tr><td colspan="4" style="padding:0 4px 8px 18px">' + reasonPick(r.clientId, t) + '</td></tr>' : ''; }
  function changes() { return people().filter(function (r) { var w = st.want[r.clientId]; return w && w !== r.mark; }); }
  function wireAtt() {
    $id('lsca-all').onclick = function () { if (st.busy) return; people().forEach(function (r) { if (!r.mark) st.want[r.clientId] = 1; }); st.who = false; draw(); };
    // Who wasn't there? starts from everyone here, then each tap marks one person absent.
    $id('lsca-who').onclick = function () { if (st.busy) return; if (!st.who) people().forEach(function (r) { if (!r.mark && !st.want[r.clientId]) st.want[r.clientId] = 1; }); st.who = !st.who; draw(); };
    var at = $id('lsca-abstype'); if (at) at.onchange = function () { if (st.busy) { at.value = String(st.absType); return; } st.absType = Number(at.value); people().forEach(function (r) { if (st.want[r.clientId] === 2 || st.want[r.clientId] === 3) if (!r.mark) { st.want[r.clientId] = st.absType; fitReason(r.clientId, st.absType); } }); draw(); };
    [].forEach.call(document.querySelectorAll('#lsca [data-chip]'), function (b) { b.onclick = function () { if (st.busy) return; var c = Number(b.getAttribute('data-chip')); st.want[c] = st.want[c] === 1 ? st.absType : 1; fitReason(c, st.want[c]); draw(); }; });
    [].forEach.call(document.querySelectorAll('#lsca button[data-t]'), function (b) { b.onclick = function () { if (st.busy) return; var c = Number(b.getAttribute('data-cid')), t = Number(b.getAttribute('data-t')); st.want[c] = t; fitReason(c, t); draw(); }; });
    wireReasons(false);
    var sv = $id('lsca-saveatt'); if (sv) sv.onclick = saveAtt;
    var nx = $id('lsca-next1'); if (nx) nx.onclick = function () { go(2); };
  }
  // One mark with the same checks as Group attendance. Returns '' when it took, or the problem.
  // s and day are pinned by the caller, so a date or program change can't send a mark to another group.
  // 2.11.0: prog names the group's program (Take attendance saves PHP and IOP together); left out, the box's own.
  async function markOne(r, t, s, day, prog) {
    if (!s) return 'no single group that day';
    if (t !== 1 && r.charged) return r.short + '\'s day is already billed. Tell Malky and Mendy before changing it.';
    if (day < A.todayCT()) {
      var adm = await A.send('POST', '/admission/getadmissionsdatatable', { inquiry_id: r.inquiryId, client_id: r.clientId, profile: 'client', draw: 1 });
      if (!adm.ok || !adm.json || !Array.isArray(adm.json.data)) return 'Couldn\'t read ' + r.short + '\'s admissions, so this past day wasn\'t marked. Ask Mendy.';
      var later = A.admissionStartedAfter(adm.json.data, day);
      if (later) return r.short + ' has a newer admission (from ' + A.usDate(later) + '), so this past day wasn\'t marked. Ask Mendy.';
    }
    if (!r.enrolled) {
      var en = await A.send('POST', '/groupsession/enrollclient', { groupsession_id: s.id, client_id: r.clientId, groupdef_id: A.ATT_PROGRAMS[prog || st.program].groupdef, groupname: s.groupName });
      if (!en.ok) return 'Couldn\'t add ' + r.short + ' to the group (' + en.status + ').';
    }
    var a = await A.send('POST', '/groupsession/markattendii', { attendancetype_id: t, groupsession_id: s.id, secprovider_id: 0, client_id: r.clientId, doc_id: r.mark ? (r.noteId || 0) : 0 });
    if (!a.ok) return 'LightningStep didn\'t take the mark for ' + r.short + ' (' + a.status + ').';
    return '';
  }
  async function saveAtt() {
    if (st.busy) return;
    if (!changes().length) return;
    // 2.10.0: the day in words, and a warning first when this is today and the last open day isn't finished (or today is
    // closed). Review: the check runs first with every pick held, and the lists are built after it.
    var isToday = st.date === A.todayCT(), shut = A.closedWhy(st.date), warn = '';
    if (isToday) {
      st.busy = true; st.msg = 'Checking ' + esc(A.dayLabel(A.lastOpenDay(st.date))) + ' first...'; draw();
      try { warn = await lastDayWarn(); } catch (e) { warn = ''; } finally { st.busy = false; st.msg = ''; draw(); }
    }
    var list = changes(); if (!list.length) return;
    var here = list.filter(function (r) { return st.want[r.clientId] === 1; }), away = list.filter(function (r) { return st.want[r.clientId] !== 1; });
    var redo = list.filter(function (r) { return r.mark; });
    if (!confirm((shut ? 'WAIT: the clinic is closed on ' + A.dayLabel(st.date) + ' (' + shut + ').\n\n' : '') + (warn ? 'WAIT: ' + warn + '\nAre these marks really for TODAY? If they are for that day, click Cancel and pick it first.\n\n' : '') +
      'Save attendance for ' + st.program + ', ' + A.dayLabel(st.date) + (isToday ? ' (TODAY)' : '') + '?\n\nHere: ' + (here.map(function (r) { return r.short; }).join(', ') || 'nobody') + '\nNot there: ' + (away.map(function (r) { return r.short + ' (' + LBL[st.want[r.clientId]] + ')'; }).join(', ') || 'nobody') + (redo.length ? '\n\nChanged from before: ' + redo.map(function (r) { return r.short; }).join(', ') + '. Their notes are kept. Step 2 fixes what the notes say.' : ''))) return;
    st.busy = true; var bad = [];
    try {
      var pin = session(), day = st.date;
      // 2.5.9: re-read the group right before saving; anyone someone else marked meanwhile is not touched.
      var lf = await A.load(day, st.program), lm = {}; (lf.rows || []).forEach(function (x) { if (x.clientId) lm[x.clientId] = x.mark || 0; });
      var taken = list.filter(function (r) { return lm[r.clientId] !== undefined && lm[r.clientId] !== (r.mark || 0); });
      if (taken.length) bad.push('Not touched, someone else marked them meanwhile: ' + taken.map(function (r) { return r.short + ' (now ' + (LBL[lm[r.clientId]] || 'not marked') + ')'; }).join(', ') + '. Check the list again.');
      list = list.filter(function (r) { return taken.indexOf(r) < 0; });
      for (var i = 0; i < list.length; i++) { st.msg = 'Saving ' + (i + 1) + ' of ' + list.length + '...'; draw(); var e = await markOne(list[i], st.want[list[i].clientId], pin, day); if (e) bad.push(e); }
      await sleep(800); await reload();
      // A changed mark changes what the note must say, so its note choices start over.
      list.forEach(function (r) { delete st.notes[r.clientId]; });
      var dk = draft(); list.forEach(function (r) { if (dk.parts) delete dk.parts[r.clientId]; if (dk.objs) delete dk.objs[r.clientId]; }); saveDraft(dk); list.forEach(function (r) { fitReason(r.clientId, st.want[r.clientId]); });
      var missed = list.filter(function (r) { var n = byClient(r.clientId); return !n || n.mark !== st.want[r.clientId]; });
      st.msg = missed.length || bad.length ? '<span style="color:#b91c1c">' + (missed.length ? 'Not saved: ' + esc(missed.map(function (r) { return r.short; }).join(', ')) + '. ' : (list.length ? 'Saved for ' + list.length + '. ' : '')) + esc(bad.join(' ')) + '</span>' : '<b style="color:#15803d">Attendance saved for all ' + list.length + '.</b> Next: the group note.';
      if (!missed.length && !bad.length) st.step = 2;
      forgetLast(day); // 2.10.0 review: this day changed, so the next day's check reads it fresh
      draw(); if (st.step === 2) { toTop(); loadNotes(); } else { showNear(); peekAbsent(); } // 2.9.1
    } catch (e2) { st.msg = '<span style="color:#b91c1c">' + esc(e2.message || e2) + '</span>'; draw(); showNear(); }
    finally { st.busy = false; }
  }
  // 2.5.11: the group is made in the background and this box stays open (it used to go to the new group's page,
  // which closed the box and lost her place).
  // 2.5.12: the shared Make (GA makeGroupToday): checks before and after the question, and says "made" only when
  // today's list shows the new group. A click on another day says why instead of doing nothing.
  async function makeToday() {
    if (st.busy) return;
    var p = st.program;
    st.busy = true;
    try {
      var ok = await A.makeGroupToday(p, { date: function () { return st.date; }, reload: reload, list: function () { return st.sessions[p] || []; }, say: function (h) { st.msg = h; draw(); }, lastDayWarn: lastDayWarn });
      if (ok) st.msg = '<b style="color:#15803d">Today\'s ' + p + ' group is made. Mark who was here below.</b>';
    } catch (e) { st.msg = '<span style="color:#b91c1c">' + esc(e.message || e) + '</span>'; }
    finally { st.busy = false; draw(); }
  }
  // 2.10.0: the last open day's group (A.makeGroupFor), only offered on that day when it has no group.
  async function makePast() {
    if (st.busy) return;
    var p = st.program, day = st.date;
    st.busy = true;
    try {
      var ok = await A.makeGroupFor(day, p, { date: function () { return st.date; }, reload: reload, list: function () { return st.sessions[p] || []; }, say: function (h) { st.msg = h; draw(); } });
      if (ok) { forgetLast(day); st.msg = '<b style="color:#15803d">' + esc(A.dayLabel(day)) + '\'s ' + p + ' group is made. Mark who was here below.</b>'; }
    } catch (e) { st.msg = '<span style="color:#b91c1c">' + esc(e.message || e) + '</span>'; }
    finally { st.busy = false; draw(); }
  }

  // ---------- 2.10.0: is the last open day finished? ----------
  // For the last open day before the day shown, both programs: no group, two groups, people on the census not marked,
  // Present with no note, Present notes with no text, and people on that day's census who aren't on the group's list
  // (Mendy adds them). Demo patients (first name Demo) never count: they stay unmarked on purpose. Read only.
  // Review fixes: one read of the census tables for both programs, notes read 3 at a time, one check per day at a
  // time (a second caller waits for the same one), a finished day kept 10 minutes and an unfinished one 2, a failed
  // check says so instead of saying nothing.
  var LAST = {}, LASTP = {}, LASTG = 0;
  // Second review 3 and 4: Check again and saves forget the day; a check that started before that can still answer
  // whoever was waiting on it, but it no longer fills the cache.
  function forgetLast(day) { if (day) { delete LAST[day]; delete LASTP[day]; } else { LAST = {}; LASTP = {}; } LASTG++; }
  async function readDayBoth(day) {
    var T = GA._t, body = { location_id: LOC, datechosen: day, service_id: 0, draw: 1, start: 0, length: 2000 };
    var res = await Promise.all([A.readJson('/attendance/enrolleddatatable', body), A.readJson('/attendance/attendeddatatable', body),
      A.readJson('/groupsession/listsupervisor', { datestart: day, dateend: day, provider_id: 0, location_id: LOC, subprogram_id: 0 })]);
    var sessions = T.pickSessions(res[2], LOC), en = T.parseEnrolledRows(res[0].data), at = T.parseAttendedRows(res[1].data), out = {};
    for (var pi = 0; pi < 2; pi++) {
      var p = ['PHP', 'IOP'][pi], s = sessions[p] || [], roster = [];
      if (s.length === 1) {
        var gr = await fetch('/groupsession/' + s[0].id + '/edit', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
        if (!gr.ok) throw new Error('LightningStep didn\'t show the ' + p + ' group (' + gr.status + ')');
        roster = T.parseSessionRoster(await gr.text());
      }
      out[p] = { sessions: s, rows: T.joinAttendance(en, at, roster, p) };
    }
    return out;
  }
  async function readNotesFew(ids) { // 3 at a time; returns { id: note or null }
    var got = {}, i = 0;
    async function worker() { while (i < ids.length) { var id = ids[i++]; try { got[id] = await readNote(id); } catch (e) { got[id] = null; } } }
    await Promise.all([worker(), worker(), worker()]);
    return got;
  }
  async function checkDay(day) {
    var both = await readDayBoth(day), items = [];
    for (var pi = 0; pi < 2; pi++) {
      var p = ['PHP', 'IOP'][pi], r = both[p];
      var census = (r.rows || []).filter(function (x) { return !x.notOnCensus && !/^demo\|/.test(x.key || ''); });
      if (!census.length) continue;
      var s = r.sessions || [];
      if (!s.length) { items.push({ p: p, text: 'no group in LightningStep (' + census.length + ' on the census)' }); continue; }
      if (s.length > 1) { items.push({ p: p, text: s.length + ' groups that day (only one should be there)' }); continue; }
      var onList = census.filter(function (x) { return x.clientId; });
      var notMarked = onList.filter(function (x) { return !x.mark; }).length, offList = census.length - onList.length;
      var noNote = onList.filter(function (x) { return x.mark === 1 && !x.noteId; }).length;
      var pres = onList.filter(function (x) { return x.mark === 1 && x.noteId; }).map(function (x) { return x.noteId; });
      var notes = await readNotesFew(pres), empty = 0, unread = 0;
      pres.forEach(function (id) { var n = notes[id]; if (!n) unread++; else if (!n.eie && !n.signed && !strip(n.data)) empty++; });
      var bits = [];
      if (notMarked) bits.push(notMarked + ' not marked');
      if (noNote) bits.push(noNote + ' here with no note');
      if (empty) bits.push(empty + (empty === 1 ? ' note' : ' notes') + ' not written');
      if (offList) bits.push(offList + ' not on the group\'s list (ask Mendy)');
      if (unread) bits.push(unread + (unread === 1 ? ' note' : ' notes') + ' couldn\'t be read');
      if (bits.length) items.push({ p: p, text: bits.join(', ') });
    }
    return items;
  }
  function lastDayStatus(forDate, force) {
    var day = A.lastOpenDay(forDate); if (!day) return Promise.resolve(null);
    var c = LAST[day];
    if (!force && c && Date.now() - c.at < (c.items.length || c.error ? 120000 : 600000)) return Promise.resolve(c);
    if (LASTP[day]) return LASTP[day];
    var g = LASTG, pr = checkDay(day).then(function (items) { return { day: day, items: items, error: '', at: Date.now() }; },
      function (e) { return { day: day, items: [], error: String((e && e.message) || e || 'no answer'), at: Date.now() }; })
      .then(function (out) { if (g === LASTG) LAST[day] = out; if (LASTP[day] === pr) delete LASTP[day]; return out; });
    LASTP[day] = pr;
    return pr;
  }
  // Fills st.last for the day shown (in the background). Review: only the banner is redrawn, in place, so typing and
  // focus elsewhere in the box are never touched.
  async function updateLast(force) {
    var forDate = st.date;
    try {
      var L = await lastDayStatus(forDate, force);
      if (st.date !== forDate || !$id('lsca')) return;
      st.last = L ? { forDate: forDate, day: L.day, items: L.items, error: L.error } : null;
      var w = $id('lsca-lastwrap'), nh = lastBanner();
      if (w && w.getAttribute('data-html') !== nh) { w.innerHTML = nh; w.setAttribute('data-html', nh); var gl = $id('lsca-golast'); if (gl) gl.onclick = goLast; }
    } catch (e) {}
  }
  // The warning for Make and Save attendance on today, '' when the last open day is finished.
  async function lastDayWarn() { return lastDayWarnFor(st.date); }
  async function lastDayWarnFor(day) { // 2.11.0: Take attendance asks for today, whatever day the C.A. box shows
    // second review 3: never hold Save or Make more than 10 seconds for this check
    var L = null, slow = { day: A.lastOpenDay(day), items: [], error: 'LightningStep was too slow to answer', at: 0 };
    try { L = await Promise.race([lastDayStatus(day), new Promise(function (res) { setTimeout(function () { res(slow); }, 10000); })]); } catch (e) { L = null; }
    if (!L) return '';
    if (L.error) return 'I couldn\'t check whether ' + A.dayLabel(L.day) + ' is finished (' + L.error + ').';
    if (!L.items.length) return '';
    return A.dayLabel(L.day) + ' isn\'t finished (' + L.items.map(function (i) { return i.p + ': ' + i.text; }).join('; ') + ').';
  }
  async function goLast() {
    var L = st.last; if (!L || st.busy) return;
    await flush();
    if (!leaveOk()) return; // review: the same question as the date box
    freshStatus();
    st.date = L.day; st.chosenOn = A.todayCT(); st.want = {}; st.notes = {}; st.step = 1;
    var di = $id('lsca-date'); if (di) di.value = st.date;
    refresh('');
  }

  // ---------- 2. group note ----------
  // Reads every marked patient's note: its text, participation, signed or not, and the treatment plan objectives.
  async function readNote(id) {
    var res = await fetch('/groupnote/' + id + '/edit', { credentials: 'same-origin' }), h = await res.text();
    var d = new DOMParser().parseFromString(h, 'text/html');
    var f = d.getElementById('frmgroup');
    // 2.5.10: an error page, a sign-in page or a redirect to Home has no note form. That is "couldn't read it", never
    // "signed" (a signed note's page still has its form: checked live 9 Dec 2026 on note 5975; a missing note goes to Home).
    if (!res.ok || !f) throw new Error('LightningStep didn\'t show the note (' + (res.ok ? 'no note on the page' : res.status) + '). Click Check again.');
    var g = function (n) { var el = f && f.querySelector('[name="' + n + '"]'); return el ? el.value || '' : ''; };
    var objs = [].map.call(d.querySelectorAll('#tblobjectives tr[id^="rowtxo"]'), function (tr) { var b = tr.querySelector('.btnaddobj'); var s = tr.querySelector('strong'); return b ? { id: Number(b.value), text: strip(s ? s.textContent : tr.textContent) } : null; }).filter(Boolean);
    var addressed = d.querySelectorAll('.btnremoveobj').length;
    // The "has been marked as error" line is always in the page (hidden); the Entered in Error box (#iseie) is only
    // there while the note is live, so its absence is the reliable sign (seen 8 Dec 2026 on note 6285).
    var eie = !d.getElementById('iseie');
    return { id: id, doc: d, form: f, data: g('data'), part: g('participation'), topic: g('topic'), og: g('ognote'), gsid: g('groupsession_id'), svc: g('service_id'), signed: !d.getElementById('dss'), eie: eie, objs: objs, addressed: addressed, ok: !!f };
  }
  async function loadNotes() {
    var gen = st.gen, list = present().concat(absent());
    var need = list.filter(function (r) { return r.noteId && !(st.notes[r.clientId] && st.notes[r.clientId].info); });
    var s = session();
    var kept = draft(); // 2.5.7: participation and objective picks are kept in the tab's draft, like the typed text
    // 2.5.10: kept.base / kept.sbase say what each note and the group's topic and summary said when this panel last read
    // or saved them. kept.dirty means something she wrote hasn't reached LightningStep yet (the page reloaded, a save
    // failed, or it waits on a yellow box). Each read (opening, Check again, a reload) compares the note with that:
    //   - nothing waiting, and someone changed the note meanwhile: their version goes into the boxes (her old draft
    //     never goes back over it);
    //   - something waiting: the panel keeps what it last saw (n.seen), so saving it shows the yellow box.
    var dirty = !!kept.dirty, nb = {}, adopted = false;
    if (s && !st.sess) {
      try {
        var sr = await fetch('/groupsession/' + s.id + '/edit', { credentials: 'same-origin' }), sd = new DOMParser().parseFromString(await sr.text(), 'text/html'), sf = sd.getElementById('groupsession_form');
        if (sr.ok && sf) {
          var fresh = { id: s.id, topic: (sf.querySelector('[name=topic]') || {}).value || '', ognote: (sf.querySelector('[name=ognote]') || {}).value || '' };
          var sb = kept.sbase && kept.sbase.id === s.id ? kept.sbase : null;
          var sChanged = !!sb && (norm(sb.topic) !== norm(fresh.topic) || norm(sb.ognote) !== norm(fresh.ognote));
          if (sChanged && (dirty || !!draft().dirty || pending())) st.sess = { id: s.id, topic: sb.topic, ognote: sb.ognote };
          else {
            st.sess = fresh;
            var d0 = draft(); d0.sbase = { id: s.id, topic: fresh.topic, ognote: fresh.ognote };
            if (sChanged) { d0.topic = fresh.topic; d0.summary = fresh.ognote; }
            saveDraft(d0);
          }
        }
      } catch (e) {}
    }
    if (!need.length) { draw(); if (dirty && st.step === 2) resumeSaves(); absentLines(); return; } // 2.9.1: a reason picked in step 1 for a note already read
    st.msg = 'Reading ' + need.length + ' notes...'; draw();
    for (var i = 0; i < need.length; i++) {
      var cid = need[i].clientId, n = st.notes[cid] = st.notes[cid] || {};
      try {
        var info = await readNote(need[i].noteId); if (gen !== st.gen) return;
        n.info = info; n.readErr = '';
        var kb = (draft().base || {})[cid]; if (kb && kb.id !== need[i].noteId) kb = null; // 2.5.10: a replaced note starts fresh
        // Her own save that the panel couldn't confirm (or a reload mid-save) is not "someone else".
        var changed = otherChanged(kb, info, need[i]);
        var waiting = dirty || !!draft().dirty || pending(); // 2.5.10: also typing that started while the notes were being read
        if (changed && waiting) n.seen = { data: kb.d, part: kb.p };
        else {
          n.seen = null; nb[cid] = { d: info.data, p: info.part, id: need[i].noteId };
          if (changed && need[i].mark === 1) { // someone else changed it while nothing of hers was waiting: show theirs
            var sp = splitOurs(info.data), da = draft(); da.lines = da.lines || {}; da.lines[cid] = sp ? sp.line : '';
            if (da.parts) delete da.parts[cid]; saveDraft(da); n.part = info.part || n.part; n.replace = false; adopted = true;
          }
        }
        if (n.part === undefined) n.part = need[i].mark === 1 ? (info.part && !(info.part === 'N/A' && isAbs(info.data)) ? info.part : 'Active/Engaged') : 'N/A';
        var kp = (draft().parts || {})[cid]; if (need[i].mark === 1 && PARTS.indexOf(kp) >= 0) n.part = kp;
        if (!n.objs) { n.objs = {}; var ko = (kept.objs || {})[cid] || {}; if (need[i].mark === 1) info.objs.forEach(function (o) { if (ko[o.id]) n.objs[o.id] = true; }); }
      } catch (e) { n.info = null; n.readErr = e.message || String(e); }
    }
    setBase(nb);
    prefill(!draft().dirty && !pending()); // 2.5.10: decided now, after the read (she may have typed meanwhile)
    st.msg = adopted ? '<span style="color:#b45309">Someone changed some of these notes since this panel last saved them. The boxes now show what the notes say.</span>' : ''; draw();
    absentLines();
    if (dirty && st.step === 2) resumeSaves();
  }
  // 2.5.10: what each note (and the group's topic and summary) said when this panel last read or saved it.
  // 2.5.7: someone marked absent gets the absence line without a click (2.9.1: and a reason picked in step 1).
  function absentLines() {
    if (st.step !== 2) return;
    var ac = {}; absent().forEach(function (r) { ac[r.clientId] = true; });
    var p = plan(draft(), ac);
    if (AS.kept.length) { st.msg = '<span style="color:#1d4ed8">' + esc(AS.kept.join(' ')) + '</span>'; AS.kept = []; draw(); } // 2.9.1
    if (p.length) absent().forEach(function (r) { queueSave(r.clientId, 800); });
  }
  function setBase(map) { var ks = Object.keys(map || {}); if (!ks.length) return; var d = draft(); d.base = d.base || {}; ks.forEach(function (k) { d.base[k] = map[k]; }); saveDraft(d); }
  // 2.5.10: notes that couldn't be read (or read back after a save) are read again before the next save.
  async function refill() {
    var list = present().concat(absent());
    for (var i = 0; i < list.length; i++) {
      var r = list[i], n = st.notes[r.clientId]; if (!r.noteId || !n || n.info) continue;
      try {
        n.info = await readNote(r.noteId); n.readErr = '';
        var kb = (draft().base || {})[r.clientId]; if (kb && kb.id !== r.noteId) kb = null;
        var differs = otherChanged(kb, n.info, r);
        if (differs) { if (!n.seen) n.seen = { data: kb.d, part: kb.p }; } // someone else's change: the save shows the yellow box
        else { n.seen = null; var m = {}; m[r.clientId] = { d: n.info.data, p: n.info.part, id: r.noteId }; setBase(m); }
      } catch (e) { n.readErr = e.message || String(e); }
    }
  }
  // 2.5.10: after a reload, whatever she wrote that didn't reach LightningStep yet is saved now, without a click.
  // Only notes whose boxes differ from what's stored are written (no needless saves in LightningStep's history).
  function resumeSaves() {
    var dr = draft(), s = st.sess;
    var sessDiff = !s || ((String(dr.topic || '').trim() && norm(dr.topic) !== norm(s.topic)) || (dr.summary !== undefined && norm(dr.summary) !== norm(s.ognote)));
    var all = plan(dr, null), p = all.filter(function (x) { return (x.data !== null && norm(x.data) !== norm(x.info.data)) || x.part !== x.info.part || x.objs.length; });
    all.forEach(function (x) { if (p.indexOf(x) < 0) { var n0 = st.notes[x.r.clientId]; if (n0) n0.seen = null; var m0 = {}; m0[x.r.clientId] = { d: x.info.data, p: x.info.part, id: x.r.noteId }; setBase(m0); } });
    var unread = present().concat(absent()).some(function (r) { var n8 = st.notes[r.clientId]; return r.noteId && (!n8 || !n8.info); });
    if (sessDiff || unread) { queueSave('all', 800); return; } // 2.5.10: an unread note is read again and its writing kept
    if (p.length) { p.forEach(function (x) { queueSave(x.r.clientId, 800); }); return; }
    if (!confCount()) { var d = draft(); d.dirty = false; saveDraft(d); } // nothing left to save
  }
  // Notes already written in this panel's shape are pulled back in: the group part most of them share goes into the
  // group box (if it's empty) and each patient's own line into their box (if empty). Those notes are then rewritten
  // from the boxes, so what the C.A. sees is what gets saved. Notes with other text are shown, and kept unless replaced.
  function prefill(settled) {
    var dr = draft(), count = {}, raw = {}, best = '', bestN = 0, changed = false;
    var hers = strip(dr.group), carried = false;
    present().forEach(function (r) {
      var info = (st.notes[r.clientId] || {}).info, sp = info && splitOurs(info.data); if (!sp || !sp.group) return;
      if (info.signed || info.eie || wrongGroup(info, session())) return; // 2.5.10: signed or retired notes don't vote
      var k = strip(sp.group); count[k] = (count[k] || 0) + 1; raw[k] = raw[k] || sp.group;
      if (k === hers) carried = true;
      if (count[k] > bestN) { bestN = count[k]; best = k; }
    });
    if (carried && hers) best = hers; // her group text is still on a note she can edit: it stays
    st.baseGroup = best;
    // 2.5.10: with nothing of hers waiting (settled), the group text the notes carry now wins over an older draft.
    if (best && (!String(dr.group || '').trim() || (settled && strip(dr.group) !== best))) { dr.group = raw[best]; changed = true; }
    dr.lines = dr.lines || {};
    present().forEach(function (r) {
      var info = (st.notes[r.clientId] || {}).info, sp = info && splitOurs(info.data);
      if (sp && strip(sp.group) === best && sp.line && !String(dr.lines[r.clientId] || '').trim()) { dr.lines[r.clientId] = sp.line; changed = true; }
    });
    if (changed) saveDraft(dr);
  }
  function ownShape(info) { var sp = info && splitOurs(info.data); if (!sp) return false; var g = strip(sp.group); return !!(g && (g === st.baseGroup || AS.wrote[g] || (draft().wrote || {})[g])); }
  // 2.5.10: the group texts she wrote (or loaded as theirs on purpose) are kept in the draft, so a reload still knows them.
  function markWrote(g) { var k = strip(g); if (!k) return; AS.wrote[k] = true; var d = draft(); d.wrote = d.wrote || {}; if (!d.wrote[k]) { d.wrote[k] = true; saveDraft(d); } }
  function noteHtml() {
    var dr = draft(), s = st.sess || {};
    var topic = dr.topic !== undefined ? dr.topic : (s.topic || st.program);
    var summary = dr.summary !== undefined ? dr.summary : (s.ognote || '');
    if (!st.sess && !st.shown) st.shown = { topic: s.topic || st.program, ognote: s.ognote || '' }; // 2.5.10: the boxes' starting values
    var h = '<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:#ede9fe;font-size:16px">Writing the notes for the <b>' + st.program + '</b> group on <b>' + esc(A.usDate(st.date)) + '</b></div>' +
      '<div style="margin-top:10px;padding:10px;border-radius:8px;background:#faf5ff;border:1px solid #d8b4fe">' +
      '<b>Written once, goes into every patient\'s note</b>' +
      '<div style="margin-top:8px">Topic or focus<br>' + confBox('session') + '<input id="lsca-topic" maxlength="250" value="' + esc(topic) + '" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #bbb;border-radius:6px"></div>' +
      '<div style="margin-top:8px">Overall summary of session<br><textarea id="lsca-summary" rows="3" style="font:inherit;width:100%;box-sizing:border-box;padding:6px;border:1px solid #bbb;border-radius:6px">' + esc(summary) + '</textarea></div>' +
      '<div style="margin-top:8px">Group note: what the group did today<br><textarea id="lsca-group" rows="7" style="font:inherit;width:100%;box-sizing:border-box;padding:6px;border:1px solid #bbb;border-radius:6px" placeholder="For example: The group began with a morning meditation. The group then...">' + esc(dr.group || '') + '</textarea></div>' +
      '</div>';
    var rows = present();
    h += '<div style="margin-top:12px"><b>Each patient who was here</b> <span style="color:#555;font-size:13px">(their own line goes after "' + esc(LINE.trim()) + '")</span></div>';
    h += rows.map(function (r) {
      var n = st.notes[r.clientId] || {}, info = n.info;
      if (!r.noteId) return '<div style="margin-top:8px;color:#b91c1c">' + esc(r.short) + ': no note yet. Click Check again.</div>';
      if (!info) return n.readErr ? '<div style="margin-top:8px;color:#b91c1c">' + esc(r.short) + ': couldn\'t read the note. ' + esc(n.readErr) + '</div>' : '<div style="margin-top:8px;color:#555">' + esc(r.short) + ': reading...</div>';
      if (info.signed) return '<div style="margin-top:8px;padding:8px;border-radius:8px;background:#f0fdf4">' + esc(r.short) + ': <b>already signed</b>. Not changed. <a href="/groupnote/' + r.noteId + '/edit" target="_blank" rel="noopener" style="color:#1a73e8">Open</a></div>';
      var wrong = wrongGroup(info, session());
      if (wrong) return '<div style="margin-top:8px;padding:8px;border-radius:8px;background:#fef2f2;color:#7f1d1d">' + esc(r.short) + '\'s note ' + esc(wrong) + '. Not changed. Tell Mendy. <a href="/groupnote/' + r.noteId + '/edit" target="_blank" rel="noopener" style="color:#1a73e8">Open</a></div>';
      var has = strip(info.data).length > 0, wasAbs = isAbs(info.data), mine = ownShape(info);
      return '<div style="margin-top:8px;padding:8px;border-radius:8px;border:1px solid #e5e7eb">' +
        '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>' + esc(r.short) + '</b> Participation <select data-part="' + r.clientId + '" style="font-size:15px">' + PARTS.map(function (p) { return '<option' + (n.part === p ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select>' +
        ' <a href="/groupnote/' + r.noteId + '/edit" target="_blank" rel="noopener" style="color:#1a73e8;font-size:13px">Open note</a>' +
        (wasAbs ? ' <span style="font-size:13px;color:#b45309">This note still says absent. The group note goes in when it saves.</span>' : mine ? ' <span style="font-size:13px;color:#15803d">Already written. The boxes show what the note says now. Changes save by themselves.</span>' : has ? ' <label style="font-size:13px;color:#b45309"><input type="checkbox" data-replace="' + r.clientId + '"' + (n.replace ? ' checked' : '') + '> Replace it with the group note above</label>' : '') + '</div>' +
        (has && !wasAbs && !mine ? '<div style="margin-top:6px;padding:6px 8px;border-left:3px solid #f59e0b;background:#fffbeb;font-size:13px;white-space:pre-wrap;max-height:160px;overflow:auto"><b>This note already has text. It is kept unless you tick Replace:</b>\n' + esc(String(info.data).trim().slice(0, 2000)) + '</div>' : '') +
        confBox(String(r.clientId)) + '<textarea data-line="' + r.clientId + '" rows="2" placeholder="How ' + esc(r.short) + ' took part and responded" style="font:inherit;width:100%;box-sizing:border-box;margin-top:6px;padding:6px;border:1px solid #bbb;border-radius:6px">' + esc((dr.lines || {})[r.clientId] || '') + '</textarea>' +
        (info.objs.length ? '<div style="margin-top:6px;font-size:14px"><b>Treatment plan objectives addressed</b>' + (info.addressed ? ' <span style="color:#555">(' + info.addressed + ' already on the note)</span>' : '') + info.objs.map(function (o) { return '<label style="display:block;margin-top:3px"><input type="checkbox" data-obj="' + r.clientId + ':' + o.id + '"' + (n.objs && n.objs[o.id] ? ' checked' : '') + '> ' + esc(o.text.slice(0, 220)) + '</label>'; }).join('') + '</div>' : '<div style="margin-top:6px;font-size:13px;color:#b45309">No treatment plan objectives to pick' + (info.addressed ? ' (' + info.addressed + ' already on the note)' : '. Tell the clinician if the treatment plan is missing.') + '</div>') +
        '</div>';
    }).join('');
    var ab = absent();
    if (ab.length) h += '<div style="margin-top:12px"><b>Not there</b> <span style="color:#555;font-size:13px">(their notes get the absence line, the reason picked here and Participation N/A)</span>' + ab.map(function (r) {
      var info = (st.notes[r.clientId] || {}).info, why = info ? absReason(info.data) : '';
      var note = info && info.signed ? ', already signed' + (why ? '. Reason on it: ' + esc(why) : '. No reason on it') : info && wrongGroup(info, session()) ? ', its note ' + esc(wrongGroup(info, session())) + '. Not changed. Tell Mendy' : info && OURS.test(info.data) ? ', its group note becomes the absence line and its objectives come off' : info && strip(info.data) && !isAbs(info.data) ? ', has other text, not changed. Open it and check it' : '';
      // 2.9.0: a reason can be picked for any note this panel writes (not signed, right group, blank or in its own shape).
      var editable = !info || (!info.signed && !info.eie && !wrongGroup(info, session()) && (!strip(info.data) || isAbs(info.data) || OURS.test(info.data)));
      return '<div style="margin-top:6px">' + esc(r.short) + ' (' + esc(LBL[r.mark]) + note + ')' + (editable ? '<div style="margin:3px 0 0 14px">' + reasonPick(r.clientId, r.mark) + '</div>' : '') + '<div data-absent="' + r.clientId + '"></div>' + confBox(String(r.clientId)) + '</div>';
    }).join('') + '</div>';
    h += msgNear() + '<div id="lsca-status2" style="margin-top:12px;padding:8px 10px;border-radius:8px;font-weight:700"></div>';
    h += '<div style="margin-top:12px;display:flex;justify-content:flex-end;gap:8px"><button type="button" id="lsca-savenotes" style="padding:8px 16px;border-radius:8px;border:0;background:' + COLOR + ';color:#fff;font-weight:700;cursor:pointer">Save now and go to step 3</button></div>' +
      '<div style="margin-top:6px;font-size:13px;color:#555">Each box saves to LightningStep as soon as you click out of it. Nothing is signed: the group\'s provider signs and locks the notes later.</div>';
    return h;
  }
  function collect() {
    var dr = draft();
    var v = function (id) { var el = $id(id); return el ? el.value : undefined; };
    if (v('lsca-topic') !== undefined) dr.topic = v('lsca-topic');
    if (v('lsca-summary') !== undefined) dr.summary = v('lsca-summary');
    if (v('lsca-group') !== undefined) dr.group = v('lsca-group');
    dr.lines = dr.lines || {};
    [].forEach.call(document.querySelectorAll('#lsca [data-line]'), function (t) { dr.lines[t.getAttribute('data-line')] = t.value; });
    saveDraft(dr); return dr;
  }

  // ---------- 2.5.7: step 2 saves by itself ----------
  // Like LightningStep's own screens: each box saves to LightningStep as soon as she clicks out of it (the change event),
  // a picked participation or objective saves at once, and typing that stops for 20 seconds saves too. Closing the panel
  // saves first, and leaving the page while something is waiting asks first. Saved, never signed. Added 9 Dec 2026 after
  // the first real run: 30 notes stayed blank because nothing reached LightningStep until "Save all notes" was clicked.
  var AS = { all: false, cids: {}, timer: null, running: null, again: false, lastOk: 0, err: '', wrote: {}, added: {}, done: 0, total: 0, conf: {}, kept: [], keptMsg: '' }; // 2.9.1: kept, keptMsg
  // 2.5.9 overwrite guard: each save first re-reads the note (and the group's topic and summary) and compares it with the
  // copy this panel last loaded or saved. If someone else changed it meanwhile (another C.A. panel, Connie's own panel,
  // or LightningStep's note screen), nothing is written for that note: a yellow box says who and when, with
  // "Load their version" and "Keep mine". Nothing is overwritten without that click.
  function confCount() { return Object.keys(AS.conf).length; }
  // 2.5.10: "same text?" compares the real text (only line endings and the ends are evened out). strip() is for showing and
  // grouping only: it drops anything between < and > and folds spaces, so "<5 hours" and "<3 hours" would look the same.
  function norm(t) { return String(t == null ? '' : t).replace(/\r\n?/g, '\n').trim(); }
  // 2.5.10 (review 3): did someone else change this note since the panel last knew it (kb: d/p last read or saved,
  // sd/sp what was last sent when the read-back failed)? Text and participation are judged separately: a field that
  // already says what she would write is hers.
  function otherChanged(kb, info, r) {
    if (!kb) return false;
    var sentSame = kb.sd !== undefined && norm(kb.sd) === norm(info.data) && String(kb.sp || '') === String(info.part || '');
    if (sentSame) return false;
    var textMoved = norm(kb.d) !== norm(info.data), partMoved = String(kb.p || '') !== String(info.part || '');
    if (textMoved && r && r.mark === 1 && norm(info.data) === norm(noteText(r, draft()))) textMoved = false;
    var herPart = r ? (draft().parts || {})[r.clientId] || (st.notes[r.clientId] || {}).part : undefined;
    if (partMoved && herPart && String(info.part || '') === String(herPart)) partMoved = false;
    return textMoved || partMoved;
  }
  function changedSince(seen, now) { if (!seen || !now) return false; return norm(seen.data) !== norm(now.data) || String(seen.part || '') !== String(now.part || ''); }
  // 2.5.10: the newest history row that changed a field that matters (opening a group's page in a tab writes its own
  // Start/Stop rows, per tenant-findings, and those must not name the wrong person).
  var NOTE_FIELDS = /\b(Data|Participation|Topic|Overall Group Note)\b[^<]*updated/i;
  // Labels Data, Participation, Topic and Overall Group Note were seen live on note 6359's history (9 Dec 2026). If none
  // match, the newest row that isn't an open/close or status row is used.
  function auditRow(j, re) { var rows = (j && (j.data || j)) || []; if (!Array.isArray(rows)) return null; var i, t; for (i = 0; i < rows.length; i++) { if (re.test(String(rows[i].description || '').replace(/<[^>]+>/g, ' '))) return rows[i]; } for (i = 0; i < rows.length; i++) { t = String(rows[i].description || '').replace(/<[^>]+>/g, ' '); if (!/\b(Start Time|Stop Time|Status|DSS)\b/i.test(t)) return rows[i]; } return null; }
  async function lastChange(model, id) {
    try {
      var r = await fetch('/activity/datatable/' + model + '/' + id, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' } });
      var j = await r.json(), row = auditRow(j, model === 'groupsessions' ? /\b(Topic|Overall Group Note)\b[^<]*updated/i : NOTE_FIELDS); if (!row) return '';
      var m = String(row.created_at || '').match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2})/);
      var when = m ? (Number(m[4]) % 12 || 12) + ':' + m[5] + (Number(m[4]) < 12 ? ' AM' : ' PM') + ' Central' : '';
      return (row.name ? row.name + '\'s login' : 'someone') + (when ? ' at ' + when : '');
    } catch (e) { return ''; }
  }
  function confBox(key) {
    var c = AS.conf[key]; if (!c) return '';
    return '<div id="lsca-conf-' + key + '" style="margin-top:6px;padding:8px 10px;border-radius:8px;background:#fef9c3;border:2px solid #ca8a04;color:#713f12;font-size:14px">' +
      '<b>⚠ ' + esc(c.what) + ' was changed by ' + esc(c.who || 'someone else') + ', after you opened this panel.</b> Your change was not saved, so theirs is not lost. ' +
      '<button type="button" data-conf-load="' + key + '" style="margin-left:4px;padding:3px 10px;border-radius:6px;border:1px solid #713f12;background:#fff;cursor:pointer">Load their version</button> ' +
      '<button type="button" data-conf-keep="' + key + '" style="padding:3px 10px;border-radius:6px;border:0;background:#b91c1c;color:#fff;cursor:pointer">Keep mine (replace theirs)</button></div>';
  }
  // Shows the box without redrawing the panel (so typing isn't interrupted).
  function showConf(key) {
    var old = $id('lsca-conf-' + key); if (old) old.remove();
    var anchor = key === 'session' ? $id('lsca-topic') : (document.querySelector('#lsca [data-line="' + key + '"]') || document.querySelector('#lsca [data-absent="' + key + '"]'));
    if (!anchor || !anchor.parentNode) return;
    var d = document.createElement('div'); d.innerHTML = confBox(key);
    var el = d.firstChild; anchor.parentNode.insertBefore(el, anchor);
    wireConf(el);
  }
  function wireConf(root) {
    [].forEach.call((root || document).querySelectorAll('[data-conf-load]'), function (b) { b.onclick = function () { confLoad(b.getAttribute('data-conf-load')); }; });
    [].forEach.call((root || document).querySelectorAll('[data-conf-keep]'), function (b) { b.onclick = function () { confKeep(b.getAttribute('data-conf-keep')); }; });
  }
  async function confLoad(key) { theirs(key); draw(); }
  // Their version becomes what this panel shows and works from (used by Load their version and Check again).
  function theirs(key) {
    var c = AS.conf[key]; if (!c) return;
    var dr = draft();
    if (key === 'session') { var s0 = session(); st.sess = st.sess || { id: s0 ? s0.id : 0 }; dr.topic = c.now.topic; dr.summary = c.now.ognote; st.sess.topic = c.now.topic; st.sess.ognote = c.now.ognote; dr.sbase = { id: st.sess.id, topic: c.now.topic, ognote: c.now.ognote }; }
    else {
      var n = st.notes[key]; if (n) { n.info = c.now; n.seen = null; n.replace = false; n.part = c.now.part || n.part; } // 2.5.10: Load theirs also un-ticks Replace
      dr.base = dr.base || {}; dr.base[key] = { d: c.now.data, p: c.now.part, id: c.now.id };
      var sp = splitOurs(c.now.data); dr.lines = dr.lines || {}; dr.lines[key] = sp ? sp.line : ''; if (dr.parts) delete dr.parts[key];
      dropPick(dr, key); // 2.9.1: their reason too (a pick waiting in this tab is dropped)
      // 2.5.10: their group paragraph counts as the panel's own only if it is the group text she has or the notes share.
      if (sp && sp.group && (strip(sp.group) === strip(dr.group) || strip(sp.group) === st.baseGroup)) { AS.wrote[strip(sp.group)] = true; dr.wrote = dr.wrote || {}; dr.wrote[strip(sp.group)] = true; }
    }
    saveDraft(dr); delete AS.conf[key];
  }
  function confKeep(key) {
    var c = AS.conf[key]; if (!c) return;
    var mine = c.mine || { text: true, part: true, topic: true, ognote: true }, dk = draft();
    // 2.5.10: Keep mine puts back only what she changed; everything else stays theirs.
    if (key === 'session') {
      var s1 = session(); st.sess = st.sess || { id: s1 ? s1.id : 0 };
      if (!mine.topic) { setBox('lsca-topic', c.now.topic, dk.topic !== undefined ? dk.topic : st.sess.topic); dk.topic = c.now.topic; }
      if (!mine.ognote) { setBox('lsca-summary', c.now.ognote, dk.summary !== undefined ? dk.summary : st.sess.ognote); dk.summary = c.now.ognote; }
      st.sess.topic = c.now.topic; st.sess.ognote = c.now.ognote;
      saveDraft(dk); queueSave('all', 0);
    } else {
      var n = st.notes[key];
      if (n) {
        n.info = c.now; n.seen = null;
        if (own(dk.reasons, key)) { dk.rwas = dk.rwas || {}; dk.rwas[key] = absReason(c.now.data); saveDraft(dk); } // 2.9.2 (review): Keep mine keeps her reason too
        if (mine.text) n.replace = true;
        else { var sp2 = splitOurs(c.now.data); dk.lines = dk.lines || {}; dk.lines[key] = sp2 ? sp2.line : ''; saveDraft(dk); var ta = document.querySelector('#lsca [data-line="' + key + '"]'); if (ta) ta.value = dk.lines[key]; n.replace = false; }
        if (!mine.part) n.part = c.now.part || n.part;
      }
      queueSave(Number(key), 0);
    }
    delete AS.conf[key]; var b = $id('lsca-conf-' + key); if (b) b.remove(); asStatus();
  }
  function clock(t) { var d = new Date(t), h = d.getHours(), m = d.getMinutes(); return (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' AM' : ' PM'); }
  function pending() { return !!(AS.timer || AS.running || AS.all || Object.keys(AS.cids).length); }
  function statusHtml() { return '<div id="lsca-status" style="position:sticky;top:-16px;z-index:2;margin:10px -16px 0;padding:9px 16px;font-weight:700;font-size:15px;border-top:2px solid ' + COLOR + ';border-bottom:2px solid ' + COLOR + '"></div>'; }
  function asStatus() {
    var t, bg, col;
    var nc = confCount();
    if (nc && !AS.running) { t = '⚠ Not saved because someone else changed it: ' + Object.keys(AS.conf).map(function (k) { return AS.conf[k].what; }).join(', ') + '. See the yellow box' + (nc === 1 ? '' : 'es') + (st.step !== 2 ? ' in step 2 (Group note)' : '') + '.' + (AS.err ? ' Also not saved: ' + AS.err : ''); bg = '#fef9c3'; col = '#713f12'; }
    else if (AS.running) { t = 'Saving to LightningStep' + (AS.total > 1 ? ' (' + AS.done + ' of ' + AS.total + ')' : '') + '... You can keep writing.'; bg = '#f1f5f9'; col = '#334155'; }
    else if (AS.err) { t = '⚠ Not saved: ' + AS.err + ' Click Save now to try again.'; bg = '#fef2f2'; col = '#b91c1c'; }
    else if (pending()) { t = 'Saving in a moment...'; bg = '#fffbeb'; col = '#92400e'; }
    else if (AS.lastOk) { t = '✓ Saved to LightningStep at ' + clock(AS.lastOk) + '. Not signed: the clinician signs.' + (AS.keptMsg ? ' ' + AS.keptMsg : ''); bg = '#f0fdf4'; col = '#15803d'; }
    else { t = 'Each box saves to LightningStep as soon as you click out of it. Not signed.' + (AS.keptMsg ? ' ' + AS.keptMsg : ''); bg = '#faf5ff'; col = '#6b21a8'; }
    var waitingDraft = st.step !== 2 && !nc && !AS.running && !AS.err && !pending() && !!draft().dirty;
    if (waitingDraft) { t = '⚠ Some writing isn\'t saved yet. Open step 2 (Group note): it saves by itself there.'; bg = '#fffbeb'; col = '#92400e'; }
    var quiet = st.step !== 2 && !nc && !AS.running && !AS.err && !pending() && !waitingDraft; // 2.5.10: shown on every step when it matters
    [].forEach.call(document.querySelectorAll('#lsca-status, #lsca-status2'), function (el) { el.style.background = bg; el.style.color = col; el.textContent = t; el.style.display = quiet ? 'none' : ''; });
  }
  function queueSave(cid, wait) {
    if (cid === 'all') AS.all = true; else AS.cids[cid] = true;
    var d = draft(); d.dirty = true; saveDraft(d);
    clearTimeout(AS.timer); AS.timer = setTimeout(function () { AS.timer = null; runSaves(); }, wait);
    asStatus();
  }
  async function flush() { clearTimeout(AS.timer); AS.timer = null; if (AS.all || Object.keys(AS.cids).length || AS.running) await runSaves(); }
  // The group's topic and overall summary live on the group itself; LightningStep copies them into each note.
  // 2.5.10: field by field. A field only she changed is written; a field only someone else changed is taken (it goes
  // into her box); a field both changed differently gets the yellow box. A group page that can't be read saves nothing.
  // Puts their value in her box, unless she has typed something else there since (old: what the box held before).
  function setBox(id, v, old) { var el = $id(id); if (!el) return true; if (document.activeElement !== el || norm(el.value) === norm(old)) { el.value = v; return true; } return false; }
  // 2.5.10 (review 2): runs before every save run, so each note gets the group's current topic and summary, and a group
  // page that couldn't be read when the panel opened is read now (before, the topic then never saved, silently).
  async function saveSession(dr, s) {
    var bad = [];
    var want = { topic: String(dr.topic || '').trim(), ognote: String(dr.summary || '').trim() };
    // 2.5.10 (review 3): when the group couldn't be read when the panel opened, her baseline is what the panel last knew
    // (sbase) or what the boxes started with. Never the fresh read: that would make the boxes' defaults look like hers.
    if (!st.sess || st.sess.id !== s.id) {
      var sb0 = draft().sbase, sh0 = st.shown;
      st.sess = sb0 && sb0.id === s.id ? { id: s.id, topic: sb0.topic, ognote: sb0.ognote } : sh0 ? { id: s.id, topic: sh0.topic, ognote: sh0.ognote } : null;
    }
    var now;
    try {
      var sr = await fetch('/groupsession/' + s.id + '/edit', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      var sd = new DOMParser().parseFromString(await sr.text(), 'text/html'), sf = sd.getElementById('groupsession_form');
      if (!sr.ok || !sf) throw new Error(sr.ok ? 'no group on the page' : String(sr.status));
      now = { topic: ((sf.querySelector('[name=topic]') || {}).value || '').trim(), ognote: ((sf.querySelector('[name=ognote]') || {}).value || '').trim() };
    } catch (e0) {
      // Only an error when she actually changed the topic or summary (a line save doesn't need the group page).
      if (st.sess && !(want.topic && norm(want.topic) !== norm(st.sess.topic)) && norm(want.ognote) === norm(st.sess.ognote)) return bad;
      return ['The group\'s topic and summary couldn\'t be read (' + (e0.message || e0) + '), so they weren\'t saved.'];
    }
    if (!st.sess) { // nothing known at all: take the group as it is, and show it
      st.sess = { id: s.id, topic: now.topic, ognote: now.ognote };
      if (setBox('lsca-topic', now.topic, want.topic)) dr.topic = now.topic;
      if (setBox('lsca-summary', now.ognote, want.ognote)) dr.summary = now.ognote;
      var d00 = draft(); d00.topic = dr.topic; d00.summary = dr.summary; d00.sbase = { id: s.id, topic: now.topic, ognote: now.ognote }; saveDraft(d00);
      want = { topic: String(dr.topic || '').trim(), ognote: String(dr.summary || '').trim() };
    }
    var mineT = !!want.topic && norm(want.topic) !== norm(st.sess.topic), mineO = norm(want.ognote) !== norm(st.sess.ognote);
    var theirT = norm(now.topic) !== norm(st.sess.topic), theirO = norm(now.ognote) !== norm(st.sess.ognote);
    var clashT = mineT && theirT && norm(now.topic) !== norm(want.topic), clashO = mineO && theirO && norm(now.ognote) !== norm(want.ognote);
    if (clashT || clashO) {
      AS.conf.session = { what: 'The group\'s ' + (clashT && clashO ? 'topic and overall summary' : clashT ? 'topic' : 'overall summary'), who: await lastChange('groupsessions', s.id), now: now, mine: { topic: mineT, ognote: mineO } };
      showConf('session'); return bad;
    }
    var d1 = draft();
    if (theirT && !mineT && setBox('lsca-topic', now.topic, st.sess.topic)) { st.sess.topic = now.topic; dr.topic = d1.topic = now.topic; }
    if (theirO && !mineO && setBox('lsca-summary', now.ognote, st.sess.ognote)) { st.sess.ognote = now.ognote; dr.summary = d1.summary = now.ognote; }
    saveDraft(d1);
    var sets = []; if (mineT) sets.push(['topic', want.topic]); if (mineO) sets.push(['ognote', want.ognote]);
    for (var k = 0; k < sets.length; k++) {
      if (norm(sets[k][1]) === norm(now[sets[k][0]])) { st.sess[sets[k][0]] = sets[k][1]; continue; } // already says it
      var u = await A.send('POST', '/groupsession/autoupdategrpsession', { doc_id: s.id, fieldname: sets[k][0], fieldval: sets[k][1] });
      if (!u.ok) bad.push('The group\'s ' + (sets[k][0] === 'ognote' ? 'overall summary' : 'topic') + ' didn\'t save (' + u.status + ').');
      else st.sess[sets[k][0]] = sets[k][1];
    }
    var db = draft(); db.sbase = { id: st.sess.id, topic: st.sess.topic, ognote: st.sess.ognote }; saveDraft(db);
    return bad;
  }
  // One note: a fresh read, the same form LightningStep's Save posts (never dss, so never signed), objectives, read back.
  async function saveOne(x, dr, s) {
    var bad = [], cid = x.r.clientId, n = st.notes[cid];
    var info = await readNote(x.r.noteId);
    if (info.signed) return [x.r.short + ' was signed meanwhile. Not changed.'];
    if (info.eie) return [];
    var topic = String(dr.topic || '').trim(), summary = String(dr.summary || '').trim();
    var keepTopic = !!AS.conf.session; // 2.5.10: while the group's topic/summary has a yellow box, each note keeps its own
    // 2.5.10: only objectives the note still offers (someone else may have added one meanwhile).
    var avail = {}; info.objs.forEach(function (o) { avail[o.id] = true; });
    var newObjs = x.objs.filter(function (id) { return !AS.added[x.r.noteId + ':' + id] && avail[id]; });
    x.objs.filter(function (id) { return !avail[id]; }).forEach(function (id) { if (n && n.objs) delete n.objs[id]; });
    var dropObjs = x.r.mark !== 1 && x.data !== null;
    var want = x.data === null ? info.data : x.data;
    // 2.5.10: the note already says what she wants: nothing is written (no false alarm, no needless save).
    var same = norm(want) === norm(info.data) && x.part === info.part && !newObjs.length && !(dropObjs && info.addressed) &&
      (keepTopic || ((!topic || norm(topic) === norm(info.topic)) && norm(summary) === norm(info.og)));
    if (same) { if (n) { n.info = info; n.seen = null; } var nb0 = {}; nb0[cid] = { d: info.data, p: info.part, id: x.r.noteId }; setBase(nb0); if (x.r.mark !== 1) donePick(cid, info.data, x.r.mark); return []; }
    var seen = x.seen || x.info, kbs = (draft().base || {})[cid];
    if (kbs && kbs.id === x.r.noteId && kbs.sd !== undefined && norm(kbs.sd) === norm(info.data) && String(kbs.sp || '') === String(info.part || '')) seen = info; // her own unconfirmed save
    // (A note's topic is LightningStep's copy of the group's topic, so it isn't compared: the group's own topic is.)
    if (changedSince(seen, info)) { // 2.5.9: changed by someone else since this panel last read or saved it (2.5.10: or since before a reload)
      AS.conf[cid] = { what: x.r.short + '\'s note', who: await lastChange('groupnotes', x.r.noteId), now: info,
        mine: { text: x.data !== null && norm(x.data) !== norm(seen.data), part: x.part !== seen.part } };
      showConf(String(cid)); return [];
    }
    var wg = wrongGroup(info, s); if (wg) return [x.r.short + '\'s note ' + wg + '. Not changed.'];
    var f = info.form, fd = new FormData(f);
    fd.delete('dss'); fd.delete('action');
    fd.set('participation', x.part);
    if (!keepTopic) { if (topic) fd.set('topic', topic); fd.set('ognote', summary); }
    if (x.data !== null) fd.set('data', x.data);
    fd.set('origin', location.origin + '/groupnote/' + x.r.noteId + '/edit');
    var res = await fetch(f.getAttribute('action'), { method: 'POST', credentials: 'same-origin', body: fd });
    if (!res.ok) return [x.r.short + ': LightningStep answered ' + res.status + '.'];
    try { var rtx = await res.clone().text(); if (/name=["']password["']/i.test(rtx) && /\/(auth\/)?login/i.test(res.url + rtx.slice(0, 4000))) return [x.r.short + ': not saved, LightningStep asked to sign in again. Sign in, then click Save now.']; } catch (e9) {} // 2.5.10
    // Someone who wasn't there addressed no objectives: when the note becomes the absence line, any objectives left on it
    // from an earlier "Here" come off (the note screen's remove button, GET /txplan/removeaddressed/<id>).
    if (dropObjs) {
      var rm = [].map.call(info.doc.querySelectorAll('.btnremoveobj'), function (b) { return b.value; }).filter(Boolean);
      for (var q = 0; q < rm.length; q++) {
        var ro = await A.send('GET', '/txplan/removeaddressed/' + encodeURIComponent(rm[q]));
        if (!ro.ok) bad.push(x.r.short + ': a treatment plan objective didn\'t come off (' + ro.status + ').');
      }
    }
    var addedNow = [];
    for (var j = 0; j < newObjs.length; j++) {
      var key = x.r.noteId + ':' + newObjs[j];
      var o = await A.send('POST', '/txplan/addaddressed', { note_id: x.r.noteId, objective_id: newObjs[j], modelname: 'groupnote', client_id: x.r.clientId });
      if (!o.ok) bad.push(x.r.short + ': an objective didn\'t save (' + o.status + ').'); else { AS.added[key] = true; addedNow.push(newObjs[j]); }
    }
    var back;
    try { back = await readNote(x.r.noteId); } // read back
    catch (eb) { if (n) { n.info = null; n.seen = null; n.readErr = ''; } var ob = (draft().base || {})[cid] || { d: info.data, p: info.part, id: x.r.noteId }; var nbf = {}; nbf[cid] = { d: ob.d, p: ob.p, id: x.r.noteId, sd: want, sp: x.part }; setBase(nbf); bad.push(x.r.short + ': saved, but LightningStep didn\'t show it again to check. Click Check again.'); return bad; } // 2.5.10: read again before the next save
    if (back.part !== x.part || strip(back.data) !== strip(want)) bad.push(x.r.short + ': the saved note doesn\'t match. Open it and check.');
    else if (back.signed) bad.push(x.r.short + ': the note shows as signed. Tell Mendy.');
    else if (dropObjs && back.addressed) bad.push(x.r.short + ': the note still lists ' + back.addressed + ' treatment plan objective(s). Open it and remove them.');
    if (!n) n = st.notes[x.r.clientId];
    if (n) { n.info = back; n.seen = null; addedNow.forEach(function (id) { if (n.objs) delete n.objs[id]; }); }
    var nbk = {}; nbk[x.r.clientId] = { d: back.data, p: back.part, id: x.r.noteId }; setBase(nbk);
    if (x.r.mark !== 1 && !bad.length) donePick(x.r.clientId, back.data, x.r.mark); // 2.9.1
    var dd = draft(); if (dd.objs && dd.objs[x.r.clientId]) { addedNow.forEach(function (id) { delete dd.objs[x.r.clientId][id]; }); saveDraft(dd); }
    // Objectives now on the note can't be picked twice.
    addedNow.forEach(function (id) { var c = document.querySelector('#lsca [data-obj="' + x.r.clientId + ':' + id + '"]'); if (c) { c.checked = true; c.disabled = true; if (c.parentNode) c.parentNode.appendChild(document.createTextNode(' (saved on the note)')); } });
    return bad;
  }
  // A present note is written once there's group text or she touched that patient; an absent note gets the absence line.
  function touched(cid, dr) { return !!(String((dr.lines || {})[cid] || '').trim() || (dr.parts || {})[cid] || Object.keys((dr.objs || {})[cid] || {}).some(function (k) { return dr.objs[cid][k]; }) || (st.notes[cid] || {}).replace); }
  function plan(dr, only) {
    var out = [], group = String(dr.group || '').trim();
    present().concat(absent()).forEach(function (r) {
      if (only && !only[r.clientId]) return;
      if (AS.conf[r.clientId]) return; // waits for Load their version or Keep mine
      var n = st.notes[r.clientId] || {}, info = n.info;
      if (!r.noteId || !info || info.signed || info.eie || wrongGroup(info, session())) return;
      var has = strip(info.data).length > 0, abs = isAbs(info.data), ours = OURS.test(info.data);
      if (r.mark === 1 && !group && !touched(r.clientId, dr)) return;
      if (r.mark !== 1) { var kept = stalePick(r, info, dr); if (kept) AS.kept.push(kept); } // 2.9.1 (2.9.2: every absent note, not only blank or absence-line ones)
      // Text this panel wrote for the other mark (absent line on someone here, group note on someone absent) is
      // always replaced. Other text already there is kept unless the C.A. ticks Replace (only for someone here).
      var replace = !has || abs || (r.mark === 1 ? (!!n.replace || ownShape(info)) : ours);
      if (r.mark === 1 && !group && !ownShape(info)) replace = replace && false; // no group text yet: only participation and objectives
      var data = replace ? noteText(r, dr) : null;
      if (r.mark !== 1 && data !== null && strip(info.data) === strip(data) && info.part === 'N/A' && !info.addressed) { donePick(r.clientId, info.data, r.mark); return; } // absence note already right (2.9.1: the pick is done)
      out.push({ r: r, info: info, seen: n.seen || null, data: data, part: r.mark === 1 ? n.part : 'N/A', objs: r.mark === 1 ? Object.keys(n.objs || {}).filter(function (k) { return n.objs[k]; }).map(Number) : [] });
    });
    return out;
  }
  async function runSaves() {
    if (AS.running) { AS.again = true; return AS.running; }
    AS.running = (async function () {
      do {
        AS.again = false;
        var s = session(); if (!s) { AS.all = false; AS.cids = {}; break; }
        await refill(); // 2.5.10: notes that couldn't be read are read again first
        var unread = present().concat(absent()).filter(function (r) { var n9 = st.notes[r.clientId]; return r.noteId && (!n9 || !n9.info); });
        var dr = collect(), only = AS.all ? null : AS.cids;
        var allRun = AS.all; AS.all = false; AS.cids = {};
        var group = String(dr.group || '').trim(); if (group) markWrote(group);
        var p = plan(dr, only), bad = [];
        AS.err = ''; AS.done = 0; AS.total = p.length; asStatus();
        if (AS.kept.length) { AS.keptMsg = AS.kept.join(' '); AS.kept = []; var fe = document.activeElement; if (st.step === 2 && !(fe && fe.closest && fe.closest('#lsca textarea, #lsca input'))) draw(); } // 2.9.1
        if (allRun || !only || p.length) bad = bad.concat(await saveSession(dr, s)); // 2.5.10: every run that writes notes
        for (var i = 0; i < p.length; i++) {
          try { bad = bad.concat(await saveOne(p[i], dr, s)); } catch (e) { bad.push(p[i].r.short + ': ' + (e.message || e)); }
          AS.done = i + 1; asStatus();
        }
        unread.forEach(function (r) { bad.push(r.short + ': couldn\'t read the note, so it wasn\'t saved. Click Check again.'); }); // 2.5.10
        if (bad.length) AS.err = bad.join(' '); else AS.lastOk = Date.now();
        forgetLast(st.date); // 2.10.0 review: this day's notes changed, so the next day's check reads it fresh
      } while (AS.again || AS.all || Object.keys(AS.cids).length);
      if (!AS.err && !AS.timer && !confCount()) { var d = draft(); d.dirty = false; saveDraft(d); } // 2.5.10: a yellow box keeps the draft marked unsaved
    })();
    try { await AS.running; } finally { AS.running = null; asStatus(); }
  }
  window.addEventListener('beforeunload', function (e) { if ($id('lsca') && (st.busy || pending() || AS.err || confCount() || (st.date && draft().dirty))) { e.preventDefault(); e.returnValue = ''; } });

  function wireNote() {
    // Typing keeps a copy in this tab; clicking out of a box saves it to LightningStep.
    ['lsca-topic', 'lsca-summary', 'lsca-group'].forEach(function (id) {
      var el = $id(id); if (!el) return;
      el.addEventListener('input', function () { collect(); queueSave('all', 20000); });
      el.addEventListener('change', function () { collect(); queueSave('all', 300); });
    });
    [].forEach.call(document.querySelectorAll('#lsca [data-line]'), function (t) {
      var c = Number(t.getAttribute('data-line'));
      t.addEventListener('input', function () { collect(); queueSave(c, 20000); });
      t.addEventListener('change', function () { collect(); queueSave(c, 300); });
    });
    [].forEach.call(document.querySelectorAll('#lsca [data-part]'), function (s) { s.onchange = function () { var c = Number(s.getAttribute('data-part')); (st.notes[c] || {}).part = s.value; var d = draft(); d.parts = d.parts || {}; d.parts[c] = s.value; saveDraft(d); queueSave(c, 200); }; });
    [].forEach.call(document.querySelectorAll('#lsca [data-replace]'), function (c) { c.onchange = function () { var cid = Number(c.getAttribute('data-replace')); (st.notes[cid] || {}).replace = c.checked; if (c.checked) queueSave(cid, 200); }; });
    [].forEach.call(document.querySelectorAll('#lsca [data-obj]'), function (c) { c.onchange = function () { var p = c.getAttribute('data-obj').split(':'); var n = st.notes[Number(p[0])]; if (n) { n.objs = n.objs || {}; n.objs[p[1]] = c.checked; } var d = draft(); d.objs = d.objs || {}; d.objs[p[0]] = d.objs[p[0]] || {}; d.objs[p[0]][p[1]] = c.checked; saveDraft(d); if (c.checked) queueSave(Number(p[0]), 200); }; });
    wireReasons(true);
    var sv = $id('lsca-savenotes'); if (sv) sv.onclick = saveNotes;
    wireConf(document.getElementById('lsca'));
    asStatus();
  }
  function noteText(r, dr) {
    if (r.mark !== 1) { var base = ABS_TEXT[r.mark] || '', why = base ? reasonOf(r.clientId, r.mark, dr) : ''; return why ? base + ' Reason: ' + why + '.' : base; }
    var line = String((dr.lines || {})[r.clientId] || '').trim();
    return String(dr.group || '').trim() + '\n\n' + LINE + line;
  }
  // Save now: everything at once (the boxes also save by themselves). Then step 3.
  async function saveNotes() {
    if (st.busy) return;
    var dr = collect(), s = session(); if (!s) return;
    var probs = [];
    if (present().length && String(dr.group || '').trim().length < 40) probs.push('Write the group note (what the group did).');
    if (!String(dr.topic || '').trim()) probs.push('Fill in the topic.');
    if (probs.length) { st.msg = '<span style="color:#b91c1c">Not finished yet: ' + esc(probs.join(' ')) + ' What you wrote so far is saved.</span>'; queueSave('all', 0); await flush(); draw(); showNear(); return; }
    st.busy = true;
    try {
      clearTimeout(AS.timer); AS.timer = null; AS.all = true;
      await runSaves();
      var blank = present().filter(function (r) { return !String((dr.lines || {})[r.clientId] || '').trim(); });
      st.sess = null; await loadNotes();
      var ncf = confCount(); // 2.5.10: yellow boxes are shown as such, never stored as an error
      st.msg = AS.err ? '<span style="color:#b91c1c">' + esc(AS.err) + '</span>' : ncf ? '<span style="color:#713f12">' + ncf + ' note(s) were changed by someone else. Use the yellow boxes, then click Save now again.</span>' : '<b style="color:#15803d">All notes are saved (not signed).</b>' + (blank.length ? ' No individual line yet for: ' + esc(blank.map(function (r) { return r.short; }).join(', ')) + '.' : '') + ' Next: individual notes.';
      if (!AS.err && !ncf) st.step = 3;
      draw(); if (AS.err || ncf) showNear(); else toTop();
    } catch (e2) { st.msg = '<span style="color:#b91c1c">' + esc(e2.message || e2) + '</span>'; draw(); showNear(); }
    finally { st.busy = false; }
  }

  // ---------- 3. individual notes ----------
  function startedKey(cid) { return 'lsca-ind|' + st.date + '|' + cid; }
  function indHtml() {
    var rows = present();
    var h = '<div style="margin-top:10px">Start an Individual Note for each patient who needs one. It opens in a new tab, dated ' + esc(A.usDate(st.date)) + '. <b>Click once per patient:</b> each click makes a new note.</div>';
    h += '<table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:15px">' + rows.map(function (r) {
      var started = ''; try { started = localStorage.getItem(startedKey(r.clientId)) || ''; } catch (e) {}
      return '<tr style="border-top:1px solid #e5e7eb"><td style="padding:6px 4px">' + esc(r.short) + '</td><td style="padding:6px 4px">' +
        (started && started !== 'opened' ? '<a href="/prognote/' + esc(started) + '/edit" target="_blank" rel="noopener" style="color:#1a73e8;font-weight:600">Open the note I started</a>' : started === 'opened' ? '<span style="color:#b45309">Opened in a new tab. Look for that tab.</span> <button type="button" data-ind="' + r.clientId + '" style="padding:3px 8px;border-radius:6px;border:1px solid #999;background:#fff;cursor:pointer">Start another</button>' : '<button type="button" data-ind="' + r.clientId + '" style="padding:5px 12px;border-radius:6px;border:0;background:' + COLOR + ';color:#fff;font-weight:600;cursor:pointer">Start individual note</button>') + '</td></tr>';
    }).join('') + '</table>' +
      '<div style="margin-top:10px;font-size:13px;color:#555">On the note: write in each box (it saves by itself when you pause), pick the Service (the code must match the time), and click SAVE. Don\'t tick Sign and Lock. The clinician signs.</div>' +
      '<div style="margin-top:12px;padding:8px 10px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0"><b>Still open on this login</b> (individual notes not signed yet) <button type="button" id="lsca-indre" style="margin-left:6px;padding:1px 8px;border-radius:6px;border:1px solid #999;background:#fff;cursor:pointer;font-size:12px">Check again</button><div id="lsca-indopen" style="margin-top:4px">' + (IND.html || 'Checking...') + '</div></div>';
    return h;
  }
  function wireInd() {
    [].forEach.call(document.querySelectorAll('#lsca [data-ind]'), function (b) { b.onclick = function () { startInd(Number(b.getAttribute('data-ind')), b); }; });
    var re = $id('lsca-indre'); if (re) re.onclick = function () { var el = $id('lsca-indopen'); if (el) el.innerHTML = 'Checking...'; checkInd(); };
    if (!IND.html || Date.now() - IND.at > 60000) checkInd();
  }
  // 2.6.0: Mendy, 10 Dec: "pick up where you left off, or something is still open". Four individual notes on Connie's
  // login (12/8 and 12/9) were opened and stayed blank. This lists every individual note on this login that isn't
  // signed (LightningStep's own Unsigned Documentation list, last 14 days), reads each one, and says blank, typed text
  // waiting on this computer, no Service yet, or written and waiting to be signed.
  var IND = { at: 0, html: '', run: 0 };
  async function checkInd() {
    var my = ++IND.run;
    var put = function (html) { if (my !== IND.run) return; IND.html = html; IND.at = Date.now(); var el = $id('lsca-indopen'); if (el) el.innerHTML = html; };
    try {
      var uid = st.uid || await readUid(); if (!uid) throw new Error('login');
      var H = { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' };
      var j = await (await fetch('/dsschecks/getunsigned/' + uid, { credentials: 'same-origin', headers: H })).json();
      var rows = ((j && j.data) || []).filter(function (r) { return r.modelname === 'prognote' && !(Number(r.agedays) > 14); }).slice(0, 20);
      if (!rows.length) { put('<span style="color:#15803d">None. Every individual note on this login is signed.</span>'); return; }
      var out = [];
      for (var i = 0; i < rows.length; i++) {
        if (my !== IND.run) return;
        var r = rows[i], id = Number(r.doc_id); if (!id) continue;
        var res = await fetch('/prognote/' + id + '/edit', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
        var d = new DOMParser().parseFromString(await res.text(), 'text/html'), f = d.getElementById('frmprognote');
        var len = 0; ['data', 'assessment', 'plan'].forEach(function (n) { var e = f && f.querySelector('[name="' + n + '"]'); len += e ? String(e.value || '').trim().length : 0; });
        var svc = f && f.querySelector('[name=service_id]'), typed = false;
        try { typed = !!localStorage.getItem('lskw|' + uid + '|/prognote/' + id + '/edit'); } catch (e) {}
        var fn = String(r.fname || '').trim().split(/\s+/)[0], li = String(r.lname || '').trim().charAt(0).toUpperCase();
        var who = (fn + (li ? ' ' + li + '.' : '')).trim() || 'Patient';
        var stt = !f ? ['#b91c1c', 'couldn\'t read it'] : typed ? ['#b45309', 'typed text not in LightningStep yet: open it and it goes in'] : !len ? ['#b45309', 'blank: open it and write it'] : !(svc && svc.value) ? ['#b45309', 'written; pick the Service, then Save'] : ['#15803d', 'written, waiting to be signed'];
        out.push('<div style="padding:3px 0"><a href="/prognote/' + id + '/edit" target="_blank" rel="noopener" style="color:#1a73e8;font-weight:600">' + esc(who) + ', ' + esc(String(r.datedoc || '').slice(0, 5)) + '</a> <span style="color:' + stt[0] + '">' + esc(stt[1]) + '</span></div>');
      }
      put(out.join('') || 'None.');
    } catch (e) { put('<span style="color:#b91c1c">Couldn\'t check the open individual notes. Click step 3 again to retry.</span>'); }
  }
  async function startInd(cid, b) {
    var r = byClient(cid); if (!r || st.busy) return;
    try { if (localStorage.getItem(startedKey(cid)) && !confirm('An individual note was already started for ' + r.short + ' on this day. Start another one?')) return; } catch (e0) {}
    b.disabled = true; b.textContent = 'Opening...';
    try { localStorage.setItem(startedKey(cid), 'opened'); } catch (e1) {}
    var w = null; try { w = window.open('about:blank', '_blank'); } catch (e9) {} // opened now, so the browser doesn't block it
    try { if (w) w.sessionStorage.removeItem(PANEL_KEY); } catch (e8) {} // 2.5.12: the new tab gets a copy of this tab's sessionStorage
    try {
      var h = await (await fetch('/client/index/' + cid, { credentials: 'same-origin' })).text();
      var url = (h.match(/\/listnote\/\d+\/create\/prognote\/edit\?episodeId=\d+/) || [])[0];
      if (!url) throw new Error('Couldn\'t find ' + r.short + '\'s active episode. Ask Mendy.');
      localStorage.setItem('lsca-open', JSON.stringify({ client: cid, date: st.date, who: r.short, at: Date.now() }));
      // A blocked new tab (pop-up blocker) opens the note in this tab instead.
      if (w) { w.location.href = url.replace(/&amp;/g, '&'); b.textContent = 'Opened'; setTimeout(function () { draw(); }, 6000); }
      else { b.textContent = 'Opening here...'; location.href = url.replace(/&amp;/g, '&'); }
    } catch (e) {
      try { if (w) w.close(); } catch (e2) {}
      try { localStorage.removeItem(startedKey(cid)); localStorage.removeItem('lsca-open'); } catch (e3) {}
      st.msg = '<span style="color:#b91c1c">' + esc(e.message || e) + '</span>'; draw();
    }
  }
  // Runs on every page: on an Individual Note the C.A. just started, sets the group's date and shows a banner.
  function pageHook() {
    try { resume(); } catch (e0) {} // 2.5.11
    var m = location.pathname.match(/^\/prognote\/(\d+)\/edit/); if (!m) return;
    if (document.getElementById('lsca-bar')) return;
    var o; try { o = JSON.parse(localStorage.getItem('lsca-open') || 'null'); } catch (e) {}
    if (!o || Date.now() - o.at > 120000) return;
    var cidEl = document.querySelector('input[name="client_id"]');
    if (cidEl && Number(cidEl.value) !== o.client) return;
    localStorage.removeItem('lsca-open');
    try { localStorage.setItem('lsca-ind|' + o.date + '|' + o.client, m[1]); } catch (e) {}
    var dt = document.querySelector('input[name="chosen_date"]');
    var moved = false;
    if (dt && dt.value !== o.date && !dt.disabled) { dt.value = o.date; try { window.jQuery(dt).trigger('change'); } catch (e) { dt.dispatchEvent(new Event('change', { bubbles: true })); } moved = true; }
    var bar = document.createElement('div'); bar.id = 'lsca-bar';
    bar.style.cssText = 'position:sticky;top:0;z-index:2147483645;background:' + COLOR + ';color:#fff;padding:10px 16px;font:600 15px system-ui,"Segoe UI",sans-serif';
    bar.textContent = 'Individual note for ' + o.who + ', ' + A.usDate(o.date) + (moved ? ' (date set to the group\'s day)' : '') + '. Write in each box: it saves by itself when you pause. Pick the Service, then click SAVE. Don\'t tick Sign and Lock: the clinician signs.';
    document.body.insertBefore(bar, document.body.firstChild);
  }

  async function open() {
    // 2.5.12: the box can reopen by itself after a page change (2.5.11), and she may click "for C.A." out of habit right then.
    // So the button never closes an open box (x does, with its save-first); it shows her where the box is instead.
    var old = $id('lsca'); if (old) { try { old.animate([{ boxShadow: '0 0 0 8px ' + COLOR }, { boxShadow: '0 0 0 0 ' + COLOR }], { duration: 900 }); } catch (e) {} return; }
    // 2.11.0: one box at a time. Take attendance open: it is shown instead (closing it opens the way).
    var tab = $id('lsca-ta'); if (tab) { try { tab.animate([{ boxShadow: '0 0 0 8px #047857' }, { boxShadow: '0 0 0 0 #047857' }], { duration: 900 }); } catch (e) {} return; }
    if (opening) return; // 2.5.12: the login is read first (below); a second click meanwhile does nothing more
    opening = true;
    try {
      var uid = await readUid();
      if ($id('lsca') || $id('lsca-ta')) return;
      st.uid = uid;
      st.date = A.todayCT(); st.chosenOn = st.date; st.step = 1; st.resumeStep = 0; st.want = {}; st.notes = {}; st.sess = null; st.shown = null; st.msg = ''; st.who = false; AS.conf = {}; AS.err = ''; AS.lastOk = 0; // 2.5.10: a fresh status
      var sp = savedPanel(uid); // 2.5.11: the box was open in this tab when the page changed: back to the same day, group and step
      if (sp) {
        st.date = sp.date; st.chosenOn = sp.day; st.program = sp.program;
        st.resumeStep = sp.step === 2 || sp.step === 3 ? sp.step : 0; // 2.5.12: through go() after the first read, so "Save attendance first" still applies
        try { localStorage.setItem('lsca-program', sp.program); } catch (e) {}
      }
      shell(); refresh('');
    } finally { opening = false; }
  }
  var opening = false;
  // 2.5.11: on page load, reopen the box if it was open in this tab. Not on sign-in pages, and not over a page where
  // something is being written (an edit or create page): there the "for C.A." button brings her back to her place.
  // 2.5.12: and only for the same day, tab and login (savedPanel).
  function resume() {
    if ($id('lsca') || !window.name) return;
    try { if (!sessionStorage.getItem(PANEL_KEY)) return; } catch (e) { return; }
    if (!document.querySelector('meta[name="csrf-token"]') || /^\/(auth|login|password|logout|session)/i.test(location.pathname) || /\/(edit|create)(\/|$)/i.test(location.pathname)) return;
    setTimeout(async function () { if ($id('lsca')) return; var uid = await readUid(); if (!$id('lsca') && savedPanel(uid)) open(); }, 1500);
  }
  // 2.6.0: "Pick up where you left off" opens the panel at the day and group whose writing didn't all save.
  async function openAt(date, program) {
    if ($id('lsca')) return open(); // 2.6.1 review: the box is already open; it isn't moved to another day under her
    var uid = await readUid();
    try { sessionStorage.setItem(PANEL_KEY, JSON.stringify({ date: date, program: program, step: 2, at: Date.now(), day: A.todayCT(), tab: tabName(), uid: uid })); } catch (e) {}
    try { localStorage.setItem('lsca-program', program); } catch (e) {}
    return open();
  }
  // ---------- 2.11.0: Take attendance (PHP and IOP together) ----------
  // Mendy, 28 Dec 2026: Tamara's end-of-day report came from a photo of the paper sign-in sheet, and people skip the sheet
  // or come late. Now Christy takes attendance in LightningStep as group starts, both groups in one list, and writes the
  // notes later with "for C.A." (its step 2). Today only.
  //   - Start today's groups makes whichever of today's PHP and IOP groups is missing: the same Make as the C.A. box
  //     (all its checks), with one question for both.
  //   - Everyone here, then tap who wasn't there and pick why.
  //   - Save marks each person in their own group with step 1's checks (a re-read first: anyone someone else marked
  //     meanwhile is left alone) and puts the absence line with the reason on each absence note right away, so the
  //     reason is in LightningStep before the notes are written (Tamara's report and Morning check read it there).
  //   - Someone who comes late: open it again, tap Here, Save. The absence line comes off their note.
  // Picks not saved yet stay in this tab for the day (sessionStorage), so a page change doesn't lose them.
  // Review fixes (2.11.0, before release): each pick keeps what LightningStep said when she made it (TA.base: the mark and
  // the note's text). When a read shows someone else changed either since, her pick is dropped and theirs is shown (the
  // 2.9.1 rule: someone else's later change wins). Someone on both the PHP and IOP census that day (moving) is never
  // marked here. A note that turns out signed is never marked over.
  var TA = { day: '', rows: { PHP: [], IOP: [] }, sessions: { PHP: [], IOP: [] }, want: { PHP: {}, IOP: {} }, reasons: { PHP: {}, IOP: {} }, base: { PHP: {}, IOP: {} }, both: {}, other: {}, seen: {}, signed: {}, reading: false, busy: false, gen: 0, msg: '', uid: '', saved: false, opening: false };
  var TA_COLOR = '#047857', TA_P = ['PHP', 'IOP'];
  function taRed(t) { return '<span style="color:#b91c1c">' + esc(t) + '</span>'; }
  function taKey() { return 'lsca-ta-picks|' + TA.uid + '|' + TA.day; }
  function taKeep() { if (!TA.uid) return; try { sessionStorage.setItem(taKey(), JSON.stringify({ want: TA.want, reasons: TA.reasons, base: TA.base })); } catch (e) {} } // no login read: nothing kept
  function taKept() { if (!TA.uid) return null; try { return JSON.parse(sessionStorage.getItem(taKey()) || 'null'); } catch (e) { return null; } }
  function taBoth(p, r) { return !!TA.both[p + '|' + r.clientId]; }
  function taPeople(p) { return (TA.rows[p] || []).filter(function (r) { return !r.notOnCensus && r.clientId; }); }
  function taOpenRows(p) { return taPeople(p).filter(function (r) { return !taBoth(p, r); }); } // the rows she can mark
  function taRow(p, cid) { return taPeople(p).filter(function (r) { return r.clientId === cid; })[0]; }
  function taCensus(p) { return (TA.rows[p] || []).filter(function (r) { return !r.notOnCensus && !/^demo\|/.test(r.key || ''); }).length; } // demo patients alone never need a group
  function taWaiting(p) { var s = TA.sessions[p] || []; return A.madeWaiting(p, s.map(function (x) { return x.id; })); }
  function taSess(p) { var s = TA.sessions[p] || []; return s.length === 1 && !taWaiting(p) ? s[0] : null; }
  // What LightningStep said when she first picked for this person (kept with the pick).
  function taPin(p, cid) { var r = taRow(p, cid); if (!r || own(TA.base[p], cid)) return; var t = taSeen(r); TA.base[p][cid] = { mark: r.mark || 0, note: typeof t === 'string' ? strip(t) : null }; }
  function taDrop(p, cid) { delete TA.want[p][cid]; delete TA.reasons[p][cid]; delete TA.base[p][cid]; delete TA.other[p + '|' + cid]; }
  function taWant(p, r) { return TA.want[p][r.clientId] || r.mark || 0; }
  // What the person's note says now: text, '' blank, null couldn't be read, undefined not read (yet).
  function taSeen(r) { return r.noteId && own(TA.seen, r.noteId) ? TA.seen[r.noteId] : undefined; }
  function taNoteReason(r) { var t = taSeen(r); return typeof t === 'string' && absMark(t) === r.mark ? absReason(t) : ''; }
  // The reason shown for someone not there: her pick (if it fits the mark), else what their note says for the same mark.
  function taReason(p, r) {
    var m = taWant(p, r);
    if (own(TA.reasons[p], r.clientId)) { var v = cleanReason(TA.reasons[p][r.clientId]); return (REASONS[m === 2 ? 3 : 2] || []).indexOf(v) >= 0 ? '' : v; }
    return m === r.mark ? taNoteReason(r) : '';
  }
  function taFit(p, cid, t) { // a reason of the other kind (excused on someone now unexcused), or any reason on Here, is dropped
    if (!own(TA.reasons[p], cid)) return;
    if (t === 1 || (REASONS[t === 2 ? 3 : 2] || []).indexOf(cleanReason(TA.reasons[p][cid])) >= 0) delete TA.reasons[p][cid];
  }
  // What Save would do, per program: marks that change, and absence reasons that change on a mark that stays.
  function taPlan() {
    var out = { count: 0 };
    TA_P.forEach(function (p) {
      var x = out[p] = { marks: [], reasons: [] };
      if (!taSess(p)) return;
      taOpenRows(p).forEach(function (r) {
        var w = TA.want[p][r.clientId];
        if (w && w !== r.mark) { x.marks.push(r); return; }
        if ((r.mark === 2 || r.mark === 3) && r.noteId && own(TA.reasons[p], r.clientId) && !TA.signed[r.noteId] && typeof taSeen(r) === 'string') {
          var now = taNoteReason(r), pick = taReason(p, r), t = taSeen(r);
          if (pick !== now || !(typeof t === 'string' && isAbs(t))) x.reasons.push(r);
        }
      });
      out.count += x.marks.length + x.reasons.length;
    });
    return out;
  }
  function taShell() {
    var b = document.createElement('div'); b.id = 'lsca-ta';
    var top = 30, hb = $id('lsca-ta-btn') || $id('lsca-btn');
    if (hb && hb.parentElement && hb.parentElement.id === 'header-middle') { var hr = hb.getBoundingClientRect(); if (hr.bottom > 0 && hr.bottom < 160) top = Math.round(hr.bottom + 10); }
    b.style.cssText = 'position:fixed;top:' + top + 'px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;border:3px solid ' + TA_COLOR + ';border-radius:12px;padding:16px;width:min(900px,96vw);max-height:calc(100vh - ' + (top + 16) + 'px);overflow:auto;font:15px system-ui,"Segoe UI",sans-serif;color:#111;box-shadow:0 10px 30px rgba(0,0,0,.3)';
    b.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">Take attendance: PHP and IOP</b><span>' +
      '<button type="button" id="lsca-ta-again" style="border:1px solid #ccc;background:#fff;border-radius:6px;padding:4px 10px;cursor:pointer;margin-right:6px">Check again</button>' +
      '<button type="button" id="lsca-ta-x" title="Close" style="border:0;background:none;font-size:22px;cursor:pointer">×</button></span></div><div id="lsca-ta-body"></div>';
    document.body.appendChild(b);
    if (!TA.unloadHooked) { TA.unloadHooked = true; window.addEventListener('beforeunload', function (e) { if (TA.busy && $id('lsca-ta')) { e.preventDefault(); e.returnValue = ''; } }); } // second review: leaving mid-save asks first
    $id('lsca-ta-x').onclick = function () {
      if (TA.busy) { alert('Still working. Please wait until it finishes.'); return; }
      if (taPlan().count && !confirm('Some picks aren\'t saved yet. They stay in this tab for today.\n\nClose anyway?')) return;
      b.remove();
    };
    $id('lsca-ta-again').onclick = function () { if (!TA.busy) { forgetLast(); taRefresh(''); } };
  }
  function taHead() {
    var day = TA.day, why = A.closedWhy(day);
    var h = '<div style="margin-top:8px;font-size:16px">Showing <b>' + esc(A.dayLabel(day)) + '</b> ' + (day === A.todayCT() ? '<span style="display:inline-block;margin-left:6px;padding:2px 10px;border-radius:12px;font-size:14px;font-weight:700;background:#dcfce7;color:#166534;border:2px solid #16a34a">TODAY</span>' : '<span style="color:#b91c1c;font-weight:700">It\'s a new day now. Close this box and open it again.</span>') +
      (why ? ' <span style="display:inline-block;margin-left:6px;padding:2px 10px;border-radius:12px;font-size:14px;font-weight:700;background:#fee2e2;color:#991b1b;border:2px solid #dc2626">Clinic closed: ' + esc(why) + '</span>' : '') + '</div>';
    if (TA.msg) h += '<div id="lsca-ta-msg" style="margin:8px 0;padding:8px 10px;border-radius:8px;background:#f1f5f9">' + TA.msg + '</div>';
    var missing = TA_P.filter(function (p) { return !(TA.sessions[p] || []).length && taCensus(p); });
    if (missing.length) {
      h += '<div style="margin-top:10px;padding:10px;border-radius:8px;background:#fffbeb;border:1px solid #f59e0b">No ' + missing.join(' or ') + ' group is set up for today yet.' +
        (why ? ' The clinic is closed today (' + esc(why) + '), so there is no group to make. If there really was a group today, ask Mendy.' :
          ' <button type="button" id="lsca-ta-start" style="margin-left:6px;padding:6px 12px;border-radius:6px;border:0;background:' + TA_COLOR + ';color:#fff;font-weight:700;cursor:pointer">Start today\'s ' + missing.join(' and ') + ' group' + (missing.length > 1 ? 's' : '') + '</button>' +
          '<div style="font-size:13px;color:#555;margin-top:4px">The person signed in becomes the group\'s provider. Use Connie\'s login, so she can sign the notes.</div>') + '</div>';
    }
    return h;
  }
  function taBtn(p, r, t) {
    var on = taWant(p, r) === t, col = t === 1 ? '#15803d' : t === 2 ? '#b45309' : '#b91c1c';
    return '<td style="padding:4px"><button type="button" data-ta="' + p + '|' + r.clientId + '|' + t + '" style="padding:5px 10px;border-radius:6px;cursor:pointer;font-weight:600;border:2px solid ' + col + ';' + (on ? 'background:' + col + ';color:#fff' : 'background:#fff;color:' + col) + '">' + LBL[t] + '</button></td>';
  }
  function taReasonRow(p, r) {
    var t = taWant(p, r); if (t !== 2 && t !== 3) return '';
    var k = p + '|' + r.clientId, cur = taReason(p, r), list = REASONS[t] || [], other = !!cur && list.indexOf(cur) < 0, typing = other || !!TA.other[k];
    var saved = t === r.mark && r.noteId, seen = saved ? taSeen(r) : '';
    var inner;
    if (saved && TA.signed[r.noteId]) inner = 'Signed. ' + (taNoteReason(r) ? 'Reason on it: ' + esc(taNoteReason(r)) : 'No reason on it');
    else {
      var reading = saved && seen === undefined && TA.reading, unread = saved && seen === null;
      if (unread) return '<tr><td colspan="4" style="padding:0 4px 8px 18px"><span style="font-size:14px;color:#b45309">Couldn\'t read the absence note, so the reason can\'t be changed here. Click Check again.</span></td></tr>';
      inner = 'Reason <select data-ta-reason="' + k + '"' + (reading ? ' disabled title="Reading the note..."' : '') + ' style="font-size:14px"><option value="">Not known yet</option>' +
        list.map(function (o) { return '<option' + (o === cur ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') +
        '<option value="*"' + (typing ? ' selected' : '') + '>Other (type it)</option></select>' +
        (typing ? ' <input data-ta-other="' + k + '" maxlength="100" value="' + esc(other ? cur : '') + '" placeholder="Type the reason" style="font-size:14px;padding:3px 6px;border:1px solid #bbb;border-radius:6px;min-width:220px">' : '') +
        (reading ? ' <span style="font-size:12px;color:#777">reading the note...</span>' : '');
    }
    return '<tr><td colspan="4" style="padding:0 4px 8px 18px"><span style="font-size:14px;color:#374151">' + inner + '</span></td></tr>';
  }
  function taSection(p) {
    var s = TA.sessions[p] || [], rows = TA.rows[p] || [];
    var h = '<div style="margin-top:14px;padding-top:8px;border-top:3px solid ' + TA_COLOR + '"><b style="font-size:17px">' + p + '</b> <span style="color:#555">(' + taCensus(p) + ' on the census today)</span>';
    if (s.length === 1) h += '<div style="font-size:14px;color:#374151;margin-top:2px">' + esc(s[0].groupName) + ', ' + esc(A.t12(s[0].start)) + ' to ' + esc(A.t12(s[0].stop)) + '. Provider (signs the notes): <b>' + esc(s[0].provider || 'none') + '</b>.</div>';
    h += '</div>';
    if (!rows.length) return h + '<div style="color:#555;margin-top:6px">Nobody is on the ' + p + ' census today.</div>';
    if (s.length > 1) return h + '<div style="margin-top:8px;padding:10px;border-radius:8px;background:#fef2f2;border:2px solid #b91c1c;color:#7f1d1d"><b>There are ' + s.length + ' ' + p + ' groups today. ' + p + ' is locked.</b> Marking here would make a second note for the same patients. Tell Mendy which group stays.</div>';
    if (s.length === 1 && taWaiting(p)) return h + '<div style="margin-top:8px;padding:10px;border-radius:8px;background:#fef2f2;border:2px solid #b91c1c;color:#7f1d1d"><b>This ' + p + ' group was made for an earlier day and is still showing on today.</b> Don\'t mark anyone in it here. Use "for C.A." for that day, or tell Mendy.</div>';
    if (!s.length) return h + '<div style="color:#555;margin-top:6px">' + (A.closedWhy(TA.day) ? 'No ' + p + ' group today.' : !taCensus(p) ? 'Only test patients are on the ' + p + ' census today, so no group is needed.' : 'Start today\'s ' + p + ' group first (button above).') + '</div>';
    return h + '<table style="width:100%;border-collapse:collapse;margin-top:6px;font-size:15px">' + rows.map(function (r) {
      var who = esc(r.short) + (r.charged ? ' <span style="font-size:12px;background:#fee2e2;color:#991b1b;border-radius:4px;padding:0 5px">Billed</span>' : '') + (r.mark ? ' <span style="font-size:12px;color:#555">(saved: ' + esc(LBL[r.mark]) + ')</span>' : '');
      if (r.notOnCensus) return '<tr style="border-top:1px solid #e5e7eb"><td style="padding:6px 4px">' + who + '</td><td colspan="3" style="color:' + (r.mark || r.noteId ? '#b91c1c">Not on the ' + p + ' census today. Ask Mendy.' : '#6b7280">Not on the ' + p + ' census today, so there is nothing to mark.') + '</td></tr>';
      if (!r.clientId) return '<tr style="border-top:1px solid #e5e7eb"><td style="padding:6px 4px">' + who + '</td><td colspan="3" style="color:#b45309">Not on this group\'s list. Ask Mendy.</td></tr>';
      if (taBoth(p, r)) return '<tr style="border-top:1px solid #e5e7eb"><td style="padding:6px 4px">' + who + '</td><td colspan="3" style="color:#b45309">On the PHP and IOP census today. Ask Mendy which group, then mark them in for C.A.</td></tr>';
      return '<tr style="border-top:1px solid #e5e7eb"><td style="padding:6px 4px">' + who + (!r.enrolled ? ' <span style="font-size:12px;color:#0369a1">(gets added to the group)</span>' : '') + '</td>' + taBtn(p, r, 1) + taBtn(p, r, 2) + taBtn(p, r, 3) + '</tr>' + taReasonRow(p, r);
    }).join('') + '</table>';
  }
  function taDraw() {
    var body = $id('lsca-ta-body'); if (!body) return;
    var plan = taPlan(), any = TA_P.some(function (p) { return taSess(p) && taPeople(p).length; });
    var notPicked = 0; TA_P.forEach(function (p) { if (taSess(p)) taOpenRows(p).forEach(function (r) { if (!r.mark && !TA.want[p][r.clientId]) notPicked++; }); });
    var h = taHead();
    if (any) h += '<div style="margin-top:10px"><button type="button" id="lsca-ta-all" style="padding:6px 14px;border-radius:6px;border:0;background:#15803d;color:#fff;font-weight:700;cursor:pointer">Everyone here (PHP and IOP)</button> <span style="font-size:14px;color:#555">then tap Absent for anyone who isn\'t.</span></div>';
    h += taSection('PHP') + taSection('IOP');
    var saved = TA_P.filter(function (p) { return taSess(p) && taPeople(p).some(function (r) { return r.mark; }); });
    h += '<div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><span style="color:#555">' + plan.count + ' to save' + (notPicked ? ' <b style="color:#b45309">(' + notPicked + ' not picked yet)</b>' : '') + '</span><span>' +
      (plan.count ? '<button type="button" id="lsca-ta-save" style="padding:8px 16px;border-radius:8px;border:0;background:' + TA_COLOR + ';color:#fff;font-weight:700;cursor:pointer">Save attendance</button>' : '') + '</span></div>';
    if (saved.length && !plan.count) h += '<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:#f0fdf4;border:1px solid #16a34a">Notes later: close this and use <b>for C.A.</b> as usual, or ' +
      saved.map(function (p) { return '<button type="button" data-ta-notes="' + p + '" style="margin-left:4px;padding:5px 12px;border-radius:6px;border:0;background:#9333ea;color:#fff;font-weight:600;cursor:pointer">Write the ' + p + ' notes</button>'; }).join(' ') + '</div>';
    h += '<div style="margin-top:8px;font-size:13px;color:#555">Only patients on today\'s census are listed. Here makes the patient\'s group note and counts the day for billing. Absent takes the day off the census and out of billing. The reason goes on the absence note when you save. Someone came late? Tap Here and save again.</div>';
    body.innerHTML = h;
    taWire();
  }
  function taWire() {
    var al = $id('lsca-ta-all'); if (al) al.onclick = function () { if (TA.busy) return; TA_P.forEach(function (p) { if (taSess(p)) taOpenRows(p).forEach(function (r) { if (!r.mark && !TA.want[p][r.clientId]) { taPin(p, r.clientId); TA.want[p][r.clientId] = 1; } }); }); taKeep(); taDraw(); };
    [].forEach.call(document.querySelectorAll('#lsca-ta button[data-ta]'), function (b) { b.onclick = function () {
      if (TA.busy) return; var x = b.getAttribute('data-ta').split('|'), p = x[0], c = Number(x[1]), t = Number(x[2]), r = taRow(p, c);
      taPin(p, c); TA.want[p][c] = t; taFit(p, c, t);
      if (r && t === (r.mark || 0) && !own(TA.reasons[p], c)) taDrop(p, c); // back to what is saved: nothing to keep
      taKeep(); taDraw();
    }; });
    [].forEach.call(document.querySelectorAll('#lsca-ta [data-ta-reason]'), function (sel) { sel.onchange = function () {
      var k = sel.getAttribute('data-ta-reason'), x = k.split('|'), p = x[0], c = Number(x[1]);
      if (TA.busy) { taDraw(); return; }
      if (sel.value === '*') { TA.other[k] = true; taDraw(); var i = document.querySelector('#lsca-ta [data-ta-other="' + k + '"]'); if (i) i.focus(); return; }
      TA.other[k] = false; taPin(p, c); TA.reasons[p][c] = cleanReason(sel.value); taKeep(); taDraw();
    }; });
    [].forEach.call(document.querySelectorAll('#lsca-ta [data-ta-other]'), function (i) { i.onchange = function () {
      var k = i.getAttribute('data-ta-other'), x = k.split('|'); if (TA.busy) return;
      taPin(x[0], Number(x[1])); TA.reasons[x[0]][Number(x[1])] = cleanReason(i.value); taKeep(); taDraw();
    }; });
    var sb = $id('lsca-ta-start'); if (sb) sb.onclick = taStart;
    var sv = $id('lsca-ta-save'); if (sv) sv.onclick = taSave;
    [].forEach.call(document.querySelectorAll('#lsca-ta [data-ta-notes]'), function (b) { b.onclick = function () {
      if (TA.busy) return; var p = b.getAttribute('data-ta-notes'), box = $id('lsca-ta'); if (box) box.remove(); openAt(TA.day, p);
    }; });
  }
  async function taLoad(p) { var r = await A.load(TA.day, p); return { rows: r.rows, sessions: r.sessions[p] || [] }; }
  async function taRefresh(msg) {
    if (msg !== undefined) TA.msg = msg;
    var body = $id('lsca-ta-body'); if (!body) return false;
    body.innerHTML = '<div style="color:#555;margin-top:10px">Reading LightningStep...</div>';
    var gen = ++TA.gen;
    try {
      var r = await Promise.all([taLoad('PHP'), taLoad('IOP')]);
      if (gen !== TA.gen || !$id('lsca-ta')) return false;
      TA.rows = { PHP: r[0].rows, IOP: r[1].rows }; TA.sessions = { PHP: r[0].sessions, IOP: r[1].sessions };
      // Someone on both lists today (moving between PHP and IOP): never marked here (review).
      TA.both = {};
      var inP = {}; taPeople('PHP').forEach(function (x) { inP[x.clientId] = 1; inP[x.key] = 1; });
      taPeople('IOP').forEach(function (x) { if (inP[x.clientId] || inP[x.key]) { TA.both['IOP|' + x.clientId] = 1; taPeople('PHP').forEach(function (y) { if (y.clientId === x.clientId || y.key === x.key) TA.both['PHP|' + y.clientId] = 1; }); } });
      // A pick whose person someone else re-marked since she picked is dropped (theirs wins), and so is a pick for
      // someone no longer on the list or now on both lists. A kept pick LightningStep already has is done.
      var gone = [];
      var pickKeys = function (p) { var k = {}; [TA.want[p], TA.reasons[p], TA.base[p]].forEach(function (o) { Object.keys(o || {}).forEach(function (c) { k[c] = 1; }); }); return Object.keys(k).map(Number); };
      TA_P.forEach(function (p) { pickKeys(p).forEach(function (c) {
        var x = taRow(p, c), b = TA.base[p][c];
        if (!x || taBoth(p, x)) { taDrop(p, c); return; }
        if (b && b.mark !== (x.mark || 0)) {
          // Second review: her own mark that landed while the save didn't finish (a slow answer, a page change) is hers.
          if (TA.want[p][c] && TA.want[p][c] === x.mark) { delete TA.want[p][c]; b.mark = x.mark; }
          else { taDrop(p, c); gone.push(x.short); return; }
        }
        if (TA.want[p][c] === x.mark) delete TA.want[p][c];
        if (!TA.want[p][c] && !own(TA.reasons[p], c)) delete TA.base[p][c];
      }); });
      taKeep();
      // The notes of people saved absent, so their reason shows (and Save knows what each note said).
      var ids = []; TA.seen = {}; TA.signed = {};
      TA_P.forEach(function (p) { taPeople(p).forEach(function (x) { if ((x.mark === 2 || x.mark === 3) && x.noteId) ids.push(x.noteId); }); });
      TA.reading = !!ids.length; taDraw();
      if (ids.length) {
        var got = await readNotesFew(ids);
        if (gen !== TA.gen) return false;
        ids.forEach(function (id) { var n = got[id]; TA.seen[id] = n ? n.data : null; TA.signed[id] = !!(n && n.signed); });
        // A pick on a note someone else changed since she picked is dropped too (theirs is shown).
        // (Her own last try counts as hers: b.tried, the text a save that didn't finish was writing.)
        TA_P.forEach(function (p) { pickKeys(p).forEach(function (c) { var x = taRow(p, c), b = TA.base[p][c]; if (!x || !b || b.note === null) return; var t = taSeen(x); if (typeof t === 'string' && strip(t) !== b.note && strip(t) !== (b.tried || null)) { taDrop(p, c); gone.push(x.short); } }); });
        // A kept reason the note already says is done too.
        TA_P.forEach(function (p) { taPeople(p).forEach(function (x) { if ((x.mark === 2 || x.mark === 3) && !TA.want[p][x.clientId] && own(TA.reasons[p], x.clientId) && typeof taSeen(x) === 'string' && isAbs(taSeen(x)) && taReason(p, x) === taNoteReason(x)) delete TA.reasons[p][x.clientId]; }); });
        taKeep(); TA.reading = false;
        if (/^Still reading the absence notes/.test(TA.msg)) TA.msg = '';
      }
      if (gone.length) TA.msg = (TA.msg ? TA.msg + '<div style="margin-top:4px">' : '<div>') + '<span style="color:#b45309">Changed by someone else since you picked: ' + esc(gone.join(', ').replace(/\.$/, '')) + '. Their version is shown. Pick again if yours is still right.</span></div>';
      taDraw();
      return true;
    } catch (e) { if (gen === TA.gen) { TA.reading = false; body.innerHTML = '<div style="color:#b91c1c;margin-top:10px">' + esc(e.message || e) + ' Make sure you are signed in, then click Check again.</div>'; } return false; }
  }
  async function taStart() {
    if (TA.busy) return;
    var day = TA.day, why = A.closedWhy(day);
    if (day !== A.todayCT()) { TA.msg = taRed('It\'s a new day now. Close this box and open it again.'); taDraw(); return; }
    if (why) { TA.msg = taRed('The clinic is closed today (' + why + '), so no group is made here. If there really was a group today, ask Mendy.'); taDraw(); return; }
    var missing = TA_P.filter(function (p) { return !(TA.sessions[p] || []).length && taCensus(p); });
    if (!missing.length) return;
    var warn = '';
    TA.busy = true; TA.msg = 'Checking ' + esc(A.dayLabel(A.lastOpenDay(day))) + ' first...'; taDraw();
    try { warn = await lastDayWarnFor(day); } catch (e) { warn = ''; } finally { TA.busy = false; TA.msg = ''; taDraw(); }
    if (!confirm((warn ? 'WAIT: ' + warn + '\nIf you are taking attendance for that day, click Cancel and use "for C.A." for that day.\n\n' : '') +
      'Make today\'s ' + missing.join(' and ') + ' group' + (missing.length > 1 ? 's' : '') + ' for TODAY, ' + A.dayLabel(day) + '?\n\nYou will be the provider.')) return;
    TA.busy = true; var made = [];
    try {
      for (var i = 0; i < missing.length; i++) {
        var p = missing[i];
        var ok = await A.makeGroupToday(p, { ask: false, date: function () { return TA.day; },
          reload: async function () { var g = ++TA.gen, x = await taLoad(p); if (g !== TA.gen) return false; TA.rows[p] = x.rows; TA.sessions[p] = x.sessions; return true; },
          list: function () { return TA.sessions[p] || []; }, say: function (h) { TA.msg = h; taDraw(); } });
        if (!ok) { if (/already there/.test(TA.msg) && (TA.sessions[p] || []).length === 1) continue; break; } // already there: on to the next; anything else: its message says why
        made.push(p);
      }
    } catch (e) { TA.msg = taRed(e.message || e); }
    finally { TA.busy = false; }
    var said = TA.msg;
    await taRefresh(made.length ? '<b style="color:#15803d">Today\'s ' + made.join(' and ') + ' group' + (made.length > 1 ? 's are' : ' is') + ' made. Mark who is here below.</b>' + (made.length < missing.length && said ? '<div style="margin-top:4px">' + said + '</div>' : '') : said);
  }
  // The note's group and program must be this one (PHP notes store service 0, so 0 says nothing).
  function taWrongGroup(info, sid, p) {
    if (sid && info.gsid && Number(info.gsid) !== Number(sid)) return 'the note belongs to another group. Tell Mendy';
    var svc = Number(info.svc) || 0; if (svc > 0 && svc !== Number(A.ATT_PROGRAMS[p].service)) return 'the note is set up as the other program. Tell Mendy';
    return '';
  }
  async function taPostNote(info, noteId, data, part) {
    var fd = new FormData(info.form);
    fd.delete('dss'); fd.delete('action');
    fd.set('data', data); fd.set('participation', part);
    fd.set('origin', location.origin + '/groupnote/' + noteId + '/edit');
    var res = await fetch(info.form.getAttribute('action'), { method: 'POST', credentials: 'same-origin', body: fd });
    if (!res.ok) return 'LightningStep answered ' + res.status;
    try { var rt = await res.clone().text(); if (/name=["']password["']/i.test(rt) && /\/(auth\/)?login/i.test(String(res.url || '') + rt.slice(0, 4000))) return 'LightningStep asked to sign in again. Sign in, then save again'; } catch (e) {}
    var back = await readNote(noteId);
    if (back.signed) return 'the note shows as signed. Tell Mendy';
    if (strip(back.data) !== strip(data) || String(back.part || '') !== String(part)) return 'the note doesn\'t read back right. Open it and check';
    return '';
  }
  // The absence line with the reason ("Client was absent from group today (excused). Reason: Hospital."), participation
  // N/A. Only on a note that is blank or holds an absence line, and (when the panel read it) still says what it said then.
  async function taWriteAbs(noteId, mark, reason, sid, p, seen) {
    var info = await readNote(noteId);
    if (info.signed) return 'the note is signed, so the reason wasn\'t put on';
    if (info.eie) return 'the note was entered in error. Tell Mendy';
    var wg = taWrongGroup(info, sid, p); if (wg) return wg;
    var okText = (Array.isArray(seen) ? seen : [seen]).filter(function (x) { return typeof x === 'string'; }).map(strip);
    if (okText.length && okText.indexOf(strip(info.data)) < 0) return 'someone else changed the note meanwhile, so theirs is kept. Check again shows it';
    if (strip(info.data) && !isAbs(info.data)) return 'the note already has the group note on it. Open "for C.A." step 2 for ' + p + ' to change it';
    if (info.addressed) return 'the note has treatment plan objectives on it. Open "for C.A." step 2 for ' + p + ' to change it';
    var want = ABS_TEXT[mark] + (reason ? ' Reason: ' + reason + '.' : '');
    if (strip(info.data) === strip(want) && info.part === 'N/A') return '';
    return taPostNote(info, noteId, want, 'N/A');
  }
  // Someone marked absent who came after all: the absence line comes off (the note is filled in step 2 later).
  async function taClearAbs(noteId, sid, p) {
    var info = await readNote(noteId);
    if (info.eie) return '';
    if (info.signed) return isAbs(info.data) ? 'the note is signed and still says absent. Tell Mendy' : '';
    var wg = taWrongGroup(info, sid, p); if (wg) return wg;
    if (!isAbs(info.data)) return '';
    return taPostNote(info, noteId, '', '');
  }
  async function taSave() {
    if (TA.busy) return;
    var day = TA.day;
    if (day !== A.todayCT()) { TA.msg = taRed('It\'s a new day now. Close this box and open it again.'); taDraw(); return; }
    if (TA.reading) { TA.msg = 'Still reading the absence notes. Try again in a moment.'; taDraw(); return; }
    if (!taPlan().count) return;
    var shut = A.closedWhy(day), warn = '';
    TA.busy = true; TA.msg = 'Checking ' + esc(A.dayLabel(A.lastOpenDay(day))) + ' first...'; taDraw();
    try { warn = await lastDayWarnFor(day); } catch (e) { warn = ''; } finally { TA.busy = false; TA.msg = ''; taDraw(); }
    var plan = taPlan(); if (!plan.count) return;
    var text = [];
    TA_P.forEach(function (p) {
      var x = plan[p]; if (!x.marks.length && !x.reasons.length) return;
      var here = x.marks.filter(function (r) { return TA.want[p][r.clientId] === 1; }), away = x.marks.filter(function (r) { return TA.want[p][r.clientId] !== 1; });
      var why = function (r) { var v = taReason(p, r); return v ? ', ' + v : ''; };
      text.push(p + '\nHere: ' + (here.map(function (r) { return r.short; }).join(', ') || 'nobody new') + '\nNot there: ' + (away.map(function (r) { return r.short + ' (' + LBL[TA.want[p][r.clientId]] + why(r) + ')'; }).join(', ') || 'nobody new') +
        (x.reasons.length ? '\nNew reason: ' + x.reasons.map(function (r) { return r.short + ' (' + (taReason(p, r) || 'Not known yet') + ')'; }).join(', ') : '') +
        (x.marks.some(function (r) { return r.mark; }) ? '\nChanged from before: ' + x.marks.filter(function (r) { return r.mark; }).map(function (r) { return r.short; }).join(', ') : ''));
    });
    if (!confirm((shut ? 'WAIT: the clinic is closed today (' + shut + ').\n\n' : '') + (warn ? 'WAIT: ' + warn + '\nAre these marks really for TODAY? If they are for that day, click Cancel and use "for C.A." for that day.\n\n' : '') +
      'Save attendance for TODAY, ' + A.dayLabel(day) + '?\n\n' + text.join('\n\n'))) return;
    TA.busy = true; var bad = [];
    try {
      for (var pi = 0; pi < TA_P.length; pi++) {
        var p = TA_P[pi], x = plan[p]; if (!x.marks.length && !x.reasons.length) continue;
        var pin = taSess(p); if (!pin) { bad.push(p + ': there isn\'t exactly one group today, so nothing was saved for ' + p + '.'); continue; }
        // Re-read right before saving: anyone someone else marked meanwhile is left alone, and the group must be the same one.
        var lf = await taLoad(p), lm = {};
        if (lf.sessions.length !== 1 || lf.sessions[0].id !== pin.id) { bad.push(p + ': today\'s ' + p + ' group changed meanwhile. Nothing was saved for ' + p + '. Click Check again.'); continue; }
        (lf.rows || []).forEach(function (y) { if (y.clientId) lm[y.clientId] = { mark: y.mark || 0, noteId: y.noteId || 0 }; });
        var stale = function (r) { var n = lm[r.clientId]; return !n || n.mark !== (r.mark || 0) || (r.noteId && n.noteId !== r.noteId); };
        // Someone else changed them meanwhile: left alone, and her pick goes (theirs shows after the save).
        var marks = x.marks.filter(function (r) { if (!stale(r)) return true; taDrop(p, r.clientId); bad.push(p + ': ' + r.short + ' was marked by someone else meanwhile (now ' + (LBL[(lm[r.clientId] || {}).mark] || 'not marked') + '). Not touched.'); return false; });
        var reasons = x.reasons.filter(function (r) { if (!stale(r)) return true; taDrop(p, r.clientId); bad.push(p + ': ' + r.short + ' was changed by someone else meanwhile. Not touched.'); return false; });
        var want = {}, why = {}, before = {}, seen = {};
        marks.concat(reasons).forEach(function (r) { var b0 = TA.base[p][r.clientId]; want[r.clientId] = TA.want[p][r.clientId] || r.mark; why[r.clientId] = taReason(p, r); before[r.clientId] = r.mark || 0; seen[r.clientId] = b0 && b0.note !== null ? [b0.note, b0.tried] : taSeen(r); });
        var ok = {};
        for (var i = 0; i < marks.length; i++) {
          TA.msg = 'Saving ' + p + ': ' + (i + 1) + ' of ' + marks.length + '...'; taDraw();
          // Review: a signed note is never marked over (a late arrival on a signed absence note would bill a day whose note says absent).
          if (marks[i].noteId) {
            var nn = null; try { nn = await readNote(marks[i].noteId); } catch (e0) { nn = null; }
            if (!nn) { bad.push(p + ': couldn\'t read ' + marks[i].short + '\'s note, so the mark wasn\'t changed. Click Check again.'); continue; }
            if (nn.signed && !nn.eie) { taDrop(p, marks[i].clientId); bad.push(p + ': ' + marks[i].short + '\'s note is signed, so the mark wasn\'t changed. Ask Mendy.'); continue; }
          }
          var e = await markOne(marks[i], want[marks[i].clientId], pin, day, p);
          if (e) bad.push(p + ': ' + e); else ok[marks[i].clientId] = true;
        }
        if (marks.length) await sleep(800);
        var now = await taLoad(p); TA.rows[p] = now.rows; TA.sessions[p] = now.sessions;
        var todo = marks.concat(reasons); // a mark that took even though LightningStep's answer looked wrong still gets its note put right
        for (var j = 0; j < todo.length; j++) {
          var cid = todo[j].clientId, t = want[cid], r = taPeople(p).filter(function (y) { return y.clientId === cid; })[0];
          if (!r || r.mark !== t) { if (ok[cid]) { taDrop(p, cid); bad.push(p + ': ' + todo[j].short + ' isn\'t showing as ' + LBL[t] + ' in LightningStep. Click Check again.'); } continue; } // a mark that failed keeps her pick (its error is listed)
          delete TA.want[p][cid]; if (TA.base[p][cid]) TA.base[p][cid].mark = t; // the mark is in; the note's starting text stays
          if (!r.noteId) { if (t !== 1) bad.push(p + ': ' + r.short + ' has no note yet, so the reason wasn\'t put on. Click Check again.'); continue; }
          TA.msg = 'Putting the notes right: ' + p + ', ' + esc(r.short) + '...'; taDraw();
          var e2 = '';
          try {
            if (t === 1) { if (before[cid] === 2 || before[cid] === 3) e2 = await taClearAbs(r.noteId, pin.id, p); }
            else e2 = await taWriteAbs(r.noteId, t, why[cid], pin.id, p, r.noteId === todo[j].noteId ? seen[cid] : undefined);
          } catch (e3) { e2 = e3.message || String(e3); }
          // A refusal that won't change on a retry (signed, someone else's wording, theirs kept) drops her pick, so the box shows
          // what LightningStep has (as in for C.A., 2.9.1); a failed answer keeps it to try again.
          if (e2) {
            bad.push(p + ': ' + r.short + ': ' + e2 + '.');
            if (/signed|entered in error|another group|other program|group note on it|objectives|theirs is kept/.test(e2)) taDrop(p, cid);
            else if (TA.base[p][cid]) TA.base[p][cid].tried = t === 1 ? '' : strip(ABS_TEXT[t] + (why[cid] ? ' Reason: ' + why[cid] + '.' : '')); // her try, in case it landed
          } else taDrop(p, cid);
        }
      }
      taKeep(); forgetLast(day);
      var sum = TA_P.filter(function (p) { return taSess(p); }).map(function (p) {
        var ps = taPeople(p), here = ps.filter(function (r) { return r.mark === 1; }).length, away = ps.filter(function (r) { return r.mark === 2 || r.mark === 3; }).length;
        return p + ': ' + here + ' here, ' + away + ' not there';
      }).join('. ');
      TA.saved = true;
      TA.busy = false;
      await taRefresh(bad.length ? taRed(bad.join(' ')) : '<b style="color:#15803d">Attendance saved.</b> ' + esc(sum) + '. Write the notes later with "for C.A.".');
    } catch (e4) { TA.msg = taRed(e4.message || e4); taDraw(); }
    finally { TA.busy = false; taKeep(); } // what is left to save is kept even when something broke
  }
  async function taOpen() {
    var old = $id('lsca-ta'); if (old) { try { old.animate([{ boxShadow: '0 0 0 8px ' + TA_COLOR }, { boxShadow: '0 0 0 0 ' + TA_COLOR }], { duration: 900 }); } catch (e) {} return; }
    if ($id('lsca')) { alert('Close the "for C.A." box first (the × at its top right), then click Take attendance.'); return; }
    if (TA.opening) return;
    TA.opening = true;
    try {
      var uid = await readUid();
      if ($id('lsca-ta') || $id('lsca')) return;
      TA.uid = uid; TA.day = A.todayCT(); TA.want = { PHP: {}, IOP: {} }; TA.reasons = { PHP: {}, IOP: {} }; TA.base = { PHP: {}, IOP: {} }; TA.both = {}; TA.other = {}; TA.seen = {}; TA.signed = {}; TA.msg = ''; TA.saved = false;
      var k = taKept();
      if (k && k.want) TA_P.forEach(function (p) {
        Object.keys(k.want[p] || {}).forEach(function (c) { var v = Number(k.want[p][c]); if (v >= 1 && v <= 3) TA.want[p][Number(c)] = v; });
        Object.keys((k.reasons || {})[p] || {}).forEach(function (c) { TA.reasons[p][Number(c)] = cleanReason(k.reasons[p][c]); });
        Object.keys((k.base || {})[p] || {}).forEach(function (c) { var b = k.base[p][c]; if (b && typeof b === 'object') TA.base[p][Number(c)] = { mark: Number(b.mark) || 0, note: typeof b.note === 'string' ? b.note : null }; });
      });
      taShell(); taRefresh('');
    } finally { TA.opening = false; }
  }

  return { open: open, openAt: openAt, pageHook: pageHook, takeAttendance: taOpen, _t: { noteText: noteText, LINE: LINE, ABS_TEXT: ABS_TEXT } };
})();


// ---------- Double-click guard (2.8.1, 15 Dec 2026) ----------
// Found 15 Dec by the reviewer: a double-click on a Continued Stay choice opened the picker with the first click, and
// the second click pressed whatever form button had just appeared under the pointer. Any of our buttons that swaps in
// a new screen in the same spot can do that, and so can one that closes a box over LightningStep's own page. So after
// a click in one of our boxes or bars, the second click and the dblclick of that double-click are ignored, wherever
// they land (the second mousedown still happens, so focus can move). Single clicks, keyboard presses and
// LightningStep's own double-clicks are untouched.
// It's in C.A. Tools too (tools/build-ca.py copies this part), and it installs once per page if both scripts run.
var DCG = (function () {
  var OURS = '#lsfp-bar,#lsfp,#lscs-choose,#lscs-btn,#lsltr-btn,[id^="lsnp"],[id^="lslc"],[id^="lstp"],[id^="lsroi"],' +
    '[id^="lsga"],[id^="lsca"],[id^="lsrv"],[id^="lskw"],.lskw-box,[id^="lsdg"]';
  var WINDOW = 800; // ms: a double-click that started on one of our buttons
  var armed = 0;
  // Any click inside our boxes and bars arms it, not only buttons: the picker's patient rows are plain rows
  // (review 15 Dec: a double-click on a row let the second click reach the chart while it was loading).
  function ours(t) { return !!(t && t.closest && t.closest(OURS)); }
  function onClick(e) {
    if (e.detail >= 2 && Date.now() - armed < WINDOW) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    armed = (e.detail === 1 && ours(e.target)) ? Date.now() : 0;
  }
  function onDbl(e) {
    if (Date.now() - armed < WINDOW) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  function start() {
    if (window.__chDblGuard) return;
    window.__chDblGuard = true;
    document.addEventListener('click', onClick, true);
    document.addEventListener('dblclick', onDbl, true);
  }
  return { start: start, _t: { ours: ours } };
})();

// ---------- Keeps her writing on LightningStep's own pages (2.6.0, 10 Dec 2026) ----------
// Mendy, 10 Dec: autosave in every part of the buttons, and pick up where you left off.
// Found live 10 Dec on Demo W. (Connie's login, test note 1796):
//   - LightningStep's Individual Note page saves each box by itself when you click out of it ($('body').delegate('.au',
//     'change') -> POST /ice/autoupdateform {tablename, listtype, doc_id, updatelist, fieldname, fieldval}).
//   - Text typed in a box and then left (tab closed, page left) while the cursor is still in it is lost, with no
//     warning. That is the only way a typed note goes missing there.
//   - Its Save stays greyed out ("You must select a service in order to save") until a Service is picked.
//   - Activity History doesn't record those box saves.
//   Forms (assessments, /formdata/<id>/edit) save the same way (.autoupdateformdata -> POST /formdata/autoupdateformdata).
//   The group note page (/groupnote/<id>/edit) has no box saves: only its Save button.
// On those pages this script:
//   1. keeps a copy of each box she types in on this computer (this login only; removed as soon as LightningStep has
//      it; dropped after 7 days);
//   2. sends the box through LightningStep's own box save 2 seconds after she stops typing (a group note page saves
//      the note the way its Save does, 3 seconds after, never signing);
//   3. shows a small status at the bottom left ("Saved to LightningStep at 3:12 PM");
//   4. asks before the page closes while something hasn't gone yet;
//   5. when she comes back to that page, puts back what didn't save and saves it, unless the box changed since
//      (then a yellow box: Put mine back / Keep this one);
//   6. on every other page, a "Pick up where you left off" bar lists what hasn't reached LightningStep yet (these
//      pages, and a C.A. group-note day whose writing didn't all save), with links.
// Nothing is signed. No patient name or text leaves this computer except to LightningStep itself.
var KW = (function () {
  var PFX = 'lskw|', KEEP_MS = 7 * 86400000, PAUSE = 2000, PAUSE_NOTE = 3000, CONFIRM_MS = 10000;
  var AUTO = '.au, .autoupdateformdata, .safeautoupdate';
  var $id = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var norm = function (t) { return String(t == null ? '' : t).replace(/\r\n?/g, '\n').trim(); };
  var t12 = function (ms) { var d = new Date(ms), h = d.getHours(); return (h % 12 || 12) + ':' + ('0' + d.getMinutes()).slice(-2) + ' ' + (h < 12 ? 'AM' : 'PM'); };
  var usShort = function (iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[2] + '/' + m[3] : ''; };
  // ready: false until what was kept from an earlier visit has been looked at (restore). Until then nothing she types
  // is written over the kept copy (2.6.1 review: typing in the first 1.5 seconds erased it).
  var st = { uid: '', page: null, ready: false, sent: {}, base: {}, timers: {}, flight: {}, again: {}, asked: {}, err: '', lastOk: 0, submitting: 0, restored: 0, busyNote: false, againNote: false, noteTimer: null, refill: false, early: {} };

  // This page's login, read on every page (2.6.1: no remembered copy, so another login signing in on the same tab
  // never sees or saves the last login's writing).
  var uidP = null;
  function readUid() {
    if (uidP) return uidP;
    uidP = fetch('/home/getunsigned', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' } })
      .then(function (r) { return r.text(); })
      .then(function (v) { var m = v.match(/userId\s*=\s*\\?["'](\d+)/); return m ? m[1] : ''; })
      .catch(function () { return ''; });
    return uidP;
  }

  // ---------- which page ----------
  function pageInfo() {
    var p = location.pathname, m = p.match(/^\/([a-z]+)\/(\d+)\/edit\/?$/i);
    if (!m) return null;
    var model = m[1].toLowerCase(), form = null, kind = '';
    if (model === 'groupnote') { form = $id('frmgroup'); kind = 'gn'; if (!form || !form.querySelector('textarea[name=data]')) return null; }
    else { var f = document.querySelector(AUTO); if (!f) return null; form = f.form || (f.closest && f.closest('form')) || document.body; kind = 'au'; }
    var head = [].map.call(document.querySelectorAll('h1,h2,h3,h4,h5,.panel-title,.card-title'), function (e) { return e.textContent.replace(/\s+/g, ' ').trim(); })
      .filter(function (t) { return / for \S/.test(t) && /note|plan|assessment|form/i.test(t) && t.length < 120; })[0] || '';
    var wm = head.match(/ for (\S+).*\s(\S)\S*$/), who = wm ? wm[1] + ' ' + wm[2].toUpperCase() + '.' : '';
    var label = { prognote: 'Individual note', groupnote: 'Group note', formdata: (document.title || 'Form').trim(), txplan: 'Treatment plan' }[model] || 'LightningStep page';
    var dEl = document.querySelector('[name=chosen_date]') || document.querySelector('[name=datedoc]');
    return { kind: kind, model: model, id: m[2], form: form, label: label, who: who, date: dEl ? String(dEl.value || '') : '', path: p };
  }
  function isOurs(e) {
    if (!st.page || !e || !e.name || e.disabled || e.readOnly) return false;
    if (st.page.kind === 'gn') return e.form === st.page.form && (e.name === 'data' || e.name === 'topic');
    return !!(e.matches && e.matches(AUTO)) && (e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && (e.type === 'text' || e.type === '')));
  }
  function fields() {
    if (!st.page) return [];
    var list = st.page.kind === 'gn' ? [].slice.call(st.page.form.querySelectorAll('textarea[name=data], input[name=topic]')) : [].slice.call(document.querySelectorAll('textarea, input'));
    return list.filter(isOurs);
  }
  function field(name) { return fields().filter(function (e) { return e.name === name; })[0] || null; }
  function anyField(name) { // also a signed (locked) box
    var root = st.page.kind === 'gn' ? st.page.form : document, el = null;
    [].forEach.call(root.querySelectorAll('[name="' + String(name).replace(/"/g, '') + '"]'), function (e) { if (!el && /^(TEXTAREA|INPUT)$/.test(e.tagName)) el = e; });
    return el;
  }
  // 2.6.1 review 2: after Back or a reload Chrome puts what she typed back in the boxes, so the page's text isn't
  // LightningStep's. Then the baseline is the text LightningStep sent (defaultValue).
  function known(el) { if (st.base[el.name] === undefined) { var v = st.refill ? el.defaultValue : el.value; st.base[el.name] = v; st.sent[el.name] = v; } }
  function serverText(el) { return st.base[el.name] !== undefined ? st.base[el.name] : el.defaultValue; }
  function unsent(el) { known(el); return norm(el.value) !== norm(st.sent[el.name]); }

  // ---------- the copy on this computer ----------
  // { f: { box: { v, b } }: what she typed on this page that LightningStep doesn't have yet (b = what LightningStep had);
  //   h: { box: { v, b, t } }: kept from an earlier visit, waiting for her choice in a yellow box; t: last typed }
  function key() { return PFX + st.uid + '|' + st.page.path; }
  function loadCopy() {
    try {
      var c = JSON.parse(localStorage.getItem(key()) || 'null'); if (!c || !c.f) return null;
      if (Date.now() - (c.t || 0) > KEEP_MS) { localStorage.removeItem(key()); return null; } // 2.6.1: 7 days here too
      c.h = c.h || {}; Object.keys(c.h).forEach(function (n) { if (!Array.isArray(c.h[n])) c.h[n] = [c.h[n]]; }); return c;
    } catch (e) { return null; }
  }
  function putCopy(c) { try { if (!c || (!Object.keys(c.f).length && !Object.keys(c.h || {}).length)) localStorage.removeItem(key()); else localStorage.setItem(key(), JSON.stringify(c)); } catch (e) {} }
  function newCopy() { return { v: 2, path: st.page.path, kind: st.page.kind, label: st.page.label, who: st.page.who, date: st.page.date, f: {}, h: {}, t: Date.now() }; }
  function remember(el) {
    if (!st.uid || !st.ready) return; // remembered when restore is done (start)
    known(el);
    var c = loadCopy() || newCopy();
    if (!unsent(el)) delete c.f[el.name];
    // b = what LightningStep had for this box as far as this page knows (its last confirmed save, or the page as it
    // loaded). Coming back, a box still showing b is put back silently; anything else gets the yellow box. (Live test
    // 10 Dec: b was the page-load value, so a box that had saved part of the text came back as "changed since".)
    else c.f[el.name] = { v: el.value, b: st.sent[el.name] };
    c.t = Date.now(); putCopy(c);
  }
  function forget(name, val) { if (!st.uid || !st.ready) return; var c = loadCopy(); if (c && c.f[name] && norm(c.f[name].v) === norm(val)) { delete c.f[name]; putCopy(c); } }
  function dropHeld(name, i) { var c = loadCopy(); if (c && c.h[name]) { if (i === undefined) delete c.h[name]; else { c.h[name].splice(i, 1); if (!c.h[name].length) delete c.h[name]; } putCopy(c); } }
  function heldList(name) { var c = loadCopy(); return c && c.h[name] ? c.h[name] : []; }
  // 2.6.1: LightningStep answers a box save with "Unauthorized." and then shows its own alert and reloads the page. If the
  // reloaded page still opens (signed in after all, or the box refused for another reason), putting the text back and
  // sending it at once started the alert and reload again, over and over (seen 10 Dec, Playwright test on note 1796: 9
  // times). After a refusal this tab remembers it for 2 minutes; the next put-back waits for her click instead.
  function tryKey() { return 'lskw-try|' + (st.page ? st.page.path : ''); }
  function refusedLately() { try { var t = Number(sessionStorage.getItem(tryKey()) || 0); return !!t && Date.now() - t < 120000; } catch (e) { return false; } }
  function markRefused(on) { try { if (on) sessionStorage.setItem(tryKey(), String(Date.now())); else sessionStorage.removeItem(tryKey()); } catch (e) {} }

  // ---------- sending ----------
  // LightningStep's own box save, watched where it goes out (it runs through XMLHttpRequest via jQuery).
  // Answers seen live 10 Dec: /ice/autoupdateform echoes {doc_id, tablename, fieldval}; /formdata/autoupdateformdata
  // says {"responseText":"Success"}; a signed-out login gets the text "Unauthorized.".
  function answerOk(status, txt, val) {
    if (!(status >= 200 && status < 300) || txt === 'Unauthorized.') return false;
    if (txt.charAt(0) === '<' && /name=["']password["']/i.test(txt)) return false; // a sign-in page
    if (!txt || txt.charAt(0) !== '{') return true;
    try {
      var j = JSON.parse(txt);
      if (j.success === false || j.error || j.errors) return false;
      if (j.responseText !== undefined && !/success/i.test(String(j.responseText))) return false;
      if (j.fieldval !== undefined && val !== undefined && norm(j.fieldval) !== norm(val)) return false;
    } catch (e) {}
    return true;
  }
  function watchXhr() {
    if (window.__lskwXhr) return; window.__lskwXhr = true;
    var P = XMLHttpRequest.prototype, oOpen = P.open, oSend = P.send;
    P.open = function (m, u) { try { this.__lskw = /autoupdate/i.test(String(u)) ? 1 : 0; } catch (e) {} return oOpen.apply(this, arguments); };
    P.send = function (body) {
      try {
        if (this.__lskw && st.page && st.page.kind === 'au') {
          var p = typeof body === 'string' ? new URLSearchParams(body) : (body && typeof body.get === 'function' ? body : null);
          var name = p ? p.get('fieldname') : null, val = p ? p.get('fieldval') : null;
          if (name != null && val != null) {
            st.flight[name] = val; show();
            this.addEventListener('loadend', function () {
              var txt = ''; try { txt = String(this.responseText || '').trim(); } catch (e) {}
              if (st.flight[name] === val) delete st.flight[name];
              done(name, val, answerOk(this.status, txt, val), this.status, txt);
            });
          }
        }
      } catch (e) {}
      return oSend.apply(this, arguments);
    };
  }
  function done(name, val, ok, status, txt) {
    if (ok) {
      st.sent[name] = val; delete st.asked[name]; st.lastOk = Date.now(); st.err = '';
      forget(name, val); markRefused(false);
    } else {
      var out = txt === 'Unauthorized.' || status === 401 || status === 419;
      if (out) markRefused(true);
      st.err = out ? 'LightningStep signed you out, so the last box didn\'t save. It is kept on this computer: sign in, open this page again, and it goes back in.'
        : 'A box didn\'t save (LightningStep answered ' + (status || 'nothing') + '). It is kept on this computer. Click in the box and out again to retry.';
      var el = field(name); if (el) remember(el);
    }
    // 2.6.1: one box save at a time per box; typing that came in meanwhile goes next (an older save landing last
    // could otherwise leave older text with "Saved" showing).
    if (st.again[name]) { delete st.again[name]; var e2 = field(name); if (ok && e2 && unsent(e2)) send(e2); }
    show();
  }
  function send(el) {
    if (!el || !st.page) return;
    if (!unsent(el)) { forget(el.name, el.value); show(); return; }
    if (st.page.kind === 'gn') { queueNote(0); return; }
    if (st.flight[el.name] !== undefined) { if (norm(st.flight[el.name]) !== norm(el.value)) st.again[el.name] = true; return; } // one at a time
    st.asked[el.name] = { v: el.value, at: Date.now() };
    el.dispatchEvent(new Event('change', { bubbles: true })); // LightningStep's own handler sends it
    var name = el.name;
    setTimeout(function () { var a = st.asked[name], e2 = field(name); if (a && e2 && unsent(e2) && st.flight[name] === undefined && Date.now() - a.at >= CONFIRM_MS - 100) { st.err = 'LightningStep hasn\'t confirmed the last box. It is kept on this computer.'; show(); } }, CONFIRM_MS);
    show();
  }

  // Group note page: LightningStep has no box saves there, so the note is saved the way its Save does, never dss (so
  // never signed). 2.6.1 review: the form posted is the one just read from LightningStep, with only the note text and
  // topic set to what she typed, so a field someone else changed meanwhile (participation, times) isn't put back, and
  // what is posted is exactly what is checked afterwards.
  function loginPage(res, html) { return /name=["']password["']/i.test(html) && /\/(auth\/)?login/i.test(String(res.url || '') + html.slice(0, 4000)); }
  async function readNote(path) {
    var res = await fetch(path || location.pathname, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } }), h = await res.text();
    if (loginPage(res, h)) throw new Error('signin');
    var d = new DOMParser().parseFromString(h, 'text/html'), f = d.getElementById('frmgroup');
    if (!f) throw new Error('read');
    var g = function (n) { var e = f.querySelector('[name="' + n + '"]'); return e ? String(e.value || '') : ''; };
    return { data: g('data'), topic: g('topic'), signed: !d.getElementById('dss'), form: f };
  }
  function queueNote(wait) { clearTimeout(st.noteTimer); st.noteTimer = setTimeout(function () { st.noteTimer = null; sendNote(); }, wait); show(); }
  async function sendNote() {
    if (st.busyNote) { st.againNote = true; return; }
    var un = fields().filter(unsent); if (!un.length) { show(); return; }
    st.busyNote = true; show();
    try {
      var want = {};
      fields().forEach(function (e) { want[e.name] = e.value; });
      var now = await readNote();
      if (now.signed) { st.err = 'This note is signed now, so it can\'t change. What you typed is kept on this computer.'; return; }
      var moved = Object.keys(want).filter(function (k) { return norm(now[k]) !== norm(st.sent[k]) && norm(now[k]) !== norm(want[k]); });
      if (moved.length) { moved.forEach(function (k) { yellow(field(k), [{ v: want[k], b: st.sent[k], t: Date.now() }], 'changed', now[k]); }); st.err = 'Someone changed this note after you opened it. See the yellow box.'; return; }
      if (Object.keys(want).every(function (k) { return norm(now[k]) === norm(want[k]); })) {
        Object.keys(want).forEach(function (k) { st.sent[k] = now[k]; forget(k, want[k]); }); st.lastOk = Date.now(); st.err = ''; return;
      }
      var form = now.form, fd = new FormData(form);
      Object.keys(want).forEach(function (k) { fd.set(k, want[k]); });
      fd.delete('dss'); fd.delete('action');
      fd.set('origin', location.origin + location.pathname);
      var r = await fetch(form.getAttribute('action') || st.page.form.getAttribute('action'), { method: 'POST', credentials: 'same-origin', body: fd });
      var rt = await r.text();
      if (!r.ok) throw new Error('status ' + r.status);
      if (loginPage(r, rt)) throw new Error('signin');
      var back = await readNote();
      if (back.signed) { st.err = 'The note shows as signed. Tell Mendy.'; return; }
      var bad = Object.keys(want).filter(function (k) { return norm(back[k]) !== norm(want[k]); });
      Object.keys(want).forEach(function (k) { if (bad.indexOf(k) < 0) { st.sent[k] = back[k]; forget(k, want[k]); } });
      if (bad.length) throw new Error('readback');
      st.lastOk = Date.now(); st.err = ''; markRefused(false);
    } catch (e) {
      if (e.message === 'signin') markRefused(true);
      st.err = e.message === 'signin' ? 'LightningStep signed you out, so this didn\'t save. It is kept on this computer: sign in, open this note again, and it goes back in.'
        : 'This didn\'t save (' + e.message + '). It is kept on this computer. Click in the box and out again to retry.';
      fields().filter(unsent).forEach(remember);
    } finally {
      st.busyNote = false; show();
      if (st.againNote) { st.againNote = false; if (fields().some(unsent)) queueNote(500); }
    }
  }

  // ---------- events ----------
  function onFocus(e) { if (isOurs(e.target)) known(e.target); }
  function onInput(e) {
    var el = e.target; if (!isOurs(el)) return;
    if (!st.ready) st.early[el.name] = 1; // typed on this page before the first look (restore)
    remember(el);
    if (st.page.kind === 'gn') { queueNote(PAUSE_NOTE); return; }
    clearTimeout(st.timers[el.name]);
    st.timers[el.name] = setTimeout(function () { send(el); }, PAUSE);
    show();
  }
  function onBlur(e) {
    var el = e.target; if (!isOurs(el)) return;
    if (st.page.kind === 'gn') { if (unsent(el)) queueNote(200); return; }
    clearTimeout(st.timers[el.name]);
    // LightningStep's own change event goes out on click-out; send() only steps in if it didn't.
    setTimeout(function () { if (unsent(el)) send(el); }, 400);
  }
  function onLeave(e) {
    if (!st.page || Date.now() - st.submitting < 8000) return;
    var un = fields().filter(unsent);
    if (!un.length && !st.busyNote && !Object.keys(st.flight).length) return;
    if (!st.ready && st.uid) { // leaving before the first look: the earlier visit's copy is held, then hers is kept too
      var c0 = loadCopy(); if (c0) { Object.keys(c0.f).forEach(function (n) { (c0.h[n] = c0.h[n] || []).push({ v: c0.f[n].v, b: c0.f[n].b, t: c0.t }); }); c0.f = {}; putCopy(c0); }
      st.ready = true;
    }
    un.forEach(function (el) { remember(el); if (st.page.kind === 'au') send(el); });
    if (st.page.kind === 'gn' && un.length) sendNote();
    e.preventDefault(); e.returnValue = '';
    return '';
  }

  // ---------- status ----------
  function show() {
    if (!st.page || !document.body) return;
    var el = $id('lskw-status');
    if (!el) {
      el = document.createElement('div'); el.id = 'lskw-status';
      el.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:2147483646;max-width:min(440px,60vw);padding:8px 12px;border-radius:10px;font:600 14px/1.3 system-ui,"Segoe UI",sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.2);display:none';
      document.body.appendChild(el);
    }
    var un = fields().filter(unsent).length, fl = Object.keys(st.flight).length || st.busyNote;
    var t, bg = '#ecfdf5', col = '#065f46';
    if (st.err) { t = '⚠ ' + st.err; bg = '#fef2f2'; col = '#991b1b'; }
    else if (fl) { t = 'Saving to LightningStep…'; bg = '#eff6ff'; col = '#1e40af'; }
    else if (un) { t = 'Typing… it saves when you pause.'; bg = '#fffbeb'; col = '#92400e'; }
    else if (st.lastOk) { t = '✓ Saved to LightningStep at ' + t12(st.lastOk) + (st.page.kind === 'gn' ? ' (not signed).' : '.') + (st.restored ? ' What you typed earlier is back in.' : ''); }
    else { el.style.display = 'none'; return; }
    var svc = document.querySelector('#frmprognote [name=service_id]');
    var hint = st.page.model === 'prognote' && svc && !svc.value && !st.err ? '<div style="font-weight:400;margin-top:3px">Your writing saves by itself. To finish the note, pick the Service: that turns on Save.</div>' : '';
    el.style.display = ''; el.style.background = bg; el.style.color = col; el.innerHTML = esc(t) + hint;
  }

  // ---------- coming back to the page ----------
  // A yellow box above a box, listing what she typed that LightningStep doesn't have (newest first). Each can be put
  // back; "Keep what's in the box" drops them. theirs: a group note someone changed while she was saving (the one
  // version is what she typed on this page, still in the copy's f).
  function yellow(el, vers, why, theirs) {
    if (!el || !el.parentNode) return;
    var id = 'lskw-y-' + el.name.replace(/[^a-z0-9_-]/gi, '_'), old = $id(id); if (old) old.remove();
    if (!vers || !vers.length) return;
    var b = document.createElement('div'); b.id = id; b.className = 'lskw-box';
    b.style.cssText = 'margin:6px 0;padding:8px 10px;border-radius:8px;background:#fef9c3;border:2px solid #ca8a04;color:#713f12;font:14px/1.35 system-ui,"Segoe UI",sans-serif';
    var when = vers[0].t || Date.now();
    var msg = why === 'locked' ? '<b>This is signed now, so what you typed here can\'t go in.</b> Here it is, to copy:'
      : why === 'refused' ? '<b>What you typed here at ' + esc(t12(when)) + ' didn\'t save: LightningStep refused it a moment ago (signed out?).</b> Sign in again if it asks, then click Put it back.'
      : theirs !== undefined ? '<b>Someone changed this note after you opened it, so what you typed at ' + esc(t12(when)) + ' wasn\'t saved.</b> Nothing was written over.'
      : '<b>What you typed here didn\'t reach LightningStep, and this box has changed since.</b> Nothing was written over.';
    var h = msg + (why === 'locked' ? '' : ' <span style="font-size:13px">Put it back replaces what\'s in the box now.</span>');
    vers.forEach(function (x, i) {
      h += '<div style="margin-top:6px"><span style="font-size:13px">Typed ' + esc(t12(x.t || when)) + ':</span><textarea readonly rows="3" style="display:block;width:100%;box-sizing:border-box;margin:3px 0;font:inherit;background:#fff">' + esc(x.v) + '</textarea>' +
        (why === 'locked' ? '' : '<button type="button" data-kw-put="' + i + '" style="padding:4px 10px;border-radius:6px;border:0;background:#b45309;color:#fff;cursor:pointer">Put it back</button>') + '</div>';
    });
    h += '<button type="button" data-kw="keep" style="margin-top:6px;padding:4px 10px;border-radius:6px;border:1px solid #713f12;background:#fff;cursor:pointer">' + (why === 'locked' ? 'Done' : theirs !== undefined ? 'Keep theirs' : 'Keep what\'s in the box') + '</button>';
    b.innerHTML = h;
    el.parentNode.insertBefore(b, el);
    [].forEach.call(b.querySelectorAll('[data-kw-put]'), function (k) {
      k.onclick = function () {
        var i = Number(k.getAttribute('data-kw-put')), x = vers[i];
        if (theirs !== undefined) st.sent[el.name] = theirs; // the group note now says theirs; hers goes over it
        el.value = x.v; st.err = ''; markRefused(false);
        if (theirs === undefined) dropHeld(el.name, i);
        b.remove(); remember(el); send(el);
        if (theirs === undefined) { var rest = heldList(el.name); if (rest.length) yellow(el, rest, why); }
        show();
      };
    });
    b.querySelector('[data-kw="keep"]').onclick = function () {
      if (theirs !== undefined) { st.sent[el.name] = theirs; el.value = theirs; var c = loadCopy(); if (c && c.f[el.name]) { delete c.f[el.name]; putCopy(c); } }
      else dropHeld(el.name);
      b.remove(); st.err = ''; show();
    };
  }
  // Runs once per page, before anything she types here is remembered. Everything kept for a box (held versions from
  // earlier visits and the last visit's unsent typing) is looked at together; nothing is dropped unless LightningStep
  // already has it (2.6.1 review 2: newer typing in a box with a held version was thrown away). The last visit's text
  // goes back in by itself only when it is the only version and LightningStep still has what it had then.
  function restore() {
    var c = loadCopy(); if (!c) { settleRefill({}); st.ready = true; afterRestore(); return; }
    var put = [], names = {};
    Object.keys(c.f).forEach(function (n) { names[n] = 1; }); Object.keys(c.h).forEach(function (n) { names[n] = 1; });
    var f0 = c.f; c.f = {};
    Object.keys(names).forEach(function (name) {
      var vers = (c.h[name] || []).slice();
      if (f0[name]) vers.push({ v: f0[name].v, b: f0[name].b, t: c.t });
      var el = anyField(name);
      if (!el) { c.h[name] = vers; return; }
      known(el);
      var server = serverText(el);
      vers = vers.filter(function (x) { return norm(x.v) !== norm(server); }); // LightningStep has it
      if (!vers.length) { delete c.h[name]; return; }
      vers.sort(function (a, b2) { return (b2.t || 0) - (a.t || 0); }); // newest first
      if (el.disabled || el.readOnly) { c.h[name] = vers; yellow(el, vers, 'locked'); return; }
      var newest = vers[0], typedHere = !!st.early[name] && norm(el.value) !== norm(server);
      var refilled = !typedHere && norm(el.value) === norm(newest.v); // Chrome put it back (Back, reload)
      if (vers.length === 1 && !typedHere && norm(newest.b) === norm(server) && !refusedLately()) { delete c.h[name]; if (!refilled) el.value = newest.v; put.push(el); return; }
      c.h[name] = vers;
      // 2.6.1 review 3: on Back or a reload Chrome may have put her old text in the box. With a yellow box the box shows
      // LightningStep's text instead, so nothing goes over the newer text and "Keep what's in the box" means LightningStep's.
      if (!typedHere && norm(el.value) !== norm(server)) el.value = server;
      yellow(el, vers, refusedLately() && norm(newest.b) === norm(server) ? 'refused' : 'changed');
    });
    putCopy(c);
    settleRefill(names);
    st.ready = true;
    if (put.length) {
      st.restored = put.length;
      put.forEach(remember);
      if (st.page.kind === 'gn') queueNote(300); else put.forEach(send);
    }
    afterRestore();
  }
  // 2.6.1 review 3: on Back or a reload, a box this computer kept nothing for and she hasn't typed in here shows the
  // page's own text (a page script, or Chrome's memory of text that did save). It isn't hers to send.
  function settleRefill(names) {
    if (!st.refill) return;
    fields().forEach(function (el) {
      if (names[el.name] || st.early[el.name]) return;
      known(el); st.base[el.name] = el.value; st.sent[el.name] = el.value;
    });
  }
  function afterRestore() {
    fields().filter(unsent).forEach(remember); // anything she typed before this ran
    show();
  }

  // ---------- pick up where you left off ----------
  function aliveFresh(uid, date, prog) { try { var a = Number(localStorage.getItem('lsca-alive|' + uid + '|' + date + '|' + prog) || 0); return !!a && Date.now() - a < 15000; } catch (e) { return false; } }
  // 2.6.1: copies older than 7 days are removed for every login on this computer, each time a page opens.
  function cleanup() {
    var keys = [];
    try { for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)); } catch (e) { return; }
    keys.forEach(function (k) {
      if (k.indexOf(PFX) !== 0 && k.indexOf('lsca-rescue|') !== 0 && k.indexOf('lsca-alive|') !== 0) return;
      try {
        var c = JSON.parse(localStorage.getItem(k) || 'null'), t = k.indexOf('lsca-alive|') === 0 ? Number(c) : c && (c.t || c._at);
        if (!c || !t || Date.now() - t > (k.indexOf('lsca-alive|') === 0 ? 86400000 : KEEP_MS)) localStorage.removeItem(k);
      } catch (e) { try { localStorage.removeItem(k); } catch (e2) {} }
    });
  }
  function openItems() {
    var out = [], keys = [];
    try { for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)); } catch (e) { return out; }
    keys.forEach(function (k) {
      var c; try { c = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return; }
      if (k.indexOf(PFX + st.uid + '|') === 0) {
        if (!c || !c.f || (!Object.keys(c.f).length && !Object.keys(c.h || {}).length)) { try { localStorage.removeItem(k); } catch (e2) {} return; }
        if (st.page && c.path === st.page.path) return;
        out.push({ href: c.path, key: k, text: [c.label, c.who, usShort(c.date)].filter(Boolean).join(', ') + ' (typed ' + t12(c.t) + ')' });
      }
      var m = k.match(/^lsca-rescue\|(\d+)\|(\d{4}-\d{2}-\d{2})\|(PHP|IOP)$/);
      if (m && m[1] === st.uid) {
        if (!c || !c.dirty) { try { localStorage.removeItem(k); } catch (e3) {} return; }
        if (c._tab && c._tab === window.name) return; // this tab has it: its box saves it
        if (aliveFresh(m[1], m[2], m[3])) { st.waitAlive = true; return; } // 2.6.1 review: another tab still has it open and is saving it
        out.push({ ca: [m[2], m[3]], text: m[3] + ' group notes for ' + usShort(m[2]) + ' ("for C.A." step 2, typed ' + t12(c._at) + ')' });
      }
    });
    return out;
  }
  // 2.6.1: a box sent as the tab closed can still reach LightningStep after the page is gone, so its copy stays
  // behind (seen 10 Dec, Playwright test: the bar listed a note that already had the text). Before the bar shows, each
  // listed page (5 at most) is read; a copy whose boxes LightningStep already has is dropped.
  async function stillOpen(items) {
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var x = items[i];
      if (!x.href || i >= 5) { out.push(x); continue; }
      try { var seen = Number(sessionStorage.getItem('lskw-seen|' + x.key) || 0); if (seen && Date.now() - seen < 300000) { out.push(x); continue; } sessionStorage.setItem('lskw-seen|' + x.key, String(Date.now())); } catch (e0) {}
      try {
        var res = await fetch(x.href, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } }), h = await res.text();
        if (loginPage(res, h)) { out.push(x); continue; }
        var d = new DOMParser().parseFromString(h, 'text/html'), c = JSON.parse(localStorage.getItem(x.key) || 'null');
        if (!c || !c.f) continue;
        var all = []; Object.keys(c.f).forEach(function (n) { all.push([n, c.f[n].v]); }); Object.keys(c.h || {}).forEach(function (n) { [].concat(c.h[n]).forEach(function (x) { all.push([n, x.v]); }); });
        var left = all.filter(function (a) { var e = d.querySelector('[name="' + String(a[0]).replace(/"/g, '') + '"]'); return !e || norm(e.value) !== norm(a[1]); });
        if (!left.length) { localStorage.removeItem(x.key); continue; }
        out.push(x);
      } catch (e) { out.push(x); }
    }
    return out;
  }
  async function pickupBar(again) {
    if (!document.body) return;
    if ($id('lskw-bar') && !again) return;
    try { if (Date.now() - Number(sessionStorage.getItem('lskw-later') || 0) < 1800000) return; } catch (e) {}
    st.waitAlive = false;
    var items = openItems();
    // another tab had a day open with unsaved writing: look again once it has had time to go quiet (closed or crashed)
    if (st.waitAlive && !st.rechecked) { st.rechecked = true; setTimeout(function () { pickupBar(true); }, 16000); }
    if (!items.length) return;
    items = await stillOpen(items); if (!items.length) return;
    var was = $id('lskw-bar'); if (was) { if (!again) return; if (was.querySelectorAll('[data-kwca], a').length >= items.length) return; was.remove(); } // 2.6.1 review 3: the recheck can add to a bar already showing
    var b = document.createElement('div'); b.id = 'lskw-bar';
    b.style.cssText = 'position:relative;z-index:2147483644;background:#fef3c7;color:#78350f;border-bottom:3px solid #d97706;padding:9px 16px;font:600 15px/1.4 system-ui,"Segoe UI",sans-serif';
    // 2.6.0 (live test): each item is its own button-like link on its own line, so a wrapped line can't put a click on
    // "Not now" (seen 10 Dec in the built-in browser at 800 px wide).
    var pill = 'display:inline-block;white-space:nowrap;margin:6px 10px 0 0;padding:4px 12px;border-radius:8px;text-decoration:none;cursor:pointer;font:600 14px system-ui,\'Segoe UI\',sans-serif;';
    b.innerHTML = '<div style="display:flex;gap:12px;align-items:flex-start;justify-content:space-between"><div><div>Pick up where you left off: what you typed here hasn\'t reached LightningStep yet. Open it and it goes in by itself.</div>' +
      items.map(function (x, i) { return '<div>' + (x.href ? '<a href="' + esc(x.href) + '" style="' + pill + 'background:#1d4ed8;color:#fff">Open: ' + esc(x.text) + '</a>'
        : '<button type="button" data-kwca="' + i + '" style="' + pill + 'border:0;background:#9333ea;color:#fff">Open: ' + esc(x.text) + '</button>') + '</div>'; }).join('') +
      '</div><button type="button" id="lskw-later" style="flex:none;padding:4px 12px;border-radius:8px;border:1px solid #78350f;background:#fff;cursor:pointer;font:600 14px system-ui,\'Segoe UI\',sans-serif">Not now</button></div>';
    document.body.insertBefore(b, document.body.firstChild);
    $id('lskw-later').onclick = function () { try { sessionStorage.setItem('lskw-later', String(Date.now())); } catch (e) {} b.remove(); };
    [].forEach.call(b.querySelectorAll('[data-kwca]'), function (k) {
      k.onclick = function () { var x = items[Number(k.getAttribute('data-kwca'))]; b.remove(); try { if (typeof CA !== 'undefined' && CA.openAt) CA.openAt(x.ca[0], x.ca[1]); } catch (e) {} };
    });
  }

  function start() {
    if (location.hostname !== 'chtc.lightningstep.com') return;
    if (document.documentElement.getAttribute('data-lskw')) return; // LS Forms and C.A. Tools on one computer: once
    document.documentElement.setAttribute('data-lskw', '1');
    try { sessionStorage.removeItem('lskw-uid'); } catch (e) {} // 2.6.0's remembered login, no longer used
    if (/^\/(auth|login|password|logout|session)/i.test(location.pathname)) {
      // 2.6.1: she is signing in again, so a put-back refused before this goes in by itself on the next open.
      try { Object.keys(sessionStorage).filter(function (k) { return k.indexOf('lskw-try|') === 0; }).forEach(function (k) { sessionStorage.removeItem(k); }); } catch (e) {}
      return;
    }
    if (!document.querySelector('meta[name="csrf-token"]')) return;
    cleanup();
    watchXhr();
    try { var nav = performance.getEntriesByType('navigation')[0]; st.refill = !!nav && (nav.type === 'back_forward' || nav.type === 'reload'); } catch (e) {}
    st.page = pageInfo();
    if (st.page) {
      fields().forEach(known);
      document.addEventListener('focusin', onFocus, true);
      document.addEventListener('input', onInput, true);
      document.addEventListener('focusout', onBlur, true);
      window.addEventListener('beforeunload', onLeave);
      document.addEventListener('submit', function (e) { if (st.page && e.target === st.page.form) st.submitting = Date.now(); }, true);
      document.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('button, input[type=submit], a') : null;
        if (b && /^\W*save\b/i.test(String(b.innerText || b.value || '').trim())) st.submitting = Date.now();
      }, true);
      var svc = document.querySelector('#frmprognote [name=service_id]'); if (svc) svc.addEventListener('change', show);
      // Back can also bring the page back as it was (Chrome's back/forward cache). Anything not sent yet is kept, then
      // the page loads fresh, so it goes through the same check as any return visit (someone else may have changed it).
      window.addEventListener('pageshow', function (e) {
        if (!e.persisted || !st.page || !st.ready) return;
        var un = fields().filter(unsent); if (!un.length) return;
        un.forEach(remember); st.submitting = Date.now(); location.reload();
      });
    }
    readUid().then(function (u) {
      st.uid = u;
      if (!u) { st.ready = true; return; } // login not readable: LightningStep's own box saves still go; nothing is kept here
      if (st.page) setTimeout(restore, 300); // 2.6.1: soon after the login is known; nothing typed is remembered before it
      setTimeout(pickupBar, 1800);
    });
  }
  return { start: start, _t: { pageInfo: pageInfo, openItems: openItems, norm: norm, answerOk: answerOk } };
})();

// ---------- Review and sign notes (2.5.0, 8 Dec 2026) ----------
// For the clinician (Connie). Finds every UNSIGNED PHP or IOP group note for one day, or for the last 30 days,
// lists them with simple checks, then shows them one at a time to read. She signs each one herself with
// "Sign and lock" after reading it. There is no "sign all" button, and nothing in a note is changed by the sign.
// No AI is involved: it only reads LightningStep pages and sends LightningStep's own note Save.
// Routes (screen routes, recorded 7 Dec 2026 on Mendy's Playwright login; see attendance-capture-results-2026-12-07.md):
//   POST /groupsession/listsupervisor {datestart, dateend, provider_id 0, location_id 21, subprogram_id 0}: the groups
//   GET  /groupsession/<id>/edit: the group's list (var at = "<mark>"; var cid = "<client>"; note_id<client> hidden input)
//   GET  /groupnote/<id>/edit: form #frmgroup. Signed = the page has no #dss box (the audit log still says Completed
//        after an unlock, so it isn't used). "Must be provider to sign and lock" = this login can't sign it (#dss is
//        still on the page for non-providers). Entered in Error = no #iseie box (the error text is always hidden in the page).
//   Sign = POST #frmgroup (_method PUT) with dss=1, nothing else changed. 302 to the "origin" page is normal.
var RV = (function () {
  var A = GA.api, esc = A.esc, strip = A.attStrip;
  var $id = function (id) { return document.getElementById(id); };
  var COLOR = '#be185d', LOC = 21, DAYS_BACK = 30;
  var LINE_RE = /Individual participation and response\s*:?/i;
  var MARK = { 0: 'Not marked', 1: 'Present', 2: 'Absent excused', 3: 'Absent unexcused' };
  var st = { busy: false, gen: 0, mode: 'day', date: '', prog: 'Both', notes: [], i: 0, view: 'list', done: { signed: [], skipped: [], failed: [] }, msg: '', override: false };

  function addDays(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function shortName(name) {
    var s = strip(name), first, last;
    if (s.indexOf(',') > -1) { last = s.split(',')[0].trim(); first = s.split(',').slice(1).join(' ').trim(); }
    else { var w = s.split(/\s+/); first = w[0] || ''; last = w.length > 1 ? w[w.length - 1] : ''; }
    first = first.split(/\s+/)[0] || '';
    return (first + ' ' + (last ? last.charAt(0).toUpperCase() + '.' : '')).trim();
  }
  function progOf(name) { var m = String(name || '').trim().match(/^(PHP|IOP)\b/i); return m ? m[1].toUpperCase() : ''; }
  async function getHtml(url) {
    var r = await fetch(url, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
    if (!r.ok) throw new Error('LightningStep didn\'t open ' + url + ' (' + r.status + ').');
    return r.text();
  }
  // The group's list: one row per client with the mark and the note id (same reading as Group attendance).
  function roster(html) {
    if (GA._t && GA._t.parseSessionRoster) return GA._t.parseSessionRoster(html);
    var out = [], seen = {}, re = /var at = "(\d+)";\s*var cid = "(\d+)";/g, m;
    while ((m = re.exec(html))) {
      var cid = m[2]; if (seen[cid]) continue; seen[cid] = 1;
      var note = (html.match(new RegExp('id="note_id' + cid + '"[^>]*value="(\\d+)"')) || [])[1] || '0';
      var nm = (html.match(new RegExp('<a href="/client/index/' + cid + '\\?section=notes">([^<]*)</a>')) || [])[1] || '';
      out.push({ clientId: Number(cid), name: strip(nm), mark: Number(m[1]), noteId: Number(note) || 0 });
    }
    return out;
  }
  // One note page, read into what the review needs.
  function readNoteHtml(id, h) {
    var d = new DOMParser().parseFromString(h, 'text/html');
    var f = d.getElementById('frmgroup');
    var g = function (n) { var el = f && f.querySelector('[name="' + n + '"]'); return el ? String(el.value || '') : ''; };
    var data = g('data');
    var parts = data.split(LINE_RE);
    var above = strip(parts[0] || ''), after = parts.length > 1 ? strip(parts.slice(1).join(' ')) : null;
    return {
      id: id, ok: !!f, data: data, part: g('participation'), topic: g('topic'), ognote: g('ognote'),
      datedoc: g('datedoc'), start: g('timestart'), stop: g('timestop'), duration: g('duration'),
      signed: !d.getElementById('dss'),
      // The "marked as error" text is always in the page (hidden), so it can't be used (seen 8 Dec on note 6285).
      // The Entered in Error box (#iseie) is only there while the note is live.
      eie: !d.getElementById('iseie') && !!d.getElementById('dss'),
      // For someone who isn't the group's provider, LightningStep renders the Sign and Lock box disabled with
      // "Must be provider to sign and lock" next to it (seen 8 Dec on note 6285). The disabled box is the check.
      cantSign: !!(d.getElementById('dss') && d.getElementById('dss').hasAttribute('disabled')),
      objectives: d.querySelectorAll('.btnremoveobj').length,
      empty: !above, hasLine: parts.length > 1, lineBlank: parts.length > 1 && !after
    };
  }
  function flags(n) {
    var out = [];
    if (n.empty) out.push('EMPTY');
    if (n.mark === 1 && (!n.hasLine || n.lineBlank)) out.push('NO LINE');
    var saysAbs = /^Client was absent from group today/i.test(strip(n.data));
    if (n.mark === 1 && saysAbs) out.push('SAYS ABSENT');
    if ((n.mark === 2 || n.mark === 3) && n.hasLine) out.push('SAYS PRESENT');
    if (!n.part) out.push('NO PARTICIPATION');
    // 2.5.2: someone who wasn't there addressed no treatment plan objectives (seen 8 Dec: an absence note kept one).
    if ((n.mark === 2 || n.mark === 3) && n.objectives > 0) out.push('OBJECTIVES ON ABSENT');
    return out;
  }
  // Why Sign is blocked for this note, or '' when it can be signed.
  function blockReason(n) {
    if (n.cantSign) return 'Only the group\'s provider can sign this note. You aren\'t the provider on this group.';
    var f = flags(n);
    if (f.indexOf('EMPTY') > -1) return 'The note has no group text. Open it in LightningStep and write it first.';
    if (f.indexOf('NO PARTICIPATION') > -1) return 'Participation isn\'t picked. Open the note in LightningStep and pick it first.';
    if (f.indexOf('OBJECTIVES ON ABSENT') > -1) return 'This patient was absent, but the note lists treatment plan objectives. Open the note in LightningStep and remove them (or run "for C.A." step 2 for this day, which takes them off).';
    if (f.indexOf('NO LINE') > -1 && !st.override) return 'There\'s no individual line for this patient. Add it, or tick "Sign anyway" above.';
    return '';
  }

  // ---------- find the notes ----------
  async function find() {
    var gen = ++st.gen;
    var today = A.todayCT();
    var from = st.mode === 'day' ? st.date : addDays(today, -DAYS_BACK), to = st.mode === 'day' ? st.date : today;
    st.notes = []; st.i = 0; st.view = 'list'; st.done = { signed: [], skipped: [], failed: [] }; st.override = false;
    status('Reading the groups...');
    var ans = await A.readJson('/groupsession/listsupervisor', { datestart: from, dateend: to, provider_id: 0, location_id: LOC, subprogram_id: 0 });
    if (gen !== st.gen) return;
    var list = (ans && ans.groupsessions) || [];
    if (!Array.isArray(list)) list = Object.keys(list).map(function (k) { return list[k]; });
    var groups = list.filter(function (s) {
      if (Number(s.location_id) !== LOC) return false;
      var p = progOf(s.groupname); if (!p) return false;
      return st.mode !== 'day' || st.prog === 'Both' || st.prog === p;
    }).map(function (s) { return { id: Number(s.id), date: String(s.datedoc || '').slice(0, 10), prog: progOf(s.groupname), name: strip(s.groupname), provider: strip(s.providername) }; });
    groups.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.prog < b.prog ? -1 : a.prog > b.prog ? 1 : a.id - b.id; });
    // Each group's list, then each note. Three at a time.
    var jobs = [];
    for (var i = 0; i < groups.length; i++) {
      status('Reading group ' + (i + 1) + ' of ' + groups.length + '...');
      var h = await getHtml('/groupsession/' + groups[i].id + '/edit');
      if (gen !== st.gen) return;
      roster(h).forEach(function (p) { if (p.noteId) jobs.push({ g: groups[i], p: p }); });
    }
    var out = [], done = 0;
    async function one(j) {
      var info = readNoteHtml(j.p.noteId, await getHtml('/groupnote/' + j.p.noteId + '/edit'));
      done++; status('Reading note ' + done + ' of ' + jobs.length + '...');
      if (!info.ok || info.signed || info.eie) return;
      info.clientId = j.p.clientId; info.who = shortName(j.p.name) || ('client ' + j.p.clientId); info.mark = j.p.mark;
      info.date = j.g.date; info.prog = j.g.prog; info.groupId = j.g.id; info.groupName = j.g.name; info.provider = j.g.provider;
      out.push(info);
    }
    for (var k = 0; k < jobs.length; k += 3) {
      await Promise.all(jobs.slice(k, k + 3).map(function (j) { return one(j).catch(function () { out.push({ id: j.p.noteId, who: shortName(j.p.name), date: j.g.date, prog: j.g.prog, readError: true, mark: j.p.mark }); }); }));
      if (gen !== st.gen) return;
    }
    out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.prog < b.prog ? -1 : a.prog > b.prog ? 1 : a.who < b.who ? -1 : a.who > b.who ? 1 : 0; });
    st.notes = out; st.msg = ''; draw();
  }
  function status(t) { var b = $id('lsrv-body'); if (b) b.innerHTML = '<div style="color:#555;margin-top:10px">' + esc(t) + '</div>'; }

  // ---------- panel ----------
  function open() {
    var old = $id('lsrv'); if (old) { if (!st.busy) old.remove(); return; }
    st.date = A.todayCT(); st.mode = 'day'; st.prog = 'Both'; st.msg = '';
    var b = document.createElement('div'); b.id = 'lsrv';
    b.style.cssText = 'position:fixed;top:30px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;border:3px solid ' + COLOR + ';border-radius:12px;padding:16px;width:min(900px,96vw);max-height:90vh;overflow:auto;font:15px system-ui,"Segoe UI",sans-serif;color:#111;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    b.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">Review and sign notes</b><span><button type="button" id="lsrv-again" style="border:1px solid #ccc;background:#fff;border-radius:6px;padding:4px 10px;cursor:pointer;margin-right:6px">Check again</button><button type="button" id="lsrv-x" style="font-size:22px;border:0;background:none;cursor:pointer" title="Close">&times;</button></span></div>' +
      '<div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
      '<label><input type="radio" name="lsrv-mode" value="day" checked> One day</label> <input type="date" id="lsrv-date" max="' + st.date + '" value="' + st.date + '" style="font-size:15px;padding:3px 6px">' +
      '<select id="lsrv-prog" style="font-size:15px"><option>Both</option><option>PHP</option><option>IOP</option></select>' +
      '<label style="margin-left:10px"><input type="radio" name="lsrv-mode" value="all"> All unsigned (last ' + DAYS_BACK + ' days)</label>' +
      '<button type="button" id="lsrv-find" style="padding:6px 14px;border-radius:6px;border:0;background:' + COLOR + ';color:#fff;font-weight:600;cursor:pointer">Find notes</button></div>' +
      '<div id="lsrv-body"></div>';
    document.body.appendChild(b);
    $id('lsrv-x').onclick = function () { if (st.busy) { alert('Still signing. Please wait until it finishes.'); return; } b.remove(); badge(document.getElementById('lsrv-btn'), true); };
    $id('lsrv-again').onclick = $id('lsrv-find').onclick = function () { if (!st.busy) run(); };
    var stale = function () { if (st.busy) return; st.gen++; st.notes = []; st.view = 'list'; status('Click Find notes.'); };
    $id('lsrv-date').onchange = function () { var v = this.value; if (st.busy || !/^\d{4}-\d{2}-\d{2}$/.test(v) || v > A.todayCT()) { this.value = st.date; return; } st.date = v; stale(); };
    $id('lsrv-prog').onchange = function () { st.prog = this.value; stale(); };
    [].forEach.call(b.querySelectorAll('input[name=lsrv-mode]'), function (r) { r.onchange = function () { st.mode = r.value; stale(); }; });
    run();
  }
  async function run() {
    try { await find(); }
    catch (e) { var b = $id('lsrv-body'); if (b) b.innerHTML = '<div style="color:#b91c1c;margin-top:10px">' + esc(e.message || e) + ' Make sure you are signed in, then click Check again.</div>'; }
  }
  function draw() { if (st.view === 'review') drawReview(); else if (st.view === 'summary') drawSummary(); else drawList(); }
  function flagHtml(n) { return flags(n).map(function (f) { return ' <span style="font-size:12px;background:#fee2e2;color:#991b1b;border-radius:4px;padding:0 5px">' + f + '</span>'; }).join(''); }
  function drawList() {
    var body = $id('lsrv-body'); if (!body) return;
    var n = st.notes;
    var where = st.mode === 'day' ? (st.prog === 'Both' ? 'PHP and IOP' : st.prog) + ', ' + A.usDate(st.date) : 'the last ' + DAYS_BACK + ' days';
    var h = '<div style="margin-top:10px"><b>' + n.length + ' unsigned note' + (n.length === 1 ? '' : 's') + '</b> for ' + esc(where) + '.</div>';
    if (st.msg) h += '<div class="lsrv-msg" style="margin:8px 0;padding:8px 10px;border-radius:8px;background:#f1f5f9;position:sticky;top:-16px;z-index:3;border:2px solid #94a3b8;box-shadow:0 2px 6px rgba(0,0,0,.15);">' + st.msg + '</div>';
    if (!n.length) { body.innerHTML = h + '<div style="color:#15803d;margin-top:8px">Nothing to sign.</div>'; return; }
    var cant = n.filter(function (x) { return x.cantSign; }).length;
    if (cant) h += '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#fffbeb;border:1px solid #f59e0b">' + cant + ' of these are on a group where you aren\'t the provider. Only the provider can sign them.</div>';
    var lastKey = '';
    h += '<table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:14px">';
    n.forEach(function (x) {
      var key = x.date + ' ' + x.prog;
      if (key !== lastKey) { h += '<tr><td colspan="4" style="padding:10px 4px 4px;font-weight:700;color:' + COLOR + '">' + esc(A.usDate(x.date)) + ' ' + esc(x.prog) + '</td></tr>'; lastKey = key; }
      if (x.readError) { h += '<tr style="border-top:1px solid #e5e7eb"><td style="padding:5px 4px">' + esc(x.who) + '</td><td colspan="3" style="color:#b91c1c">Couldn\'t read note ' + x.id + '. <a href="/groupnote/' + x.id + '/edit" target="_blank" rel="noopener" style="color:#1a73e8">Open it</a></td></tr>'; return; }
      h += '<tr style="border-top:1px solid #e5e7eb"><td style="padding:5px 4px;white-space:nowrap">' + esc(x.who) + '</td><td style="padding:5px 4px;white-space:nowrap">' + esc(MARK[x.mark] || '') + '</td><td style="padding:5px 4px;white-space:nowrap">' + esc(x.part || '-') + '</td><td style="padding:5px 4px;color:#444">' + esc(strip(x.data).slice(0, 80)) + flagHtml(x) + '</td></tr>';
    });
    h += '</table><div style="margin-top:12px;text-align:right"><button type="button" id="lsrv-start" style="padding:8px 16px;border-radius:8px;border:0;background:' + COLOR + ';color:#fff;font-weight:700;cursor:pointer">Start reviewing</button></div>';
    body.innerHTML = h;
    $id('lsrv-start').onclick = function () { st.view = 'review'; st.i = 0; st.override = false; st.done = { signed: [], skipped: [], failed: [] }; nextReadable(); draw(); };
  }
  function nextReadable() { while (st.i < st.notes.length && st.notes[st.i].readError) { st.done.failed.push(st.notes[st.i]); st.i++; } if (st.i >= st.notes.length) st.view = 'summary'; }
  function drawReview() {
    var body = $id('lsrv-body'); if (!body) return;
    var n = st.notes[st.i]; if (!n) { st.view = 'summary'; drawSummary(); return; }
    var why = blockReason(n), f = flags(n);
    var h = '<div style="margin-top:10px;color:#555">Note ' + (st.i + 1) + ' of ' + st.notes.length + '</div>' +
      (st.msg ? '<div class="lsrv-msg" style="margin:8px 0;padding:8px 10px;border-radius:8px;background:#f1f5f9;position:sticky;top:-16px;z-index:3;border:2px solid #94a3b8;box-shadow:0 2px 6px rgba(0,0,0,.15);">' + st.msg + '</div>' : '') +
      '<div style="margin-top:6px;font-size:17px"><b>' + esc(n.who) + '</b>, ' + esc(A.usDate(n.date)) + ', ' + esc(n.prog) + ' (' + esc(MARK[n.mark] || '') + ')' + flagHtml(n) + '</div>' +
      '<div style="margin-top:4px;color:#444">' + esc(A.t12(n.start)) + ' to ' + esc(A.t12(n.stop)) + (n.duration ? ', ' + esc(n.duration) + ' minutes' : '') + '. Group provider: ' + esc(n.provider || 'none') + '. Objectives addressed: ' + n.objectives + '.</div>' +
      '<div style="margin-top:8px"><b>Topic:</b> ' + esc(n.topic || '-') + '</div>' +
      '<div style="margin-top:4px"><b>Overall summary:</b> ' + esc(n.ognote || '-') + '</div>' +
      '<div style="margin-top:4px"><b>Participation:</b> ' + esc(n.part || 'not picked') + '</div>' +
      '<div style="margin-top:8px;padding:10px;border:1px solid #d1d5db;border-radius:8px;background:#f9fafb;white-space:pre-wrap;max-height:40vh;overflow:auto">' + esc(n.data || '(no text)') + '</div>';
    if (f.indexOf('NO LINE') > -1 && !n.cantSign && f.indexOf('EMPTY') < 0 && f.indexOf('NO PARTICIPATION') < 0) h += '<label style="display:block;margin-top:8px;color:#b45309"><input type="checkbox" id="lsrv-ovr"' + (st.override ? ' checked' : '') + '> Sign anyway, the line isn\'t needed</label>';
    if (why) h += '<div style="margin-top:8px;color:#b91c1c;font-weight:600">' + esc(why) + '</div>';
    if (n.recent) h += '<div id="lsrv-recent" style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#fef9c3;border:2px solid #ca8a04;color:#713f12"><b>⚠ This note was changed ' + (n.recent.ago < 1 ? 'less than a minute' : n.recent.ago + ' minute' + (n.recent.ago === 1 ? '' : 's')) + ' ago</b> (' + esc(n.recent.who) + '\'s login, ' + esc(n.recent.at) + ' Central). The C.A. may still be writing it. Skip it and come back later, or check with her before you sign.</div>';
    h += '<div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">' +
      '<a href="/groupnote/' + n.id + '/edit" target="_blank" rel="noopener" style="padding:8px 14px;border-radius:8px;border:1px solid #1a73e8;color:#1a73e8;text-decoration:none">Open note in LightningStep</a>' +
      '<button type="button" id="lsrv-reload" style="padding:8px 14px;border-radius:8px;border:1px solid #999;background:#fff;cursor:pointer">Read it again</button>' +
      '<button type="button" id="lsrv-skip" style="padding:8px 14px;border-radius:8px;border:1px solid #999;background:#fff;cursor:pointer">Skip</button>' +
      '<button type="button" id="lsrv-sign"' + (why ? ' disabled' : '') + ' style="padding:8px 16px;border-radius:8px;border:0;background:' + (why ? '#d1d5db' : COLOR) + ';color:#fff;font-weight:700;cursor:' + (why ? 'not-allowed' : 'pointer') + '">Sign and lock &rarr; next</button></div>' +
      '<div style="margin-top:6px;font-size:13px;color:#555">Fixed something in LightningStep? Click Read it again before you sign.</div>';
    body.innerHTML = h;
    var ov = $id('lsrv-ovr'); if (ov) ov.onchange = function () { st.override = ov.checked; drawReview(); };
    $id('lsrv-skip').onclick = function () { if (st.busy) return; st.done.skipped.push(n); advance(); };
    $id('lsrv-reload').onclick = function () { if (!st.busy) reread(n); };
    $id('lsrv-sign').onclick = async function () { if (!st.busy && !blockReason(n)) { st.busy = true; try { await recentCheck(n); } catch (e) {} st.busy = false; if (st.notes[st.i] !== n || st.view !== 'review') return; if (n.recent && !confirm('This note was changed ' + n.recent.ago + ' minute(s) ago. The C.A. may still be writing it.\n\nSign it anyway?')) return; sign(n); } };
    recentCheck(n);
  }
  function advance() { st.i++; st.override = false; st.msg = ''; nextReadable(); draw(); }
  // 2.5.9: since the C.A. panel saves as she writes, a note can be half written. A note changed in the last 15 minutes
  // gets a yellow warning (who and when, from the note's own history), and Sign asks first.
  function ctMinutes(y, mo, d, h, mi) { return Date.UTC(y, mo - 1, d, h, mi) / 60000; }
  function nowCT() { var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()); var g = function (t) { return Number((p.find(function (x) { return x.type === t; }) || {}).value); }; return ctMinutes(g('year'), g('month'), g('day'), g('hour'), g('minute')); }
  // 2.5.10: returns the check in progress, so Sign can wait for it (a fast click no longer skips the question).
  function recentCheck(n) {
    if (n.recentChecked) return n.recentP || Promise.resolve();
    n.recentChecked = true; n.recentP = recentRun(n); return n.recentP;
  }
  async function recentRun(n) {
    try {
      var ac = typeof AbortController === 'function' ? new AbortController() : null, to = ac ? setTimeout(function () { ac.abort(); }, 5000) : 0;
      var r = await fetch('/activity/datatable/groupnotes/' + n.id, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' }, signal: ac ? ac.signal : undefined });
      clearTimeout(to);
      var j = await r.json(), rows = (j && (j.data || j)) || [], row = null; // 2.5.10: the newest row that changed the note's text, participation or topic
      for (var q = 0; Array.isArray(rows) && q < rows.length; q++) { if (/\b(Data|Participation|Topic|Overall Group Note)\b[^<]*updated/i.test(String(rows[q].description || '').replace(/<[^>]+>/g, ' '))) { row = rows[q]; break; } }
      if (!row) return;
      var m = String(row.created_at || '').match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2})/); if (!m) return;
      var ago = nowCT() - ctMinutes(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]));
      if (ago > -5 && ago < 15) { // 2.5.10: a PC clock a little behind the server still counts
        ago = Math.max(ago, 0); n.recent = { ago: ago, who: row.name || 'someone', at: (Number(m[4]) % 12 || 12) + ':' + m[5] + (Number(m[4]) < 12 ? ' AM' : ' PM') }; if (st.notes[st.i] === n && st.view === 'review') drawReview(); }
    } catch (e) {}
  }
  async function reread(n) {
    st.busy = true;
    try { var fresh = readNoteHtml(n.id, await getHtml('/groupnote/' + n.id + '/edit')); keepFresh(n, fresh); n.recentChecked = false; n.recent = null; st.msg = fresh.signed ? 'This note is already signed.' : 'Read again.'; }
    catch (e) { st.msg = '<span style="color:#b91c1c">' + esc(e.message || e) + '</span>'; }
    finally { st.busy = false; }
    if (n.signed) { st.done.signed.push(n); advance(); } else drawReview();
  }
  function keepFresh(n, fresh) { ['data', 'part', 'topic', 'ognote', 'datedoc', 'start', 'stop', 'duration', 'signed', 'eie', 'cantSign', 'objectives', 'empty', 'hasLine', 'lineBlank'].forEach(function (k) { n[k] = fresh[k]; }); }
  // Signs exactly what she read: a fresh copy of the note's own form, with only Sign and Lock ticked.
  async function sign(n) {
    st.busy = true; var b = $id('lsrv-sign'); if (b) { b.disabled = true; b.textContent = 'Signing...'; }
    try {
      var h = await getHtml('/groupnote/' + n.id + '/edit');
      var d = new DOMParser().parseFromString(h, 'text/html'), f = d.getElementById('frmgroup');
      var fresh = readNoteHtml(n.id, h);
      if (fresh.signed) { keepFresh(n, fresh); st.done.signed.push(n); st.busy = false; advance(); return; }
      if (!f || fresh.eie) throw new Error('The note can\'t be signed (' + (fresh.eie ? 'entered in error' : 'no form') + ').');
      if (fresh.data !== n.data || fresh.part !== n.part || fresh.topic !== n.topic || fresh.ognote !== n.ognote) { // 2.5.10: the summary too
        keepFresh(n, fresh); n.recentChecked = false; n.recent = null; st.msg = '<span style="color:#b45309">The note changed since you read it. Read it again below, then sign.</span>'; st.busy = false; drawReview(); return; // 2.5.10: drawReview runs the 15-minute check again
      }
      if (fresh.cantSign) { keepFresh(n, fresh); throw new Error('Only the group\'s provider can sign this note.'); }
      var fd = new FormData(f);
      fd.delete('dss'); fd.append('dss', '1'); fd.delete('action');
      fd.set('origin', location.origin + '/groupnote/' + n.id + '/edit');
      var r = await fetch(f.getAttribute('action'), { method: 'POST', credentials: 'same-origin', body: fd });
      if (!r.ok) throw new Error('LightningStep answered ' + r.status + '.');
      var back = readNoteHtml(n.id, await getHtml('/groupnote/' + n.id + '/edit'));
      if (!back.signed) throw new Error('LightningStep didn\'t sign it. Open the note and sign it there, or tell Mendy.');
      keepFresh(n, back); st.done.signed.push(n); st.busy = false; advance();
    } catch (e) {
      st.busy = false; st.msg = '<span style="color:#b91c1c;font-weight:600">Not signed: ' + esc(e.message || e) + '</span>';
      if (st.done.failed.indexOf(n) < 0) st.done.failed.push(n);
      drawReview();
    }
  }
  function drawSummary() {
    var body = $id('lsrv-body'); if (!body) return;
    var failed = st.done.failed.filter(function (x) { return st.done.signed.indexOf(x) < 0; });
    var link = function (x) { return '<a href="/groupnote/' + x.id + '/edit" target="_blank" rel="noopener" style="color:#1a73e8">' + esc(x.who) + ' ' + esc(A.usDate(x.date)) + ' ' + esc(x.prog || '') + '</a>'; };
    body.innerHTML = '<div style="margin-top:12px;font-size:17px"><b>Signed ' + st.done.signed.length + ', skipped ' + st.done.skipped.length + ', could not sign ' + failed.length + '.</b></div>' +
      (st.done.skipped.length ? '<div style="margin-top:8px">Skipped: ' + st.done.skipped.map(link).join(', ') + '</div>' : '') +
      (failed.length ? '<div style="margin-top:8px;color:#b91c1c">Could not sign: ' + failed.map(link).join(', ') + '</div>' : '') +
      '<div style="margin-top:12px"><button type="button" id="lsrv-redo" style="padding:6px 14px;border-radius:6px;border:0;background:' + COLOR + ';color:#fff;font-weight:600;cursor:pointer">Check again</button></div>';
    $id('lsrv-redo').onclick = function () { if (!st.busy) run(); };
  }

  // ---- Count on the Review & sign button (2.5.5): how many group notes wait for this login's Sign and lock. ----
  // Same list as LightningStep's own Unsigned Documentation (/dsschecks/getunsigned/<user id>; the home page's
  // /home/getunsigned view names the user id). One read per page, at most every 2 minutes; it shows, it never blocks.
  var BADGE_KEY = 'lsrv-badge';
  async function pending() {
    try { var c = JSON.parse(sessionStorage.getItem(BADGE_KEY) || 'null'); if (c && Date.now() - c.t < 120000) return c; } catch (e) {}
    // The login is read every time (never remembered), so a different sign-in on this browser gets its own count.
    var v = await fetch('/home/getunsigned', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' } }).then(function (r) { return r.text(); });
    var m = v.match(/userId\s*=\s*\\?["'](\d+)/); if (!m) throw new Error('no user id');
    var uid = m[1];
    var j = await fetch('/dsschecks/getunsigned/' + uid, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' } }).then(function (r) { return r.json(); });
    var rows = (j && j.data) || [];
    var g = rows.filter(function (r) { return r.modelname === 'groupnote' || /group note/i.test(r.title || ''); });
    var out = { t: Date.now(), n: g.length, other: rows.length - g.length, oldest: g.reduce(function (a, r) { return Math.max(a, Number(r.agedays) || 0); }, 0) };
    try { sessionStorage.setItem(BADGE_KEY, JSON.stringify(out)); } catch (e) {}
    return out;
  }
  async function badge(btn, fresh) {
    if (!btn) return;
    if (fresh) { try { sessionStorage.removeItem(BADGE_KEY); } catch (e) {} }
    var p; try { p = await pending(); } catch (e) { return; }
    if (!p.n) { btn.innerHTML = 'Review &amp; sign'; btn.style.background = '#be185d'; btn.title = 'No group notes are waiting for your signature.'; return; }
    var old = p.oldest >= 1;
    btn.innerHTML = 'Review &amp; sign <span id="lsrv-count" style="display:inline-block;min-width:22px;margin-left:6px;padding:1px 8px;border-radius:999px;background:#fff;color:' + (old ? '#b91c1c' : '#be185d') + ';font-weight:800;font-size:13px;line-height:18px;text-align:center">' + p.n + (old ? ' &middot; ' + p.oldest + (p.oldest === 1 ? ' day' : ' days') : '') + '</span>';
    btn.style.background = old ? '#b91c1c' : '#be185d';
    btn.title = p.n + ' group note' + (p.n === 1 ? ' is' : 's are') + ' waiting for your Sign and lock' + (old ? ', the oldest from ' + p.oldest + (p.oldest === 1 ? ' day' : ' days') + ' ago' : ' (all from today)') +
      '. Billing waits for your signature. Notes the C.A. hasn\'t written yet count too.' + (p.other ? ' You also have ' + p.other + ' other unsigned document' + (p.other === 1 ? '' : 's') + ' in Unsigned Documentation.' : '');
  }
  return { open: open, badge: badge, _t: { readNoteHtml: readNoteHtml, flags: flags, shortName: shortName } };
})();

// ---------------------------------------------------------------------------------------------------------------
// Duplicate group guard (2.4.2, 7 Dec 2026).
// LightningStep's side menu links each group name straight to GET /groupsession/create/<groupdef>, which makes a new
// session for TODAY at once, with no check for one that already exists. On 7 Dec Connie made a second IOP and PHP
// group that way and then marked everyone twice. This guard:
//  1. catches clicks on those links, reads today's groups (POST /groupsession/listsupervisor, live sessions only)
//     and, when one with the same name already exists, offers to open it instead. It never makes a second one.
//  2. on a group session page, shows a red banner when another live group with the same name exists that day.
var DG = (function () {
  var LOCS = [21, 20];
  var norm = function (s) { return String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var tok = function () { var m = document.querySelector('meta[name="csrf-token"]'); return m ? m.content : ''; };
  function todayCT() {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    var g = function (t) { return (p.find(function (x) { return x.type === t; }) || {}).value; };
    return g('year') + '-' + g('month') + '-' + g('day');
  }
  var usDate = function (iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[2] + '/' + m[3] + '/' + m[1] : String(iso || ''); };
  // Live sessions on one day at CrossHope and Georgia. Throws when LightningStep doesn't answer (callers fail closed).
  async function sessionsOn(date) {
    var out = [];
    for (var i = 0; i < LOCS.length; i++) {
      var t = tok();
      var r = await fetch('/groupsession/listsupervisor', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-TOKEN': t, 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' }, body: new URLSearchParams({ _token: t, datestart: date, dateend: date, provider_id: 0, location_id: LOCS[i], subprogram_id: 0 }) });
      if (!r.ok) throw new Error('LightningStep didn\'t answer (' + r.status + ')');
      var j = await r.json();
      var l = (j && j.groupsessions) || [];
      if (!Array.isArray(l)) l = Object.keys(l).map(function (k) { return l[k]; });
      l.forEach(function (s) { out.push({ id: Number(s.id), name: String(s.groupname || '').trim(), provider: String(s.providername || '').trim(), start: String(s.timestart || ''), location: Number(s.location_id) }); });
    }
    return out;
  }
  function sameName(list, name) { var n = norm(name); return list.filter(function (s) { return norm(s.name) === n; }); }

  function modal(html, buttons) {
    var old = document.getElementById('lsdg'); if (old) old.remove();
    var b = document.createElement('div'); b.id = 'lsdg';
    b.style.cssText = 'position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;border:3px solid #b91c1c;border-radius:12px;padding:16px 18px;width:min(560px,94vw);font:15px system-ui,"Segoe UI",sans-serif;color:#111;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    b.innerHTML = html + '<div id="lsdg-btns" style="margin-top:14px;display:flex;gap:8px;justify-content:flex-end"></div>';
    document.body.appendChild(b);
    buttons.forEach(function (x) {
      var k = document.createElement('button'); k.type = 'button'; k.textContent = x[0];
      k.style.cssText = 'padding:8px 14px;border-radius:8px;font-weight:600;cursor:pointer;' + (x[2] ? 'border:0;background:' + x[2] + ';color:#fff' : 'border:1px solid #ccc;background:#fff;color:#111');
      k.onclick = function () { b.remove(); if (x[1]) x[1](); };
      b.querySelector('#lsdg-btns').appendChild(k);
    });
    return b;
  }

  // 2.8.1 (review 15 Dec): a double-click on the side-menu link ran this twice, and both could open the create link,
  // which makes today's group on open: two groups. One check at a time; a second click while it runs does nothing.
  var busy = 0;
  async function check(href, name) {
    if (busy && Date.now() - busy < 20000) return;
    busy = Date.now();
    modal('<b>Checking today\'s groups…</b>', []);
    var list;
    try { list = sameName(await sessionsOn(todayCT()), name); }
    catch (e) {
      busy = 0;
      modal('<b style="color:#b91c1c">Couldn\'t check whether today\'s ' + esc(name) + ' group already exists.</b><br>' + esc(e.message) + '. Nothing was made.',
        [['Try again', function () { check(href, name); }, '#1a73e8'], ['Cancel']]);
      return;
    }
    if (!list.length) { location.href = href; return; } // stays busy: the page is leaving
    busy = 0;
    var x = list[0];
    modal('<b style="font-size:17px;color:#b91c1c">Today\'s ' + esc(name) + ' group is already set up.</b>' +
      '<div style="margin-top:8px">Provider: ' + esc(x.provider || 'none') + '. Making another one would put a second note on the same patients.</div>' +
      (list.length > 1 ? '<div style="margin-top:6px;color:#b91c1c">There are already ' + list.length + ' of them today. Tell Mendy.</div>' : '') +
      '<div style="margin-top:6px;color:#555;font-size:13px">Need a second group today on purpose? Ask Mendy.</div>',
      [['Open today\'s group', function () { location.href = '/groupsession/' + x.id + '/edit'; }, '#15803d'], ['Cancel']]);
  }

  function hook() {
    // Connie's LS Forms and the C.A. Tools script share this guard: hook it once per page.
    if (document.documentElement.getAttribute('data-lsdg')) return;
    document.documentElement.setAttribute('data-lsdg', '1');
    document.addEventListener('click', function (e) {
      if (e.button !== 0 && e.type === 'click') return;
      var a = e.target && e.target.closest ? e.target.closest('a[href*="/groupsession/create/"]') : null;
      if (!a) return;
      var m = (a.getAttribute('href') || '').match(/\/groupsession\/create\/(\d+)/); if (!m) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.detail >= 2) return; // 2.8.1: the second click of a double-click never opens it again
      check(a.getAttribute('href'), a.textContent);
    }, true);
    // Middle-click or "open in new tab" would skip the check: make those links plain clicks.
    document.addEventListener('auxclick', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href*="/groupsession/create/"]') : null;
      if (a) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
  }

  // On /groupsession/<id>/edit: banner when another live group with the same name exists that day.
  async function sessionPage() {
    var m = location.pathname.match(/^\/groupsession\/(\d+)\/edit/); if (!m) return;
    if (document.getElementById('lsdg-bar')) return;
    var id = Number(m[1]);
    var dateEl = document.querySelector('input[name="datedoc"]');
    var date = dateEl && /^\d{4}-\d{2}-\d{2}$/.test(dateEl.value) ? dateEl.value : '';
    if (!date) return;
    var all;
    try { all = await sessionsOn(date); } catch (e) { return; }
    var me = all.filter(function (s) { return s.id === id; })[0]; if (!me) return;
    var twins = sameName(all, me.name).filter(function (s) { return s.id !== id; });
    if (!twins.length) return;
    var bar = document.createElement('div'); bar.id = 'lsdg-bar';
    bar.style.cssText = 'position:sticky;top:0;z-index:2147483645;background:#b91c1c;color:#fff;padding:10px 16px;font:600 15px system-ui,"Segoe UI",sans-serif';
    bar.innerHTML = 'There is another ' + esc(me.name) + ' group on ' + esc(usDate(date)) + ': ' +
      twins.map(function (s) { return '<a href="/groupsession/' + s.id + '/edit" style="color:#fff;text-decoration:underline">group ' + s.id + ' (' + esc(s.provider || 'no provider') + ')</a>'; }).join(', ') +
      '. Don\'t mark anyone here until Mendy says which group stays.';
    document.body.insertBefore(bar, document.body.firstChild);
  }

  return { hook: hook, sessionPage: sessionPage, _t: { norm: norm, sameName: sameName } };
})();
if (location.hostname === 'chtc.lightningstep.com' && document.querySelector('meta[name="csrf-token"]')) {
  try { DG.hook(); } catch (e) {}
  setTimeout(function () { try { DG.sessionPage(); } catch (e) {} }, 800);
}

if (location.hostname === 'chtc.lightningstep.com') { try { DCG.start(); } catch (e) {} try { LC.notePages(); } catch (e) {} try { CA.pageHook(); } catch (e) {} try { KW.start(); } catch (e) {} }
if (location.hostname === 'chtc.lightningstep.com' && /^\/txplan\/(\d+\/edit|edit\/\d+)/.test(location.pathname)) { setTimeout(function () { try { TP.reviewDate(); } catch (e) {} }, 1200); }
})();
