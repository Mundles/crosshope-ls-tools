S = None
SCRIPTS = None
CHOSEN = """[...document.querySelectorAll('#lsfpf button')].filter(b => b.style.background.indexOf('rgb(26, 115, 232)') > -1 || /#1a73e8;color:#fff/.test(b.getAttribute('style'))).map(b => b.textContent)"""
# 2.8.0: the Continued Stay button asks Mental health (LOCUS) or Substance use (ASAM), then opens the picker with
# that Continued Stay Review WebPass form chosen. Picking a patient goes to that form's create link from the
# patient's chart (made-up patient only). The form Open a form remembers never changes.
def steps(pg):
    # Remember CIWA-Ar first (as if she had picked it before), then reload so the script starts from it.
    pg.evaluate("localStorage.setItem('lsfp-form', 'Custom CIWA AR Assessment')")
    pg.goto('https://chtc.lightningstep.com/home')
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1500)
    print('remembered before:', pg.evaluate("localStorage.getItem('lsfp-form')"))

    # The question shows both choices; clicking the button again closes it; Escape closes it too.
    pg.click('#lscs-btn'); pg.wait_for_timeout(400)
    S['choices'] = pg.evaluate("[...document.querySelectorAll('#lscs-choose .lscs-pick')].map(b => b.textContent)")
    S['picker_while_asking'] = pg.evaluate("!!document.getElementById('lsfp')")
    pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    S['closed_by_button'] = pg.evaluate("!document.getElementById('lscs-choose')")
    pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    S['closed_by_escape'] = pg.evaluate("!document.getElementById('lscs-choose')")
    # Open a form closes a question that's still open.
    pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    pg.click('#lsfp-btn'); pg.wait_for_timeout(800)
    S['open_closes_question'] = pg.evaluate("!document.getElementById('lscs-choose') && !!document.getElementById('lsfp')")
    pg.click('#lsfpx'); pg.wait_for_timeout(300)

    # Mental health: the picker opens on Continued Stay (MH).
    pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    pg.click('#lscs-choose .lscs-pick[data-form="Continued Stay Review WebPass"]'); pg.wait_for_timeout(800)
    S['mh_chosen'] = pg.evaluate(CHOSEN)
    # Clicking the chosen form again inside the box must not make it the remembered form.
    pg.click('#lsfpf button:has-text("Continued Stay (MH)")'); pg.wait_for_timeout(300)
    S['cs_remembered'] = pg.evaluate("localStorage.getItem('lsfp-form')")
    print('MH chosen:', S['mh_chosen'])
    # Close it without picking anyone, then Open a form: it should be back on the remembered form (CIWA-Ar).
    pg.click('#lsfpx'); pg.wait_for_timeout(300)
    pg.click('#lsfp-btn'); pg.wait_for_timeout(800)
    S['open_chosen'] = pg.evaluate(CHOSEN)
    print('Open a form after closing:', S['open_chosen'])
    pg.click('#lsfpx'); pg.wait_for_timeout(300)

    # Substance use: the picker opens on Continued Stay (ASAM) and Enter goes to the ASAM form's create link.
    pg.click('#lscs-btn'); pg.wait_for_timeout(300)
    pg.click('#lscs-choose .lscs-pick[data-form="Continued Stay Review WebPass ASAM"]'); pg.wait_for_timeout(800)
    S['asam_chosen'] = pg.evaluate(CHOSEN)
    pg.fill('#lsfpq', 'Wizardtest'); pg.wait_for_timeout(400)
    with pg.expect_navigation():
        pg.press('#lsfpq', 'Enter')
    pg.wait_for_timeout(500)
    S['cs_url'] = pg.url
    print('went to:', pg.url)

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if S.get('choices') != ['Mental health (LOCUS)', 'Substance use (ASAM)']: bad.append('question choices wrong: %s' % S.get('choices'))
    if S.get('picker_while_asking'): bad.append('picker opened before a choice was made')
    if not S.get('closed_by_button'): bad.append('clicking Continued Stay again did not close the question')
    if not S.get('closed_by_escape'): bad.append('Escape did not close the question')
    if not S.get('open_closes_question'): bad.append('Open a form did not replace the open question')
    if S.get('mh_chosen') != ['Continued Stay (MH)']: bad.append('picker did not open on Continued Stay (MH): %s' % S.get('mh_chosen'))
    if S.get('asam_chosen') != ['Continued Stay (ASAM)']: bad.append('picker did not open on Continued Stay (ASAM): %s' % S.get('asam_chosen'))
    if S.get('open_chosen') != ['CIWA-Ar']: bad.append('Open a form kept a Continued Stay form after the box was closed: %s' % S.get('open_chosen'))
    if S.get('cs_remembered') != 'Custom CIWA AR Assessment': bad.append('Continued Stay changed the remembered form: %s' % S.get('cs_remembered'))
    if '/formdata/createfromclient/586/1' not in (S.get('cs_url') or ''): bad.append('did not open the ASAM form: %s' % S.get('cs_url'))
    return bad
