# Built from the repository root, like the API image:
#   docker build -f apps/web/Dockerfile -t athar-web .
FROM node:22-alpine AS build
WORKDIR /app
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci
COPY apps/web ./
# Where /api/v1 requests are forwarded. Next.js writes it into the build, so it is
# needed here as well as when the server runs.
ARG ATHAR_API_URL=http://api:8010
ENV ATHAR_API_URL=$ATHAR_API_URL \
    NEXT_OUTPUT=standalone \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# The standalone output carries its own server and only the packages it uses.
FROM node:22-alpine
WORKDIR /app
ARG ATHAR_API_URL=http://api:8010
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    ATHAR_API_URL=$ATHAR_API_URL \
    HOSTNAME=0.0.0.0 \
    PORT=3010
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node

EXPOSE 3010
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=12 \
    CMD ["wget", "--quiet", "--output-document=/dev/null", "http://127.0.0.1:3010/login"]
CMD ["node", "server.js"]
