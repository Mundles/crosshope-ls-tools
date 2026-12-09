# 2.5.10 review test: the session guard stops the GROUP's topic write, but saveOne still posts the C.A.'s topic into
# every note (fd.set('topic', ...)), and changedSince() ignores a note's topic. So the notes Connie signs get the C.A.'s
# topic while the group keeps Connie's, and a topic Connie set on one note is replaced with no box.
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
    pg.wait_for_timeout(5000)
    S['sess']['topic'] = 'Topic Connie set'          # Connie changes the group's topic
    notes(S)[4]['topic'] = 'Cal topic Connie set'    # and Cal's note's own topic on the note screen
    pg.fill('#lsca-topic', 'TEST topic changed here'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text, second version. The group did a check-in and practiced two skills.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(6000)
    R['sess_topic'] = S['sess']['topic']
    R['note_topics'] = {c: n['topic'] for c, n in notes(S).items()}
    R['boxes'] = pg.eval_on_selector_all('#lsca [id^="lsca-conf-"]', 'es=>es.map(e=>e.id)')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('sess_topic') == 'Topic Connie set' and any(t == 'TEST topic changed here' for t in R['note_topics'].values()):
        bad.append("BUG: group topic guarded (box %s) but the notes got the C.A.'s topic anyway: %s" % (R.get('boxes'), R['note_topics']))
    if R['note_topics'].get(4) != 'Cal topic Connie set' and 'lsca-conf-4' not in R.get('boxes', []):
        bad.append("BUG: Cal's note topic set by Connie was replaced with no box: %r" % R['note_topics'].get(4))
    return bad
