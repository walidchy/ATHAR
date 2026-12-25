# Build from the repository root, because the lessons live in /content:
#   docker build -f apps/api/Dockerfile -t athar-api .
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /srv/apps/api
COPY apps/api/requirements.txt apps/api/requirements-speech.txt ./
ARG WITH_SPEECH=false
RUN pip install --no-cache-dir -r requirements.txt \
    && if [ "$WITH_SPEECH" = "true" ]; then pip install --no-cache-dir -r requirements-speech.txt; fi

COPY content /srv/content
COPY apps/api /srv/apps/api

RUN useradd --create-home athar && mkdir -p /srv/apps/api/storage && chown -R athar /srv/apps/api/storage
USER athar

EXPOSE 8000
# One process: the job worker and the rate limiter live inside it.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
