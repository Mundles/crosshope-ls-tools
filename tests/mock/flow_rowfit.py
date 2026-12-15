S = None
SCRIPTS = None
# 2.7.0: Connie's button row on a chart page (the most buttons) and on home, at common screen widths.
# No button's text wraps, the row stays on screen, "for C.A." sits clear above the row,
# and Open a form stays at the bottom right.
MEASURE = """() => {
  const bar = document.getElementById('lsfp-bar'); const bs = [...bar.querySelectorAll('button')];
  const r = bar.getBoundingClientRect(); const ca = document.getElementById('lsca-btn');
  const cr = ca && ca.getBoundingClientRect(); const op = document.getElementById('lsfp-btn').getBoundingClientRect();
  return { n: bs.length, tallest: Math.round(Math.max(...bs.map(b => b.getBoundingClientRect().height))),
    rows: new Set(bs.map(b => Math.round(b.getBoundingClientRect().top))).size,
    barTop: Math.round(r.top), barLeft: Math.round(r.left), caBottom: cr ? Math.round(cr.bottom) : null,
    caOnBody: !!(ca && ca.parentElement === document.body),
    openBottomRight: bs.every(b => { const q = b.getBoundingClientRect(); return q.bottom <= op.bottom + 1 && (q.top < op.top - 5 || q.right <= op.right + 1); }) };
}"""

def load(pg, url, w):
    pg.set_viewport_size({'width': w, 'height': 900})
    pg.goto(url)
    for sc in SCRIPTS: pg.add_script_tag(content=sc)
    pg.wait_for_timeout(1500)
    return pg.evaluate(MEASURE)

def steps(pg):
    out = {}
    for w in (1920, 1536, 1440, 1366, 1280):
        out['chart %d' % w] = load(pg, 'https://chtc.lightningstep.com/client/index/1', w)
        out['home %d' % w] = load(pg, 'https://chtc.lightningstep.com/home', w)
    S['rowfit'] = out
    for k, v in out.items(): print(k, v)

def verify(S, errs):
    bad = ['page errors %s' % errs] if errs else []
    for k, v in S['rowfit'].items():
        if v['tallest'] > 50: bad.append('%s: a button wraps its text (%s px tall)' % (k, v['tallest']))
        if v['barLeft'] < 0: bad.append('%s: the row runs off the left edge' % k)
        if v['caOnBody'] and v['caBottom'] is not None and v['caBottom'] > v['barTop'] - 4: bad.append('%s: for C.A. overlaps the row' % k)
        if not v['openBottomRight']: bad.append('%s: Open a form is not at the bottom right' % k)
    return bad
