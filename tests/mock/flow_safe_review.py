# 2.10.0 fresh-eyes review (24 Dec 2026): each finding as a check. Run with TODAY=2026-12-22 PROG=PHP (Tuesday; the
# last open day is Monday 12/21). Made-up people only.
#   1. Make Monday's group, LightningStep makes it but answers 500: the box finds the new group on today, says so, and a
#      second click makes nothing.
#   2. Today already has its group and create answers with it: nothing is moved.
#   3. Typing in step 2 while the last-day check finishes: focus and text are kept.
#   4. Save attendance while the check is slow: a pick during the wait is ignored, so the question and the save match.
#   5. A past-day Make that worked, then one failed read of today's list: no marker is left, so Make today still works.
#   6. A refused date move, then a second click: nothing more is made.
#   7. Someone on the group's list who isn't on the census that day, unmarked: "nothing to mark".
#   8. A failed last-day check says so ("Couldn't check").
# Second review (24 Dec 2026, evening):
#   9. create's answer is lost and LightningStep makes the group 1.5 seconds later: the box finds it on today and a
#      second click makes nothing.
#  10. create gets no answer and today's list can't be read, and nothing was made: Make today waits ("Wait 2 minutes"),
#      and works once 2 minutes have passed with nothing new.
#  11. A hung last-day read: Save attendance on today asks within about 10 seconds.
#  12. A marker Make today left for a group that now shows on today doesn't block the past-day Make.
#  13. create names a group that never shows in today's list: nothing is moved.
import time
S = None
R = {'dialogs': []}
SLOW_PREV = """(()=>{const of=window.fetch; window.fetch=function(u,o){ const s=String(u); if(s.indexOf('/groupsession/9002/edit')>-1){ return new Promise(r=>setTimeout(r,5000)).then(()=>of.apply(this,[u,o])); } return of.apply(this, arguments); };})()"""

def load(pg):
    pg.goto('https://chtc.lightningstep.com/home'); pg.wait_for_timeout(600)
    pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lsca-')).forEach(k=>localStorage.removeItem(k)); Object.keys(sessionStorage).forEach(k=>sessionStorage.removeItem(k))")
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(2000)

def reset(**kw):
    S['marks'] = {k: 0 for k in S['marks']}; S['notes'] = {}; S['next_note'] = 7001
    S['nosess'] = False; S['created'] = 0; S['create_mode'] = ''; S['move_mode'] = ''; S['moves'] = []
    S['sdate'] = '2026-12-22'; S['prev'] = {'sess': True, 'marks': None, 'written': True}; S['not_on_census'] = ()
    S.update(kw)

def box(pg):
    pg.click('#lsca-btn'); pg.wait_for_timeout(800); pg.click('#lsca [data-prog="PHP"]'); pg.wait_for_timeout(3500)

def text(pg, sel='#lsca'): return pg.inner_text(sel) if pg.query_selector(sel) else ''
def set_day(pg, d): pg.evaluate("(v)=>{const e=document.getElementById('lsca-date'); e.value=v; e.dispatchEvent(new Event('change'))}", d)

