#!/bin/zsh
# Test 1 soak: once a minute for N minutes, record whether the native shell
# is alive, and any fault or page error it logged. Usage: soak.sh [minutes]
MINUTES=${1:-30}
for i in $(seq 1 "$MINUTES"); do
  if pgrep -f "Astrum Native Test.app/Contents/MacOS" >/dev/null; then alive=alive; else alive=DEAD; fi
  issues=$(/usr/bin/log show --last 1m --predicate 'subsystem == "com.astrum.mac" AND messageType >= 16' --style compact 2>/dev/null | grep -c "shell")
  echo "$(date +%H:%M) minute $i: $alive, logged errors/faults: $issues"
  sleep 60
done
echo "soak finished"
