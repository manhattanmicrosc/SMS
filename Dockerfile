cat << 'EOF' > ~/Documents/al-qalam-academy-sms/Dockerfile
# Use official Node.js 20 slim image
FROM node:20-slim

# Install build dependencies required to compile better-sqlite3 native C++ bindings
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Set working directory inside the container
WORKDIR /app

# Copy dependency manifests first for better Docker layer caching
COPY package*.json ./

# Install all dependencies (including tsx and vite needed to build & run server.ts)
RUN npm install

# Copy the rest of the application source code
COPY . .

# Build the React + Vite frontend into dist/
RUN npm run build

# Ensure the database directory is writable
RUN chmod -R 777 /app/database

# Configure production environment and port
ENV NODE_ENV=production
ENV PORT=7860

EXPOSE 7860

# Safely initialize SQLite DB on /data volume if missing, then start server
CMD ["sh", "-c", "mkdir -p /data && if [ ! -f /data/al_qalam_sms.db ]; then echo 'Copying initial DB...'; cp -v /app/database/al_qalam_sms.db /data/al_qalam_sms.db; fi && ls -la /data && exec npx tsx server.ts"]
EOF