def steps(pg):
    pg.on('dialog', lambda d: R['dialogs'].append(d.message))
    # 1
    reset(nosess=True, prev={'sess': False}, create_mode='500'); load(pg); box(pg)
    set_day(pg, '2026-12-21'); pg.wait_for_timeout(3000)
    pg.click('#lsca-makepast'); pg.wait_for_timeout(5000)
    R['1_msg'] = text(pg); R['1_created'] = S['created']
    S['create_mode'] = ''
    pg.click('#lsca-again'); pg.wait_for_timeout(3000)
    if pg.query_selector('#lsca-makepast'): pg.click('#lsca-makepast'); pg.wait_for_timeout(5000)
    R['1_created2'] = S['created']; R['1_moves'] = list(S['moves']); R['1_msg2'] = text(pg)
    # 2
    reset(prev={'sess': False}); load(pg); box(pg)
    set_day(pg, '2026-12-21'); pg.wait_for_timeout(3000)
    R['2_btn'] = bool(pg.query_selector('#lsca-makepast'))
    if R['2_btn']: pg.click('#lsca-makepast'); pg.wait_for_timeout(6000)
    R['2_moves'] = list(S['moves']); R['2_sdate'] = S['sdate']; R['2_msg'] = text(pg)
    # 3
    reset(prev={'sess': True, 'marks': None, 'written': False})
    for cid in list(S['marks']): S['marks'][cid] = 1; S['notes'][7000 + cid] = {'cid': cid, 'data': '', 'part': '', 'topic': 'IOP', 'signed': False, 'objs': set()}
    S['next_note'] = 7100
    load(pg); box(pg); pg.click('#lsca-next1'); pg.wait_for_timeout(2500)
    pg.evaluate(SLOW_PREV); pg.click('#lsca-again'); pg.wait_for_timeout(2000)
    pg.click('#lsca-group'); pg.keyboard.type('Abc ', delay=50); pg.wait_for_timeout(6000)
    R['3_focus'] = pg.evaluate('document.activeElement && document.activeElement.id')
    pg.keyboard.type('XYZ', delay=50); pg.wait_for_timeout(300)
    R['3_value'] = pg.eval_on_selector('#lsca-group', 'e => e.value'); R['3_banner'] = text(pg, '#lsca-lastday')
    pg.click('#lsca-x'); pg.wait_for_timeout(1500)
    # 4
    reset(prev={'sess': True, 'marks': {1: 0, 2: 1, 3: 0, 4: 0}, 'written': True}); load(pg); box(pg)
    pg.evaluate(SLOW_PREV); pg.click('#lsca-again'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    n = len(R['dialogs']); pg.click('#lsca-saveatt'); pg.wait_for_timeout(800)
    R['4_waiting'] = text(pg)
    pg.click('#lsca button[data-cid="2"][data-t="3"]'); pg.wait_for_timeout(9000)
    R['4_dialog'] = ' '.join(R['dialogs'][n:]); R['4_marks'] = dict(S['marks'])
    # 5
    reset(nosess=True, prev={'sess': False}); load(pg); box(pg)
    set_day(pg, '2026-12-21'); pg.wait_for_timeout(3000)
    pg.evaluate("""(()=>{const of=window.fetch; let armed=false, done=false; window.fetch=function(u,o){ const s=String(u); const b=o&&o.body?String(o.body):'';
      if(s.indexOf('autoupdategrpsession')>-1 && b.indexOf('datedoc')>-1) armed=true;
      if(armed && !done && s.indexOf('listsupervisor')>-1 && b.indexOf('datestart=2026-12-22')>-1){ done=true; return Promise.resolve(new Response('err',{status:500})); }
      return of.apply(this, arguments); };})()""")
    pg.click('#lsca-makepast'); pg.wait_for_timeout(6000)
    R['5_msg'] = text(pg); R['5_markers'] = pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('lsca-made'))")
    # 6
    reset(nosess=True, prev={'sess': False}, move_mode='fail'); load(pg); box(pg)
    set_day(pg, '2026-12-21'); pg.wait_for_timeout(3000)
    pg.click('#lsca-makepast'); pg.wait_for_timeout(5000)
    if pg.query_selector('#lsca-makepast'): pg.click('#lsca-makepast'); pg.wait_for_timeout(5000)
    R['6_created'] = S['created']; R['6_moves'] = list(S['moves']); R['6_msg'] = text(pg)
    # 7
    reset(not_on_census=(3,)); load(pg); box(pg)
    R['7_text'] = text(pg)
    # 8
    reset(); load(pg)
    pg.evaluate("""(()=>{const of=window.fetch; window.fetch=function(u,o){ const b=o&&o.body?String(o.body):''; if(String(u).indexOf('listsupervisor')>-1 && b.indexOf('datestart=2026-12-21')>-1) return Promise.resolve(new Response('err',{status:500})); return of.apply(this, arguments); };})()""")
    box(pg); pg.wait_for_timeout(2000)
    R['8_banner'] = text(pg, '#lsca-lastday')
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    n = len(R['dialogs']); pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    R['8_dialog'] = ' '.join(R['dialogs'][n:])
    # 9
    reset(nosess=True, prev={'sess': False}); load(pg); box(pg)
    set_day(pg, '2026-12-21'); pg.wait_for_timeout(3000)
    pg.evaluate("""(()=>{const of=window.fetch; window.fetch=function(u,o){ const s=String(u);
      if(s.indexOf('/groupsession/create/')>-1){ setTimeout(()=>{of.apply(window,[u,o]).catch(()=>{});}, 1500); return Promise.reject(new TypeError('Failed to fetch')); }
      return of.apply(this, arguments); };})()""")
    pg.click('#lsca-makepast'); pg.wait_for_timeout(7000)
    R['9_msg'] = text(pg); R['9_created'] = S['created']; R['9_sdate'] = S['sdate']
    pg.click('#lsca-again'); pg.wait_for_timeout(3000)
    if pg.query_selector('#lsca-makepast'): pg.click('#lsca-makepast'); pg.wait_for_timeout(5000)
    R['9_created2'] = S['created']; R['9_moves'] = list(S['moves'])
    # 10
    reset(nosess=True, prev={'sess': False}, create_mode='abort'); load(pg); box(pg)
    set_day(pg, '2026-12-21'); pg.wait_for_timeout(3000)
    pg.evaluate("""(()=>{const of=window.fetch; let after=false; window.fetch=function(u,o){ const s=String(u), b=o&&o.body?String(o.body):'';
      if(s.indexOf('/groupsession/create/')>-1) after=true;
      if(after && !window.__ok && s.indexOf('listsupervisor')>-1 && b.indexOf('datestart=2026-12-22')>-1) return Promise.resolve(new Response('err',{status:500}));
      return of.apply(this, arguments); };})()""")
    pg.click('#lsca-makepast'); pg.wait_for_timeout(8000)
    R['10_msg'] = text(pg)
    S['create_mode'] = ''; pg.evaluate('window.__ok = true')
    set_day(pg, '2026-12-22'); pg.wait_for_timeout(3500)
    if pg.query_selector('#lsca-make'): pg.click('#lsca-make'); pg.wait_for_timeout(4000)
    R['10_soon'] = text(pg); R['10_created_soon'] = S['created']
    pg.clock.fast_forward(150000); pg.wait_for_timeout(500)
    pg.click('#lsca-again'); pg.wait_for_timeout(3500)
    if pg.query_selector('#lsca-make'): pg.click('#lsca-make'); pg.wait_for_timeout(5000)
    R['10_later'] = text(pg); R['10_created_later'] = S['created']
    # 11
    reset(prev={'sess': True, 'marks': {1: 0, 2: 1, 3: 0, 4: 0}, 'written': True}); load(pg)
    pg.evaluate("""(()=>{const of=window.fetch; window.fetch=function(u,o){ const s=String(u);
      if(s.indexOf('/groupsession/9002/edit')>-1){ return new Promise(r=>setTimeout(r,40000)).then(()=>of.apply(window,[u,o])); }
      return of.apply(this, arguments); };})()""")
    box(pg); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    n = len(R['dialogs']); t0 = time.time(); pg.click('#lsca-saveatt')
    while len(R['dialogs']) == n and time.time() - t0 < 60: pg.wait_for_timeout(500)
    R['11_wait_s'] = round(time.time() - t0, 1); R['11_dialog'] = ' '.join(R['dialogs'][n:])
    # 12
    reset(prev={'sess': False}); load(pg)
    pg.evaluate("localStorage.setItem('lsca-made|2026-12-22|PHP', '9001')")  # an older Make-today marker; group 9001 is on today
    box(pg)
    set_day(pg, '2026-12-21'); pg.wait_for_timeout(3000)
    n = len(R['dialogs'])
    if pg.query_selector('#lsca-makepast'): pg.click('#lsca-makepast'); pg.wait_for_timeout(6000)
    R['12_dialog'] = ' '.join(R['dialogs'][n:]); R['12_msg'] = text(pg)
    # 13
    reset(nosess=True, prev={'sess': False}, create_mode='phantom'); load(pg); box(pg)
    set_day(pg, '2026-12-21'); pg.wait_for_timeout(3000)
    pg.click('#lsca-makepast'); pg.wait_for_timeout(8000)
    R['13_msg'] = text(pg); R['13_moves'] = list(S['moves'])
    print('RESULTS:', {k: (v[-300:] if isinstance(v, str) else v) for k, v in R.items() if k != 'dialogs'})

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if "on TODAY, Tuesday 12/22/2026 (group 9001)" not in R.get('1_msg', '') or 'Tell Mendy' not in R.get('1_msg', ''): bad.append('1: made-on-today not reported: %r' % R.get('1_msg', '')[-400:])
    if R.get('1_created') != 1 or R.get('1_created2') != 1 or R.get('1_moves'): bad.append('1: second group or a move: created %s/%s moves %s' % (R.get('1_created'), R.get('1_created2'), R.get('1_moves')))
    if R.get('2_moves') or R.get('2_sdate') != '2026-12-22': bad.append("2: today's group was moved: %s %s" % (R.get('2_moves'), R.get('2_sdate')))
    if R.get('2_btn') and "existing PHP group" not in R.get('2_msg', ''): bad.append('2: no clear message: %r' % R.get('2_msg', '')[-300:])
    if R.get('3_focus') != 'lsca-group' or R.get('3_value') != 'Abc XYZ': bad.append('3: typing lost: focus %r value %r' % (R.get('3_focus'), R.get('3_value')))
    if 'notes not written' not in R.get('3_banner', ''): bad.append('3: banner not updated in place: %r' % R.get('3_banner', ''))
    if 'Checking Monday 12/21/2026 first' not in R.get('4_waiting', ''): bad.append('4: no checking message: %r' % R.get('4_waiting', '')[:300])
    if 'Here: Tess A., Cal P., Bea S., Demo W.' not in R.get('4_dialog', '') or R.get('4_marks', {}).get(2) != 1: bad.append('4: question and save differ: %r %s' % (R.get('4_dialog', '')[:300], R.get('4_marks')))
    if R.get('5_markers'): bad.append('5: markers left after a past-day Make that worked: %s' % R.get('5_markers'))
    if "group is made" not in R.get('5_msg', ''): bad.append('5: not made: %r' % R.get('5_msg', '')[-300:])
    if R.get('6_created') != 1 or R.get('6_moves') != [(9001, '2026-12-21')] or 'still on today' not in R.get('6_msg', '') and "Don't make another" not in R.get('6_msg', ''):
        bad.append('6: created %s moves %s msg %r' % (R.get('6_created'), R.get('6_moves'), R.get('6_msg', '')[-300:]))
    if 'nothing to mark' not in R.get('7_text', ''): bad.append('7: no nothing-to-mark line: %r' % R.get('7_text', '')[:500])
    if "Couldn't check whether Monday 12/21/2026 is finished" not in R.get('8_banner', ''): bad.append('8: failed check not shown: %r' % R.get('8_banner', ''))
    if "I couldn't check whether Monday 12/21/2026 is finished" not in R.get('8_dialog', ''): bad.append('8: failed check not in the question: %r' % R.get('8_dialog', '')[:300])
    if R.get('9_created') != 1 or R.get('9_created2') != 1 or R.get('9_moves') or 'on TODAY' not in R.get('9_msg', ''): bad.append('9: lost answer: created %s/%s moves %s msg %r' % (R.get('9_created'), R.get('9_created2'), R.get('9_moves'), R.get('9_msg', '')[-300:]))
    if 'Wait 2 minutes' not in R.get('10_msg', ''): bad.append('10: no wait message after no answer: %r' % R.get('10_msg', '')[-300:])
    if R.get('10_created_soon') != 0 or 'Wait 2 minutes' not in R.get('10_soon', ''): bad.append('10: Make today not held at first: created %s msg %r' % (R.get('10_created_soon'), R.get('10_soon', '')[-300:]))
    if R.get('10_created_later') != 1: bad.append('10: Make today still shut after 2 minutes with nothing new: created %s msg %r' % (R.get('10_created_later'), R.get('10_later', '')[-300:]))
    if R.get('11_wait_s', 99) > 14 or 'too slow' not in R.get('11_dialog', ''): bad.append('11: Save held %ss: %r' % (R.get('11_wait_s'), R.get('11_dialog', '')[:200]))
    if 'Make the PHP group for MONDAY' not in R.get('12_dialog', ''): bad.append('12: old Make-today marker blocked the past-day Make: %r' % R.get('12_msg', '')[-300:])
    if R.get('13_moves') or "isn't in today's PHP list" not in R.get('13_msg', ''): bad.append('13: phantom group: moves %s msg %r' % (R.get('13_moves'), R.get('13_msg', '')[-300:]))
    return bad
