#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# ScanForge: Planeswalker's Perim — Hostinger VPS Deploy Script (Ubuntu/Debian)
# Uso:
#   bash deploy/hostinger-vps-setup.sh <GIT_REPO_URL> [DOMINIO_OPCIONAL]
# Exemplo:
#   bash deploy/hostinger-vps-setup.sh https://github.com/usuario/scanforge-perim.git jogo.seudominio.com
# ==============================================================================

REPO_URL="${1:-}"
DOMAIN="${2:-}"
APP_DIR="/var/www/scanforge-perim"
APP_NAME="scanforge-perim"

if [ -z "$REPO_URL" ]; then
  echo "Uso: bash $0 <GIT_REPO_URL> [DOMINIO_OPCIONAL]"
  exit 1
fi

echo "==> [1/6] Atualizando pacotes, garantindo swap 2GB (para VPS 2GB RAM) e dependencias base..."
if [ "$(swapon --show | wc -l)" -eq 0 ] && [ ! -f /swapfile ]; then
  sudo fallocate -l 2G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi
sudo apt-get update -y
sudo apt-get install -y curl git build-essential nginx

echo "==> [2/6] Verificando Node.js 20 LTS..."
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d 'v')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
echo "Node: $(node -v) | npm: $(npm -v)"

echo "==> [3/6] Instalando PM2 globalmente..."
if ! command -v pm2 >/dev/null 2>&1; then
  sudo npm install -g pm2
fi

echo "==> [4/6] Clonando ou atualizando repositorio em $APP_DIR..."
sudo mkdir -p /var/www
sudo chown -R "$USER":"$USER" /var/www
if [ -d "$APP_DIR/.git" ]; then
  cd "$APP_DIR"
  git fetch --all
  git pull --ff-only
else
  git clone "$REPO_URL" "$APP_DIR"
  cd "$APP_DIR"
fi

echo "==> [5/6] Instalando pacotes e gerando build de producao Next.js..."
npm ci
NODE_OPTIONS="--max-old-space-size=1536" npm run build

echo "==> [6/6] Subindo aplicacao com PM2..."
if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  pm2 restart "$APP_NAME" --update-env
else
  pm2 start ecosystem.config.cjs
fi
pm2 save
sudo env PATH="$PATH:/usr/bin" pm2 startup systemd -u "$USER" --hp "$HOME" || true

if [ -n "$DOMAIN" ]; then
  echo "==> Configurando Nginx reverse proxy para $DOMAIN..."
  sudo tee "/etc/nginx/sites-available/$APP_NAME" >/dev/null <<EOF
server {
    listen 80;
    server_name $DOMAIN;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF
  sudo ln -sf "/etc/nginx/sites-available/$APP_NAME" "/etc/nginx/sites-enabled/$APP_NAME"
  sudo rm -f /etc/nginx/sites-enabled/default
  sudo nginx -t
  sudo systemctl reload nginx

  echo "==> Para ativar HTTPS (SSL gratuito), rode:"
  echo "    sudo apt-get install -y certbot python3-certbot-nginx && sudo certbot --nginx -d $DOMAIN"
else
  echo "==> Configurando Nginx na porta 80 (acesso direto pelo IP da VPS)..."
  sudo tee "/etc/nginx/sites-available/$APP_NAME" >/dev/null <<EOF
server {
    listen 80 default_server;
    server_name _;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF
  sudo ln -sf "/etc/nginx/sites-available/$APP_NAME" "/etc/nginx/sites-enabled/$APP_NAME"
  sudo rm -f /etc/nginx/sites-enabled/default
  sudo nginx -t
  sudo systemctl reload nginx
fi

echo ""
echo "=================================================================="
echo " DEPLOY CONCLUIDO! ScanForge: Planeswalker's Perim esta online!"
echo " Lembre-se de garantir o arquivo $APP_DIR/.env.local com DEEPSEEK_API_KEY"
echo " e rodar: pm2 restart $APP_NAME --update-env"
echo "=================================================================="
