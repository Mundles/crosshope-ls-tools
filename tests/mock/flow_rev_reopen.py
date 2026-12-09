# 2.5.10 review test: the guard only protects one load of the panel. The draft (sessionStorage) survives Check again
# and closing/reopening the panel; the fresh read becomes the new baseline, so the C.A.'s OLD draft line is then
# written over someone else's newer text with no yellow box. MODE=again uses Check again instead of reopening.
import os
S = None
R = {}
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(5000)
    R['tess_saved'] = notes(S)[2]['data']
    # Connie fixes Tess's line in LightningStep's note screen (same shape), and the group's topic.
    g = 'TEST group text. The group did a check-in and practiced one skill together.'
    notes(S)[2]['data'] = g + '\n\nIndividual participation and response: Connie rewrote this line.'
    S['sess']['topic'] = 'Topic Connie set'
    if os.environ.get('MODE') == 'again':
        pg.click('#lsca-again'); pg.wait_for_timeout(3000)
    else:
        pg.click('#lsca-x'); pg.wait_for_timeout(500)
        pg.click('#lsca-btn'); pg.wait_for_timeout(1500)
        pg.click('#lsca-steps [data-step="2"]'); pg.wait_for_timeout(3000)
    R['tess_box_after_reload'] = pg.input_value('#lsca [data-line="2"]')
    R['topic_box_after_reload'] = pg.input_value('#lsca-topic')
    # The C.A. improves the group text and clicks out.
    pg.fill('#lsca-group', 'TEST group text, second version. The group did a check-in and practiced two skills.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(6000)
    R['tess_after'] = notes(S)[2]['data']
    R['topic_after'] = S['sess']['topic']
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id)')
    R['status'] = pg.inner_text('#lsca-status')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if 'Connie rewrote this line' not in R.get('tess_after', '') and not R.get('boxes'):
        bad.append("BUG: Connie's line on Tess's note was overwritten with the C.A.'s old draft line, no yellow box (box showed %r; note now %r; status %r)" % (R.get('tess_box_after_reload'), R.get('tess_after'), R.get('status')))
    if R.get('topic_after') != 'Topic Connie set' and not R.get('boxes'):
        bad.append("BUG: Connie's topic overwritten with the C.A.'s old draft topic %r, no yellow box" % R.get('topic_after'))
    return bad
