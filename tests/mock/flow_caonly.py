import os
OUT = os.environ.get('SHOTS', '/tmp/lsmock-shots') + '/'
def steps(pg):
    pg.wait_for_timeout(1500)
    n = pg.evaluate("document.querySelectorAll('#lsca-btn').length")
    other = pg.evaluate("['lsfp-btn','lsga-btn','lsrv-btn','lsnp-btn'].filter(function(i){return document.getElementById(i)}).length")
    print('CA buttons:', n, 'other buttons:', other)
    place = pg.evaluate("(function(){var b=document.getElementById('lsca-btn');var r=b.getBoundingClientRect();return {parent:b.parentElement.id,top:r.top,bottom:r.bottom,cx:r.left+r.width/2,fixed:getComputedStyle(b).position==='fixed',font:getComputedStyle(b).fontSize}})()")
    print('button place:', place); RES['place'] = place
    pg.screenshot(path=OUT + '11_ca_only_button.png')
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    RES['panel_top'] = pg.evaluate("document.getElementById('lsca').getBoundingClientRect().top")
    RES['btn_bottom'] = pg.evaluate("document.getElementById('lsca-btn').getBoundingClientRect().bottom")
    print('panel top:', RES['panel_top'], 'button bottom:', RES['btn_bottom'])
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(200)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(3500)
    RES['step2'] = pg.evaluate("!!document.getElementById('lsca-group')")
    print('step2 shown:', RES['step2'])
    # a page with no top bar (the group session page) still gets the button, at the bottom right
    pg.goto('https://chtc.lightningstep.com/groupsession/9001/edit')
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1800)
    RES['nobar'] = pg.evaluate("(function(){var b=document.getElementById('lsca-btn');return b?getComputedStyle(b).position:'none'})()")
    print('no top bar page:', RES['nobar'])

RES = {}
def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    pl = RES.get('place') or {}
    if pl.get('parent') != 'header-middle': bad.append('button not in the top bar: %s' % pl)
    if pl.get('fixed'): bad.append('button in the top bar should not be fixed')
    if not (0 <= pl.get('top', -1) and pl.get('bottom', 999) <= 60): bad.append('button not inside the top 60 px: %s' % pl)
    if not (520 <= pl.get('cx', 0) <= 920): bad.append('button not near the middle of a 1440 px page: %s' % pl)
    if pl.get('font') != '20px': bad.append('button text is not 20px: %s' % pl.get('font'))
    if not (RES.get('btn_bottom', 999) <= RES.get('panel_top', 0) <= RES.get('btn_bottom', 999) + 20): bad.append('panel does not open just below the button')
    if not RES.get('step2'): bad.append('step 2 did not show')
    if RES.get('nobar') != 'fixed': bad.append('no fallback button on a page without the top bar: %s' % RES.get('nobar'))
    return bad
