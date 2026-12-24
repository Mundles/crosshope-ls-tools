# LS Forms and C.A. Tools 2.10.0: safeguards against the wrong day (24 Dec 2026)

Branch `safeguards-2.10.0`. **Not on main yet** (Tampermonkey installs from main). Labels: V verified (how), P
previously confirmed (doc), U unverified.

## Why
On Christmas Eve 2026 (a clinic holiday) the C.A. opened "for C.A." to finish the day before. The box opens on today,
so a group was made for today and that day's attendance went on it. The day before had no groups in LightningStep at
all, and for a past day the box could only say "Only today's group can be made here. Ask Mendy for a past day."
(V, 2.9.3 code). It was fixed by hand the same day. Details with patients are in the private project notes, never here
(this repo is public).

Mendy (24 Dec, 2:50 PM ET): safeguards, flag it when the day before wasn't done right, record on screen, click
through end to end on demo patients, PHP and IOP, and check billing.

## What changed (both scripts; Connie's LS Forms has the same "for C.A." box)
| | What she sees |
|---|---|
| A | "Showing PHP, Wednesday 12/23/2026" with a green **TODAY** or orange **PAST DAY** badge, and a red **Clinic closed: Christmas Eve** (or Sunday) badge on a closed day. Connie's Group attendance shows the weekday and badges too. |
| B | On a closed day (not the day after Thanksgiving: it's open) there is no Make button ("The clinic is closed today (Christmas Eve), so there is no group to make. Taking attendance for an earlier day? Pick that day above."). Make itself refuses a closed day in both boxes. Same list as Tamara's Morning check (Office Tools 0.6.3 `mcHolidays`) and Abigail's dashboard. |
| C | A yellow banner when the last open day before the day shown isn't finished, for both programs: no group, two groups, people on the census not marked, Present notes with no text. Demo patients never count. "Go to Wednesday 12/23/2026" button. Make (today) and Save attendance (today) ask with "WAIT: Wednesday 12/23/2026 isn't finished (...)" first; Save also warns on a closed day. |
| D | On the last open day, if it has no group: **Make Wednesday 12/23/2026's PHP group**. Same two calls as LightningStep's own group page (create, then the page's date box). A refused date move says the group is still on today, not to mark anyone, and to tell Mendy; Make stays shut for both days in that browser. Older days still say "Ask Mendy for this day". |
| E | Someone on a past day's group list who wasn't on that day's census, unmarked and with no note: "Not on the PHP census that day, so there is nothing to mark." (was "Ask Mendy"). Marked or with a note: still "Ask Mendy". |

## Tests
- Practice copy: `flow_safe_holiday` (TODAY=2026-12-24) and `flow_safe_lastday` (TODAY=2026-12-22), each with LS
  Forms and with C.A. Tools: all PASS locally (V). The mock now has a last open day with its own group, a movable
  group date and a pinned clock; a run on a weekend or holiday pins itself to the last open day (today is a holiday).
- Older flows run locally on the new code: flow_rev4_make (both scripts), flow_rev4_resume, flow_onscreen,
  flow_caonly, flow_both, flow_badge, flow_reason, flow_switch, flow_php: PASS. flow_race failed once because the
  mock's "changed 2 minutes ago" used the real clock while the browser was pinned; fixed (`now_ct()`), PASS (V).
- Full suite on GitHub Actions: see the run for the branch head.

## Live tests (main Playwright Chrome, Mendy's login, branch code pinned by commit de05f6c)
1. Today, real data, read only (V): TODAY + "Clinic closed: Christmas Eve", no Make button, and the banner's counts
   for the day before matched the records exactly (people not marked, notes not written, per program; demo patients
   left out). Go to that day: PAST DAY, both groups shown with their saved marks. No write requests (V, request log).
2. Practice groups on Sunday 12/20 made with the recorded route (PHP 1764, IOP 1765, Connie provider). In the box:
   - PHP, Demo P. Here: the Save question began "WAIT: the clinic is closed on Sunday 12/20/2026 (Sunday)."; step 2
     autosave "Saved to LightningStep at 3:31 PM"; note 6968 read back: dated 12/20, group 1764, group text plus
     "Individual participation and response: TEST line for Demo P.", Active/Engaged, unsigned (V).
   - IOP, Demo W. Absent excused, reason Hospital: note 6969 read back "Client was absent from group today
     (excused). Reason: Hospital.", N/A, service 20, unsigned (V).
   - Billing: Demo P. attendance 4387 ($750, not charged) in the Charges Queue, `charges_hold_list` "hold" until
     Connie signs; Demo W. absent: no live attendance row; no charges, no claims (V).
   - Cleanup: notes 6968 and 6969 retired (attendance unmarked), sessions 1764 and 1765 retired, 12/20 has no
     session, marks or queue rows; the test tabs' `lsca-` storage cleared and the tabs closed (V).
3. The D button itself wasn't clicked live: no real last open day lacks a group now (Wednesday's were made by hand),
   and moving the browser's clock in the shared Chrome is unsafe (below). Its two calls are the recorded ones and were
   used for real on Wednesday IOP 1763; its logic is proven in the practice copy (made, moved once, refused move).

## Fresh-eyes review (24 Dec, afternoon) and what changed after it
- Must fix, all fixed: (1) a past-day Make whose create failed after LightningStep made the group could let a second
  click make another; (2) nothing checked that create answered with a new group (it can answer with today's own);
  (3) the background last-day check redrew the whole box and took away what she was typing.
- Should fix, fixed: Save attendance built its lists before the check finished (a pick during the wait could save
  something the question didn't show); the today marker could stay stuck; the census is now read for any day (a
  moved group lists today's census); the last-day result is cached and cleared after saves; a failed check now says
  "Couldn't check" instead of looking finished; `flow_rev_rvsign` used the real clock (fails on closed days).
- Nits taken: Present with a retired or missing note counts as "here with no note"; "Make past day" isn't offered
  when the program had nobody on the census; the practice Chrome can't reach the real tenant
  (`--host-resolver-rules`); the shared leave check for Go to.
- New practice flow `flow_safe_review` (8 cases, one per finding), both scripts: PASS locally (V). Commit e695a2c.

## Second review (24 Dec, 4:30 PM) and fixes
- Must fix, fixed: when create's answer is lost (a slow 504) LightningStep can still make the group a moment later.
  The box looked at today's list once, right away, said "nothing was made, you can try again", and a second click
  made a second group. Now it looks twice (3 seconds apart); if a new group shows it says so; if not, Make stays held
  ("Wait 2 minutes, then click Make again: the box looks first and won't make a second group").
- Should fix, fixed: a "number not known" hold never cleared (Make today shut all day). The hold now keeps today's
  group list from just before the create; the next look settles it (a new group is the one; nothing new after 2
  minutes clears it). One hung last-day read held Save and Make: they now wait at most 10 seconds ("LightningStep was
  too slow to answer"), and Check again drops the hung check.
- Nits taken: a check started before a save no longer refills the cache after it; a Make-today marker whose group
  shows on today no longer blocks the past-day Make; a group is moved only when it's new in today's Cross Hope list for
  that program; stale comments; the practice Chrome also gets `--no-proxy-server`.
- Not found: saveAtt (question always matches the save, busy always released), banner typing and focus, cache key,
  Make today after a past-day Make that worked. Holiday list JS vs the practice copy's Python: 0 mismatches 2024-2040.
- `flow_safe_review` now has 13 cases (5 new): PASS locally (V).
- Live: the changed paths are past-day Make and the -1 hold, which can't be clicked live today (Wednesday has its
  groups). The live pass below (autosave, pick up, PHP, IOP, billing) ran on e695a2c; those paths didn't change.

## Final live pass on the reviewed code (commit e695a2c, 24 Dec, 4:00 to 4:12 PM ET)
- Today, read only: TODAY + "Clinic closed: Christmas Eve", no Make button, Wednesday banner with the right counts (V).
- Practice groups on Sunday 12/20 made with the connector (PHP 1766, IOP 1767, Connie provider), demo patients only:
  - PHP: group text typed with real keys; "Saved to LightningStep at 4:05 PM" while she's still in the box (focus
    kept); note 6970 read back dated 12/20, text there, unsigned (V).
  - Pick up where you left off: typed Demo P.'s own line and closed the tab before it saved; the server didn't have
    it; a new tab showed "Pick up where you left off ... Open: PHP group notes for 12/20"; Open put the line back,
    saved it (4:09 PM) and cleared the kept copy; note 6970 read back with the line (V). Note for testers: the new
    tab must have a different `window.name` from the closed one, or the bar is (rightly) left to the old tab.
  - IOP: Demo W. Absent excused, reason Hospital; the question began "WAIT: the clinic is closed on Sunday
    12/20/2026"; note 6972 "Client was absent from group today (excused). Reason: Hospital." (V).
  - Billing: Demo P. attendance 4388 in the Charges Queue on hold until Connie signs; Demo W. no live attendance
    row; no charges, no claims (V).
  - Cleanup: notes 6970 (attendance unmarked) and 6972 retired, sessions 1766 and 1767 retired; 12/20 has no session,
    marks or queue rows; test tabs' storage cleared and tabs closed (V).
- During the pass the main Chrome's LightningStep sign-in dropped once (no logout in the sign-in log; cause not
  tested). Signed back in with `sign_in_chrome` (lightningstep, main), JOB OK.
- Her installed 2.9.3 opened read only on Wednesday 12/23: both groups there with Connie as provider, saved marks
  showing (V). On today it still offers "Make today's PHP group"; 2.10.0 removes that on closed days.

## Found on the way
- **Never shift the clock in a tab of the shared Playwright Chrome.** A test tab with `Date` moved to 11/30 was
  followed within a minute by every LightningStep tab in the main Chrome dropping to the sign-in page. Likely (U):
  LightningStep's idle timer shares a "last active" time between tabs. Signed back in with `sign_in_chrome`
  (lightningstep, main), JOB OK.
- **The day after Thanksgiving is open.** The first list counted it closed, but 11/27/2026 had real groups (sessions
  1612, 1613, V). Mendy (24 Dec): yes, 11/27 had groups. Taken off the list in both scripts and the practice copy
  (commit after e695a2c). Tamara's Morning check (Office Tools 0.6.3 `mcHolidays`) and Abigail's dashboard still
  have it and need the same change.
- A person whose group note was marked Entered in Error while the day's attendance stayed shows as "not marked" in
  the banner (the group page's own mark goes back to 0). That is a real gap to fix, so it's flagged on purpose.
- `ls_session_write` path mode reads a save that redirects to the form's `origin` (`/auth/login`) as "signed out";
  the group retire on 1759 had landed (connector v1.31 candidates item 15).

## Still to do
1. Full suite green on GitHub for commit e695a2c.
2. Mendy's yes, then fast-forward main; check raw main serves 2.10.0 for both scripts.
3. Staff computers: Christy's and Tamara's Tampermonkey check every 6 hours (P); Connie's copy was never confirmed.
4. Teams note to Christy, drafted for Mendy (last, after it's live).
