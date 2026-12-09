# 2.5.10 review test: the session box is field-blind. Connie changes only the SUMMARY, the C.A. only the TOPIC.
# That is flagged as a conflict (needless), and "Keep mine" then writes the C.A.'s OLD summary over Connie's new one.
S = None
R = {}
def steps(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-summary', 'TEST summary v1.'); pg.press('#lsca-summary', 'Tab')
    pg.wait_for_timeout(4000)
    S['sess']['ognote'] = 'Connie summary, better.'
    pg.fill('#lsca-topic', 'TEST topic v2'); pg.press('#lsca-topic', 'Tab')
    pg.wait_for_timeout(4000)
    R['box'] = bool(pg.query_selector('#lsca-conf-session'))
    if R['box']: pg.click('#lsca [data-conf-keep="session"]'); pg.wait_for_timeout(4000)
    R['server'] = dict(S['sess'])
    R['summary_box'] = pg.eval_on_selector('#lsca-summary', 'e=>e.value')
    # 2.5.10 part 2: both change the topic, differently: a yellow box; Keep mine puts back her topic only.
    S['sess']['topic'] = 'Connie topic'
    pg.fill('#lsca-topic', 'TEST topic v3'); pg.press('#lsca-topic', 'Tab')
    pg.wait_for_timeout(4000)
    R['box2'] = bool(pg.query_selector('#lsca-conf-session'))
    R['server_before_keep'] = dict(S['sess'])
    if R['box2']: pg.click('#lsca [data-conf-keep="session"]'); pg.wait_for_timeout(4000)
    R['server2'] = dict(S['sess'])
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if R.get('box') and R['server'].get('ognote') != 'Connie summary, better.':
        bad.append("BUG: C.A. changed only the topic; Keep mine put her old summary back over Connie's: %s" % R['server'])
    # 2.5.10: different fields: no box, her topic is written, Connie's summary stays and shows in the box.
    if R.get('box'): bad.append('needless yellow box: only different fields were changed')
    if R['server'] != {'topic': 'TEST topic v2', 'ognote': 'Connie summary, better.'}: bad.append('group after different-field changes: %s' % R['server'])
    if R.get('summary_box') != 'Connie summary, better.': bad.append("Connie's summary not shown in the box: %r" % R.get('summary_box'))
    # Same field changed by both: box, nothing written until Keep mine, then her topic only.
    if not R.get('box2'): bad.append('no yellow box when both changed the topic')
    if R.get('server_before_keep', {}).get('topic') != 'Connie topic': bad.append('topic overwritten before Keep mine: %s' % R.get('server_before_keep'))
    if R.get('server2') != {'topic': 'TEST topic v3', 'ognote': 'Connie summary, better.'}: bad.append('after Keep mine: %s' % R.get('server2'))
    return bad
