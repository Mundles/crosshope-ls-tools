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

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if not S.get('open_stays'): bad.append('a double-click on Open a form did not leave it open')
    if not S.get('x_closed'): bad.append('a double-click on the x did not close the picker')
    if S.get('x_reached') != [1, 0]: bad.append('the rest of the double-click on the x reached the page: clicks, dblclicks = %s (want [1, 0])' % S.get('x_reached'))
    if S.get('single_pick') != 'Custom COWS Assessment': bad.append('a single click on a form button right after opening did not pick it: %s' % S.get('single_pick'))
    if not S.get('enter_opens'): bad.append('Enter on Open a form did not open it')
    if S.get('page_dbl') != [2, 1]: bad.append("LightningStep's own double-click was changed: clicks, dblclicks = %s (want [2, 1])" % S.get('page_dbl'))
    if not S.get('once'): bad.append('guard not installed')
    return bad
