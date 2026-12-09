# CrossHope LightningStep tools

Browser helpers for CrossHope staff in LightningStep (chtc.lightningstep.com). No patient data is stored here.

## LS Forms (`ls-forms.user.js`): Connie's full set

Adds buttons to the bottom right of LightningStep pages:
- **Open a form**: pick a form, type the patient's name or MRN, and the form opens on that patient's chart.
- **New patient**: paste the Teams VOB, drop the prescreen PDF, check one screen, Save. Enters the inquiry, payer, admission and allergies, then opens the Biopsych.
- **New letter**: opens a fresh copy of the CrossHope letterhead (logo, header, footer) in Word for the web. Each click makes a new file in SharePoint > Restaura BH > Documents > Arkansas Clinic > CrossHope Letters. The master in `_Template (do not edit)` never changes. Needs access to that folder.
- **Group attendance** (2.4.0, on every page, green): pick the day (today unless you pick another) and PHP or IOP. Everyone on that day's census is listed with **Present**, **Absent excused** and **Absent unexcused**. Present makes the group note (under your own name) and counts the day for billing; the **Open note** link opens it to write and sign. Changing a mark keeps the same note. Absent takes the day off the census and out of billing, and is refused once the day is billed. "(checked in)" means the front desk checked the patient in with Office Tools. **Mark the N not marked Present** marks everyone not marked yet in one go. If today's group isn't set up, **Make today's PHP (or IOP) group** makes it with you as the provider. Someone on the census but missing from the group list gets **Add to this group** (today only). A past day can't be marked for a patient whose newest admission started after that day (LightningStep would put the note on the newer admission); ask Mendy for those (2.4.1). When a day has two or more groups for the same program, marking is locked and the window lists the groups: tell Mendy which one stays (2.4.2).
- **Review & sign** (2.5.5, pink): for Connie. The button shows how many group notes wait for her Sign and lock (the same list as LightningStep's Unsigned Documentation), and turns red with the age once one is from a past day. It only shows; nothing is blocked. Pick one day (PHP, IOP or both) or **All unsigned (last 30 days)**, then **Find notes**. The list shows every group note not signed yet, with red flags: EMPTY (no group text), NO LINE (nothing after "Individual participation and response"), NO PARTICIPATION, SAYS ABSENT (marked here, note says absent), SAYS PRESENT (marked absent, note has a patient line), OBJECTIVES ON ABSENT (absent, but the note lists treatment plan objectives; signing is blocked until they're removed). **Start reviewing** shows one note at a time: read it, then **Sign and lock → next**. Sign is greyed out, with the reason, while a note is empty or has no participation, and for a login that isn't the group's provider. NO LINE can be signed with "Sign anyway". There is no sign-all. Right before signing it re-reads the note, and stops if anything changed.
- **for C.A.** (2.5.4, purple; in Connie's script it sits above the row, a little larger; in C.A. Tools it sits in the middle of LightningStep's dark top bar, next to Search): the day's group from start to finish. 1. **Attendance**: Everyone here, **Who wasn't there?** (tap the names), Save attendance. 2. **Group note**: the topic, the overall summary and the group text are written once and go into every present patient's note, with each patient's participation, own line and treatment plan objectives. Absent patients get the absence line and N/A, and any treatment plan objectives left from an earlier "Here" come off (2.5.1). Notes are **saved, never signed**. **Since 2.5.7 step 2 saves by itself**: each box saves to LightningStep as soon as the C.A. clicks out of it (like LightningStep's own fields), participation and objectives save on pick, typing that stops for 20 seconds saves, and closing the panel saves first. A bar at the top of the panel stays in view and says Saving / Saved at <time> / Not saved. The day tick box is gone; a banner names the group and day. Notes that are signed are never changed, and notes that already have text are changed only when "Replace it" is ticked. 3. **Individual notes**: opens each patient's Individual Note dated for the group's day (each click makes a new note). The same checks as Group attendance: two groups that day locks everything, a past day is refused for a patient with a newer admission, billed days can't go absent.
- **Second-group guard** (2.4.2, on every page): LightningStep's side-menu group names (PHP, IOP and the others) make a new group for today in one click. The script now checks first. If today's group with that name already exists, it says so and offers **Open today's group** instead. It never makes a second one. A group session page also shows a red banner when another group with the same name exists that day.
- **Treatment plans**: lists every PHP and IOP patient on the census who has no plan yet, whose review is overdue, or whose review is due this week, oldest first, with an Update plan now button on each row. The button turns red with a count when anything is missing or overdue. PHP reviews are counted every 20 weekdays, IOP every 30 days (settings at the top of the TP module).
- On a chart: **Ready for Assessment**, **Level of care** (step up/down, or fix a patient entered in the wrong program), **Discharge** and **ROI** (on every page: type a patient's name, pick them, click Create ROI. Makes LightningStep's unsigned Release of Information from the chart's own Consent to Add link and opens it to fill in and sign. Census patients with an active episode only). Buttons: MH Biopsych, SUD Biopsych, LOCUS, ASAM, CIWA-Ar, COWS, C-SSRS + Safety Plan, Safety Plan, Individual Note, Treatment Plan Review.

The C.A.'s own computer can install just the C.A. button: see [`ca/`](ca/README.md).

### Install (Chrome on Windows, once per computer)

1. Add **Tampermonkey** from the Chrome Web Store.
2. Right-click the Tampermonkey icon, choose **Manage extension**, and turn on **Allow User Scripts**.
3. On the same page, set **Site access** to **On specific sites** and add `https://chtc.lightningstep.com`.
4. Open [the install link](https://raw.githubusercontent.com/Mundles/crosshope-ls-tools/main/ls-forms.user.js) and click **Install**.
5. Open LightningStep. The **Open a form** button is at the bottom right.

### Updates

Tampermonkey checks this file for a higher `@version` and updates on its own. To get an update right away, click the Tampermonkey icon, then **Check for userscript updates**.

Only Mendy Teitlebaum approves changes to this repository.

## How the two scripts relate

`ls-forms.user.js` is where the code lives. `ca/ca-tools.user.js` is made from it by `python3 tools/build-ca.py`: run it after every change and commit both files. If both scripts are installed in one browser, the page still gets one **for C.A.** button and one second-group guard.

C.A. Tools (2.5.4) puts its button in LightningStep's empty `#header-middle` slot in the top bar (`#ls-main-header`), so it covers nothing and scrolls with the bar like Search; the panel opens just below it. A page without that bar gets the button at the bottom right.
