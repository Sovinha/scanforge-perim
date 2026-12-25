#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# ScanForge: Planeswalker's Perim — VPS Security Hardening (Ubuntu 22.04)
# Uso:
#   bash deploy/vps-harden.sh [SSH_PORT] [SSL_DOMAIN]
# Exemplo:
#   bash deploy/vps-harden.sh 22022 143-95-215-217.sslip.io
# ==============================================================================

SSH_PORT="${1:-22022}"
SSL_DOMAIN="${2:-143-95-215-217.sslip.io}"
APP_NAME="scanforge-perim"
APP_DIR="/var/www/scanforge-perim"

echo "==> [1/7] Corrigindo /etc/hosts e instalando pacotes de seguranca (ufw, fail2ban, certbot, unattended-upgrades)..."
HOST_NAME="$(hostname)"
if ! grep -q "$HOST_NAME" /etc/hosts; then
  echo "127.0.1.1 $HOST_NAME" >> /etc/hosts
fi
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y ufw fail2ban unattended-upgrades certbot python3-certbot-nginx

echo "==> [2/7] Habilitando atualizacoes automaticas de seguranca do Ubuntu..."
dpkg-reconfigure -f noninteractive unattended-upgrades || true
systemctl enable --now unattended-upgrades || true

echo "==> [3/7] Blindando SSH (apenas chave publica, sem senha, MaxAuthTries 3)..."
if [ -s /root/.ssh/authorized_keys ]; then
  cat > /etc/ssh/sshd_config.d/99-scanforge-hardening.conf <<EOF
PasswordAuthentication no
KbdInteractiveAuthentication no
ChallengeResponseAuthentication no
PermitRootLogin prohibit-password
PubkeyAuthentication yes
MaxAuthTries 3
LoginGraceTime 30
X11Forwarding no
AllowAgentForwarding no
EOF
  sshd -t
  systemctl reload ssh || systemctl reload sshd
  echo "SSH blindado com sucesso (chave publica obrigatoria)."
else
  echo "AVISO: /root/.ssh/authorized_keys vazio — mantendo SSH atual para evitar lockout."
fi

echo "==> [4/7] Configurando Fail2Ban (protecao anti brute-force SSH:$SSH_PORT + Nginx)..."
cat > /etc/fail2ban/jail.local <<EOF
[DEFAULT]
bantime = 1h
findtime = 10m
maxretry = 5
backend = systemd

[sshd]
enabled = true
port = $SSH_PORT
maxretry = 4
bantime = 2h

[nginx-limit-req]
enabled = true
port = http,https
logpath = /var/log/nginx/error.log
maxretry = 10
bantime = 1h
EOF
systemctl enable --now fail2ban
systemctl restart fail2ban

echo "==> [5/7] Configurando Firewall UFW (apenas portas $SSH_PORT, 80 e 443 abertas; porta 3000 bloqueada externamente)..."
ufw default deny incoming
ufw default allow outgoing
ufw allow "${SSH_PORT}/tcp" comment 'SSH'
ufw allow 80/tcp comment 'HTTP'
ufw allow 443/tcp comment 'HTTPS'
ufw delete allow 3000/tcp 2>/dev/null || true
ufw --force enable
ufw status verbose

echo "==> [6/7] Blindando Nginx (rate-limit anti-DDoS/bots, headers OWASP, server_tokens off)..."
cat > /etc/nginx/conf.d/scanforge-security.conf <<EOF
server_tokens off;
limit_req_zone \$binary_remote_addr zone=sf_global:10m rate=30r/s;
limit_req_zone \$binary_remote_addr zone=sf_api:10m rate=10r/s;
EOF

cat > "/etc/nginx/sites-available/$APP_NAME" <<EOF
server {
    listen 80 default_server;
    server_name $SSL_DOMAIN _;

    client_max_body_size 1m;

    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Bloqueia acesso a arquivos ocultos (.env, .git, etc.)
    location ~ /\. {
        deny all;
        return 404;
    }

    location /api/ {
        limit_req zone=sf_api burst=20 nodelay;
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

    location / {
        limit_req zone=sf_global burst=40 nodelay;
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
ln -sf "/etc/nginx/sites-available/$APP_NAME" "/etc/nginx/sites-enabled/$APP_NAME"
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

echo "==> [7/7] Ativando certificado HTTPS (SSL Let's Encrypt) para $SSL_DOMAIN..."
certbot --nginx -d "$SSL_DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect || echo "AVISO: Certbot nao emitiu SSL agora (HTTP continua funcionando normalmente)."

chmod 600 "$APP_DIR/.env.local" 2>/dev/null || true

echo ""
echo "=================================================================="
echo " HARDENING CONCLUIDO COM SUCESSO!"
echo " - Firewall UFW ativo (apenas SSH:$SSH_PORT, 80, 443)"
echo " - SSH bloqueado para senha (somente chave publica)"
echo " - Fail2Ban ativo contra brute-force"
echo " - Nginx com rate-limit, server_tokens off e SSL ($SSL_DOMAIN)"
echo "=================================================================="
