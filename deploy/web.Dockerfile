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
RUN NEXT_PUBLIC_API_URL="$NEXT_PUBLIC_API_URL" pnpm --filter web build && chown -R node apps/web/.next
USER node
EXPOSE 3000
CMD ["pnpm", "--filter", "web", "start"]
