"""Practice test for LS Forms' approveFlow (2.5.13): Save, Approve change, the approval box, then CONFIRM typed in
LightningStep's own #finalConfirm box (the pop-up's .swal2-input is there but hidden, as seen live 9 Dec 2026).
Runs the function from ls-forms.user.js against a fake admission page. No network, no patient data.
Usage: python3 tests/mock/approve_confirm.py"""
import json, os, sys, urllib.parse
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
TYPES = {'1': 'Successful', '2': 'Other Than Successful', '3': 'Against Staff Advice', '4': 'At Staff Request', '5': 'Transfer to Different Level of Care', '6': 'Pending Review'}
TODAY = __import__("datetime").datetime.now(__import__("zoneinfo").ZoneInfo("America/Chicago")).strftime("%Y-%m-%d")

def edit_html(adm):
    opts_t = ''.join('<option value="%s">%s</option>' % kv for kv in TYPES.items())
    opts_c = ''.join('<option value="%s">%s</option>' % (c, c) for c in ['01', '02', '05', '07', '30', '43', '62', '63', '65', '70'])
    return '''<!doctype html><html><head><meta name="csrf-token" content="t0k"></head><body>
<form id="admissionform" method="post" action="/admission/%(adm)d">
<input type="hidden" name="_method" value="PATCH"><input type="hidden" name="_token" value="t0k">
<label><input type="radio" name="status" value="Admitted" checked> Admitted</label>
<label><input type="radio" name="status" value="Discharged" id="statusdischarged"> Discharged</label>
<input type="date" name="datedischarge" value="%(today)s"><input type="time" name="timedischarge" value="09:00">
<select name="dctype_id"><option value="">Pick</option>%(t)s</select>
<select name="dcstatuscode"><option value="">Pick</option>%(c)s</select>
<textarea name="dcreason"></textarea>
<input type="checkbox" id="isfollowup" name="isfollowup" value="1" checked style="width:0;height:0;margin:0;padding:0;border:0"><label for="isfollowup">Initiate Discharge Follow-Up</label>
<input type="hidden" name="approved" value="0"><input type="hidden" name="approvalreason" value="">
<button type="button" id="btnsubmit">Save</button>
</form>
<div id="review" style="display:none">Please review prior to approving. Census Days. <button type="button" id="apbtn">Approve change</button></div>
<div id="approveModal" style="display:none"><input type="checkbox" id="approvalYes" style="width:0;height:0;margin:0;padding:0;border:0"><label for="approvalYes">I want the system to update the affected items</label>
<textarea id="approvalReason"></textarea><button type="button" id="approvalButton">Confirm</button></div>
<div id="swal" class="swal2-popup" style="display:none"><input type="text" id="finalConfirm" class="modalInputs"><input type="text" class="swal2-input" style="display:none"><button type="button" class="swal2-confirm">Save</button></div>
<script>
window.jQuery = function (x) {
  var els = typeof x === 'string' ? [].slice.call(document.querySelectorAll(x)) : [x];
  var o = { val: function (v) { if (v === undefined) return els[0] && els[0].value; els.forEach(function (e) { e.value = v; }); return o; },
            trigger: function (ev) { els.forEach(function (e) { e.dispatchEvent(new Event(ev, { bubbles: true })); }); return o; } };
  return o;
};
jQuery.active = 0;
var F = document.getElementById('admissionform'), q = function (s) { return document.querySelector(s); };
q('#btnsubmit').onclick = function () {
  if (!q('#statusdischarged').checked) return;
  if (q('[name=datedischarge]').value < '%(today)s') { q('#review').style.display = 'block'; return; }
  F.submit();
};
q('#apbtn').onclick = function () { q('#review').style.display = 'none'; q('#approveModal').style.display = 'block'; };
q('#approvalButton').onclick = function () {
  if (!q('#approvalYes').checked || q('#approvalReason').value.length < 10) return;
  q('#approveModal').style.display = 'none'; q('#swal').style.display = 'block';
};
q('.swal2-confirm').onclick = function () {
  if (q('#finalConfirm').value !== 'CONFIRM') return; // as live (9 Dec 2026): the hidden .swal2-input is not the box
  q('[name=approved]').value = '1'; q('[name=approvalreason]').value = q('#approvalReason').value; F.submit();
};
</script></body></html>''' % {'adm': adm, 'today': TODAY, 't': opts_t, 'c': opts_c}

src = open(os.path.join(HERE, '..', '..', 'ls-forms.user.js')).read()
fn = src[src.index('  async function approveFlow('):src.index('  // The small grey line under a message')]
helpers = '''
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var strip = function (s) { return String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ').trim(); };
var vis = function (w, el) { return el && w.getComputedStyle(el).display !== 'none' && w.getComputedStyle(el).visibility !== 'hidden' && (el.offsetWidth || el.offsetHeight || el.getClientRects().length); };
var leftPage = function (w, editPath) { try { var p = String(w.location.pathname || '').replace(/\\/+$/, ''); return !!p && p !== editPath; } catch (e) { return false; } };
'''
posts = []
def handle(route, req):
    p = req.url.split('chtc.lightningstep.com')[1].split('?')[0]
    if p == '/admission/5021/edit': return route.fulfill(status=200, content_type='text/html', body=edit_html(5021))
    if p == '/admission/5021' and req.method == 'POST':
        posts.append(dict(urllib.parse.parse_qsl(req.post_data or ''))); return route.fulfill(status=200, content_type='text/html', body='<html><body>Success: Discharged!</body></html>')
    return route.fulfill(status=200, content_type='text/html', body='<html><head><meta name="csrf-token" content="t"></head><body>home</body></html>')
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--no-sandbox']); ctx = b.new_context(); ctx.route('https://chtc.lightningstep.com/**', handle)
    pg = ctx.new_page(); pg.goto('https://chtc.lightningstep.com/home')
    res = pg.evaluate('''async (code) => {
      eval(code);
      const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:-4000px;top:0;width:1440px;height:1000px;border:0';
      await new Promise(r => { f.onload = r; f.src = '/admission/5021/edit'; document.body.appendChild(f); });
      const w = f.contentWindow, d = w.document, $ = w.jQuery;
      d.querySelector('input[name=status][value=Discharged]').click();
      const S = (n, v) => $(d.querySelector('[name="' + n + '"]')).val(v).trigger('input').trigger('change');
      S('datedischarge', '2026-12-01'); S('timedischarge', '20:00'); S('dctype_id', '2'); S('dcstatuscode', '01'); S('dcreason', 'TEST');
      d.getElementById('isfollowup').checked = false;
      d.getElementById('btnsubmit').click();
      const logs = []; let r;
      try { r = await approveFlow(w, 'Discharge entered with LS Forms: TEST', m => logs.push(m), '/admission/5021/edit'); } catch (e) { r = 'threw: ' + e.message; }
      return {r, logs};
    }''', helpers + fn)
    got = posts and {k: posts[-1].get(k) for k in ('status', 'approved', 'datedischarge', 'dctype_id', 'dcstatuscode', 'isfollowup')}
    b.close()
want = {'status': 'Discharged', 'approved': '1', 'datedischarge': '2026-12-01', 'dctype_id': '2', 'dcstatuscode': '01', 'isfollowup': None}
print('RESULT:', json.dumps(res), got)
print('VERIFY:', 'PASS' if res.get('r') == 'left' and got == want else 'FAIL')
sys.exit(0 if res.get('r') == 'left' and got == want else 1)
