FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
ARG NPM_REGISTRY=https://registry.npmjs.org
RUN --mount=type=cache,target=/root/.npm --mount=type=cache,target=/root/.cache/prisma npm ci --foreground-scripts --prefer-offline --no-audit --registry="$NPM_REGISTRY" --replace-registry-host=always --fetch-retries=5 --fetch-timeout=120000 --maxsockets=5
RUN npx prisma generate
COPY tsconfig*.json vite.config.ts ./
COPY src ./src
COPY web ./web
RUN npm run build
RUN --mount=type=cache,target=/root/.npm npm prune --omit=dev --prefer-offline --no-audit

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-seed ./dist-seed
COPY --from=build /app/web/dist ./web/dist
USER node
EXPOSE 10000
CMD ["sh", "-c", "npm run db:deploy && npm run db:seed:compiled && npm start"]
