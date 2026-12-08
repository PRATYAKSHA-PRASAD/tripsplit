FROM node:24-alpine
WORKDIR /app
COPY package.json server.mjs api.mjs ledger.mjs ./
COPY public ./public
ENV NODE_ENV=production PORT=8080 DATA_FILE=/data/tripsplit.sqlite
EXPOSE 8080
CMD ["node","server.mjs"]
