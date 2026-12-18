# JudgeCraft — single Node process that serves the site and judges submissions.
FROM node:22-bookworm AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    JUDGECRAFT_DATA_DIR=/data \
    JUDGE_RUNNER_BIN=/usr/local/bin/jcrun
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 g++ gcc openjdk-17-jdk-headless ca-certificates tini gosu \
 && rm -rf /var/lib/apt/lists/*

# The launcher that confines student code (rlimits + seccomp, no sockets) and
# then drops root to nobody. The server runs as node, so this is the one
# setuid-root helper in the image: it needs that to be able to drop the
# privilege at all, and it never runs anything as root.
COPY runner/jcrun.c /tmp/jcrun.c
RUN gcc -O2 -o /usr/local/bin/jcrun /tmp/jcrun.c \
 && chown root:root /usr/local/bin/jcrun \
 && chmod 4755 /usr/local/bin/jcrun \
 && rm -f /tmp/jcrun.c

WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/next.config.mjs ./next.config.mjs
COPY --from=build /app/public ./public

RUN mkdir -p /data && chown -R node:node /data /app

# A volume mounted at /data arrives owned by root, so the entrypoint takes
# ownership and then runs the server as node.
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod 755 /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/docker-entrypoint.sh"]
