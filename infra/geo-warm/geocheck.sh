#!/bin/sh
# What geo databases say about this server's IPv4 and IPv6. Read-only.
# Usage: sh geocheck.sh   (or: ssh root@node 'sh -s' < geocheck.sh)
j() { grep -oE "\"($1)\": *\"[^\"]*\"" | head -1 | sed -E 's/.*: *"//; s/"$//'; }
for v in 4 6; do
  ip=$(curl -$v -s -m 10 https://api64.ipify.org) || continue
  [ -n "$ip" ] || continue
  g() { curl -$v -s -m 15 -L "$@" 2>/dev/null; }
  google=$(g -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130" https://www.youtube.com/ | grep -oE '"(GL|countryCode)":"[A-Z]{2}"' | head -1 | cut -d'"' -f4)
  cf=$(g https://www.cloudflare.com/cdn-cgi/trace | sed -n 's/^loc=//p')
  # these accept any address in the path, so ask them about this one
  ipinfo=$(g "https://ipinfo.io/$ip/json" | j country)
  dbip=$(g "https://api.db-ip.com/v2/free/$ip" | j countryCode)
  ipwho=$(g "https://ipwho.is/$ip" | j country_code)
  ipapi=$(g "https://ipapi.co/$ip/country/" | grep -E '^[A-Z]{2}$')
  echo "v$v google=${google:-?} cloudflare=${cf:-?} ipinfo=${ipinfo:-?} dbip=${dbip:-?} ipwho=${ipwho:-?} ipapi=${ipapi:-?} ip=$ip"
done
