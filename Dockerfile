# Dockerfile — builds the WHOLE app (React frontend + FastAPI backend) into one container
# for Google Cloud Run.  Two stages:
#   1. "web"  : Node builds frontend/dist (static HTML/JS/CSS)
#   2. final  : slim Python image runs FastAPI, which also serves frontend/dist
# WHY one container: one URL, one deploy command, no CORS, cheapest Cloud Run setup.

# ---------- stage 1: build the React app ----------
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- stage 2: Python API + built frontend ----------
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8080 \
    STATIC_DIR=/app/frontend/dist \
    DATA_DIR=/tmp/vidya-data
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/ backend/
COPY --from=web /web/dist frontend/dist

# Run as a non-root user (security best practice).
RUN useradd --create-home vidya && chown -R vidya /app
USER vidya
WORKDIR /app/backend

# Cloud Run tells the app which port to use through $PORT.
CMD exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips="*"
