S = None
SCRIPTS = None
# 2.8.1: after a click on one of our buttons, the rest of that double-click goes nowhere, wherever it lands.
# Counts the clicks and dblclicks that reach the page itself (bubbling to the document) to see what got through.
COUNT = """(() => { window.__pc = 0; window.__pd = 0;
  document.addEventListener('click', () => { window.__pc++; }); document.addEventListener('dblclick', () => { window.__pd++; }); })()"""
def steps(pg):
    pg.evaluate(COUNT)
    pg.wait_for_timeout(300)
    # 1. Double-click Open a form: it opens and stays open (it used to open and close again).
    pg.dblclick('#lsfp-btn'); pg.wait_for_timeout(900)
    S['open_stays'] = pg.evaluate("!!document.getElementById('lsfp')")
    # 2. Double-click the picker's x: the box closes, and the second click and the dblclick never reach the page under it.
    pg.evaluate('window.__pc = 0; window.__pd = 0')
    pg.dblclick('#lsfpx'); pg.wait_for_timeout(900)
    S['x_closed'] = pg.evaluate("!document.getElementById('lsfp')")
    S['x_reached'] = pg.evaluate('[window.__pc, window.__pd]')
    # 3. Single clicks still work, one after another (more than the double-click window apart).
    pg.click('#lsfp-btn'); pg.wait_for_timeout(900)
    pg.click('#lsfpf button:has-text("COWS")'); pg.wait_for_timeout(400)
    S['single_pick'] = pg.evaluate("localStorage.getItem('lsfp-form')")
    pg.click('#lsfpx'); pg.wait_for_timeout(900)
    # 4. The keyboard still works on our buttons (Enter on Open a form).
    pg.focus('#lsfp-btn'); pg.keyboard.press('Enter'); pg.wait_for_timeout(600)
    S['enter_opens'] = pg.evaluate("!!document.getElementById('lsfp')")
    pg.click('#lsfpx'); pg.wait_for_timeout(900)
    # 5. A double-click on LightningStep's own page (not one of our buttons) goes through untouched.
    pg.evaluate('window.__pc = 0; window.__pd = 0')
    pg.mouse.dblclick(30, 300); pg.wait_for_timeout(400)
    S['page_dbl'] = pg.evaluate('[window.__pc, window.__pd]')
    # 6. Installed once even when both scripts run on the page.
    S['once'] = pg.evaluate('window.__chDblGuard === true')
    # 7. A double-click on a picker patient row: the second click and the dblclick never reach the page
    #    (rows are plain rows, not buttons; review 15 Dec). Checked before the chart opens.
    held = []  # the chart fetch is held, so the box stays on "Opening..." while we count, then let go
    pg.route('**/client/index/**', lambda route, req: held.append(route))
    pg.click('#lsfp-btn'); pg.wait_for_timeout(900)
    pg.fill('#lsfpq', 'Wizardtest'); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('#lsfpr > div').setAttribute('data-row', '1')")
    pg.evaluate('window.__pc = 0; window.__pd = 0')
    pg.dblclick('#lsfpr [data-row="1"]'); pg.wait_for_timeout(600)
    S['row_reached'] = pg.evaluate('[window.__pc, window.__pd]')
    for r in held: r.abort()
    pg.unroute('**/client/index/**'); pg.wait_for_timeout(500)
    # 8. Duplicate group guard: a double-click on LightningStep's side-menu group link opens it (and makes the group) once.
    S['nosess'] = True; S['created'] = 0
    pg.goto('https://chtc.lightningstep.com/home')
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1500)
    pg.evaluate("(() => { const a = document.createElement('a'); a.href = '/groupsession/create/2'; a.id = 'sidemenu-iop'; a.textContent = 'IOP'; a.style.cssText = 'position:fixed;left:20px;top:200px;font-size:20px'; document.body.appendChild(a); })()")
    n0 = len(S['calls'])
    pg.dblclick('#sidemenu-iop'); pg.wait_for_timeout(3000)
    S['created_once'] = S.get('created')
    S['dg_checks'] = len([1 for c in S['calls'][n0:] if c[1] == '/groupsession/listsupervisor'])

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if not S.get('open_stays'): bad.append('a double-click on Open a form did not leave it open')
    if not S.get('x_closed'): bad.append('a double-click on the x did not close the picker')
    if S.get('x_reached') != [1, 0]: bad.append('the rest of the double-click on the x reached the page: clicks, dblclicks = %s (want [1, 0])' % S.get('x_reached'))
    if S.get('single_pick') != 'Custom COWS Assessment': bad.append('a single click on a form button right after opening did not pick it: %s' % S.get('single_pick'))
    if not S.get('enter_opens'): bad.append('Enter on Open a form did not open it')
    if S.get('page_dbl') != [2, 1]: bad.append("LightningStep's own double-click was changed: clicks, dblclicks = %s (want [2, 1])" % S.get('page_dbl'))
    if not S.get('once'): bad.append('guard not installed')
    if S.get('row_reached') != [1, 0]: bad.append('the rest of a double-click on a patient row reached the page: %s (want [1, 0])' % S.get('row_reached'))
    if S.get('created_once') != 1: bad.append('a double-click on the side-menu group link made %s groups (want 1)' % S.get('created_once'))
    # One check reads LightningStep's group list once per location (2 locations), so one check = 2 reads.
    if S.get('dg_checks') != 2: bad.append('a double-click on the side-menu group link read the group list %s times (want 2: one check)' % S.get('dg_checks'))
    return bad
