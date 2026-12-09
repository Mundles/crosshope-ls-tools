"""Pictures for the C.A. guide, taken in the practice copy (made-up people only).
Run twice:
    SCRIPTS=ca/ca-tools.user.js SHOTS=/tmp/guide-shots python3 run_mock.py guide_shots   (the C.A.'s pictures)
    SCRIPTS=ls-forms.user.js     SHOTS=/tmp/guide-shots python3 run_mock.py guide_shots   (Connie's pictures)
Each run adds its pictures and the boxes to point at to SHOTS/meta.json. Then tools/guide/annotate.py draws
the numbered arrows and tools/guide/build_guide.js makes the Word file."""
import json, os
OUT = os.environ.get('SHOTS', '/tmp/lsmock-shots') + '/'
META = {}
# Everything a callout must not cover: controls, plus every line of text (so a number never hides a word).
OBS_JS = """(sel) => { const root = document.querySelector(sel); const out = [];
  root.querySelectorAll('button,input,select,textarea').forEach(e => { if (e.offsetParent) { const r = e.getBoundingClientRect(); out.push([r.x, r.y, r.width, r.height]); } });
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n);
    for (const r of rg.getClientRects()) if (r.width > 2) out.push([r.x, r.y, r.width, r.height]); }
  return out; }"""


def box(pg, sel):
    if isinstance(sel, (list, tuple)):  # one box around several controls
        bs = [box(pg, x) for x in sel]
        x0 = min(b[0] for b in bs); y0 = min(b[1] for b in bs)
        return [x0, y0, max(b[0] + b[2] for b in bs) - x0, max(b[1] + b[3] for b in bs) - y0]
    b = pg.locator(sel).first.bounding_box()
    return [b['x'], b['y'], b['width'], b['height']]


def shot(pg, name, clip_sel, marks, below=0):
    pg.wait_for_timeout(500)
    c = box(pg, clip_sel)
    pad = 90
    clip = [max(0, c[0] - pad), max(0, c[1] - 20), c[2] + 2 * pad, c[3] + 40 + below]  # below: room under a small box for its numbers
    pg.screenshot(path=OUT + name + '.png', clip=dict(zip(['x', 'y', 'width', 'height'], clip)))
    obs = pg.evaluate(OBS_JS, clip_sel)
    META[name] = {'clip': clip, 'marks': [[mk[0], box(pg, mk[1])] + list(mk[2:]) for mk in marks], 'obs': obs}


def raw(pg, name, clip, marks, obs_sel):
    pg.screenshot(path=OUT + name + '.png', clip=dict(zip(['x', 'y', 'width', 'height'], clip)))
    obs = pg.evaluate("(sel) => [...document.querySelectorAll(sel)].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })", obs_sel)
    META[name] = {'clip': clip, 'marks': marks, 'obs': obs}


def ca_pictures(pg):
    # 1. Where the button is: the middle of the dark top bar
    ca = box(pg, '#lsca-btn')
    raw(pg, 'c01_ca_button', [0, 0, 1440, 120], [[1, ca]], '#ls-main-header input, #ls-main-header .hr span')
    # 2. No group yet today: Make today's group (2.5.11: the box stays open)
    S['nosess'] = True
    pg.click('#lsca-btn'); pg.wait_for_timeout(700)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    shot(pg, 'c09_make', '#lsca', [[1, '#lsca-make']])
    pg.click('#lsca-make'); pg.wait_for_timeout(4000)
    shot(pg, 'c10_made', '#lsca', [[1, '#lsca-msg', 'right']])
    # 3. Attendance
    pg.click('#lsca-who'); pg.wait_for_timeout(300)
    pg.click('#lsca [data-chip="3"]'); pg.wait_for_timeout(300)
    shot(pg, 'c02_attendance', '#lsca', [[1, ['#lsca-date', '#lsca [data-prog="IOP"]']], [2, '#lsca-all'], [3, '#lsca-who', 'top'], [4, '#lsca [data-chip="3"]'], [5, '#lsca-saveatt']])
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(3500)
    # 3. Group note
    pg.fill('#lsca-topic', 'Relapse prevention')
    pg.fill('#lsca-summary', 'Five members attended. The group focused on relapse triggers and coping skills.')
    pg.fill('#lsca-group', 'The group began with a check-in. Members then reviewed common relapse triggers and practiced a grounding skill. The group ended with a short goal for the evening.')
    pg.fill('#lsca [data-line="1"]', 'Demo named two triggers and practiced the grounding skill.')
    pg.fill('#lsca [data-line="2"]', 'Tess listened and shared one coping skill.')
    pg.select_option('#lsca [data-part="2"]', 'Passive')
    pg.fill('#lsca [data-line="4"]', 'Cal led the check-in and gave feedback to peers.')
    pg.check('#lsca [data-obj="1:301"]'); pg.check('#lsca [data-obj="4:321"]')
    # 2.5.7: clicking out of a box saves it; the bar at the top shows Saved.
    pg.press('#lsca [data-line="4"]', 'Tab'); pg.wait_for_timeout(5000)
    pg.evaluate("document.getElementById('lsca').scrollTop = 0")
    shot(pg, 'c03_groupnote', '#lsca', [[1, '#lsca-topic'], [2, '#lsca-summary'], [3, '#lsca-group'], [4, '#lsca-status', 'right'],
                                        [5, ['#lsca [data-part="2"]', '#lsca [data-part="2"] ~ a'], 'right'], [6, '#lsca [data-line="2"]'], [7, '#lsca [data-obj="2:311"]', 'left'], [8, '#lsca-savenotes']])
    # 2.5.9: someone else changed a note while the box was open: the yellow box, nothing overwritten
    for nid, n in S['notes'].items():
        if n['cid'] == 2: n['data'] = n['data'].replace('Tess listened and shared one coping skill.', 'Tess shared two coping skills and asked for feedback.')
    S['other_name'] = 'Connie Taute'
    pg.fill('#lsca [data-line="2"]', 'Tess listened, shared one coping skill and named a trigger.')
    pg.press('#lsca [data-line="2"]', 'Tab'); pg.wait_for_timeout(5000)
    if pg.locator('#lsca-conf-2').count():
        pg.locator('#lsca-conf-2').scroll_into_view_if_needed(); pg.wait_for_timeout(400)
        shot(pg, 'c11_yellow', '#lsca-conf-2', [[1, '#lsca [data-conf-load="2"]'], [2, '#lsca [data-conf-keep="2"]']], below=150)
        pg.click('#lsca [data-conf-keep="2"]'); pg.wait_for_timeout(4000)
    pg.click('#lsca-savenotes'); pg.wait_for_timeout(5000)
    # 4. Individual notes
    shot(pg, 'c04_individual', '#lsca', [[1, '#lsca [data-ind="1"]']])


