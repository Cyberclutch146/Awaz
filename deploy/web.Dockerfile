# Built from the repo root. The server's address is built into the pages.
FROM node:22-slim
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@10
WORKDIR /awaz
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared packages/shared
COPY apps/web apps/web
COPY apps/mobile/package.json apps/mobile/package.json
RUN pnpm install --frozen-lockfile --filter "web..."
ARG NEXT_PUBLIC_API_URL
# "production" makes the pages say 112. Everything else says "Simulated 112".
ARG NEXT_PUBLIC_BUILD=
ARG NEXT_PUBLIC_MAP_TILES=
ARG NEXT_PUBLIC_MAP_CREDIT=
ARG NEXT_PUBLIC_MAP_ZOOM=
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL NEXT_PUBLIC_BUILD=$NEXT_PUBLIC_BUILD
ENV NEXT_PUBLIC_MAP_TILES=$NEXT_PUBLIC_MAP_TILES NEXT_PUBLIC_MAP_CREDIT=$NEXT_PUBLIC_MAP_CREDIT NEXT_PUBLIC_MAP_ZOOM=$NEXT_PUBLIC_MAP_ZOOM
RUN pnpm --filter web build && chown -R node apps/web/.next
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD ["node", "-e", "fetch('http://127.0.0.1:3000/dispatch').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["pnpm", "--filter", "web", "start"]
