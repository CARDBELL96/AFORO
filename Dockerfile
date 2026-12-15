FROM node:22-bookworm-slim AS build
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/tsconfig.json ./
COPY backend/src ./src
COPY backend/scripts/export-demo.ts ./scripts/export-demo.ts
COPY apps/web/src/data/events.ts apps/web/src/data/photography.ts apps/web/src/data/national-media.json /app/apps/web/src/data/
RUN npm run build:deploy

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends fontconfig fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend/schema.sql ./
COPY backend/migrations ./migrations
COPY apps/web/public/img/events/photography /app/apps/web/public/img/events/photography
COPY apps/web/public/img/national-024 /app/apps/web/public/img/national-024
COPY --from=build /app/backend/dist ./dist
USER node
CMD ["node","dist/server.js"]
