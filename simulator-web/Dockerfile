# Attack Simulator website (port 3001).
# Build context is the repo root (see docker-compose.yml) so this image can
# reuse the existing simulator code instead of copying its logic.
FROM python:3.12-slim

WORKDIR /app

COPY simulator-web/app.py /app/app.py
COPY simulator-web/index.html /app/index.html
COPY simulator-web/static /app/static
COPY simulator/simulator.py /app/simulator.py

ENV PYTHONUNBUFFERED=1 \
    DEMO_URL=http://demo-site \
    PORT=3001

EXPOSE 3001
CMD ["python", "app.py"]
