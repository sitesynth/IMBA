#!/usr/bin/env python3
"""
Generates geoip-ru.srs from ipdeny.com CIDR lists (IPv4 + IPv6).
Format: SRS\x01 + zlib(header + IPv4_pairs + IPv6_section)
"""
import struct, zlib, ipaddress, urllib.request, ssl, io, sys

CTX = ssl.create_default_context()

def fetch(url):
    r = urllib.request.urlopen(url, timeout=30, context=CTX)
    return r.read().decode()

def merge_ranges(ranges):
    ranges.sort()
    merged = []
    for s, e in ranges:
        if merged and s <= merged[-1][1] + 1:
            merged[-1] = (merged[-1][0], max(merged[-1][1], e))
        else:
            merged.append([s, e])
    return merged

def parse_cidrs_v4(text):
    ranges = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        try:
            if '/' not in line:
                line += '/32'
            net = ipaddress.IPv4Network(line, strict=False)
            ranges.append((int(net.network_address), int(net.broadcast_address)))
        except Exception:
            pass
    return ranges

def parse_cidrs_v6(text):
    ranges = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        try:
            if '/' not in line:
                line += '/128'
            net = ipaddress.IPv6Network(line, strict=False)
            ranges.append((int(net.network_address), int(net.broadcast_address)))
        except Exception:
            pass
    return ranges

def build_srs(v4_cidrs_text, v6_cidrs_text):
    v4 = merge_ranges(parse_cidrs_v4(v4_cidrs_text))
    v6 = merge_ranges(parse_cidrs_v6(v6_cidrs_text))
    print(f"  IPv4: {len(v4)} диапазонов, IPv6: {len(v6)} диапазонов")

    buf = io.BytesIO()
    # Header: version=1, b1=0, type=6, b3=1, count=len(v4) as uint64
    buf.write(bytes([0x01, 0x00, 0x06, 0x01]))
    buf.write(struct.pack('>Q', len(v4)))
    # IPv4 pairs: 0x04 + 4 bytes each
    for s, e in v4:
        buf.write(b'\x04' + struct.pack('>I', s))
        buf.write(b'\x04' + struct.pack('>I', e))
    # IPv6 section header: 11 zero bytes + 0x10, then pairs
    buf.write(b'\x00' * 11 + b'\x10')
    for s, e in v6:
        buf.write(s.to_bytes(16, 'big'))
        buf.write(e.to_bytes(16, 'big'))

    raw = buf.getvalue()
    return b'SRS\x01' + zlib.compress(raw, level=9)

print("Скачиваю IPv4 ru.zone...")
v4_text = fetch('https://www.ipdeny.com/ipblocks/data/countries/ru.zone')
print(f"  {len([l for l in v4_text.splitlines() if l.strip()])} CIDR")

print("Скачиваю IPv6 ru.zone...")
v6_text = fetch('https://www.ipdeny.com/ipv6/ipaddresses/blocks/ru.zone')
print(f"  {len([l for l in v6_text.splitlines() if l.strip()])} CIDR")

print("Собираю geoip-ru.srs...")
srs = build_srs(v4_text, v6_text)
out = 'public/app/geo/geoip-ru.srs'
open(out, 'wb').write(srs)
print(f"  Записано {len(srs)} байт → {out}")
