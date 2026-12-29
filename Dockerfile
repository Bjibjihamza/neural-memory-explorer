# Build data/built/ first: python data/build_data.py
FROM node:22-slim AS interface
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend .
COPY data/validation.json /src/data/validation.json
RUN npm run build

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 OMP_NUM_THREADS=1 EXPLORER_DATA=/srv/data EXPLORER_PAGES=/srv/pages
WORKDIR /srv
COPY backend/requirements.txt .
RUN pip install --no-cache-dir --no-compile -r requirements.txt
COPY data/built data
COPY backend/app app
COPY --from=interface /src/frontend/dist pages
USER 10001
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4)"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log", "--no-server-header"]
