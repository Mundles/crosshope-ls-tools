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
| B | On a closed day there is no Make button ("The clinic is closed today (Christmas Eve), so there is no group to make. Taking attendance for an earlier day? Pick that day above."). Make itself refuses a closed day in both boxes. Same list as Tamara's Morning check (Office Tools 0.6.3 `mcHolidays`) and Abigail's dashboard. |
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

## Found on the way
- **Never shift the clock in a tab of the shared Playwright Chrome.** A test tab with `Date` moved to 11/30 was
  followed within a minute by every LightningStep tab in the main Chrome dropping to the sign-in page. Likely (U):
  LightningStep's idle timer shares a "last active" time between tabs. Signed back in with `sign_in_chrome`
  (lightningstep, main), JOB OK.
- **The holiday list counts the day after Thanksgiving as closed, but 11/27/2026 had real groups** (sessions 1612,
  1613, V). Make would be refused on that day next year. Mendy to decide whether the list is right (it also drives
  Tamara's Morning check and Abigail's dashboard). 11/25/2026 (Wednesday before Thanksgiving) has no Cross Hope group.
- A person whose group note was marked Entered in Error while the day's attendance stayed shows as "not marked" in
  the banner (the group page's own mark goes back to 0). That is a real gap to fix, so it's flagged on purpose.
- `ls_session_write` path mode reads a save that redirects to the form's `origin` (`/auth/login`) as "signed out";
  the group retire on 1759 had landed (connector v1.31 candidates item 15).

## Still to do
1. Fresh-eyes review findings, fixes, and the full suite green on the final commit.
2. Mendy's yes, then fast-forward main; check raw main serves 2.10.0 for both scripts.
3. Staff computers: Christy's and Tamara's Tampermonkey check every 6 hours (P); Connie's copy was never confirmed.
4. Teams note to Christy, drafted for Mendy (last, after it's live).
