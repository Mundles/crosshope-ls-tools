# Count on Connie's Review & sign button (2.5.5): group notes waiting for her Sign and lock. Shows, never blocks.
import os
OUT = os.environ.get('SHOTS', '/tmp/lsmock-shots') + '/'
RES = {}


def reload(pg):
    pg.goto('https://chtc.lightningstep.com/home')
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.evaluate("sessionStorage.clear()")
    pg.wait_for_timeout(2500)


def bar_shot(pg, name):
    bar = pg.locator('#lsfp-bar').bounding_box()
    pg.screenshot(path=OUT + name + '.png', clip={'x': bar['x'] - 30, 'y': bar['y'] - 20, 'width': 1440 - bar['x'] + 30, 'height': bar['height'] + 40})


def steps(pg):
    pg.wait_for_timeout(1200)
    RES['none'] = pg.inner_text('#lsrv-btn')
    # the C.A. marks everyone here: four notes, all unsigned
    pg.click('#lsca-btn'); pg.wait_for_timeout(700)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(200)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(3500)
    reload(pg)
    RES['today'] = pg.inner_text('#lsrv-btn'); RES['today_bg'] = pg.evaluate("getComputedStyle(document.getElementById('lsrv-btn')).backgroundColor")
    RES['title'] = pg.get_attribute('#lsrv-btn', 'title')
    bar_shot(pg, 'badge_today')
    # one note signed, one note from 2 days ago
    ids = sorted(S['notes'])
    S['notes'][ids[0]]['signed'] = True
    S['notes'][ids[1]]['age'] = 2
    reload(pg)
    RES['old'] = pg.inner_text('#lsrv-btn'); RES['old_bg'] = pg.evaluate("getComputedStyle(document.getElementById('lsrv-btn')).backgroundColor")
    bar_shot(pg, 'badge_old')
    for k, v in RES.items(): print(k, '=', repr(v))


def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if RES.get('none', '').strip() != 'Review & sign': bad.append('count shown with nothing to sign: %r' % RES.get('none'))
    if RES.get('today', '').replace('\n', ' ').split() != ['Review', '&', 'sign', '4']: bad.append('today count wrong: %r' % RES.get('today'))
    if '4 group notes are waiting' not in (RES.get('title') or '') or '1 other unsigned document' not in (RES.get('title') or ''): bad.append('tooltip wrong: %r' % RES.get('title'))
    if '3 · 2 days' not in RES.get('old', '').replace('\n', ' '): bad.append('older count wrong: %r' % RES.get('old'))
    if RES.get('old_bg') != 'rgb(185, 28, 28)': bad.append('button not red for an older note: %r' % RES.get('old_bg'))
    return bad
