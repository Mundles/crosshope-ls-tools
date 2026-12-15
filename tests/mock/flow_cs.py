S = None
# 2.7.0: the Continued Stay button opens the picker with the Continued Stay Review WebPass form chosen,
# and picking a patient goes to that form's create link from the patient's chart (made-up patient only).
def steps(pg):
    print('remembered before:', pg.evaluate("localStorage.getItem('lsfp-form')"))
    pg.click('#lscs-btn'); pg.wait_for_timeout(800)
    on = pg.evaluate("""[...document.querySelectorAll('#lsfpf button')].filter(b => b.style.background.indexOf('rgb(26, 115, 232)') > -1 || /#1a73e8;color:#fff/.test(b.getAttribute('style'))).map(b => b.textContent)""")
    print('chosen:', on)
    S['cs_chosen'] = on
    S['cs_remembered'] = pg.evaluate("localStorage.getItem('lsfp-form')")
    pg.fill('#lsfpq', 'Wizardtest'); pg.wait_for_timeout(400)
    with pg.expect_navigation():
        pg.press('#lsfpq', 'Enter')
    pg.wait_for_timeout(500)
    S['cs_url'] = pg.url
    print('went to:', pg.url)

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    if S.get('cs_chosen') != ['Continued Stay']: bad.append('picker did not open on Continued Stay: %s' % S.get('cs_chosen'))
    if S.get('cs_remembered') not in (None, ''): bad.append('Continued Stay changed the remembered form: %s' % S.get('cs_remembered'))
    if '/formdata/createfromclient/581/1' not in (S.get('cs_url') or ''): bad.append('did not open the form: %s' % S.get('cs_url'))
    return bad
