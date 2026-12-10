# 2.6.1: scripts run on every page load here (like Tampermonkey). LightningStep's "Unauthorized." answer makes it alert
# and reload; the reload must not send the text again by itself (that repeated the alert and reload, seen live 10 Dec).
# Also: the Pick up bar drops a copy LightningStep already has (a save that landed after the tab closed).
S = None
SCRIPTS = None
R = {}
N = 8101

def steps(pg):
    dialogs = []
    pg.on('dialog', lambda d: dialogs.append(d.type))
    for sc in SCRIPTS:
        pg.context.add_init_script(script="document.addEventListener('DOMContentLoaded', function () { setTimeout(function () {\n" + sc + "\n}, 30); });")
    S['prog'][N] = {'cid': 1, 'data': '', 'assessment': '', 'plan': '', 'svc': '', 'signed': False}
    pg.goto('https://chtc.lightningstep.com/prognote/%d/edit' % N); pg.wait_for_timeout(3000)
    S['au_mode'] = 'unauth'
    pg.click('#plan'); pg.keyboard.type('TEST plan typed while LightningStep refuses.')
    pg.wait_for_timeout(12000)
    R['alerts'] = dialogs.count('alert')
    R['saves_tried'] = len([c for c in S.get('au_calls', []) if c[2] == 'unauth'])
    R['yellow'] = pg.inner_text('.lskw-box') if pg.query_selector('.lskw-box') else ''
    R['plan_refused'] = S['prog'][N]['plan']
    S['au_mode'] = ''
    if pg.query_selector('.lskw-box [data-kw-put="0"]'):
        pg.click('.lskw-box [data-kw-put="0"]'); pg.wait_for_timeout(3500)
    R['plan_after'] = S['prog'][N]['plan']
    # a copy whose text LightningStep already has: no bar, copy dropped
    S['prog'][N]['data'] = 'TEST already saved.'
    pg.evaluate("""() => { const k = Object.keys(localStorage).find(k => k.startsWith('lskw|')) || ('lskw|218|/prognote/%d/edit');
      localStorage.setItem('lskw|218|/prognote/%d/edit', JSON.stringify({ v: 1, path: '/prognote/%d/edit', kind: 'au', label: 'Individual note', who: 'Demo W.', date: '', t: Date.now(), f: { data: { v: 'TEST already saved.', b: '' } } })); }""" % (N, N, N))
    pg.goto('https://chtc.lightningstep.com/home'); pg.wait_for_timeout(4000)
    R['bar'] = pg.inner_text('#lskw-bar') if pg.query_selector('#lskw-bar') else ''
    R['copies_left'] = pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lskw|'))")
    print('RESULTS:', R, dialogs)

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if R.get('alerts') != 1: bad.append('alerts %s (want 1)' % R.get('alerts'))
    if R.get('saves_tried', 0) > 1: bad.append('sent again after the refusal: %s tries' % R.get('saves_tried'))
    if 'refused' not in R.get('yellow', ''): bad.append('no refused box %r' % R.get('yellow'))
    if R.get('plan_refused'): bad.append('saved while refused?')
    if R.get('plan_after') != 'TEST plan typed while LightningStep refuses.': bad.append('not saved after Put mine back %r' % R.get('plan_after'))
    if R.get('bar'): bad.append('bar listed a saved copy %r' % R.get('bar'))
    if R.get('copies_left'): bad.append('copy left %s' % R.get('copies_left'))
    return bad
