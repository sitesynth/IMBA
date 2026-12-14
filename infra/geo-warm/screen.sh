#!/bin/sh
# Run one session on a virtual screen you can watch and click at http://127.0.0.1:39880/vnc.html
Xvfb :77 -nolisten tcp -screen 0 500x1000x24 >/dev/null 2>&1 &
sleep 2
x11vnc -display :77 -localhost -rfbport 39900 -forever -shared -nopw -quiet >/dev/null 2>&1 &
websockify --web /usr/share/novnc 127.0.0.1:39880 127.0.0.1:39900 >/dev/null 2>&1 &
DISPLAY=:77 HUMAN=1 exec python -u /app/warm.py
