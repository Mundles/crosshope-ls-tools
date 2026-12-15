S = None
SCRIPTS = None
CHOSEN = """[...document.querySelectorAll('#lsfpf button')].filter(b => b.style.background.indexOf('rgb(26, 115, 232)') > -1 || /#1a73e8;color:#fff/.test(b.getAttribute('style'))).map(b => b.textContent)"""
# Counts the keydown listeners the page keeps on document (capture), so a close that forgets the Escape listener shows.
WRAP = """(() => { const live = new Set(); window.__kd = () => live.size;
  const a = document.addEventListener.bind(document), r = document.removeEventListener.bind(document);
  const cap = o => o === true || (o && o.capture === true);
  document.addEventListener = (t, f, o) => { if (t === 'keydown' && cap(o)) live.add(f); return a(t, f, o); };
  document.removeEventListener = (t, f, o) => { if (t === 'keydown' && cap(o)) live.delete(f); return r(t, f, o); }; })()"""
# 2.8.0: the Continued Stay button asks Mental health (LOCUS) or Substance use (ASAM), then opens the picker with
# that Continued Stay Review WebPass form chosen. Picking a patient goes to that form's create link from the
# patient's chart (made-up patient only). The form Open a form remembers never changes, and a double-click on a
# choice can't switch forms. Every way of closing the question removes its Escape listener.
def load(pg):
    pg.goto('https://chtc.lightningstep.com/home')
    pg.evaluate(WRAP)
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1500)

