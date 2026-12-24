# The web on Cloud Run: the standalone build of Next.js. Built from the repository root:
#   docker build -f {{app}}/Dockerfile .
# next.config.ts must have `output: 'standalone'`.
FROM node:24-slim AS build
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
# The token uploads the source maps to Sentry and does not stay in the image. Without it the build works, only without the upload.
ARG SENTRY_RELEASE
ENV SENTRY_RELEASE=$SENTRY_RELEASE
RUN --mount=type=secret,id=SENTRY_AUTH_TOKEN,env=SENTRY_AUTH_TOKEN pnpm --dir {{app}} build

FROM node:24-slim
WORKDIR /repo
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=8080
COPY --from=build --chown=node:node /repo/{{app}}/.next/standalone ./
COPY --from=build --chown=node:node /repo/{{app}}/.next/static ./{{app}}/.next/static
COPY --from=build --chown=node:node /repo/{{app}}/public ./{{app}}/public
USER node
EXPOSE 8080
CMD ["node", "{{app}}/server.js"]
