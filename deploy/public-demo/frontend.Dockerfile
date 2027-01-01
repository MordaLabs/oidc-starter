FROM node:22-alpine AS build
WORKDIR /app

COPY src/frontend/package*.json ./
RUN npm ci

COPY src/frontend/ .
ARG SOURCE_SHA
RUN node -e '\
  const sourceSha = process.env.SOURCE_SHA ?? ""; \
  if (sourceSha && (sourceSha.length !== 40 || /[^0-9a-f]/.test(sourceSha))) { \
    console.error("SOURCE_SHA must be exactly 40 lowercase hexadecimal characters"); \
    process.exit(1); \
  } \
  const { version } = require("./package.json"); \
  const metadata = JSON.stringify({ version, sourceSha }); \
  const moduleSource = "export const buildMetadata = " + metadata + ";\n"; \
  require("node:fs").writeFileSync("src/app/build-metadata.ts", moduleSource);'

ARG FRONTEND_BUILD_CONFIGURATION=public-demo
RUN case "$FRONTEND_BUILD_CONFIGURATION" in \
      public-demo) npm run build:public-demo ;; \
      public-demo-acceptance) npm run build:public-demo-acceptance ;; \
      *) echo "Unsupported frontend build configuration" >&2; exit 2 ;; \
    esac

FROM nginx:1.27-alpine
COPY deploy/public-demo/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/frontend/browser/ /usr/share/nginx/html/

EXPOSE 80