def connie_pictures(pg):
    # Connie's buttons at the bottom right: her own for C.A. above the row, and Review & sign
    bar = box(pg, '#lsfp-bar'); ca = box(pg, '#lsca-btn')
    clip = [bar[0] - 40, ca[1] - 30, 1440 - bar[0] + 40, bar[1] + bar[3] - ca[1] + 50]
    raw(pg, 'c08_connie_buttons', clip, [[1, ca], [2, box(pg, '#lsrv-btn')]], '#lsfp-bar button')
    # Write the day's notes the quick way so there is something to review
    pg.click('#lsca-btn'); pg.wait_for_timeout(700)
    pg.click('#lsca [data-prog="IOP"]'); pg.wait_for_timeout(1500)
    pg.click('#lsca-who'); pg.wait_for_timeout(300)
    pg.click('#lsca [data-chip="3"]'); pg.wait_for_timeout(300)
    pg.click('#lsca-saveatt'); pg.wait_for_timeout(3500)
    pg.fill('#lsca-topic', 'Relapse prevention')
    pg.fill('#lsca-summary', 'Five members attended. The group focused on relapse triggers and coping skills.')
    pg.fill('#lsca-group', 'The group began with a check-in. Members then reviewed common relapse triggers and practiced a grounding skill. The group ended with a short goal for the evening.')
    pg.fill('#lsca [data-line="1"]', 'Demo named two triggers and practiced the grounding skill.')
    pg.fill('#lsca [data-line="2"]', 'Tess listened and shared one coping skill.')
    pg.fill('#lsca [data-line="4"]', 'Cal led the check-in and gave feedback to peers.')
    pg.click('#lsca-savenotes'); pg.wait_for_timeout(5000)
    pg.click('#lsca-x'); pg.wait_for_timeout(300)
    # one note misses its own line, so the review list shows a flag
    for nid, n in S['notes'].items():
        if n['cid'] == 4: n['data'] = n['data'].split('Individual participation and response:')[0] + 'Individual participation and response: '
    pg.click('#lsrv-btn'); pg.wait_for_timeout(700)
    pg.click('#lsrv-find'); pg.wait_for_timeout(4000)
    shot(pg, 'c05_review_list', '#lsrv', [[1, '#lsrv-date'], [2, '#lsrv input[value="all"]'], [3, '#lsrv-find'], [4, '#lsrv-start']])
    pg.click('#lsrv-start'); pg.wait_for_timeout(800)
    shot(pg, 'c06_review_note', '#lsrv', [[1, '#lsrv-reload'], [2, '#lsrv-skip'], [3, '#lsrv-sign']])
    pg.click('#lsrv-sign'); pg.wait_for_timeout(3000)
    for _ in range(6):
        t = pg.inner_text('#lsrv')
        if 'NO LINE' in t and pg.locator('#lsrv-ovr').count(): break
        if pg.locator('#lsrv-skip').count(): pg.click('#lsrv-skip'); pg.wait_for_timeout(500)
    shot(pg, 'c07_review_flag', '#lsrv', [[1, '#lsrv-ovr'] if pg.locator('#lsrv-ovr').count() else [1, '#lsrv-sign']])


def steps(pg):
    pg.set_viewport_size({'width': 1440, 'height': 1650})
    pg.wait_for_timeout(800)
    if pg.locator('#lsrv-btn').count():
        connie_pictures(pg)
    else:
        ca_pictures(pg)
    path = OUT + 'meta.json'
    old = json.load(open(path)) if os.path.exists(path) else {}
    old.update(META)
    json.dump(old, open(path, 'w'), indent=1)
    print('pictures:', sorted(META))
