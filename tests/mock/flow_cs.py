S = None
SCRIPTS = None
CHOSEN = """[...document.querySelectorAll('#lsfpf button')].filter(b => b.style.background.indexOf('rgb(26, 115, 232)') > -1 || /#1a73e8;color:#fff/.test(b.getAttribute('style'))).map(b => b.textContent)"""
# 2.7.0: the Continued Stay button opens the picker with the Continued Stay Review WebPass form chosen,
# and picking a patient goes to that form's create link from the patient's chart (made-up patient only).
def steps(pg):
    # Remember CIWA-Ar first (as if she had picked it before), then reload so the script starts from it.
    pg.evaluate("localStorage.setItem('lsfp-form', 'Custom CIWA AR Assessment')")
    pg.goto('https://chtc.lightningstep.com/home')
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1500)
    print('remembered before:', pg.evaluate("localStorage.getItem('lsfp-form')"))
    pg.click('#lscs-btn'); pg.wait_for_timeout(800)
    # Clicking Continued Stay again inside the box (already chosen) must not make it the remembered form.
    pg.click('#lsfpf button:has-text("Continued Stay")'); pg.wait_for_timeout(300)
    on = pg.evaluate(CHOSEN)
    print('chosen:', on)
    S['cs_chosen'] = on
    S['cs_remembered'] = pg.evaluate("localStorage.getItem('lsfp-form')")
    # Close it without picking anyone, then Open a form: it should be back on the remembered form (CIWA-Ar).
    pg.click('#lsfpx'); pg.wait_for_timeout(300)
    pg.click('#lsfp-btn'); pg.wait_for_timeout(800)
    S['open_chosen'] = pg.evaluate(CHOSEN)
    print('Open a form after closing:', S['open_chosen'])
    pg.click('#lsfpx'); pg.wait_for_timeout(300)
    pg.click('#lscs-btn'); pg.wait_for_timeout(800)
    pg.fill('#lsfpq', 'Wizardtest'); pg.wait_for_timeout(400)
    with pg.expect_navigation():
        pg.press('#lsfpq', 'Enter')
    pg.wait_for_timeout(500)
    S['cs_url'] = pg.url
    print('went to:', pg.url)

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if S.get('cs_chosen') != ['Continued Stay']: bad.append('picker did not open on Continued Stay: %s' % S.get('cs_chosen'))
    if S.get('open_chosen') != ['CIWA-Ar']: bad.append('Open a form kept Continued Stay after the box was closed: %s' % S.get('open_chosen'))
    if S.get('cs_remembered') != 'Custom CIWA AR Assessment': bad.append('Continued Stay changed the remembered form: %s' % S.get('cs_remembered'))
    if '/formdata/createfromclient/581/1' not in (S.get('cs_url') or ''): bad.append('did not open the form: %s' % S.get('cs_url'))
    return bad
