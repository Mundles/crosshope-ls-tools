# 2.5.10 review 2 test: Sign's handler now awaits recentCheck() before sign() sets st.busy. While the history read is still
# on its way, a double click passes the busy check twice: the note is signed twice and advance() runs twice, so the NEXT
# note is jumped over (not signed, not in Skipped). 2.5.9's handler set busy synchronously. Made-up people only.
import json
S = None
R = {}
def notes(S): return {n['cid']: n for n in S['notes'].values()}
def seed(S):
    nid = 7001
    for cid in (1, 2, 3, 4):
        S['marks'][cid] = 1
        S['notes'][nid] = {'cid': cid, 'data': 'TEST group text. The group did a check-in.\n\nIndividual participation and response: TEST line %d.' % cid, 'part': 'Active/Engaged', 'topic': 'IOP', 'signed': False, 'objs': set()}; nid += 1
    S['next_note'] = nid
def steps(pg):
    seed(S)
    pg.evaluate("""(function(){ var of = window.fetch; window.fetch = function(u, o){ if (/\\/activity\\/datatable\\//.test(String(u))) return new Promise(function(r){ setTimeout(r, 2500); }).then(function(){ return of(u, o); }); return of(u, o); }; })();""")
    pg.click('#lsrv-btn'); pg.wait_for_timeout(800)
    pg.click('#lsrv-find'); pg.wait_for_timeout(4000)
    pg.click('#lsrv-start'); pg.wait_for_timeout(300)
    R['first'] = pg.inner_text('#lsrv-body')[:80]
    pg.dblclick('#lsrv-sign'); pg.wait_for_timeout(8000)
    R['after'] = pg.inner_text('#lsrv-body')[:80]
    sign_posts = [p for (m, p, prm) in S['calls'] if m == 'POST' and p.startswith('/groupnote/') and prm.get('dss') == '1']
    R['sign_posts'] = sign_posts
    R['signed'] = sorted(c for c, n in notes(S).items() if n['signed'])
    # Finish the run: skip whatever is left, then read the summary.
    for _ in range(4):
        if pg.query_selector('#lsrv-skip'): pg.click('#lsrv-skip'); pg.wait_for_timeout(600)
    R['summary'] = pg.inner_text('#lsrv-body')[:300]
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if len(R.get('sign_posts', [])) > 1:
        bad.append('BUG: one double click sent %d Sign posts (%s)' % (len(R['sign_posts']), R['sign_posts']))
    if 'Note 3 of' in R.get('after', ''):
        bad.append('BUG: after signing note 1 the panel jumped to %r; note 2 was never shown, not signed, not skipped. Summary: %r' % (R['after'][:20], R.get('summary', '')[:120]))
    return bad
