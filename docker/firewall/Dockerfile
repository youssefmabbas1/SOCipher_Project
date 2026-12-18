FROM node:24-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    nftables \
    iproute2 \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
COPY services/ ./services/
COPY server.js labctl.js ./


EXPOSE 4100

USER root

CMD ["node", "server.js"]