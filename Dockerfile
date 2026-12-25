# syntax=docker/dockerfile:1
ARG TARGETSTAGE=backend-runtime

# ---------- Stage 1: backend builder ----------
FROM node:20-alpine AS backend-builder
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/ ./
RUN npm run prisma:generate
RUN npm run build

# ---------- Stage 2: backend runtime ----------
FROM node:20-alpine AS backend-runtime
WORKDIR /app
ENV NODE_ENV=production
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev
COPY backend/prisma/ ./prisma/
COPY --from=backend-builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=backend-builder /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=backend-builder /app/dist ./dist
RUN addgroup -S app && adduser -S app -G app
USER app
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]

# ---------- Stage 3: frontend builder ----------
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ARG VITE_API_URL=http://localhost:4000
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ---------- Stage 4: frontend runtime ----------
FROM nginx:1.27-alpine AS frontend-runtime
COPY --from=frontend-builder /app/dist /usr/share/nginx/html
RUN cat > /etc/nginx/conf.d/default.conf <<'EOF'
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;
    location / {
        try_files $uri $uri/ /index.html;
    }
}
EOF
RUN cat > /etc/nginx/nginx.conf <<'EOF'
worker_processes 2;
error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;
events {
    worker_connections 1024;
}
http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    access_log off;
    sendfile on;
    keepalive_timeout 65;
    include /etc/nginx/conf.d/*.conf;
}
EOF
EXPOSE 80

# ---------- Final stage selector ----------
FROM ${TARGETSTAGE}
