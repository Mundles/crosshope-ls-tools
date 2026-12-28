# Practice copy of LightningStep (mock) for the userscripts

`run_mock.py` answers every LightningStep call the scripts make from an in-memory state with four made-up
people (19 with `MANY=1`, a full PHP day; with `BOTH=1` Demo and Tess are in an IOP group and Bea and Cal in a PHP group the same day), so the C.A. panel and Review & sign can be clicked through end to end with no network and no real data.
`bash tests/mock/run_all.sh` runs the flows below and checks each result (`VERIFY: PASS`).

| Flow | What it proves |
|---|---|
| `flow_switch` | Absent → Here and Here → Absent after notes were written; the absent note gets the absence line, N/A and no objectives (2.5.1) |
| `flow_reason` | Why someone wasn't there (2.9.0): a reason picked in step 1 goes on the absence note ("Client was absent from group today (excused). Reason: Hospital."); an excused reason is dropped when the mark becomes unexcused; Other takes typed text; a step-2 change saves by itself; Not known yet takes the reason off; a reason already on a note (Tamara's) is kept when this tab has no pick for that person. Run with C.A. Tools too |
| `flow_reason_kept` | A picked reason only waits until it is on the note (2.9.1, from the live test 17 Dec 2026): after Tamara's Morning check changes the reason, Check again keeps hers (it used to put the old pick back); step 1 shows the reason already on a saved absence; a step-1 pick on a note someone changed meanwhile gets the yellow box, and Load their version drops the pick; a step-1 pick with nobody in between saves on entering step 2; a pick made before someone else changed the mark is dropped with a "Theirs is kept" line; no picks left waiting. Run with C.A. Tools too |
| `flow_reason_away` | The three away reasons (2.9.3): Psychiatric or detox stay, Jail or lockup and Out of town (family visit) are on the excused list only, and each goes on the absence note word for word ("... (excused). Reason: Jail or lockup."), the words the CEO dashboard reads to leave away days out of Showed up; a step-2 change to another away reason saves by itself. Run with C.A. Tools too |
| `flow_take_attendance` (`BOTH=1`) | Take attendance (2.11.0, Mendy 28 Dec 2026): today's PHP and IOP groups in one list. Neither group made: one Start makes both with one question. Everyone here, then Tess absent unexcused (No call, no show) and Bea absent excused (Hospital): one Save marks all four in their own groups and puts the absence line with the reason on both notes at once (N/A). An unsaved pick survives a page change; for C.A. doesn't open over it; Bea comes late (Here, Save: same note, the line comes off); a reason change follows to the note; someone else's change to the note is kept (her pick dropped); Write the PHP notes opens for C.A. on PHP, step 2. Run with C.A. Tools too |
| `flow_ta_review` (`BOTH=1`) | Take attendance review fixes (2.11.0, before release): a kept pick is dropped when someone else re-marks the person or changes the absence note before Save (theirs shows, a line says so); someone on both the PHP and IOP census that day can't be marked; a late arrival on a signed absence note is refused; a reason pick on a note with the group writing is refused once and dropped; a mark that takes while LightningStep answers 504 still gets its absence line and is never called someone else's change (second review). Run with C.A. Tools too |
| `flow_ta_safe` (`BOTH=1`) | Take attendance safeguards (2.11.0): two PHP groups lock PHP while IOP works; someone marked by someone else between loading and Save is left alone; one button with both scripts; with `TODAY=2026-12-24` no Start on a clinic holiday |
| `flow_rv_cross_kind` | Review 17 Dec (2.9.2): Here to Absent excused with Hospital picked, then someone else marks Absent unexcused first. Her mark is refused, the note gets the plain unexcused line (never Hospital), and a "Theirs is kept" line shows. Run with C.A. Tools too |
| `flow_rv_keepmine_reason` | Review 17 Dec (2.9.2): a step-2 pick on a note Tamara changed meanwhile gets the yellow box; Keep mine puts her reason on. Run with C.A. Tools too |
| `flow_rv_step1_close` | Review 17 Dec (2.9.2): a reason picked in step 1 for someone already saved absent goes on the note at once, so closing the panel can't lose it. Run with C.A. Tools too |
| `flow_rv_unsaved_mark` | Review 17 Dec (2.9.2): an unsaved mark click in step 1 doesn't make a step-2 pick look like someone else's change. Run with C.A. Tools too |
| `flow_php` (`PROG=PHP`) | A PHP day: real PHP notes store service 0 and are not refused (2.5.3), and every note save sends service 0 back unchanged |
| `flow_existing` | Notes that already have text: own-shape notes rewritten, hand-written kept, a note naming the other program's service refused |
| `flow_ind` | Start individual note opens the new-note address in a new tab |
| `flow_cs` | Continued Stay button (2.8.0): asks Mental health or Substance use; closes on Escape, x, the button or Open a form with no Escape listener left behind; a double-click on the button leaves it open and a double-click on a choice stays on that form; switching to the other Continued Stay form inside the picker isn't remembered; goes to the MH form's (588) and the ASAM form's (589) create links (the practice chart lists ASAM first); leaves the form Open a form remembers alone |
| `flow_dblclick` | Double-click guard (2.8.1): a double-click on Open a form leaves it open; a double-click on the picker's x closes it and the rest of the double-click never reaches the page under it; single clicks and Enter still work; LightningStep's own double-clicks go through; installed once; a double-click on a picker patient row never reaches the page; a double-click on the side-menu group link runs the duplicate-group check once |
| `flow_rowfit` | Connie's button row (2.7.0) on a chart page and home at 1920 to 1280 px: no button text wraps, the row stays on screen, for C.A. sits above it, Open a form stays bottom right |
| `flow_caonly`, `flow_both` | C.A. Tools alone shows one button, in the middle of the top bar (20px, panel opens below it; bottom right on a page with no top bar); with LS Forms installed too, still one button |
| `flow_badge` | Count on Connie's Review & sign button (2.5.5): group notes waiting for her Sign and lock; red with the age once one is from a past day |
| `flow_autosave` (`MANY=1 PROG=PHP`) | Step 2 saves by itself (2.5.7): click-out saves the group text into all 18 present notes, one patient's line saves alone, participation and an objective save on pick, closing the panel saves typed text, the status bar stays in view at the bottom of a 19-person list, and the warning shows next to the button. Nothing signed. The practice day is today in Central time (`TODAY=` to pin it) |
| `flow_ga_msg` (`MANY=1 PROG=PHP`) | Group attendance on a 19-person day: a mark at the bottom of the list answers in a message that stays in view (2.5.8; Review & sign's message is sticky the same way) |
| `flow_conflict` (`MANY=1 PROG=PHP`) | Overwrite guard (2.5.9): someone else changes two notes and the topic; the next click-out doesn't overwrite them, yellow boxes say whose login and when; Keep mine replaces, Load their version loads |
| `flow_race` | Two people at once (2.5.9): Group attendance and C.A. step 1 re-check live marks before saving (no second mark, yellow warning); Review & sign warns on a note changed in the last 15 minutes |
| `flow_kw_note` | LightningStep's own Individual Note page (2.6.0): a box saves when she pauses (no click-out, Save or Service); leaving with a box not taken asks first and keeps it; "Pick up where you left off" on the next page opens the note and it goes in; signed out ("Unauthorized.", alert, reload) it comes back after sign-in; a box changed meanwhile gets the yellow box, nothing written over; the Service hint. Run with both scripts too: one status, once |
| `flow_kw_group` | LightningStep's own group note page (2.6.0): typing saves the note the way Save does, never signing even with Sign and Lock ticked; someone else's newer change is never written over (yellow box, Put mine back) |
| `flow_kw_rescue` | The C.A.'s step 2 writing that hadn't reached LightningStep when the tab closed (2.6.0): a new tab shows "Pick up where you left off"; its button opens that day's group and the writing saves |
| `flow_kw_step3` | Step 3 lists the individual notes still open on this login (2.6.0): written (pick the Service) or blank |
| `flow_kw_loop` | Scripts run on every page load (like Tampermonkey). After LightningStep refuses a box ("Unauthorized.", its alert and reload), the reload doesn't send it again by itself (2.6.1: that repeated the alert and reload); a yellow box asks; Put mine back saves it. The Pick up bar drops a copy LightningStep already has |
| `flow_rev5_*` | Fresh-eyes review of 2.6.0 (fixed in 2.6.1): typing in a box before the kept copy is looked at no longer erases it (held, yellow box, Put mine back saves it); the group note page posts the note as just read with only her text and topic set (someone else's participation stays); typing during that save isn't taken for someone else; another login on the same tab never sees or saves the last login's copy |
| `flow_rev6_*` | Second fresh-eyes review (fixed in 2.6.1): newer unsent typing in a box that already has a held version is kept too (each version listed, each can be put back); a second tab only reading the same day no longer deletes the first tab's rescue copy, and once the first tab is gone (15 s quiet) the bar offers it; Back after leaving sends the text Chrome refilled instead of dropping it |
| `flow_safe_holiday` (`TODAY=2026-12-24 PROG=PHP`) | Safeguards against the wrong day (2.10.0, after Wednesday's attendance went on a group made on Christmas Eve, 24 Dec 2026): on a closed day the box shows TODAY and "Clinic closed: Christmas Eve", has no Make button, and Group attendance refuses Make too; the last open day (no group) shows as not finished with a Go to button; on that day the box makes its group the way LightningStep's own page does (create, then the date box moves it), and marks and notes land on that day; back on today the day shows its notes as not written. Run with C.A. Tools too |
| `flow_safe_lastday` (`TODAY=2026-12-22 PROG=PHP`) | The last open day not finished on an ordinary day (2.10.0): people not marked (demo patients never count), notes not written (Check again reads it fresh), a WAIT before Save attendance and before Make on today, an older day offers no Make ("Ask Mendy for this day"), and a date move LightningStep refuses says the group is still on today and to tell Mendy. Run with C.A. Tools too |
| `flow_safe_review` (`TODAY=2026-12-22 PROG=PHP`) | The 2.10.0 review findings (24 Dec 2026), one case each: a past-day Make that LightningStep made but didn't answer (found on today, a second click makes nothing), create answering with today's existing group (nothing moved), typing kept while the last-day check finishes, a pick during the check's wait ignored so the question matches the save, no marker left after a past-day Make that worked, a refused date move then a second click, someone on the group's list but not the census ("nothing to mark"), and a failed check shown as "Couldn't check". Run with C.A. Tools too |
| `flow_ca` | Screenshots of the whole C.A. run, no checks |
| `guide_shots` | The pictures for the C.A. guide (run once with `SCRIPTS=ca/ca-tools.user.js`, once with `SCRIPTS=ls-forms.user.js`); see `tools/guide/` |

**Batches (24 Dec 2026):** GitHub runs the flows in 6 batches side by side (about 12 minutes instead of 57). `SHARD=i SHARDS=n bash run_all.sh` runs every n-th flow starting at flow i (0-based); with neither set it runs them all. The run passes only when all 6 batches pass (the "all batches passed" job).

**Clock (2.10.0):** on a weekend or clinic holiday, or with `TODAY=`, the practice browser's clock is pinned to the practice day (the scripts refuse Make on a closed day). Playwright's pinned clock breaks Back (bfcache) flows, so a flow that sets `NO_PIN = True` keeps the real clock (`flow_rev6_back`, `flow_rev7_back_conflict`).

Settings: `SCRIPTS` (comma list of script paths, relative to the repo), `PROG` (IOP or PHP), `TODAY` (pins the browser's clock to that day, 10:00 AM Central; a run on a weekend or clinic holiday pins itself to the last open day, since 2.10.0 refuses Make on a closed day), `CHROME` (Chrome path),
`SHOTS` (where screenshots go). Needs `pip install playwright` and Chrome or `playwright install chromium`.

## The C.A. guide (Word + PDF)

```bash
rm -rf /tmp/guide-shots
SCRIPTS=ca/ca-tools.user.js SHOTS=/tmp/guide-shots python3 run_mock.py guide_shots
SCRIPTS=ls-forms.user.js     SHOTS=/tmp/guide-shots python3 run_mock.py guide_shots
SHOTS=/tmp/guide-shots OUT=/tmp/guide-pics python3 ../../tools/guide/annotate.py
PICS=/tmp/guide-pics OUT=/tmp/guide-out node ../../tools/guide/build_guide.js
soffice --headless --convert-to pdf --outdir /tmp/guide-out "/tmp/guide-out/CrossHope Group Notes Guide - for CA and Review and Sign.docx"
```
`tools/guide/dock_icon.png` is the LightningStep icon in Christy's Dock (8 Dec 2026). A mark can name its number's side
(`[3, '#lsca-who', 'top']`) when the picture is crowded.

## What the practice copy can't prove (8 Dec 2026)
The live end-to-end tests (Christy's Chrome, Connie's login) were on IOP: Demo W. (client 817) is only on the IOP census
(admission 1053), so nothing can be marked in a PHP group for him. PHP is covered here, read only on the real 12/04 PHP
group, and by the real note form (PHP and IOP group-note forms have the same fields; `service_id` is a hidden field,
PHP 0, IOP 20). A live PHP run needs a demo PHP admission, or a watched first real PHP run with read-backs.
- `flow_rev7_back_conflict`: Back after a failed save when someone else changed the box: yellow box, box shows LightningStep's text, nothing sent (2.6.1 review 3).
- `flow_rev7_scriptfill`: a page script fills a box, then Back and reload with no typing: nothing sent, no copy, no yellow box (2.6.1 review 3).
