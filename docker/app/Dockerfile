FROM node:24-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    php-cgi \
    php-cli \
    php-mysql \
    php-mbstring \
    mariadb-client \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY ["AI agent/package.json", "AI agent/package-lock.json", "/app/AI agent/"]

RUN cd "/app/AI agent" && npm ci --omit=dev

COPY . /app

# Fail the image build if application PHP source contains syntax errors.
RUN find /app/app -name '*.php' -print0 | xargs -0 -n1 php -l >/dev/null

RUN mkdir -p /backups && chown node:node /backups

USER node

WORKDIR "/app/AI agent"

EXPOSE 3200

CMD ["sh", "-c", "node /app/docker/app/migrate-retired-actions.mjs && exec npm run begin"]