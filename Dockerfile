# Production image: Node.js server plus the static workbench pages.
FROM node:22.24-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev && npm cache clean --force

COPY server/ ./server/
COPY web/ ./web/
# Evidence files are written here: mount a persistent in-country volume (see docs/DEPLOYMENT.md).
RUN mkdir -p /data/evidence && chown node:node /data/evidence

USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:8080/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/src/index.js"]
