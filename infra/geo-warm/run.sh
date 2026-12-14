#!/bin/bash
# One warming session; each call takes the next node/family pair in turn.
# Lives in /opt/geo-warm on the runner.
set -u
cd /opt/geo-warm
exec 9>lock; flock -n 9 || exit 0

# free ports from any leaked previous session
pkill -f "ssh.*-D 127.0.0.1:39817" 2>/dev/null
pkill -f "famil[y].py" 2>/dev/null
sleep 1

mapfile -t NODES < <(grep -v '^#' nodes.conf)
n=$(cat turn 2>/dev/null || echo 0); echo $((n + 1)) > turn
i=$((n % (${#NODES[@]} * 2)))
FAM=$([ $((i % 2)) = 0 ] && echo 4 || echo 6)
IFS='|' read -r NAME IP CITY LOCALE TZNAME SPOTS KEY <<< "${NODES[$((i / 2))]}"
SPOT=$(tr ';' '\n' <<< "$SPOTS" | shuf -n1)

ssh -i "$KEY" -o StrictHostKeyChecking=accept-new -o ExitOnForwardFailure=yes -o ConnectTimeout=20 \
    -N -D 127.0.0.1:39817 root@"$IP" & SSH=$!
python3 family.py $FAM 39818 39817 & FRONT=$!
trap 'kill $SSH $FRONT 2>/dev/null; pkill -f "ssh.*-D 127.0.0.1:39817" 2>/dev/null; pkill -f "famil[y].py" 2>/dev/null; docker rm -f geo-warm 2>/dev/null' EXIT
sleep 6

# never start a browser on a dead chain: tunnel or front may have failed to bind
if ! curl -s --max-time 10 --socks5-hostname 127.0.0.1:39818 https://ipinfo.io/json | grep -q '"ip"'; then
    echo "$(date -u +%FT%TZ) $NAME v$FAM tunnel/family failed, skipping turn"
    exit 1
fi

mkdir -p data/"$NAME-v$FAM"
echo "$(date -u +%FT%TZ) $NAME v$FAM spot=$SPOT"
timeout -k 60 900 docker run --rm --name geo-warm --network host --memory 1500m --cpus 2 --shm-size 512m \
    -v /opt/geo-warm/data/"$NAME-v$FAM":/data -v /opt/geo-warm/warm.py:/app/warm.py:ro \
    -v /opt/geo-warm/captcha.key:/app/captcha.key:ro \
    -e CITY="$CITY" -e LAT="${SPOT%,*}" -e LON="${SPOT#*,}" \
    -e LOCALE="$LOCALE" -e TZ="$TZNAME" -e PROXY=socks5://127.0.0.1:39818 \
    -e TWOCAPTCHA_KEY="$(cat /opt/geo-warm/captcha.key 2>/dev/null)" geo-warm
RC=$?
echo "$(date -u +%FT%TZ) $NAME v$FAM exit=$RC"
# write status for the admin API
mkdir -p data
python3 -c "
import json, os, glob, datetime
f='data/status.json'
try: st=json.load(open(f))
except: st={}
st['${NAME}_v${FAM}']={'ts':'$(date -u +%FT%TZ)','exit':${RC},'city':'${CITY}','fam':${FAM}}
json.dump(st,open(f,'w'))
" 2>/dev/null || true
