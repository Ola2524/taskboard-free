# ---- Stage 1: backend builder ----
FROM node:20-alpine AS backend-builder
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
COPY backend/prisma ./prisma
RUN npm ci
COPY backend/ .
RUN npm run prisma:generate && npm run build

# ---- Stage 2: frontend builder ----
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ .
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ---- Stage 3: runtime ----
FROM node:20-alpine AS runtime
RUN apk add --no-cache nginx tini \
    && addgroup -S appuser && adduser -S appuser -G appuser
WORKDIR /app
COPY --from=backend-builder /app/dist ./dist
COPY --from=backend-builder /app/node_modules ./node_modules
COPY --from=backend-builder /app/prisma ./prisma
COPY --from=frontend-builder /app/dist /usr/share/nginx/html
RUN printf 'pid /tmp/nginx.pid;\n\
error_log /dev/stderr info;\n\
events {\n\
    worker_connections 1024;\n\
}\n\
http {\n\
    include /etc/nginx/mime.types;\n\
    default_type application/octet-stream;\n\
    access_log /dev/stdout;\n\
    sendfile on;\n\
    server {\n\
        listen 3000;\n\
        server_name _;\n\
        root /usr/share/nginx/html;\n\
        index index.html;\n\
        location = /health {\n\
            proxy_pass http://127.0.0.1:4000/health;\n\
            proxy_set_header Host $host;\n\
        }\n\
        location = /health/db {\n\
            proxy_pass http://127.0.0.1:4000/health/db;\n\
            proxy_set_header Host $host;\n\
        }\n\
        location / {\n\
            try_files $uri /index.html;\n\
        }\n\
        location /api/ {\n\
            proxy_pass http://127.0.0.1:4000/;\n\
            proxy_set_header Host $host;\n\
            proxy_set_header X-Real-IP $remote_addr;\n\
        }\n\
    }\n\
}\n' > /etc/nginx/nginx.conf \
    && rm -f /etc/nginx/http.d/default.conf \
    && mkdir -p /var/lib/nginx/tmp /var/log/nginx \
    && chown -R appuser:appuser /app /usr/share/nginx/html /var/lib/nginx /var/log/nginx /etc/nginx
ENV PORT=4000 \
    NODE_ENV=production
USER appuser
EXPOSE 3000
CMD ["sh", "-c", "node dist/server.js & nginx -g 'daemon off;'"]
