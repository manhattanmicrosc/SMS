cat << 'EOF' > ~/Documents/al-qalam-academy-sms/setup-and-run.sh
#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

echo "1/5 Checking Node.js version..."
NODE_MAJOR=$(node -v 2>/dev/null | cut -d'.' -f1 | tr -d 'v' || echo 0)
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Node.js 20+ required. Installing Node.js 22 LTS..."
  sudo npm install -g n
  sudo n 22
  hash -r
fi
echo "Using Node $(node -v) and npm $(npm -v)"

echo "2/5 Checking .env configuration..."
if [ ! -f .env ]; then
  if [ -f .env.example ]; then
    cp .env.example .env
  else
    cat << 'ENVEOF' > .env
PORT=3000
JWT_SECRET=alqalam-academy-local-secret-change-me
ENVEOF
  fi
  echo "Created default .env file."
fi

echo "3/5 Installing project dependencies..."
if [ ! -d node_modules ]; then
  npm install --legacy-peer-deps
else
  echo "node_modules already exists (skipping full install)."
fi

echo "4/5 Clearing port 3000 and building frontend..."
fuser -k 3000/tcp 2>/dev/null || true
npm run build

echo "5/5 Starting Al-Qalam Academy SMS on http://localhost:3000..."
NODE_ENV=production npx tsx server.ts
EOF

chmod +x ~/Documents/al-qalam-academy-sms/setup-and-run.sh
~/Documents/al-qalam-academy-sms/setup-and-run.sh
