#!/bin/bash
# Practice copy of LightningStep (made-up people only, no network): runs the real userscripts through the C.A. and
# Review & sign flows and checks the result. Needs Python Playwright and Chrome (or Playwright's Chromium).
cd "$(dirname "$0")"; FAILED=""
run() { echo "=== $*"; env "$@" > /tmp/lsmock.out 2>&1; local rc=$?; grep -E "VERIFY|page errors|Traceback|Error" /tmp/lsmock.out | head -5; [ $rc -eq 0 ] || FAILED="$FAILED [$*]"; }
run python3 run_mock.py flow_switch
run PROG=PHP python3 run_mock.py flow_php
run python3 run_mock.py flow_existing
run python3 run_mock.py flow_ind
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_caonly
run SCRIPTS=ca/ca-tools.user.js PROG=PHP python3 run_mock.py flow_php
run SCRIPTS=ls-forms.user.js,ca/ca-tools.user.js python3 run_mock.py flow_both
run python3 run_mock.py flow_badge
run MANY=1 PROG=PHP SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_autosave
run MANY=1 PROG=PHP python3 run_mock.py flow_autosave
run MANY=1 PROG=PHP python3 run_mock.py flow_ga_msg
run MANY=1 PROG=PHP SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_conflict
run MANY=1 PROG=PHP python3 run_mock.py flow_conflict
run python3 run_mock.py flow_race
run MANY=1 PROG=PHP python3 run_mock.py flow_restore
run MANY=1 PROG=PHP SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_restore
if [ -z "$FAILED" ]; then echo "ALL MOCK FLOWS PASSED"; else echo "FAILED:$FAILED"; exit 1; fi
