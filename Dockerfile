FROM node:20-alpine

WORKDIR /app

COPY package.json tsconfig.json tsup.config.ts ./
COPY src ./src

RUN npm install && npm run build && npm prune --omit=dev

ENV NODE_ENV=production
ENV SAFEPERP_API_URL=https://safeperp.dovafy.com

CMD ["node", "dist/cli.js"]
