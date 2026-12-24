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

# Copy the rest of the application source code and database/al_qalam_sms.db
COPY . .

# Build the React + Vite frontend into dist/
RUN npm run build

# Ensure the database directory is writable by non-root users (required by Hugging Face Spaces)
RUN chmod -R 777 /app/database

# Configure production environment and port (7860 is default for Hugging Face Spaces)
ENV NODE_ENV=production
ENV PORT=7860

EXPOSE 7860

# Start the Express + SQLite server
CMD ["npx", "tsx", "server.ts"]
