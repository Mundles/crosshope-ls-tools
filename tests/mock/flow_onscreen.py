# 2.5.11: the C.A. box stays on screen (run with MANY=1 PROG=PHP). Made-up people only.
# Mendy, 9 Dec 2026: "when she clicks Make today's group, a whole new page opens and the purple box disappears."
# Checks: Make today's group works without leaving the page (C.A. box and Connie's Group attendance), exactly one
# group is made, the box reopens on the same day, group and step after a page change (with her typing kept), it
# doesn't pop up over an edit page (the button brings her back instead), and closing it with x means it stays closed.
S = None
R = {}

def notes(S): return {n['cid']: n for n in S['notes'].values()}

def load(pg, path='/home'):
    pg.goto('https://chtc.lightningstep.com' + path); pg.wait_for_timeout(800)
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(2600)

def steps(pg):
    S['nosess'] = True
    pg.click('#lsca-btn'); pg.wait_for_timeout(800)
    pg.click('#lsca [data-prog="PHP"]'); pg.wait_for_timeout(1500)
    R['before'] = pg.inner_text('#lsca')[:400]
    pg.click('#lsca-make'); pg.wait_for_timeout(3000)
    R['url_after_make'] = pg.url
    R['box_after_make'] = bool(pg.query_selector('#lsca'))
    R['created'] = S.get('created', 0)
    R['after_make'] = pg.inner_text('#lsca')[:600] if pg.query_selector('#lsca') else ''
    # A double click can't make a second one: the box now sees the group.
    R['make_btn_left'] = bool(pg.query_selector('#lsca-make'))
    # Mark everyone here and go to step 2, write the group text, then start typing a line and change page.
    pg.click('#lsca-all'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(6000)
    pg.fill('#lsca-topic', 'TEST topic'); pg.press('#lsca-topic', 'Tab')
    pg.fill('#lsca-group', 'TEST group text. The group did a check-in and practiced one skill together.'); pg.press('#lsca-group', 'Tab')
    pg.wait_for_timeout(9000)
    pg.fill('#lsca [data-line="2"]', 'TEST line for Tess, typed before a LightningStep link.')
    pg.wait_for_timeout(300)
    load(pg, '/home')  # a LightningStep link in the same tab
    R['reopened'] = bool(pg.query_selector('#lsca'))
    R['step_after'] = pg.eval_on_selector('#lsca-steps', 'e=>[...e.querySelectorAll("[data-step]")].map(b=>b.style.background.indexOf("255")<0?b.getAttribute("data-step"):"").join("")') if R['reopened'] else ''
    R['prog_after'] = pg.eval_on_selector('#lsca', 'e=>e.innerText.match(/Showing (PHP|IOP)/)?.[1]||""') if R['reopened'] else ''
    pg.wait_for_timeout(12000)
    R['tess_box'] = pg.eval_on_selector('#lsca [data-line="2"]', 'e=>e.value') if pg.query_selector('#lsca [data-line="2"]') else ''
    R['tess_note'] = notes(S)[2]['data']
    # An edit page: no pop-up over it; the button brings her back to step 2.
    load(pg, '/groupnote/7001/edit')
    R['on_edit_page'] = bool(pg.query_selector('#lsca'))
    pg.click('#lsca-btn'); pg.wait_for_timeout(5000)
    R['button_back_step'] = pg.eval_on_selector('#lsca', 'e=>!!e.querySelector("#lsca-group")') if pg.query_selector('#lsca') else False
    # Closing with x: it stays closed after the next page change.
    pg.click('#lsca-x'); pg.wait_for_timeout(3000)
    load(pg, '/home')
    R['after_close'] = bool(pg.query_selector('#lsca'))
    # Connie's Group attendance: Make today's group stays in the window too.
    R['has_ga'] = bool(pg.query_selector('#lsga-btn'))  # C.A. Tools (Christy's script) has no Group attendance button
    if not R['has_ga']: print('RESULTS:', R); return
    S['nosess'] = True; S['created_ga'] = S.get('created', 0); S['created'] = 0
    pg.click('#lsga-btn'); pg.wait_for_timeout(800)
    pg.click('#lsga [data-prog="PHP"]'); pg.wait_for_timeout(2000)
    R['ga_make'] = bool(pg.query_selector('#lsga-make'))
    if R['ga_make']: pg.click('#lsga-make'); pg.wait_for_timeout(3000)
    R['ga_url'] = pg.url
    R['ga_box'] = bool(pg.query_selector('#lsga'))
    R['ga_created'] = S.get('created', 0)
    R['ga_msg'] = pg.inner_text('#lsga')[:500] if pg.query_selector('#lsga') else ''
    print('RESULTS:', R)

def verify(S, errs):
    bad = []
    if errs: bad.append('page errors %s' % errs)
    if 'No PHP group' not in R.get('before', ''): bad.append('test setup: a group already existed: %r' % R.get('before', '')[:120])
    if not R.get('url_after_make', '').endswith('/home'): bad.append('Make today\'s group left the page: %s' % R.get('url_after_make'))
    if not R.get('box_after_make'): bad.append('the box closed after Make today\'s group')
    if R.get('created') != 1: bad.append('groups made: %s (want 1)' % R.get('created'))
    if 'group is made' not in R.get('after_make', ''): bad.append('no "group is made" message: %r' % R.get('after_make', '')[:200])
    if R.get('make_btn_left'): bad.append('the Make button is still offered after the group was made')
    if not R.get('reopened'): bad.append('the box did not reopen after a page change')
    if R.get('step_after') != '2': bad.append('reopened on the wrong step: %r' % R.get('step_after'))
    if R.get('prog_after') != 'PHP': bad.append('reopened on the wrong group: %r' % R.get('prog_after'))
    if 'typed before a LightningStep link' not in R.get('tess_box', ''): bad.append('her typing not back in the box: %r' % R.get('tess_box'))
    if 'typed before a LightningStep link' not in R.get('tess_note', ''): bad.append('her typing never saved after the page change: %r' % R.get('tess_note'))
    if R.get('on_edit_page'): bad.append('the box popped up over an edit page')
    if not R.get('button_back_step'): bad.append('the button did not bring her back to step 2')
    if R.get('after_close'): bad.append('the box reopened after she closed it')
    if not R.get('has_ga'): return bad
    if not R.get('ga_make'): bad.append('Group attendance offered no Make button (test setup)')
    if not R.get('ga_url', '').endswith('/home') or not R.get('ga_box'): bad.append('Group attendance left the page or closed: %s' % R.get('ga_url'))
    if R.get('ga_created') != 1: bad.append('Group attendance made %s groups (want 1)' % R.get('ga_created'))
    if 'group is made' not in R.get('ga_msg', ''): bad.append('Group attendance: no "group is made" message: %r' % R.get('ga_msg', '')[:200])
    return bad
