# Built from the repo root: the server checks reports against the schema in packages/shared.
FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.9 /uv /usr/local/bin/uv
ENV UV_PYTHON_DOWNLOADS=never PYTHONUNBUFFERED=1 PATH=/awaz/services/api/.venv/bin:$PATH
WORKDIR /awaz/services/api
COPY services/api/pyproject.toml services/api/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY services/api/awaz_api awaz_api
COPY packages/shared/schema /awaz/packages/shared/schema
RUN useradd --system --uid 10001 awaz && install -d -o awaz -m 700 /data
USER awaz
ENV AWAZ_DB=/data/awaz.db
VOLUME /data
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s CMD ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/readyz', timeout=4)"]
# One process only: the bell that wakes waiting pages rings inside it.
CMD ["python", "-m", "awaz_api", "--host", "0.0.0.0"]
