#!/bin/bash
# Practice copy of LightningStep (made-up people only, no network): runs the real userscripts through the C.A. and
# Review & sign flows and checks the result. Needs Python Playwright and Chrome (or Playwright's Chromium).
# Batches (24 Dec 2026): SHARD=i SHARDS=n runs every n-th flow starting at flow i (0-based), so n machines together run
# every flow once. GitHub runs 6 batches side by side (.github/workflows/mock-tests.yml). Locally, leave both unset to
# run them all.
cd "$(dirname "$0")"; FAILED=""; SHARD=${SHARD:-0}; SHARDS=${SHARDS:-1}; N=0; RAN=0
run() { local i=$N; N=$((N+1)); [ $((i % SHARDS)) -eq "$SHARD" ] || return 0; RAN=$((RAN+1))
  echo "=== $*"; env "$@" > /tmp/lsmock.out 2>&1; local rc=$?; grep -E "VERIFY|page errors|Traceback|Error" /tmp/lsmock.out | head -5; [ $rc -eq 0 ] || FAILED="$FAILED [$*]"; }
run python3 run_mock.py flow_switch
run python3 run_mock.py flow_reason
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_reason
run python3 run_mock.py flow_reason_kept
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_reason_kept
run python3 run_mock.py flow_reason_away
run BOTH=1 python3 run_mock.py flow_take_attendance
run BOTH=1 SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_take_attendance
run BOTH=1 SCRIPTS=ls-forms.user.js,ca/ca-tools.user.js python3 run_mock.py flow_ta_safe
run BOTH=1 TODAY=2026-12-24 SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_ta_safe
run BOTH=1 python3 run_mock.py flow_ta_review
run BOTH=1 SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_ta_review
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_reason_away
run python3 run_mock.py flow_rv_cross_kind
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rv_cross_kind
run python3 run_mock.py flow_rv_keepmine_reason
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rv_keepmine_reason
run python3 run_mock.py flow_rv_step1_close
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rv_step1_close
run python3 run_mock.py flow_rv_unsaved_mark
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rv_unsaved_mark
run PROG=PHP python3 run_mock.py flow_php
run python3 run_mock.py flow_existing
run python3 run_mock.py flow_ind
run python3 run_mock.py flow_cs
run python3 run_mock.py flow_dblclick
run python3 run_mock.py flow_rowfit
run SCRIPTS=ls-forms.user.js,ca/ca-tools.user.js python3 run_mock.py flow_rowfit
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
run python3 run_mock.py flow_rev_absent
run python3 run_mock.py flow_rev_keepmine
run python3 run_mock.py flow_rev_loadtheirs
run python3 run_mock.py flow_rev_readback
run python3 run_mock.py flow_rev_reopen
run MODE=again python3 run_mock.py flow_rev_reopen
run python3 run_mock.py flow_rev_rvsign
run python3 run_mock.py flow_rev_sessfield
run python3 run_mock.py flow_rev_session500
run python3 run_mock.py flow_rev_staleerr
run python3 run_mock.py flow_rev_step3
run python3 run_mock.py flow_rev_toggle
run python3 run_mock.py flow_rev_topic
run python3 run_mock.py flow_rev_untouched
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rev_reopen
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rev_keepmine
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rev_toggle
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rev_readback
run python3 run_mock.py flow_rev2_ltgt
run python3 run_mock.py flow_rev2_ownalarm
run python3 run_mock.py flow_rev2_refillover
run python3 run_mock.py flow_rev2_replaceload
run python3 run_mock.py flow_rev2_rvdouble
run python3 run_mock.py flow_rev2_sessreadfail
run python3 run_mock.py flow_rev2_signedvote
run python3 run_mock.py flow_rev2_typeduringread
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rev2_typeduringread
run python3 run_mock.py flow_rev3_expiredsave
run python3 run_mock.py flow_rev3_partialgroup
run python3 run_mock.py flow_rev3_partown
run python3 run_mock.py flow_rev3_sesserase
run python3 run_mock.py flow_rev3_sessfalseerr
run python3 run_mock.py flow_rev3_sessstale
run python3 run_mock.py flow_rev3_unreadclear
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rev3_sesserase
run MANY=1 PROG=PHP python3 run_mock.py flow_onscreen
run MANY=1 PROG=PHP SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_onscreen
run MANY=1 PROG=PHP python3 run_mock.py flow_rev4_make
run MANY=1 PROG=PHP SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rev4_make
run MANY=1 PROG=PHP python3 run_mock.py flow_rev4_resume
run MANY=1 PROG=PHP SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rev4_resume
run python3 run_mock.py flow_kw_note
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_kw_note
run SCRIPTS=ls-forms.user.js,ca/ca-tools.user.js python3 run_mock.py flow_kw_note
run python3 run_mock.py flow_kw_group
run python3 run_mock.py flow_kw_rescue
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_kw_rescue
run python3 run_mock.py flow_kw_step3
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_kw_step3
run python3 run_mock.py flow_kw_loop
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_kw_loop
run python3 run_mock.py flow_rev5_restore_race
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rev5_restore_race
run python3 run_mock.py flow_rev5_gn_stale
run python3 run_mock.py flow_rev5_gn_typeduring
run python3 run_mock.py flow_rev5_uid
run python3 run_mock.py flow_rev6_heldlost
run python3 run_mock.py flow_rev6_rescue_second
run SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_rev6_rescue_second
run python3 run_mock.py flow_rev6_back
run python3 run_mock.py flow_rev7_back_conflict
run python3 run_mock.py flow_rev7_scriptfill
# 2.10.0: safeguards against the wrong day (pinned days: Christmas Eve 2026 and an ordinary Tuesday)
run TODAY=2026-12-24 PROG=PHP python3 run_mock.py flow_safe_holiday
run TODAY=2026-12-24 PROG=PHP SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_safe_holiday
run TODAY=2026-12-22 PROG=PHP python3 run_mock.py flow_safe_lastday
run TODAY=2026-12-22 PROG=PHP SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_safe_lastday
run TODAY=2026-12-22 PROG=PHP python3 run_mock.py flow_safe_review
run TODAY=2026-12-22 PROG=PHP SCRIPTS=ca/ca-tools.user.js python3 run_mock.py flow_safe_review
WHICH=$([ "$SHARDS" -gt 1 ] && echo " (batch $((SHARD+1)) of $SHARDS: $RAN of $N flows)" || echo " ($RAN flows)")
if [ -z "$FAILED" ]; then echo "ALL MOCK FLOWS PASSED$WHICH"; else echo "FAILED$WHICH:$FAILED"; exit 1; fi
