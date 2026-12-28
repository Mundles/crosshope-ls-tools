"""Runs the real LS Forms / C.A. Tools userscripts against a fake LightningStep (made-up patients, no real data),
so the C.A. and Review & sign panels can be clicked through end to end and photographed for the cheat sheet.
Every LightningStep call the script makes is answered here from an in-memory state."""
import json, re, sys, urllib.parse, html as _html
from playwright.sync_api import sync_playwright

import os
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SCRIPTS = [open(os.path.join(REPO, x) if not os.path.isabs(x) else x).read() for x in os.environ.get('SCRIPTS', 'ls-forms.user.js').split(',')]
OUT = os.environ.get('SHOTS', '/tmp/lsmock-shots')
os.makedirs(OUT, exist_ok=True)
# The practice day is today in Central time, like the panel's own today (it was a fixed 12/8, which broke on 12/9).
from datetime import datetime as _dt
from zoneinfo import ZoneInfo as _Z
from datetime import date as _date, timedelta as _tdd
def _holidays(y):  # the clinic's closed days, the same list as the scripts (2.10.0) and Tamara's Morning check
    def nth(mo, dow, n):
        if n > 0:
            f = _date(y, mo, 1); return f + _tdd(days=(dow - f.weekday()) % 7 + 7 * (n - 1))
        l = (_date(y, mo + 1, 1) if mo < 12 else _date(y + 1, 1, 1)) - _tdd(days=1); return l - _tdd(days=(l.weekday() - dow) % 7)
    def kept(d): return d - _tdd(days=1) if d.weekday() == 5 else d + _tdd(days=1) if d.weekday() == 6 else d
    L = {kept(_date(y, 1, 1)), nth(5, 0, -1), kept(_date(y, 7, 4)), nth(9, 0, 1)}
    L |= {nth(11, 3, 4)}  # Thanksgiving; the day after is open (11/27/2026 had groups)
    if _date(y, 12, 25).weekday() == 5: L.add(_date(y, 12, 23))
    elif _date(y, 12, 24).weekday() < 5: L.add(_date(y, 12, 24))
    L.add(kept(_date(y, 12, 25)))
    return {d.isoformat() for d in L}
def _closed(iso):
    d = _date.fromisoformat(iso); return d.weekday() >= 5 or iso in _holidays(d.year) | _holidays(d.year + 1)
def _last_open(iso):
    d = _date.fromisoformat(iso)
    while True:
        d -= _tdd(days=1)
        if not _closed(d.isoformat()): return d.isoformat()
# 2.10.0: the scripts now refuse Make on a closed day, so a practice run on a weekend or holiday pins the browser's
# clock to the last open day (TODAY= pins it to any day). The clock runs on from there, timers included.
TODAY = os.environ.get('TODAY') or _dt.now(_Z('America/Chicago')).strftime('%Y-%m-%d')
PIN = bool(os.environ.get('TODAY'))
if not PIN and _closed(TODAY): TODAY = _last_open(TODAY); PIN = True
import time as _time
_PIN_T0 = [None]  # when the browser's clock was pinned (time.time()), so the practice copy's "now" follows it
def now_ct():
    if PIN and _PIN_T0[0] is not None:
        return _dt.fromisoformat(TODAY + 'T10:00:00').replace(tzinfo=_Z('America/Chicago')) + _tdd(seconds=_time.time() - _PIN_T0[0])
    return _dt.now(_Z('America/Chicago'))
