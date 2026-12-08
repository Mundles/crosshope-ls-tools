def steps(pg):
    pg.wait_for_timeout(1800)
    print('BOTH installed -> CA buttons:', pg.evaluate("document.querySelectorAll('#lsca-btn').length"), 'dg flag:', pg.evaluate("document.documentElement.getAttribute('data-lsdg')"))

def verify(S, errs):
    return ['page errors %s' % errs] if errs else []
