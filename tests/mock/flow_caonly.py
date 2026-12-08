import os
OUT = os.environ.get('SHOTS', '/tmp/lsmock-shots') + '/'
def steps(pg):
    pg.wait_for_timeout(1500)
    n = pg.evaluate("document.querySelectorAll('#lsca-btn').length")
    other = pg.evaluate("['lsfp-btn','lsga-btn','lsrv-btn','lsnp-btn'].filter(function(i){return document.getElementById(i)}).length")
    print('CA buttons:', n, 'other buttons:', other)
    pg.screenshot(path=OUT + '11_ca_only_button.png')
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(200)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(3500)
    print('step2 shown:', pg.evaluate("!!document.getElementById('lsca-group')"))

def verify(S, errs):
    return ['page errors %s' % errs] if errs else []
