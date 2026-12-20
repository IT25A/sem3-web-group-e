# SchulKompass: Vue-Frontend und Express-API in EINEM Container auf Port 3000.
# Express liefert unter /api die REST-API und sonst das gebaute Frontend (mit SPA-Fallback) aus.
# Struktur angelehnt an IT25A/deploy-workflows (examples/react-express-sqlite).

# Stage 1 "web": Frontend bauen. Die API liegt auf demselben Host, daher relative URL und kein Mock-Modus.
FROM node:26-alpine AS web
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend ./
ENV VITE_API_BASE_URL=/api
ENV VITE_USE_MOCK=false
RUN npm run build

# Stage 2 "api-deps": Laufzeit-Abhängigkeiten des Backends. better-sqlite3 bringt fertige Binaries für
# Linux (x64/arm64) mit; --ignore-scripts verhindert den überflüssigen Compile-Schritt (node-gyp).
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
ENV DB_FILE=/data/Klassenbuch.db
COPY --from=api-deps /app/backend/node_modules ./node_modules
COPY backend/package.json ./
COPY backend/src ./src
COPY --from=web /app/frontend/dist /app/frontend/dist

# Die SQLite-Datei liegt im Volume /data (siehe app.it25a.yml). Der Ordner muss VOR "USER node" angelegt
# werden und "node" gehören, sonst kann die App nicht schreiben.
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000

# Die Plattform wartet auf /api/health; sonst wird das Update zurückgerollt.
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health',{signal:AbortSignal.timeout(3000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Ohne Shell gestartet, damit SIGTERM direkt bei Node ankommt (server.ts beendet sich dann sauber).
CMD ["node", "src/server.ts"]
