# syntax=docker/dockerfile:1

FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache openssl
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder?schema=public
COPY prisma ./prisma
RUN npx prisma generate
COPY . .
RUN npm run build

FROM build AS runtime
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN mkdir -p /app/data && chown node:node /app/data
RUN chown -R node:node /app/.next
USER node
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && node node_modules/next/dist/bin/next start -H 0.0.0.0 -p 3000"]
