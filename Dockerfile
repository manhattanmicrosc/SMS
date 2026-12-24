FROM node:22-slim

# Build tools for the better-sqlite3 native bindings
RUN apt-get update && apt-get install -y python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=8080
ENV SQLITE_DB_PATH=/data/al_qalam_sms.db

EXPOSE 8080

# Seed the database onto the volume on first start, then run the server
CMD ["sh", "-c", "mkdir -p \"$(dirname \"$SQLITE_DB_PATH\")\" && { [ -f \"$SQLITE_DB_PATH\" ] || cp database/al_qalam_sms.db \"$SQLITE_DB_PATH\"; } && exec npx tsx server.ts"]
