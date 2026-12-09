# 2.5.12 review of 2.5.11: "Make today's group" is called made only when today's list shows the group LightningStep
# named, never twice, and says the right thing when LightningStep answers badly. Run with MANY=1 PROG=PHP. Made-up people.
S = None
R = {}
CASES = ['redirect', 'phantom', 'login', '500', 'abort', 'two']

WRAP = """(() => { const of = window.fetch; window.fetch = async function (u, o) {
  const r = await of(u, o);
  if (String(u).indexOf('/groupsession/create/') < 0) return r;
  await r.text();  // live LightningStep: a redirect to the new group's page; this body has no groupsession_id
  const r2 = new Response('<html><body>The group page</body></html>', { status: 200, headers: { 'content-type': 'text/html' } });
  Object.defineProperty(r2, 'url', { value: location.origin + '/groupsession/9001/edit' });
  Object.defineProperty(r2, 'redirected', { value: true });
  return r2; }; })()"""

def load(pg):
    pg.goto('https://chtc.lightningstep.com/home'); pg.wait_for_timeout(600)
    pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lsca-made')).forEach(k=>localStorage.removeItem(k)); sessionStorage.removeItem('lsca-panel')")
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(2000)

def box_text(pg, sel='#lsca'):
    return pg.inner_text(sel)[:700] if pg.query_selector(sel) else ''

def steps(pg):
    for mode in CASES:
        S['nosess'] = True; S['created'] = 0; S['create_mode'] = '' if mode == 'redirect' else mode
        load(pg)
        if mode == 'redirect': pg.evaluate(WRAP)
        pg.click('#lsca-btn'); pg.wait_for_timeout(800)
        pg.click('#lsca [data-prog="PHP"]'); pg.wait_for_timeout(1500)
        R[mode + '_before'] = 'No PHP group' in box_text(pg)
        pg.click('#lsca-make'); pg.wait_for_timeout(6000)
        R[mode + '_msg'] = box_text(pg)
        R[mode + '_created'] = S.get('created', 0)
        if mode == 'phantom':
            # A second click must not make a second group, in this box or in Group attendance.
            R['phantom_btn_again'] = bool(pg.query_selector('#lsca-make'))
            if R['phantom_btn_again']: pg.click('#lsca-make'); pg.wait_for_timeout(3000)
            R['phantom_msg2'] = box_text(pg)
            R['phantom_created2'] = S.get('created', 0)
            R['has_ga'] = bool(pg.query_selector('#lsga-btn'))
            if R['has_ga']:
                pg.click('#lsca-x'); pg.wait_for_timeout(1500)
                pg.click('#lsga-btn'); pg.wait_for_timeout(800)
                pg.click('#lsga [data-prog="PHP"]'); pg.wait_for_timeout(2000)
                if pg.query_selector('#lsga-make'): pg.click('#lsga-make'); pg.wait_for_timeout(3000)
                R['phantom_ga_msg'] = box_text(pg, '#lsga')
                R['phantom_created3'] = S.get('created', 0)
    S['create_mode'] = ''
    print('RESULTS:', {k: (v[:160] if isinstance(v, str) else v) for k, v in R.items()})

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    for m in CASES:
        if not R.get(m + '_before'): bad.append('%s: test setup, a group already existed' % m)
    if 'group is made' not in R.get('redirect_msg', '') or R.get('redirect_created') != 1:
        bad.append('live-style redirect answer not taken as made: %r (made %s)' % (R.get('redirect_msg', '')[:200], R.get('redirect_created')))
    m = R.get('phantom_msg', '')
    if 'is made' in m: bad.append('phantom: said made though the group never showed: %r' % m[:200])
    if "isn't showing" not in m or 'Tell Mendy' not in m: bad.append('phantom: no clear warning: %r' % m[:200])
    if R.get('phantom_created2') != 1: bad.append('phantom: a second click made another group (%s made)' % R.get('phantom_created2'))
    if R.get('phantom_btn_again') and "Don't make another" not in R.get('phantom_msg2', ''): bad.append('phantom: second click gave no reason: %r' % R.get('phantom_msg2', '')[:200])
    if R.get('has_ga'):
        if R.get('phantom_created3') != 1: bad.append('phantom: Group attendance made another group (%s made)' % R.get('phantom_created3'))
        if "Don't make another" not in R.get('phantom_ga_msg', ''): bad.append('phantom: Group attendance gave no reason: %r' % R.get('phantom_ga_msg', '')[:200])
    if 'signed out' not in R.get('login_msg', '') or R.get('login_created') != 0 or 'is made' in R.get('login_msg', ''):
        bad.append('signed out: wrong message %r' % R.get('login_msg', '')[:200])
    if 'answered 500' not in R.get('500_msg', '') or 'Check again' not in R.get('500_msg', '') or 'is made' in R.get('500_msg', ''):
        bad.append('500: wrong message %r' % R.get('500_msg', '')[:200])
    if "didn't answer" not in R.get('abort_msg', '') or 'is made' in R.get('abort_msg', ''):
        bad.append('no answer: wrong message %r' % R.get('abort_msg', '')[:200])
    if 'There are now 2 PHP groups' not in R.get('two_msg', '') or 'is made' in R.get('two_msg', ''):
        bad.append('two groups: wrong message %r' % R.get('two_msg', '')[:200])
    return bad
