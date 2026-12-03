FROM node:22-bookworm-slim AS build
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/tsconfig.json ./
COPY backend/src ./src
COPY backend/scripts/export-demo.ts ./scripts/export-demo.ts
COPY frontend/src/data/events.ts frontend/src/data/photography.ts /app/frontend/src/data/
RUN npm run build:deploy

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend/schema.sql ./
COPY backend/migrations ./migrations
COPY --from=build /app/backend/dist ./dist
USER node
CMD ["node","dist/server.js"]
