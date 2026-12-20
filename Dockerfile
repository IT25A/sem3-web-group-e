# SchulKompass: Vue-Frontend und Express-API in EINEM Container auf Port 3000.


# 1) "web": Frontend bauen. Die API liegt auf demselben Host, daher relative URL.
FROM node:26-alpine AS web
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend ./
ENV VITE_API_BASE_URL=/api
RUN npm run build

# 2) "api-deps": Laufzeit-Abhängigkeiten des Backends. better-sqlite3 bringt fertige Binaries für Linux/glibc mit.
FROM node:26-slim AS api-deps
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

# Stage 3: schlankes Laufzeit-Image. Node führt die TypeScript-Quellen direkt aus (kein Build-Schritt).
FROM node:26-slim
WORKDIR /app/backend
ENV NODE_ENV=production
ENV PORT=3000
ENV STATIC_DIR=/app/frontend/dist
ENV DB_FILE=/data/schulkompass.db
COPY --from=api-deps /app/backend/node_modules ./node_modules
COPY backend/package.json ./
COPY backend/src ./src
COPY --from=web /app/frontend/dist /app/frontend/dist

RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000


HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health',{signal:AbortSignal.timeout(3000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"


CMD ["node", "src/server.ts"]
