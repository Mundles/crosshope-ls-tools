# 2.6.0: LightningStep's own Individual Note page (practice copy shaped like the live page, seen 10 Dec 2026 on note
# 1796). Each box goes to LightningStep when she pauses; leaving with a box not taken warns first; what didn't save
# is kept and comes back (pick-up bar, sign-in expired, someone else's change). Made-up people only.
S = None
SCRIPTS = None
R = {}
N = 8101

def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)

def goto(pg, url):
    pg.goto(url); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(2500)

def steps(pg):
    dialogs = []
    pg.on('dialog', lambda d: dialogs.append(d.type))
    S['prog'][N] = {'cid': 1, 'data': '', 'assessment': '', 'plan': '', 'svc': '', 'signed': False}
    goto(pg, 'https://chtc.lightningstep.com/prognote/%d/edit' % N)
    # 1) typing, then a pause: saved (no click-out, no Save, no Service)
    pg.click('#data'); pg.keyboard.type('TEST data typed, then a pause.')
    pg.wait_for_timeout(4000)
    R['pause_saved'] = S['prog'][N]['data']
    R['status1'] = pg.inner_text('#lskw-status')
    # 2) part of a box saves, then LightningStep stops taking it (server error) and she leaves at once, cursor still in it
    pg.click('#assessment'); pg.keyboard.type('TEST assessment typed,'); pg.wait_for_timeout(3500)
    R['assess_part'] = S['prog'][N]['assessment']
    S['au_mode'] = '500'
    pg.keyboard.type(' then left the page.')
    pg.goto('https://chtc.lightningstep.com/home'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(3500)
    R['dialogs_after_leave'] = list(dialogs)
    R['assess_after_leave'] = S['prog'][N]['assessment']
    R['bar'] = pg.inner_text('#lskw-bar') if pg.query_selector('#lskw-bar') else ''
    # 3) pick up: the link opens the note; what she typed goes back in and saves
    S['au_mode'] = ''
    pg.click('#lskw-bar a'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(5000)
    R['assess_after_pickup'] = S['prog'][N]['assessment']
    R['box_after_pickup'] = pg.eval_on_selector('#assessment', 'e=>e.value')
    R['status3'] = pg.inner_text('#lskw-status')
    R['yellow_after_pickup'] = pg.inner_text('.lskw-box') if pg.query_selector('.lskw-box') else ''
    # 4) signed out: LightningStep answers "Unauthorized.", alerts and reloads the page; the copy survives
    S['au_mode'] = 'unauth'
    pg.click('#plan'); pg.keyboard.type('TEST plan typed when the sign-in had expired.')
    pg.wait_for_timeout(5000)
    R['plan_unauth'] = S['prog'][N]['plan']
    R['plan_box_after_reload'] = pg.eval_on_selector('#plan', 'e=>e.value')
    S['au_mode'] = ''
    # (2.6.1) the reload that follows a refusal doesn't send again by itself; she signs in again, then opens the note
    goto(pg, 'https://chtc.lightningstep.com/auth/login')
    goto(pg, 'https://chtc.lightningstep.com/prognote/%d/edit' % N); pg.wait_for_timeout(3000)
    R['plan_after_signin'] = S['prog'][N]['plan']
    # 5) the box changed meanwhile: yellow box, nothing written over; Put mine back
    S['au_mode'] = '500'
    pg.fill('#data', 'TEST mine, typed while LightningStep was failing.'); pg.wait_for_timeout(3500)
    S['prog'][N]['data'] = 'Changed by someone else.'  # while her box wasn't taken, someone else changed it
    pg.reload(); pg.wait_for_timeout(300); inject(pg)  # (the try on leaving fails too)
    S['au_mode'] = ''
    pg.wait_for_timeout(3500)
    R['yellow'] = pg.inner_text('.lskw-box') if pg.query_selector('.lskw-box') else ''
    R['data_before_choice'] = S['prog'][N]['data']
    if not R['yellow']:
        R['dbg_copies'] = pg.evaluate("JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('lskw|')).map(k=>[k, localStorage.getItem(k)]))")
        R['dbg_box'] = pg.eval_on_selector('#data', 'e=>e.value'); R['dbg_status'] = pg.inner_text('#lskw-status') if pg.query_selector('#lskw-status') else ''
        print('RESULTS:', R); return
    pg.click('.lskw-box [data-kw-put="0"]'); pg.wait_for_timeout(3500)
    R['data_after_mine'] = S['prog'][N]['data']
    R['copies_left'] = pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lskw|'))")
    R['service_hint'] = 'pick the Service' in pg.inner_text('#lskw-status')
    R['status_count'] = pg.evaluate("document.querySelectorAll('#lskw-status').length")
    print('RESULTS:', R)

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if R.get('pause_saved') != 'TEST data typed, then a pause.': bad.append('pause did not save: %r' % R.get('pause_saved'))
    if 'Saved to LightningStep' not in R.get('status1', ''): bad.append('status1 %r' % R.get('status1'))
    if 'beforeunload' not in R.get('dialogs_after_leave', []): bad.append('no leave warning %r' % R.get('dialogs_after_leave'))
    if R.get('assess_part') != 'TEST assessment typed,': bad.append('first part not saved %r' % R.get('assess_part'))
    if R.get('assess_after_leave') != 'TEST assessment typed,': bad.append('assessment changed during the failure? %r' % R.get('assess_after_leave'))
    if R.get('yellow_after_pickup'): bad.append('yellow box after a partial save: %r' % R.get('yellow_after_pickup'))
    if 'Individual note' not in R.get('bar', '') or 'Demo W.' not in R.get('bar', ''): bad.append('pick-up bar %r' % R.get('bar'))
    if R.get('assess_after_pickup') != 'TEST assessment typed, then left the page.': bad.append('pick-up did not save: %r' % R.get('assess_after_pickup'))
    if R.get('plan_unauth'): bad.append('plan saved while signed out?')
    if R.get('plan_after_signin') != 'TEST plan typed when the sign-in had expired.': bad.append('plan not back after sign-in: %r' % R.get('plan_after_signin'))
    if 'changed since' not in R.get('yellow', ''): bad.append('no yellow box: %r' % R.get('yellow'))
    if R.get('data_before_choice') != 'Changed by someone else.': bad.append('written over before her choice')
    if R.get('data_after_mine') != 'TEST mine, typed while LightningStep was failing.': bad.append('Put mine back failed: %r' % R.get('data_after_mine'))
    if R.get('copies_left'): bad.append('copies left %s' % R.get('copies_left'))
    if not R.get('service_hint'): bad.append('no Service hint')
    if R.get('status_count') != 1: bad.append('status shown %s times' % R.get('status_count'))
    return bad
