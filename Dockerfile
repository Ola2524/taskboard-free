# Stage 1: build the backend (compile TypeScript, generate Prisma client)
FROM node:20-alpine AS build
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./backend/
RUN cd backend && npm ci
COPY backend/ ./backend/
RUN cd backend && npx prisma generate && npm run build

# Stage 2: runtime image with compiled backend only, non-root user
FROM node:20-alpine
RUN addgroup -S app && adduser -S app -G app
WORKDIR /app
COPY --from=build --chown=app:app /app/backend ./backend
USER app
EXPOSE 4000
CMD ["sh", "-c", "cd backend && npx prisma migrate deploy && node dist/server.js"]
