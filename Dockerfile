FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATABASE_PATH=/app/data/spa.sqlite
COPY --chown=node:node package.json database.js server.js local-routes.js ./
COPY --chown=node:node functions/access.js functions/orders.js functions/birth-date.js functions/workforce.js functions/maintenance.js functions/devices.js functions/release.js ./functions/
COPY --chown=node:node public ./public
COPY --chown=node:node scripts ./scripts
RUN mkdir -p /app/data && chown node:node /app/data
USER node
EXPOSE 3000
VOLUME ["/app/data"]
CMD ["node","server.js"]
