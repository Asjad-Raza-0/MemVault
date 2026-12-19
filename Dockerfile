FROM node:24-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY scripts ./scripts
COPY src ./src
COPY telegram-relay ./telegram-relay
COPY migrations ./migrations
COPY bin ./bin

RUN npm run build && npm prune --omit=dev && mkdir -p /data

ENV HOST=0.0.0.0
ENV PORT=3131
ENV DB_PATH=/data/memvault.db
ENV LOCAL_MODE=1

EXPOSE 3131
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3131)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/node.js"]
