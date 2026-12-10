# 2.6.0: step 3 lists the individual notes still open on this login (not signed): written, or blank.
S = None
SCRIPTS = None
R = {}

def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)

def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.click('#lsca-steps [data-step="3"]'); pg.wait_for_timeout(2500)
    R['open0'] = pg.inner_text('#lsca-indopen')
    with pg.context.expect_page() as np:
        pg.click('#lsca [data-ind="1"]')
    n1 = np.value; n1.on('dialog', lambda d: d.accept()); n1.wait_for_url('**/prognote/**'); n1.wait_for_load_state(); n1.wait_for_timeout(300); inject(n1); n1.wait_for_timeout(2500)
    R['ca_bar'] = n1.inner_text('#lsca-bar') if n1.query_selector('#lsca-bar') else ''
    pid = max(S['prog'])
    n1.click('#data'); n1.keyboard.type('TEST individual note for Demo.'); n1.wait_for_timeout(4000)
    R['saved'] = S['prog'][pid]['data']
    R['dbg'] = n1.evaluate("({kw: document.documentElement.getAttribute('data-lskw'), st: !!document.getElementById('lskw-status'), url: location.pathname, bar: !!document.getElementById('lsca-bar'), n: document.querySelectorAll('#lskw-status').length})")
    R['au_calls'] = S.get('au_calls')
    R['hint'] = n1.inner_text('#lskw-status') if n1.query_selector('#lskw-status') else ''
    n1.close()
    with pg.context.expect_page() as np2:
        pg.click('#lsca [data-ind="2"]')
    n2 = np2.value; n2.wait_for_url('**/prognote/**'); n2.wait_for_load_state(); n2.close()
    pg.click('#lsca-indre'); pg.wait_for_timeout(3000)
    R['open1'] = pg.inner_text('#lsca-indopen')
    print('RESULTS:', R)

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if 'None' not in R.get('open0', ''): bad.append('open0 %r' % R.get('open0'))
    if R.get('saved') != 'TEST individual note for Demo.': bad.append('note not saved %r' % R.get('saved'))
    if 'pick the Service' not in R.get('hint', ''): bad.append('hint %r' % R.get('hint'))
    o = R.get('open1', '')
    if 'Demo W.' not in o or 'pick the Service' not in o: bad.append('Demo line %r' % o)
    if 'Tess A.' not in o or 'blank' not in o: bad.append('Tess line %r' % o)
    return bad
