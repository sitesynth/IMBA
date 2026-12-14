FROM python:3.12-slim
RUN pip install --no-cache-dir playwright==1.55.0 && playwright install --with-deps chromium
RUN apt-get update && apt-get install -y --no-install-recommends xvfb x11vnc novnc websockify && rm -rf /var/lib/apt/lists/*
COPY warm.py screen.sh /app/
CMD ["python", "-u", "/app/warm.py"]
