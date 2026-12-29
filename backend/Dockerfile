# syntax=docker/dockerfile:1
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci
# Build-time placeholder only; prisma generate reads the schema, not a live connection.
ENV DATABASE_URL=postgresql://taskboard:taskboard@localhost:5432/taskboard
RUN npx prisma generate

FROM deps AS build
COPY src ./src
COPY tsconfig.json ./
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=deps /app/prisma ./prisma
COPY package.json ./
RUN addgroup -S app && adduser -S app -G app
USER app
ENV NODE_ENV=production PORT=4000
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
