# Practice copy of LightningStep (mock) for the userscripts

`run_mock.py` answers every LightningStep call the scripts make from an in-memory state with four made-up
people, so the C.A. panel and Review & sign can be clicked through end to end with no network and no real data.
`bash tests/mock/run_all.sh` runs the flows below and checks each result (`VERIFY: PASS`).

| Flow | What it proves |
|---|---|
| `flow_switch` | Absent → Here and Here → Absent after notes were written; the absent note gets the absence line, N/A and no objectives (2.5.1) |
| `flow_php` (`PROG=PHP`) | A PHP day: real PHP notes store service 0 and are not refused (2.5.3) |
| `flow_existing` | Notes that already have text: own-shape notes rewritten, hand-written kept, a note naming the other program's service refused |
| `flow_ind` | Start individual note opens the new-note address in a new tab |
| `flow_caonly`, `flow_both` | C.A. Tools alone shows one button; with LS Forms installed too, still one button |
| `flow_ca` | Screenshots of the whole C.A. run (for guides), no checks |

Settings: `SCRIPTS` (comma list of script paths, relative to the repo), `PROG` (IOP or PHP), `CHROME` (Chrome path),
`SHOTS` (where screenshots go). Needs `pip install playwright` and Chrome or `playwright install chromium`.
