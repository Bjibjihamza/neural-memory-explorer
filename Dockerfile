# Build data/built/ first: python data/build_data.py. The base images are fixed by checksum; update them for security fixes.
FROM node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS interface
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend .
COPY data/validation.json /src/data/validation.json
RUN npm run build

FROM python:3.12-slim@sha256:df5f432ededef71dda688441d1e57f631b2427541ac6cce5cf65da41745d3f76
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 OMP_NUM_THREADS=1 EXPLORER_DATA=/srv/data EXPLORER_PAGES=/srv/pages
WORKDIR /srv
COPY backend/requirements.txt .
RUN pip install --no-cache-dir --no-compile -r requirements.txt
COPY data/built data
COPY backend/app app
COPY --from=interface /src/frontend/dist pages
ARG VERSION=dev REVISION=unknown
LABEL org.opencontainers.image.title="Neural Memory Research Explorer" \
      org.opencontainers.image.version=$VERSION org.opencontainers.image.revision=$REVISION
USER 10001
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4)"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log", "--no-server-header"]
