FROM node:24-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    iproute2 \
    iputils-ping \
    util-linux \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --chown=node:node package.json ./
COPY --chown=node:node config/ ./config/
COPY --chown=node:node services/ ./services/
COPY --chown=node:node server.js labctl.js ./

RUN mkdir -p /app/state && chown node:node /app/state

EXPOSE 4200 2525

COPY entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh && chmod 755 /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]

CMD ["node", "server.js"]