S = None
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.click('#lsca-saveatt'); pg.wait_for_timeout(3500)
    pg.click('#lsca-steps [data-step="3"]'); pg.wait_for_timeout(600)
    # 1) New tab allowed (a real click)
    with pg.context.expect_page() as np:
        pg.click('#lsca [data-ind="1"]')
    newp = np.value; newp.wait_for_load_state(); pg.wait_for_timeout(500)
    print('new tab url:', newp.url)
    print('started key:', pg.evaluate("localStorage.getItem('lsca-ind|' + new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago'}).format(new Date()) + '|1')"))
    newp.close()
    # 2) Pop-up blocked: the note opens in this tab
    pg.evaluate("window.open = () => null")
    pg.click('#lsca [data-ind="2"]'); pg.wait_for_timeout(2500)
    print('same tab url:', pg.url)

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if not any(p.startswith('/listnote/') and '/create/' in p for _, p, _ in S['calls']): bad.append('no individual note opened')
    return bad
