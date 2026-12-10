# 2.6.1 review (fresh eyes, 10 Dec 2026): she keeps typing while the group-note autosave is reading the note (slow LightningStep).
import time
S = None; SCRIPTS = None; R = {}
def inject(pg):
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
def steps(pg):
    S['notes'][7001] = {'cid': 1, 'data': '', 'part': 'Active/Engaged', 'topic': 'IOP', 'signed': False, 'objs': set()}
    S['marks'][1] = 1
    pg.goto('https://chtc.lightningstep.com/groupnote/7001/edit'); pg.wait_for_timeout(300); inject(pg); pg.wait_for_timeout(2500)
    def slow(route, req):
        if req.method == 'GET' and req.url.endswith('/groupnote/7001/edit'): time.sleep(1.5)
        route.fallback()
    pg.context.route('https://chtc.lightningstep.com/groupnote/**', slow)
    pg.evaluate("""() => { const t = document.querySelector('textarea[name=data]');
      const typ = s => { t.value += s; t.dispatchEvent(new Event('input', {bubbles: true})); };
      typ('TEST first part.');                       // pass 1 starts 3 s later and reads for 1.5 s
      setTimeout(() => typ(' Second.'), 3600);       // typed while pass 1 is reading
      setTimeout(() => typ(' Third.'), 5300); }""")
    pg.wait_for_timeout(16000)
    R['server'] = S['notes'][7001]['data']
    R['yellow'] = pg.inner_text('.lskw-box') if pg.query_selector('.lskw-box') else ''
    R['status'] = pg.inner_text('#lskw-status') if pg.query_selector('#lskw-status') else ''
    R['posts'] = [p.get('data') for p in S.get('gn_posts', [])]
    if R['yellow']:
        pg.click('.lskw-box [data-kw="keep"]'); pg.wait_for_timeout(5000)
        R['box_after_keep'] = pg.eval_on_selector('textarea[name=data]', 'e=>e.value'); R['server_after_keep'] = S['notes'][7001]['data']
        R['copies_after_keep'] = pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lskw|'))")
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if R.get('yellow'): bad.append('false yellow box (her own save shown as someone else): %r' % R.get('yellow')[:160])
    if 'changed this note' in R.get('status', '') or 'readback' in R.get('status', ''): bad.append('status %r' % R.get('status'))
    return bad