PREV = _last_open(TODAY)  # the last open day before the practice day (the scripts' "is the last day finished?" check)
SID_PREV = 9002
SID = 9001
PROG = os.environ.get('PROG', 'IOP')  # real PHP notes store service_id 0 (seen 8 Dec 2026 on 6263, 6267, 6294, 6295)
PNAME = 'PHP.' if PROG == 'PHP' else 'IOP. 1'
PSVC = '219' if PROG == 'PHP' else '20'
NOTE_SVC = '0' if PROG == 'PHP' else '20'
P = [  # made-up test people only
    {'cid': 1, 'inq': 101, 'census': 501, 'name': 'Wizardtest, Demo'},
    {'cid': 2, 'inq': 102, 'census': 502, 'name': 'Apitest, Tess'},
    {'cid': 3, 'inq': 103, 'census': 503, 'name': 'Sample, Bea'},
    {'cid': 4, 'inq': 104, 'census': 504, 'name': 'Practice, Cal'},
]
if os.environ.get('MANY'):  # a full PHP day: 19 made-up people (2.5.7 tests: the panel gets long)
    _FN = ['Abe', 'Bo', 'Cy', 'Di', 'Ed', 'Flo', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kit', 'Lu', 'Mo', 'Ned', 'Oz']
    P += [{'cid': c, 'inq': 100 + c, 'census': 500 + c, 'name': 'Mockperson, ' + _FN[c - 5]} for c in range(5, 20)]
S = {'marks': {p['cid']: 0 for p in P}, 'notes': {}, 'next_note': 7001, 'sess': {'topic': 'IOP', 'ognote': ''},
     'calls': [], 'objs': {}, 'sdate': TODAY,
     # 2.10.0: the last open day. By default it is finished (a group, everyone Here, every note written), so older flows
     # see no warning. A flow sets prev = {'sess': False} (no group), marks for some people 0, or written False.
     'prev': {'sess': True, 'marks': None, 'written': True}, 'move_mode': ''}
OBJ = {1: [(301, 'Client will use two coping skills when the urge to use comes up.'), (302, 'Client will attend one support meeting each week.')],
       2: [(311, 'Client will name three relapse triggers.')], 3: [], 4: [(321, 'Client will practice one grounding skill daily.')]}
for _p in P: OBJ.setdefault(_p['cid'], [])
# 2.11.0: BOTH=1 runs a PHP group and an IOP group on the same day (Take attendance). Demo and Tess are IOP (group 9001),
# Bea and Cal are PHP (group 9011). S['nosess_p'] lists programs with no group yet; Start makes them (create/2, create/37).
BOTH = bool(os.environ.get('BOTH'))
SID_PHP = 9011
def prog_of(cid): return ('IOP' if cid in (1, 2) or cid % 2 == 1 and cid > 4 else 'PHP') if BOTH else PROG
def sid_of(p): return SID_PHP if BOTH and p == 'PHP' else SID
def prog_sid(sid): return 'PHP' if BOTH and sid == SID_PHP else ('IOP' if BOTH else PROG)
# 2.6.0: individual notes (LightningStep's own page, which saves each box by itself on change) and test switches.
S.update({'prog': {}, 'next_prog': 8101, 'au_mode': '', 'gn_fail': False})

def _first_last(cid):
    p = [x for x in P if x['cid'] == cid][0]
    last, first = [x.strip() for x in p['name'].split(',')]
    return first, last

def prognote_html(pid):
    # Shaped like the live page (seen 10 Dec 2026 on note 1796): form #frmprognote, #tablename/#doc_id/#listtype,
    # Data/Assessment/Plan textareas with class "au" that LightningStep saves on change (POST /ice/autoupdateform,
    # urlencoded like jQuery), Save greyed until a Service is picked, and the "Unauthorized." answer -> alert + reload.
    n = S['prog'][pid]; first, last = _first_last(n['cid'])
    lock = ' disabled' if n['signed'] else ''
    svc = ''.join('<option value="%s"%s>%s</option>' % (v, ' selected' if n['svc'] == v else '', t) for v, t in [('', '-- Please select --'), ('39', '90832 Psychotherapy 30 min')])
    ta = lambda nm: '<div><label>%s:</label><textarea class="form-control locker au" name="%s" id="%s" rows="3"%s>%s</textarea></div>' % (nm.title(), nm, nm, lock, _html.escape(n[nm]))
    js = ('<script>(function(){document.body.addEventListener("change",function(e){var t=e.target;if(!t.matches||!t.matches(".au"))return;'
          'var x=new XMLHttpRequest();x.open("POST","/ice/autoupdateform");x.setRequestHeader("Content-Type","application/x-www-form-urlencoded; charset=UTF-8");'
          'x.onload=function(){if(x.responseText==="Unauthorized."){alert("You have been timed out due to inactivity and must login again.");location.reload();}};'
          'x.send("tablename=prognotes&listtype=listnote&doc_id=PID&updatelist=false&fieldname="+encodeURIComponent(t.name)+"&fieldval="+encodeURIComponent(t.value).replace(/%20/g,"+")+"&_token=mocktoken");});'
          'document.getElementById("service_id").addEventListener("change",function(){var on=!!this.value;document.getElementById("btnmainfrmsubmit").disabled=!on;document.getElementById("svcmsg").textContent=on?"":"You must select a service in order to save";});})();</script>').replace('PID', str(pid))
    inner = ('<h3>Individual Session Progress Note for %s %s</h3>'
             '<form id="frmprognote" method="post" action="https://chtc.lightningstep.com/prognote/%d">'
             '<input type="hidden" name="_token" value="mocktoken"><input type="hidden" id="tablename" name="tablename" value="prognotes">'
             '<input type="hidden" id="doc_id" name="doc_id" value="%d"><input type="hidden" id="listtype" value="note"><input type="hidden" name="client_id" value="%d">'
             '<input type="date" name="chosen_date" value="%s"><select name="service_id" id="service_id">%s</select>%s%s%s'
             '<div id="svcmsg" style="color:#b91c1c">%s</div><button type="submit" id="btnmainfrmsubmit"%s>Save</button></form>') % (
             first, last, pid, pid, n['cid'], TODAY, svc, ta('data'), ta('assessment'), ta('plan'),
             '' if n['svc'] else 'You must select a service in order to save', '' if n['svc'] else ' disabled')
    return page_html('Progress Note', inner + js)

def body_params(req):
    ct = req.headers.get('content-type', '')
    raw = req.post_data_buffer or b''
    if 'multipart/form-data' in ct:
        b = ct.split('boundary=')[1]
        out = {}
        for part in raw.split(('--' + b).encode()):
            m = re.match(rb'\r\nContent-Disposition: form-data; name="([^"]+)"(?:; filename="[^"]*")?\r\n(?:Content-Type: [^\r]*\r\n)?\r\n(.*)\r\n$', part, re.S)
            if m: out.setdefault(m.group(1).decode(), []).append(m.group(2).decode('utf-8', 'replace'))
        return {k: v[-1] for k, v in out.items()}, out
    q = urllib.parse.parse_qs(raw.decode('utf-8', 'replace'), keep_blank_values=True)
    return {k: v[-1] for k, v in q.items()}, q

def page_html(title, inner=''):
    return ('<!doctype html><html><head><meta name="csrf-token" content="mocktoken"><title>%s</title>'
            '<style>body{margin:0;font:14px system-ui,Segoe UI,sans-serif;background:#eef1f5}'
            '#ls-main-header{background:#1b1e28;color:#fff;min-height:52px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;padding:0 10px}'
            '.hl{display:flex;align-items:center;gap:16px;font-weight:600;font-size:18px}.hl input{height:36px;width:200px;border:0;border-radius:6px;background:rgba(255,255,255,.1);color:#fff;padding:0 12px;font-size:14px}'
            '.hr{display:flex;gap:18px;align-items:center;font-size:14px;opacity:.85}'
            '.side{position:fixed;top:52px;left:0;bottom:0;width:190px;background:#fff;border-right:1px solid #dde}'
            '.side div{padding:12px 16px;color:#334;border-bottom:1px solid #f0f0f4}'
            '.main{margin-left:190px;padding:24px}.card{background:#fff;border-radius:8px;padding:18px;box-shadow:0 1px 3px rgba(0,0,0,.08);height:520px}'
            '</style></head><body><div id="ls-main-header" class="justify-content-between hidden-print">'
            '<div class="hl">Lightning Step<input id="input_global_search" placeholder="Search"></div><div id="header-middle"></div>'
            '<div class="hr"><span>CrossHope (practice copy)</span><span>&#128276;</span><span>Your Name &#9662;</span></div></div>'
            '<div class="side"><div>Home</div><div>Census</div><div>Group Notes</div><div>Calendar</div><div>Billing</div></div>'
            '<div class="main"><div class="card">%s</div></div></body></html>') % (title, inner)

def note_for(cid):
    for nid, n in S['notes'].items():
        if n['cid'] == cid and not n.get('eie'): return nid
    return 0

def session_html(sid=SID):
    rows = ''
    for p in P:
        if BOTH and prog_of(p['cid']) != prog_sid(sid): continue
        nid = note_for(p['cid'])
        rows += ('<tr id="mainrow%d"><td><script>var at = "%d"; var cid = "%d";</script>'
                 '<a href="/client/index/%d?section=notes">%s</a> <span data-client_id="%d" data-inquiry_id="%d"></span>'
                 '%s</td></tr>') % (p['cid'], S['marks'][p['cid']], p['cid'], p['cid'], p['name'], p['cid'], p['inq'],
                                    ('<input type="hidden" id="note_id%d" name="note_id" value="%d">' % (p['cid'], nid)) if nid else '')
    return ('<html><head><meta name="csrf-token" content="mocktoken"></head><body><form id="groupsession_form">'
            '<input type="hidden" name="groupsession_id" value="%d">'  # as on the live page (seen 9 Dec on 1663)
            '<input name="topic" value="%s"><textarea name="ognote">%s</textarea><input name="datedoc" value="%s"></form>'
            '<table id="tblenroll">%s</table></body></html>') % (sid, S['sess']['topic'], S['sess']['ognote'], S['sdate'], rows)

def groupnote_html(nid):
    n = S['notes'][nid]
    opts = ''.join('<option%s>%s</option>' % (' selected' if n['part'] == o else '', o) for o in ['', 'Active/Engaged', 'Inactive/Disengaged', 'Inattentive', 'N/A', 'Passive'])
    objrows = ''.join('<tr id="rowtxo%d"><td><button class="btnaddobj" value="%d"></button></td><td><strong>%s</strong></td></tr>' % (o, o, t)
                      for o, t in OBJ[n['cid']] if o not in n['objs'])
    done = ''.join('<button class="btnremoveobj" value="%d"></button>' % o for o in n['objs'])
    sign = '' if n['signed'] else '<input type="checkbox" name="dss" value="1" id="dss">'
    return ('<html><head><meta name="csrf-token" content="mocktoken"></head><body>'
            '<div class="font-bold text-danger" style="display:none">This document has been marked as error.</div>'
            '<form id="frmgroup" method="post" action="https://chtc.lightningstep.com/groupnote/%d">'
            '<input type="hidden" name="_token" value="mocktoken"><input type="hidden" name="_method" value="PUT">'
            '<input type="hidden" name="client_id" value="%d"><input type="hidden" name="groupsession_id" value="%d"><input type="hidden" name="service_id" value="%s">'
            '<input type="hidden" name="origin" value="https://chtc.lightningstep.com/zendesk/jwt">'
            '<input type="date" name="datedoc" value="%s"><input type="time" name="timestart" value="10:30:00"><input type="time" name="timestop" value="13:30:00">'
            '<input name="duration" value="180"><select name="participation">%s</select><input name="topic" value="%s">'
            '<textarea name="ognote">%s</textarea><table id="tblobjectives">%s</table>%s<textarea name="data">%s</textarea>%s'
            '<input type="checkbox" id="iseie"></form></body></html>') % (nid, n['cid'], n.get('sid', SID), n.get('svc', NOTE_SVC), TODAY, opts, n['topic'], S['sess']['ognote'], objrows, done, n['data'], sign)

def day_marks(day):  # 2.10.0: the census marks for a day
    if day == S['sdate']: return S['marks']
    if day == PREV and S['prev'].get('sess'):
        pm = S['prev'].get('marks'); return {p['cid']: (pm.get(p['cid'], 1) if pm else 1) for p in P}
    return {p['cid']: 0 for p in P}

def prev_notes():  # note ids of the last open day's group (one per Here person)
    if not S['prev'].get('sess'): return {}
    mk = day_marks(PREV); return {7900 + p['cid']: p['cid'] for p in P if mk[p['cid']] == 1}

def prev_session_html(sid=SID_PREV):
    mk = day_marks(PREV); ids = {c: n for n, c in prev_notes().items()}; rows = ''
    for p in P:
        if BOTH and prog_of(p['cid']) != ('PHP' if sid == SID_PREV + 10 else 'IOP'): continue
        nid = ids.get(p['cid'], 0)
        rows += ('<tr id="mainrow%d"><td><script>var at = "%d"; var cid = "%d";</script>'
                 '<a href="/client/index/%d?section=notes">%s</a> <span data-client_id="%d" data-inquiry_id="%d"></span>%s</td></tr>') % (
                 p['cid'], mk[p['cid']], p['cid'], p['cid'], p['name'], p['cid'], p['inq'],
                 ('<input type="hidden" id="note_id%d" name="note_id" value="%d">' % (p['cid'], nid)) if nid else '')
    return ('<html><head><meta name="csrf-token" content="mocktoken"></head><body><form id="groupsession_form">'
            '<input type="hidden" name="groupsession_id" value="%d"><input name="topic" value="IOP"><textarea name="ognote"></textarea>'
            '<input name="datedoc" value="%s"></form><table id="tblenroll">%s</table></body></html>') % (sid, PREV, rows)

def prev_note_html(nid):
    cid = prev_notes()[nid]; data = 'Written for the day.' if S['prev'].get('written', True) else ''
    return ('<html><head><meta name="csrf-token" content="mocktoken"></head><body><form id="frmgroup" method="post" action="https://chtc.lightningstep.com/groupnote/%d">'
            '<input type="hidden" name="client_id" value="%d"><input type="hidden" name="groupsession_id" value="%d"><input type="hidden" name="service_id" value="%s">'
            '<select name="participation"><option selected>Active/Engaged</option></select><input name="topic" value="IOP"><textarea name="ognote"></textarea>'
            '<table id="tblobjectives"></table><textarea name="data">%s</textarea><input type="checkbox" name="dss" value="1" id="dss"><input type="checkbox" id="iseie"></form></body></html>') % (nid, cid, SID_PREV, NOTE_SVC, data)

def handle(route, req):
    u = urllib.parse.urlparse(req.url); path = u.path
    prm, _ = body_params(req) if req.method == 'POST' else ({}, {})
    S['calls'].append((req.method, path, {k: v for k, v in prm.items() if k != '_token'}))
    J = lambda o: route.fulfill(status=200, content_type='application/json', body=json.dumps(o))
    H = lambda h: route.fulfill(status=200, content_type='text/html', body=h)
    if path in ('/home', '/'): return H(page_html('Home'))
    if path == '/home/getunsigned': return J({'view': '<script>const userId = "%s";</script>' % S.get('uid', '218')})  # 2.5.12: S['uid'] = another login
    if path == '/dsschecks/getunsigned/218':
        rows = [{'modelname': 'groupnote', 'title': 'Group Note', 'doc_id': nid, 'agedays': n.get('age', 0)} for nid, n in S['notes'].items() if not n['signed'] and not n.get('eie')]
        rows.append({'modelname': 'formdata', 'title': 'Biopsychosocial Assessment AR', 'doc_id': 1, 'agedays': 1})
        for pid, n in S['prog'].items():
            if not n['signed']:
                f, l = _first_last(n['cid'])
                rows.append({'modelname': 'prognote', 'title': 'Individual Note', 'doc_id': pid, 'agedays': 0, 'datedoc': TODAY[5:7] + '/' + TODAY[8:10] + '/' + TODAY[:4], 'fname': f, 'lname': l})
        return J({'data': rows})
    if path in ('/attendance/enrolleddatatable', '/attendance/attendeddatatable'):
        mk = dict(day_marks(prm.get('datechosen', TODAY)))
        for c in S.get('not_on_census', ()): mk[c] = -1  # 2.10.0: on the group's list but not on the census that day
        pn = lambda c: ('PHP.' if prog_of(c) == 'PHP' else 'IOP. 1') if BOTH else PNAME
        ps = lambda c: ('219' if prog_of(c) == 'PHP' else '20') if BOTH else PSVC
        if path == '/attendance/enrolleddatatable':
            return J({'data': [{'census_id': p['census'], 'name': p['name'], 'programname': pn(p['cid']), 'program': "<select><option value='%s' selected>%s</option></select>" % (ps(p['cid']), prog_of(p['cid']))}
                               for p in P if mk[p['cid']] not in (1, -1)] +
                              # 2.11.0 review: S['both_cids'] = people also on the other program's census that day (moving)
                              [{'census_id': p['census'] + 50, 'name': p['name'], 'programname': 'IOP. 1' if prog_of(p['cid']) == 'PHP' else 'PHP.', 'program': "<select><option value='%s' selected>%s</option></select>" % ('20' if prog_of(p['cid']) == 'PHP' else '219', 'IOP' if prog_of(p['cid']) == 'PHP' else 'PHP')} for p in P if p['cid'] in S.get('both_cids', ())]})
        return J({'data': [{'name': p['name'], 'programname': pn(p['cid']), 'totalhours': '3.00', 'unenrollbutton': "<button value='%d'>-</button>" % p['census']}
                           for p in P if mk[p['cid']] == 1]})
    if path == '/groupsession/listsupervisor':
        ds = prm.get('datestart', TODAY); de = prm.get('dateend', TODAY)
        made = S.get('created') and S.get('create_mode') != 'phantom'  # 2.5.12: 'phantom' = LightningStep names a group that never shows
        sd = S['sdate']  # 2.10.0: the group's date (its page's date box can move it)
        ok = ds <= sd <= de and not (S.get('nosess') and not made)  # 2.5.11: a day with no group yet
        one = lambda i, d=sd: {'id': i, 'location_id': 21, 'groupname': PROG + ' (Cross Hope by Restaura)', 'datedoc': d + ' 00:00:00',
                         'timestart': '10:30:00', 'timestop': '13:30:00', 'providername': 'Connie Taute'}
        two = S.get('create_mode') == 'two' and S.get('created')  # 2.5.12: someone else made one at the same moment
        out = ([one(SID)] + ([one(SID + 1)] if two else [])) if ok else []
        if BOTH:  # 2.11.0: one group per program, each made by Start when it isn't there yet
            def onep(pg):
                o = one(sid_of(pg)); o['groupname'] = pg + ' (Cross Hope by Restaura)'; return o
            cp = S.get('created_p', {})
            out = [onep(pg) for pg in ('IOP', 'PHP') if ds <= sd <= de and (pg not in S.get('nosess_p', ()) or cp.get(pg))]
            out += [onep(pg) for pg in S.get('extra_p', ())]  # a second group for that program (locked)
            if ds <= PREV <= de and S['prev'].get('sess') and sd != PREV:
                for pg, i in (('IOP', SID_PREV), ('PHP', SID_PREV + 10)):
                    o = one(i, PREV); o['groupname'] = pg + ' (Cross Hope by Restaura)'; out.append(o)
        if not BOTH and ds <= PREV <= de and S['prev'].get('sess') and sd != PREV: out.append(one(SID_PREV, PREV))  # 2.10.0: the last open day's own group
        return J({'groupsessions': out})
    if path == '/groupsession/%d/edit' % SID: return H(session_html())
    if BOTH and path == '/groupsession/%d/edit' % SID_PHP: return H(session_html(SID_PHP))
    if path == '/groupsession/%d/edit' % SID_PREV: return H(prev_session_html())
    if BOTH and path == '/groupsession/%d/edit' % (SID_PREV + 10): return H(prev_session_html(SID_PREV + 10))
    if re.match(r'^/groupsession/create/\d+$', path):  # 2.5.11: LightningStep makes today's group and answers with its page
        mode = S.get('create_mode', '')
        if mode == 'abort': return route.abort()  # 2.5.12: no answer at all
        if mode == 'login':  # 2.5.12: signed out: LightningStep answers with its sign-in page, nothing is made
            return H('<html><body><form action="/auth/login" method="post"><input name="email"><input type="password" name="password"></form></body></html>')
        S['created'] = S.get('created', 0) + 1
        if BOTH:
            pg = 'PHP' if path.endswith('/37') else 'IOP'
            S.setdefault('created_p', {})[pg] = S.get('created_p', {}).get(pg, 0) + 1
            return H(session_html(sid_of(pg)))
        if mode == '500': return route.fulfill(status=500, content_type='text/html', body='<html>Server error</html>')
        # (Live LightningStep redirects to /groupsession/<id>/edit; a redirect from a Playwright route makes fetch fail,
        # so the practice copy answers with the group's page, which carries its groupsession_id. flow_rev4_make wraps
        # fetch in the page to test the live redirect answer too.)
        return H(session_html())
    if path == '/groupsession/markattendii':
        cid = int(prm['client_id']); t = int(prm['attendancetype_id'])
        S.setdefault('mark_calls', []).append((cid, t))
        S['marks'][cid] = t
        if not note_for(cid):
            nid = S['next_note']; S['next_note'] += 1
            S['notes'][nid] = {'cid': cid, 'data': '', 'part': '', 'topic': 'IOP', 'signed': False, 'objs': set()}
            if BOTH: S['notes'][nid].update({'sid': int(prm.get('groupsession_id') or SID), 'svc': '0' if prog_of(cid) == 'PHP' else '20'})
        if cid in S.get('mark_504', ()):  # 2.11.0 second review: the mark takes, but LightningStep's answer times out
            return route.fulfill(status=504, content_type='text/html', body='<html>Gateway Timeout</html>')
        return J({'groupnote': {'client_id': cid}})
    if path == '/groupsession/enrollclient': return J({})
    m = re.match(r'^/activity/datatable/(groupnotes|groupsessions)/(\d+)$', path)
    if m and S.get('recent'):
        from datetime import timedelta as _td
        return J({'data': [{'id': 1, 'description': 'Data updated', 'created_at': (now_ct() - _td(minutes=2)).strftime('%Y-%m-%d %H:%M'), 'name': 'Connie Taute', 'sfname': 'Connie', 'slname': 'Taute'}]})
    if m: return J({'data': [{'id': 1, 'description': 'Data updated', 'created_at': TODAY + ' 09:42', 'name': S.get('other_name', 'Connie Taute'), 'sfname': 'Connie', 'slname': 'Taute'}]})
    if path == '/groupsession/autoupdategrpsession':
        if prm.get('fieldname') == 'datedoc':  # 2.10.0: the group page's date box (live answer, recorded 24 Dec 2026)
            S.setdefault('moves', []).append((int(prm.get('doc_id') or 0), prm.get('fieldval')))
            if S.get('move_mode') == 'fail':
                return J({'responseText': 'Failed', 'message': 'You cannot create a Group Session with a future date!', 'groupsession': {'datedoc': S['sdate']}})
            if int(prm.get('doc_id') or 0) == SID: S['sdate'] = prm['fieldval']
            return J({'responseText': 'Success', 'fieldname': 'datedoc', 'groupnotes': [], 'duration': 180})
        S['sess'][prm['fieldname']] = prm['fieldval']; return J({'ok': 1})
    m = re.match(r'^/groupnote/(\d+)/edit$', path)
    if m and int(m.group(1)) in prev_notes(): return H(prev_note_html(int(m.group(1))))
    if m: return H(groupnote_html(int(m.group(1))))
    m = re.match(r'^/groupnote/(\d+)$', path)
    if m and req.method == 'POST' and S.get('gn_fail'): return route.fulfill(status=500, content_type='text/html', body='<html>Server error</html>')
    if m and req.method == 'POST':
        S.setdefault('gn_posts', []).append({k: v for k, v in prm.items() if k != '_token'})
        n = S['notes'][int(m.group(1))]
        n.setdefault('posted_svc', []).append(prm.get('service_id'))  # the real form sends service_id as a hidden field
        if not n['signed']:
            n['data'] = prm.get('data', n['data']); n['part'] = prm.get('participation', n['part']); n['topic'] = prm.get('topic', n['topic'])
            if prm.get('dss') == '1': n['signed'] = True
        return H(page_html('Saved'))
    m = re.match(r'^/txplan/removeaddressed/(\d+)$', path)
    if m:
        for n in S['notes'].values(): n['objs'].discard(int(m.group(1)))
        return J({'ok': 1})
    if path == '/txplan/addaddressed':
        n = S['notes'][int(prm['note_id'])]; n['objs'].add(int(prm['objective_id'])); return J({'id': 1})
    if path == '/home/census':
        return J({'data': [{'client_id': p['cid'], 'inquiry_id': p['inq'], 'lnamefname': p['name'], 'location': 'Cross Hope'} for p in P]})
    if path == '/admission/getadmissionsdatatable': return J({'data': [{'dateadmission': '2026-11-01', 'status': 'Admitted'}]})
    m = re.match(r'^/prognote/(\d+)/edit$', path)
    if m and int(m.group(1)) in S['prog']: return H(prognote_html(int(m.group(1))))
    if path == '/ice/autoupdateform' and req.method == 'POST':
        S.setdefault('au_calls', []).append((prm.get('fieldname'), prm.get('fieldval'), S.get('au_mode', '')))
        mode = S.get('au_mode', '')
        if mode == 'unauth': return route.fulfill(status=200, content_type='text/html', body='Unauthorized.')
        if mode == '500': return route.fulfill(status=500, content_type='text/html', body='error')
        n = S['prog'].get(int(prm.get('doc_id') or 0))
        if n is not None and not n['signed'] and prm.get('fieldname') in ('data', 'assessment', 'plan'): n[prm['fieldname']] = prm.get('fieldval', '')
        # live answer (seen 10 Dec 2026): the saved field echoed back
        return route.fulfill(status=200, content_type='application/json', body=json.dumps({'doc_id': int(prm.get('doc_id') or 0), 'tablename': 'prognotes', 'fieldval': prm.get('fieldval', '')}))
    m = re.match(r'^/listnote/(\d+)/create/prognote/edit$', path)
    if m:  # LightningStep makes the draft and sends the browser to it
        pid = S['next_prog']; S['next_prog'] += 1
        S['prog'][pid] = {'cid': int(m.group(1)), 'data': '', 'assessment': '', 'plan': '', 'svc': '', 'signed': False}
        # (Live LightningStep redirects to /prognote/<id>/edit. A redirect answered from a Playwright route isn't routed
        # again in a new tab, so the practice copy answers with the note's page and moves the address there.)
        return H(prognote_html(pid).replace('<head>', '<head><script>history.replaceState(null, "", "/prognote/%d/edit");</script>' % pid, 1))
    m = re.match(r'^/client/index/(\d+)$', path)
    if m:
        frag = ('<a href="/listnote/%s/create/prognote/edit?episodeId=9%s">New note</a>' % (m.group(1), m.group(1)) +
                # the chart's New note menu items for the two Continued Stay forms (2.8.0; live 588 and 589 on 15 Dec 2026).
                # ASAM is listed first so a name match that only checks the start would pick the wrong form.
                '<span data-url="https://chtc.lightningstep.com/formdata/createfromclient/589/%s?clientId=%s">Continued Stay Review WebPass ASAM</span>' % (m.group(1), m.group(1)) +
                '<span data-url="https://chtc.lightningstep.com/formdata/createfromclient/588/%s?clientId=%s">Continued Stay Review WebPass</span>' % (m.group(1), m.group(1)))
        # Opened as a page (flow_rowfit), the chart gets the full page so the script's chart buttons show.
        return H(page_html('Chart', frag) if req.resource_type == 'document' else frag)
    if req.method == 'POST': return J({'data': []})
    return H(page_html('Page'))

def run(steps, nopin=False):
    with sync_playwright() as pw:
        _ch = os.environ.get('CHROME', '/usr/bin/google-chrome')
        b = pw.chromium.launch(**({'executable_path': _ch} if os.path.exists(_ch) else {}), args=['--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP chtc.lightningstep.com ~NOTFOUND'])
        ctx = b.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=2, timezone_id='America/Chicago')
        # 2.10.0: the browser's today is the practice day (10:00 AM Central), and time runs on from there. A flow with
        # NO_PIN = True keeps the real clock: Playwright's installed clock breaks Back (bfcache) flows (seen 24 Dec 2026).
        if PIN and not nopin:
            ctx.clock.install(time=TODAY + 'T10:00:00-06:00'); ctx.clock.resume(); _PIN_T0[0] = _time.time()
        ctx.route('https://chtc.lightningstep.com/**', handle)
        pg = ctx.new_page()
        pg.on('dialog', lambda d: d.accept())
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('https://chtc.lightningstep.com/home')
        for sc in SCRIPTS: pg.add_script_tag(content=sc)
        pg.wait_for_timeout(2000)
        steps(pg)
        b.close()
        return errs

if __name__ == '__main__':
    import importlib
    mod = importlib.import_module(sys.argv[1])
    mod.S = S; mod.SCRIPTS = SCRIPTS; mod.now_ct = now_ct
    errs = run(mod.steps, getattr(mod, 'NO_PIN', False))
    print('page errors:', errs)
    if hasattr(mod, 'verify'):
        bad = mod.verify(S, errs)
        print('VERIFY:', 'PASS' if not bad else 'FAIL ' + '; '.join(bad))
        if bad: sys.exit(1)
    print('state marks:', S['marks'])
    for nid, n in S['notes'].items(): print('note', nid, {k: (sorted(v) if isinstance(v, set) else v) for k, v in n.items()})
    print('session:', S['sess'])
    print('calls:', [(m, p) for m, p, _ in S['calls'] if not p.startswith('/attendance') and p not in ('/home',)][:60])
