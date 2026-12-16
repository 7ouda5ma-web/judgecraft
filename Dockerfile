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
 && apt-get install -y --no-install-recommends python3 g++ gcc ca-certificates tini \
 && rm -rf /var/lib/apt/lists/*

# The launcher that confines student code (rlimits + seccomp, no sockets).
COPY runner/jcrun.c /tmp/jcrun.c
RUN gcc -O2 -o /usr/local/bin/jcrun /tmp/jcrun.c \
 && chmod 755 /usr/local/bin/jcrun \
 && rm -f /tmp/jcrun.c

WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/next.config.mjs ./next.config.mjs
COPY --from=build /app/public ./public

RUN mkdir -p /data && chown -R node:node /data /app
USER node
EXPOSE 3000
ENTRYPOINT ["/usr/bin/tini", "--"]
# The public domain targets 3000, so the server binds it directly instead of
# following the platform-injected PORT.
CMD ["npx", "next", "start", "-p", "3000", "-H", "0.0.0.0"]
