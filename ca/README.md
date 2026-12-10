# C.A. Tools (`ca-tools.user.js`)

The clinical assistant's own Tampermonkey script. It puts one button on LightningStep: **for C.A.** (purple, bottom right). It also has the second-group guard, so a click on a group name in LightningStep's side menu can't make a second group for today.

**for C.A.** runs the day's PHP or IOP group in three steps:
1. **Attendance**: Everyone here, **Who wasn't there?** (tap the names), Save attendance.
2. **Group note**: write the topic, the overall summary and the group text once. They go into every present patient's note, with each patient's participation, own line and treatment plan objectives. Absent patients get the absence line. Notes are saved, never signed.
3. **Individual notes**: opens each patient's Individual Note, dated for the group's day. Below the list, **Still open on this login** shows every individual note not signed yet: blank, no Service yet, or written (2.6.0).

**Since 2.6.0 what she types is kept everywhere:** on the Individual Note (and any form or group note page) each box goes to LightningStep a couple of seconds after she stops typing, leaving the page while a box hasn't gone asks first, and anything that didn't reach LightningStep comes back. A yellow **Pick up where you left off** bar at the top of LightningStep lists it, including step 2 writing that hadn't saved when the tab closed.

Connie reads and signs the notes with **Review & sign** in her full LS Forms script.

## Install (Chrome, once per computer)

1. Add **Tampermonkey** from the Chrome Web Store.
2. Right-click the Tampermonkey icon, choose **Manage extension**, and turn on **Allow User Scripts**.
3. On the same page, set **Site access** to **On specific sites** and add `https://chtc.lightningstep.com`.
4. Open [the install link](https://raw.githubusercontent.com/Mundles/crosshope-ls-tools/main/ca/ca-tools.user.js) and click **Install**.
5. Open LightningStep. The **for C.A.** button is at the bottom right.

Don't install it on Connie's computer: her LS Forms already has the same button.

## Updates

Tampermonkey checks the file for a higher `@version` and updates on its own. Click the Tampermonkey icon, then **Check for userscript updates**, to get an update right away.

**Don't edit `ca-tools.user.js` by hand.** It is made from `../ls-forms.user.js` by `python3 tools/build-ca.py`.

Only Mendy Teitlebaum approves changes to this repository.
