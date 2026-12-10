#!/bin/bash
cd /tmp/claude-1000/s/537247185192/scratchpad/fork-a/EsportsClash.Web
O=/tmp/claude-1000/s/537247185192/scratchpad/fork-a-out
P="node --experimental-strip-types scripts/probe-decision-lifecycle.mjs"
jobs_list=()
jobs_list+=("$P --seeds=101,202 --rounds=8 --reassessment --waits --commit-ends --commitment --check-determinism --json=$O/determinism-101-202.json")
for scale in 1 0.5 2; do for seed in 101 202 303; do
  jobs_list+=("$P --seeds=$seed --rounds=16 --think-scale=$scale --reassessment --waits --commit-ends --commitment --json=$O/sweep-x$scale-s$seed.json")
done; done
printf '%s\n' "${jobs_list[@]}" | xargs -P 3 -I{} bash -c '{} > /dev/null 2>>'"$O"'/errors.log; echo "done rc=$? :: {}" >> '"$O"'/progress.log'
echo ALLDONE >> $O/progress.log
