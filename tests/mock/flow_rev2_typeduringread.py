# 2.5.10 review 2 test: loadNotes decides "settled" from the draft's dirty flag as it was BEFORE the notes were read. While the
# notes are being read (seconds on a real day), the boxes are already on screen. If she edits the group text then, the
# end of the read puts the notes' old group text back over what she typed (prefill(settled)). Made-up people only.
S = None
R = {}
G0 = 'TEST group text, first version. The group did a check-in and practiced one skill.'
SLOW = """
(function(){ var of = window.fetch; window.fetch = function(u, o){ if (window.__slow && /\\/groupnote\\/\\d+\\/edit/.test(String(u)) && !(o && o.method === 'POST')) return new Promise(function(r){ setTimeout(r, window.__slow); }).then(function(){ return of(u, o); }); return of(u, o); }; })();
"""
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def steps(pg):
    pg.evaluate(SLOW)
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(4000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', G0); pg.press('#lsca-group', 'Tab')
    pg.fill('#lsca [data-line="2"]', 'TEST line 2.'); pg.press('#lsca [data-line="2"]', 'Tab')
    pg.wait_for_timeout(6000)
    # Note pages now take 1.5 s each (a real 19-person day is slower than this).
    pg.evaluate('window.__slow = 1500')
    pg.click('#lsca-again'); pg.wait_for_timeout(1200)
    R['reading'] = pg.inner_text('#lsca-body')[:200]
    # She keeps working on the group text while the notes are read (still typing, no click-out yet).
    pg.fill('#lsca-group', G0 + ' She added this sentence while the notes were loading.')
    pg.wait_for_timeout(9000)
    R['box'] = pg.input_value('#lsca-group')
    pg.evaluate('window.__slow = 0')
    pg.wait_for_timeout(22000)   # the 20-second typing save
    R['tess'] = notes(S)[2]['data']
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if 'Reading' not in R.get('reading', '') and 'reading' not in R.get('reading', ''): bad.append('test setup: notes were not still being read (%r)' % R.get('reading'))
    if 'added this sentence' not in R.get('box', ''):
        bad.append('BUG: what she typed in the group box during the read was replaced by the old group text: box %r' % R.get('box')[:90])
    if 'added this sentence' not in R.get('tess', ''):
        bad.append('BUG: her sentence never reached LightningStep: %r' % R.get('tess')[:90])
    return bad
