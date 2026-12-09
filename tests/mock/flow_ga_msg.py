# 2.5.8: Group attendance on a 19-person day (MANY=1): a mark at the bottom of the list answers in a message that
# stays in view (sticky at the top of the panel). Made-up people only.
S = None
R = {}
def steps(pg):
    pg.click('#lsga-btn'); pg.wait_for_timeout(800)
    pg.click('#lsga [data-prog="PHP"]'); pg.wait_for_timeout(2000)
    pg.eval_on_selector('#lsga', 'e=>{e.scrollTop=e.scrollHeight}'); pg.wait_for_timeout(300)
    pg.click('#lsga button[data-cid="19"][data-t="1"]'); pg.wait_for_timeout(3500)
    R['msg'] = pg.inner_text('#lsga-msg') if pg.query_selector('#lsga-msg') else ''
    R['visible'] = pg.evaluate("""()=>{const n=document.getElementById('lsga-msg');if(!n)return false;const p=document.getElementById('lsga').getBoundingClientRect(),r=n.getBoundingClientRect();return r.top>=p.top-1&&r.bottom<=p.bottom+1}""")
    R['scroll'] = pg.eval_on_selector('#lsga', 'e=>[e.scrollTop,e.clientHeight,e.scrollHeight]')
    print('RESULTS:', R)
def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if S['marks'].get(19) != 1: bad.append('mark not saved: %s' % S['marks'].get(19))
    if 'Present' not in R.get('msg', ''): bad.append('no Present message: %r' % R.get('msg'))
    if not R.get('visible'): bad.append('message out of view %s' % R.get('scroll'))
    return bad
