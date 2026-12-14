#!/usr/bin/env python3
"""Tiny read-only HTTP server for geo-warm status.
Listens on 0.0.0.0:39905, requires ?token=<GEO_WARM_TOKEN> query param.
"""
import json, os, pathlib
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse, parse_qs

TOKEN = os.environ.get("GEO_WARM_TOKEN", "imba-geo-2026")
BASE = pathlib.Path(__file__).parent / "data"


class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def do_GET(self):
        p = urlparse(self.path)
        if parse_qs(p.query).get("token", [""])[0] != TOKEN:
            self.send_response(403); self.end_headers(); return

        status = {}
        sf = BASE / "status.json"
        if sf.exists():
            try: status = json.loads(sf.read_text())
            except: pass

        # last 40 cron log lines
        log_lines = []
        lf = pathlib.Path(__file__).parent / "cron.log"
        if lf.exists():
            lines = lf.read_text(errors="replace").splitlines()
            log_lines = lines[-40:]

        # per-node visits (last run details)
        visits = {}
        for vf in BASE.glob("*/visits.json"):
            node_key = vf.parent.name  # e.g. "amsterdam-v4"
            try:
                visits[node_key] = json.loads(vf.read_text())
            except Exception:
                pass

        body = json.dumps({"status": status, "log": log_lines, "visits": visits}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    HTTPServer(("0.0.0.0", 39905), H).serve_forever()