def steps(pg):
    # Remember CIWA-Ar first (as if she had picked it before), then reload so the script starts from it.
    pg.evaluate("localStorage.setItem('lsfp-form', 'Custom CIWA AR Assessment')")
    load(pg)
    base = pg.evaluate('__kd()')
    left = {}
    # The question shows both choices; each way of closing it works and leaves no listener behind.
    pg.click('#lscs-btn'); pg.wait_for_timeout(400)
    S['choices'] = pg.evaluate("[...document.querySelectorAll('#lscs-choose .lscs-pick')].map(b => b.textContent)")
    S['picker_while_asking'] = pg.evaluate("!!document.getElementById('lsfp')")
    pg.wait_for_timeout(700); pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    S['closed_by_button'] = pg.evaluate("!document.getElementById('lscs-choose')"); left['button'] = pg.evaluate('__kd()') - base
    pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    S['closed_by_escape'] = pg.evaluate("!document.getElementById('lscs-choose')"); left['escape'] = pg.evaluate('__kd()') - base
    pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    pg.click('#lscs-x'); pg.wait_for_timeout(300)
    S['closed_by_x'] = pg.evaluate("!document.getElementById('lscs-choose')"); left['x'] = pg.evaluate('__kd()') - base
    # Open a form closes a question that's still open.
    pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    pg.click('#lsfp-btn'); pg.wait_for_timeout(800)
    S['open_closes_question'] = pg.evaluate("!document.getElementById('lscs-choose') && !!document.getElementById('lsfp')")
    left['open_a_form'] = pg.evaluate('__kd()') - base
    pg.click('#lsfpx'); pg.wait_for_timeout(300)
    # A double-click on Continued Stay leaves the question open (it used to open and close it).
    pg.dblclick('#lscs-btn'); pg.wait_for_timeout(400)
    S['dbl_button_open'] = pg.evaluate("!!document.getElementById('lscs-choose')")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    left['dbl_then_escape'] = pg.evaluate('__kd()') - base
    S['listeners_left'] = left

    # Mental health, double-clicked: the picker opens on Continued Stay (MH) and stays there.
    pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    pg.dblclick('#lscs-choose .lscs-pick[data-form="Continued Stay Review WebPass"]'); pg.wait_for_timeout(900)
    S['mh_chosen'] = pg.evaluate(CHOSEN)
    S['mh_remembered'] = pg.evaluate("localStorage.getItem('lsfp-form')")
    # Switching to ASAM inside the picker (fixing a wrong pick) doesn't become the remembered form, then back to MH.
    pg.click('#lsfpf button:has-text("Continued Stay (ASAM)")'); pg.wait_for_timeout(300)
    S['switch_chosen'] = pg.evaluate(CHOSEN)
    S['switch_remembered'] = pg.evaluate("localStorage.getItem('lsfp-form')")
    pg.click('#lsfpf button:has-text("Continued Stay (MH)")'); pg.wait_for_timeout(300)
    # Close it, then Open a form: it should be back on the remembered form (CIWA-Ar).
    pg.click('#lsfpx'); pg.wait_for_timeout(300)
    pg.click('#lsfp-btn'); pg.wait_for_timeout(800)
    S['open_chosen'] = pg.evaluate(CHOSEN)
    print('Open a form after closing:', S['open_chosen'])
    pg.click('#lsfpx'); pg.wait_for_timeout(300)
    # Mental health through to the patient: Enter goes to the MH form's create link.
    pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    pg.click('#lscs-choose .lscs-pick[data-form="Continued Stay Review WebPass"]'); pg.wait_for_timeout(800)
    pg.fill('#lsfpq', 'Wizardtest'); pg.wait_for_timeout(400)
    with pg.expect_navigation():
        pg.press('#lsfpq', 'Enter')
    pg.wait_for_timeout(500)
    S['mh_url'] = pg.url
    print('MH went to:', pg.url)

    # Substance use, double-clicked, after a reload: the picker opens on Continued Stay (ASAM); Enter goes to its link.
    load(pg)
    pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    pg.dblclick('#lscs-choose .lscs-pick[data-form="Continued Stay Review WebPass ASAM"]'); pg.wait_for_timeout(900)
    S['asam_chosen'] = pg.evaluate(CHOSEN)
    S['asam_remembered'] = pg.evaluate("localStorage.getItem('lsfp-form')")
    pg.fill('#lsfpq', 'Wizardtest'); pg.wait_for_timeout(400)
    with pg.expect_navigation():
        pg.press('#lsfpq', 'Enter')
    pg.wait_for_timeout(500)
    S['asam_url'] = pg.url
    print('ASAM went to:', pg.url)

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    ciwa = 'Custom CIWA AR Assessment'
    if S.get('choices') != ['Mental health (LOCUS)', 'Substance use (ASAM)']: bad.append('question choices wrong: %s' % S.get('choices'))
    if S.get('picker_while_asking'): bad.append('picker opened before a choice was made')
    for k, what in [('closed_by_button', 'clicking Continued Stay again'), ('closed_by_escape', 'Escape'), ('closed_by_x', 'the x')]:
        if not S.get(k): bad.append('%s did not close the question' % what)
    if not S.get('open_closes_question'): bad.append('Open a form did not replace the open question')
    if not S.get('dbl_button_open'): bad.append('a double-click on Continued Stay did not leave the question open')
    if any(S.get('listeners_left', {'?': 1}).values()): bad.append('Escape listener left behind: %s' % S.get('listeners_left'))
    if S.get('mh_chosen') != ['Continued Stay (MH)']: bad.append('double-click on Mental health ended on %s' % S.get('mh_chosen'))
    if S.get('asam_chosen') != ['Continued Stay (ASAM)']: bad.append('double-click on Substance use ended on %s' % S.get('asam_chosen'))
    if S.get('switch_chosen') != ['Continued Stay (ASAM)']: bad.append('switching to ASAM inside the picker failed: %s' % S.get('switch_chosen'))
    for k in ('mh_remembered', 'switch_remembered', 'asam_remembered'):
        if S.get(k) != ciwa: bad.append('%s: Continued Stay changed the remembered form to %s' % (k, S.get(k)))
    if S.get('open_chosen') != ['CIWA-Ar']: bad.append('Open a form kept a Continued Stay form after the box was closed: %s' % S.get('open_chosen'))
    if '/formdata/createfromclient/588/1' not in (S.get('mh_url') or ''): bad.append('Mental health did not open the MH form: %s' % S.get('mh_url'))
    if '/formdata/createfromclient/589/1' not in (S.get('asam_url') or ''): bad.append('Substance use did not open the ASAM form: %s' % S.get('asam_url'))
    return bad
