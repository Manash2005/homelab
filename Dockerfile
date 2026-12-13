# Stage 1: build the web app. Its toolchain never reaches the final image.
FROM node:24-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
COPY web/package.json web/
COPY api/package.json api/
RUN npm ci -w web
COPY web web
RUN npm run build -w web

# Stage 2: the API with its runtime dependencies, plus the built web app.
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production DB_PATH=/data/hub.db
COPY package.json package-lock.json ./
COPY web/package.json web/
COPY api/package.json api/
# better-sqlite3 ships ready-made Linux binaries. Without --ignore-scripts npm
# tries to compile it anyway, which needs Python and a C++ compiler.
RUN npm ci -w api --omit=dev --ignore-scripts && npm cache clean --force
COPY api api
COPY --from=web /app/web/dist web/dist
# A new volume copies this folder's owner, so the hub can write without root.
RUN mkdir /data && chown node:node /data
USER node
WORKDIR /app/api
EXPOSE 4000
CMD ["node", "src/server.ts"]
