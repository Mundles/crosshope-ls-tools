# 2.5.10 review 3 test: "her own unconfirmed save isn't changed" compares only the note's TEXT with her boxes. Connie changes
# only Tess's participation in LightningStep (Active/Engaged -> Passive). Check again: the text still matches the C.A.'s
# boxes, so the change is waved through: the select keeps Active/Engaged, the base takes Passive, and her next edit to
# Tess's line writes Active/Engaged back over Connie's Passive with no yellow box. Made-up people only.
S = None
R = {}
G = 'TEST group text. The group did a check-in and practiced one skill together.'
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', G); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(6000)
    R['part_saved'] = notes(S)[2]['part']
    # Connie changes only the participation on Tess's note, in LightningStep's note screen.
    notes(S)[2]['part'] = 'Passive'
    pg.click('#lsca-again'); pg.wait_for_timeout(4000)
    R['select_after_again'] = pg.eval_on_selector('#lsca [data-part="2"]', 'e=>e.value')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, a bit more.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(5000)
    R['part_final'] = notes(S)[2]['part']
    R['tess'] = notes(S)[2]['data']
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id)')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('part_saved') != 'Active/Engaged': bad.append('test setup: first save part %r' % R.get('part_saved'))
    if R.get('part_final') != 'Passive' and not R.get('boxes'):
        bad.append("BUG (silent overwrite): Connie's participation change (Passive) was replaced by %r with no yellow box; select after Check again showed %r"
                   % (R.get('part_final'), R.get('select_after_again')))
    return bad
