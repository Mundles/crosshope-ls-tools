# Making a group for a past day on LightningStep's own group page: recording (24 Dec 2026)

Main Playwright Chrome, Mendy's login, a tab of our own. Demo patients only for the test. Everything below was
verified from the network log and the tables (connector `group_attendance_check`, `table_export`).

## The route (the screen's own, two steps)
1. `GET /groupsession/create/<groupdef>` (PHP 37, IOP 2) answers 302 to `/groupsession/<id>/edit`. The group is made
   for **today**, provider = the login, PHP 9:00 to 15:00 / 360, IOP 10:30 to 13:30 / 180, IOP service 20 (PHP 0). It
   enrolls **today's** census for that program.
2. On that page the date box saves by itself on change:
   `POST /groupsession/autoupdategrpsession {doc_id, fieldname: "datedoc", fieldval: "YYYY-MM-DD", _token}` answers
   `{"responseText":"Success","fieldname":"datedoc","groupnotes":[],"duration":360}`.
   Provider the same way: `fieldname: "provider_id", fieldval: 218` answers `{"responseText":"Success","fieldname":"provider_id"}`.
   - The page's own limits (its script): no future date, no date older than `sessionDateLimit` = 365 days;
     `lockgrpsessiondatetime` = 0 on this tenant. A refusal answers `responseText: "Failed"` with a `message` and the
     stored `groupsession.datedoc`.
   - A reload shows `#datedoc` and `#savedDatedoc` at the new date. `/groupsession/listsupervisor` for the new day lists
     the group; today's list doesn't.

## What marking does on a moved group
- Session circle Present = `POST /groupsession/markattendii {attendancetype_id 1, groupsession_id, secprovider_id 0, client_id, doc_id 0}`.
  The note comes back dated the group's day (PHP note 6966: 2026-12-20, service 0, provider 218, staff 92; IOP note
  6967: 2026-12-20, service 20).
- Attendance rows land on the group's day: PHP 4383 (service and program 219, admission 1113, $750, not charged), IOP
  4384 (service and program 20, admission 1053, $500, not charged). Both sit in the Charges Queue at 0.00 hours until
  the note is signed. No charge is made.
- People enrolled from today's census who weren't on the census that day show up as `enrolled_not_on_census` (12/20
  PHP: clients 878 and 881, admitted after 12/20). They can't be marked and nothing bills for them.

## Cleanup
Notes 6966 and 6967 retired with attendance unmarked; sessions 1761 and 1762 retired (form post with `eieii=1,
action=eie`, opaque redirect). 12/20 read back: no session, no marks, no queue rows.

## Used for real
Wednesday 12/23 IOP group 1763 was made this way for Christy (Mendy: she should be able to open Wednesday and work as
normal): Connie as provider, 10:30 AM to 1:30 PM CT, 12 on the census and on the list, nobody marked, nobody enrolled
off the census.
