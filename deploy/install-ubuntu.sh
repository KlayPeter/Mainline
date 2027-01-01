#!/usr/bin/env bash
set -euo pipefail

# Mainline one-command Ubuntu 24.04/22.04 deployment script (no domain required).
# Sets up Node.js 22, pnpm, Mainline build, systemd API service (Asia/Shanghai),
# and Nginx reverse proxy with HTTP Basic Auth protection.

APP_DIR="${MAINLINE_APP_DIR:-/opt/mainline}"
REPO_URL="${MAINLINE_REPO_URL:-https://github.com/KlayPeter/Mainline.git}"
BRANCH="${MAINLINE_BRANCH:-main}"
WEB_PORT="${MAINLINE_WEB_PORT:-80}"
WEB_USER="${MAINLINE_WEB_USER:-mainline}"
APP_USER="${SUDO_USER:-$(id -un)}"
if [ "$APP_USER" = "root" ] && id ubuntu >/dev/null 2>&1; then
  APP_USER="ubuntu"
fi

echo "==> [1/6] Installing base packages, Node.js 22 LTS, pnpm, and Nginx..."
sudo apt-get update -y
sudo apt-get install -y curl git ca-certificates nginx apache2-utils openssl

NEED_NODE=1
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  if [ "$NODE_MAJOR" -ge 22 ]; then
    NEED_NODE=0
  fi
fi

if [ "$NEED_NODE" -eq 1 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

sudo npm install -g pnpm@10.33.2
echo "    Node $(node -v) | pnpm $(pnpm -v)"

echo "==> [2/6] Cloning or updating Mainline in ${APP_DIR}..."
sudo mkdir -p "$APP_DIR"
sudo chown -R "${APP_USER}:${APP_USER}" "$APP_DIR"

if [ -d "${APP_DIR}/.git" ]; then
  sudo -u "$APP_USER" git -C "$APP_DIR" fetch origin "$BRANCH"
  sudo -u "$APP_USER" git -C "$APP_DIR" checkout "$BRANCH"
  sudo -u "$APP_USER" git -C "$APP_DIR" pull --ff-only origin "$BRANCH"
else
  sudo -u "$APP_USER" git clone --branch "$BRANCH" --depth 1 "$REPO_URL" "$APP_DIR"
fi

echo "==> [3/6] Installing dependencies and building production bundles..."
sudo -u "$APP_USER" bash -lc "cd '${APP_DIR}' && pnpm install --frozen-lockfile && pnpm build"

echo "==> [4/6] Preparing local data directory and .env..."
sudo -u "$APP_USER" mkdir -p "${APP_DIR}/data"
chmod 700 "${APP_DIR}/data"
chmod o+rx "$APP_DIR" "${APP_DIR}/apps" "${APP_DIR}/apps/web" "${APP_DIR}/apps/web/dist"

if [ ! -f "${APP_DIR}/.env" ]; then
  sudo -u "$APP_USER" tee "${APP_DIR}/.env" >/dev/null <<EOF
MAINLINE_PORT=4174
MAINLINE_DATABASE_PATH=${APP_DIR}/data/mainline.sqlite
DEEPSEEK_API_KEY=${DEEPSEEK_API_KEY:-}
DEEPSEEK_MODEL=deepseek-chat
DEEPSEEK_BASE_URL=https://api.deepseek.com
EOF
  chmod 600 "${APP_DIR}/.env"
fi

echo "==> [5/6] Configuring systemd service (Asia/Shanghai timezone)..."
NODE_BIN="$(command -v node)"
sudo tee /etc/systemd/system/mainline-api.service >/dev/null <<EOF
[Unit]
Description=Mainline API Server
After=network.target

[Service]
Type=simple
User=${APP_USER}
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=TZ=Asia/Shanghai
ExecStart=${NODE_BIN} ${APP_DIR}/apps/api/dist/index.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable mainline-api
sudo systemctl restart mainline-api

for _ in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:4174/health >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done
curl -fsS http://127.0.0.1:4174/health >/dev/null

echo "==> [6/6] Configuring Nginx reverse proxy and access password lock..."
HTPASSWD_FILE="/etc/nginx/.mainline_htpasswd"
GENERATED_PASS=""

if [ ! -f "$HTPASSWD_FILE" ]; then
  GENERATED_PASS="${MAINLINE_WEB_PASS:-$(node -e "process.stdout.write(require('node:crypto').randomBytes(10).toString('base64url'))")}"
  sudo htpasswd -bcB "$HTPASSWD_FILE" "$WEB_USER" "$GENERATED_PASS" >/dev/null
  sudo chmod 640 "$HTPASSWD_FILE"
  sudo chown root:www-data "$HTPASSWD_FILE"
fi

sudo tee /etc/nginx/sites-available/mainline >/dev/null <<EOF
server {
    listen ${WEB_PORT} default_server;
    listen [::]:${WEB_PORT} default_server;
    server_name _;

    client_max_body_size 35m;

    auth_basic "Mainline Private Workspace";
    auth_basic_user_file ${HTPASSWD_FILE};

    gzip on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml;

    root ${APP_DIR}/apps/web/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:4174/;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }

    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files \$uri =404;
    }

    location = /index.html {
        add_header Cache-Control "no-cache";
    }

    location = /service-worker.js {
        add_header Cache-Control "no-cache";
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF

sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -sf /etc/nginx/sites-available/mainline /etc/nginx/sites-enabled/mainline
sudo nginx -t
sudo systemctl enable nginx
sudo systemctl restart nginx

PUBLIC_IP="$(curl -fsS --max-time 4 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"
ACCESS_URL="http://${PUBLIC_IP}"
if [ "$WEB_PORT" != "80" ]; then
  ACCESS_URL="http://${PUBLIC_IP}:${WEB_PORT}"
fi

echo ""
echo "=========================================================="
echo "  Mainline deployment complete!"
echo "  URL: ${ACCESS_URL}"
if [ -n "$GENERATED_PASS" ]; then
  echo "  Username: ${WEB_USER}"
  echo "  Password: ${GENERATED_PASS}"
  echo "  (Save this password now! To change later:"
  echo "   sudo htpasswd -B ${HTPASSWD_FILE} ${WEB_USER})"
else
  echo "  Auth: Kept existing ${HTPASSWD_FILE}"
fi
echo ""
echo "  Optional - set DeepSeek API key later:"
echo "    nano ${APP_DIR}/.env"
echo "    sudo systemctl restart mainline-api"
echo "=========================================================="
