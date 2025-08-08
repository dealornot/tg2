# 🚀 Руководство по развертыванию Telegram Sender

## 📋 Требования к серверу

### Минимальные требования:
- **ОС:** Ubuntu 20.04+ / CentOS 8+ / Debian 11+
- **RAM:** 2GB (рекомендуется 4GB+)
- **CPU:** 2 cores (рекомендуется 4+ cores)
- **Диск:** 10GB свободного места
- **Node.js:** v18.0.0 или новее
- **Bun:** последняя версия

### Рекомендуемые характеристики для высоких нагрузок:
- **RAM:** 8GB+
- **CPU:** 8+ cores
- **SSD:** 50GB+
- **Пропускная способность:** 100 Mbps+

## 🔧 Пошаговое развертывание

### 1. Подготовка сервера

```bash
# Обновление системы
sudo apt update && sudo apt upgrade -y

# Установка основных пакетов
sudo apt install -y curl wget git htop nginx certbot python3-certbot-nginx

# Создание пользователя для приложения
sudo adduser telegram-sender
sudo usermod -aG sudo telegram-sender
su telegram-sender
cd ~
```

### 2. Установка Node.js и Bun

```bash
# Установка Node.js через NodeSource
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt-get install -y nodejs

# Установка Bun
curl -fsSL https://bun.sh/install | bash
source ~/.bashrc

# Проверка версий
node --version  # должна быть v18+
bun --version
```

### 3. Клонирование и настройка приложения

```bash
# Клонирование репозитория (замените на ваш URL)
git clone <your-repository-url> telegram-sender
cd telegram-sender

# Установка зависимостей
bun install

# Создание переменных окружения
cp .env.example .env
nano .env
```

### 4. Настройка переменных окружения (.env)

```env
# Основные настройки
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# База данных (SQLite)
DATABASE_PATH=/home/telegram-sender/telegram-sender/data/database.sqlite

# Безопасность
SESSION_SECRET=your-super-secret-key-here-change-this
ENCRYPTION_KEY=32-character-encryption-key-here

# Telegram API (получить на my.telegram.org)
TELEGRAM_API_ID=your-api-id
TELEGRAM_API_HASH=your-api-hash

# Прокси настройки (опционально)
DEFAULT_PROXY_TYPE=socks5
DEFAULT_PROXY_HOST=127.0.0.1
DEFAULT_PROXY_PORT=1080

# Логирование
LOG_LEVEL=info
LOG_FILE=/var/log/telegram-sender/app.log
```

### 5. Создание systemd сервиса

```bash
sudo nano /etc/systemd/system/telegram-sender.service
```

Содержимое файла:

```ini
[Unit]
Description=Telegram Sender Application
After=network.target

[Service]
Type=simple
User=telegram-sender
WorkingDirectory=/home/telegram-sender/telegram-sender
Environment=NODE_ENV=production
ExecStart=/home/telegram-sender/.bun/bin/bun run start
ExecReload=/bin/kill -HUP $MAINPID
KillMode=mixed
KillSignal=SIGTERM
Restart=always
RestartSec=5

# Безопасность
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/home/telegram-sender/telegram-sender/data
ReadWritePaths=/var/log/telegram-sender

# Лимиты ресурсов
LimitNOFILE=65536
LimitNPROC=4096
MemoryLimit=2G

[Install]
WantedBy=multi-user.target
```

### 6. Настройка логирования

```bash
# Создание директории для логов
sudo mkdir -p /var/log/telegram-sender
sudo chown telegram-sender:telegram-sender /var/log/telegram-sender

# Настройка ротации логов
sudo nano /etc/logrotate.d/telegram-sender
```

Содержимое файла логротации:

```
/var/log/telegram-sender/*.log {
    daily
    rotate 30
    compress
    delaycompress
    missingok
    notifempty
    create 644 telegram-sender telegram-sender
}
```

### 7. Настройка Nginx (reverse proxy)

```bash
sudo nano /etc/nginx/sites-available/telegram-sender
```

Конфигурация Nginx:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Редирект на HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL конфигурация (после получения сертификата)
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    # Безопасность
    ssl_session_timeout 1d;
    ssl_session_cache shared:SSL:50m;
    ssl_stapling on;
    ssl_stapling_verify on;

    # Современные ciphers
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;

    # Заголовки безопасности
    add_header Strict-Transport-Security "max-age=63072000" always;
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";

    # Ограничения
    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # Таймауты
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Статические файлы
    location /_next/static {
        proxy_pass http://127.0.0.1:3000;
        expires 1y;
        add_header Cache-Control public,immutable;
    }
}
```

### 8. Получение SSL сертификата

```bash
# Активация конфигурации Nginx
sudo ln -s /etc/nginx/sites-available/telegram-sender /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# Получение SSL сертификата
sudo certbot --nginx -d your-domain.com

# Автообновление сертификата
sudo crontab -e
# Добавить строку:
# 0 12 * * * /usr/bin/certbot renew --quiet
```

### 9. Сборка и запуск

```bash
# Сборка приложения для продакшена
bun run build

# Запуск и автозагрузка сервиса
sudo systemctl daemon-reload
sudo systemctl enable telegram-sender
sudo systemctl start telegram-sender

# Проверка статуса
sudo systemctl status telegram-sender
```

### 10. Настройка файрвола

```bash
# UFW (Ubuntu)
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable

# Или iptables
sudo iptables -A INPUT -p tcp --dport 22 -j ACCEPT
sudo iptables -A INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -A INPUT -p tcp --dport 443 -j ACCEPT
sudo iptables -A INPUT -j DROP
```

## 🔧 Дополнительные настройки

### Настройка базы данных

База данных SQLite автоматически создается при первом запуске. Для оптимизации:

```bash
# Оптимизация SQLite
sqlite3 /home/telegram-sender/telegram-sender/data/database.sqlite
.timeout 20000
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA cache_size = 1000000;
PRAGMA temp_store = memory;
.quit
```

### Резервное копирование

```bash
# Создание скрипта бэкапа
nano ~/backup.sh
```

```bash
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/telegram-sender/backups"
SOURCE_DIR="/home/telegram-sender/telegram-sender"

mkdir -p $BACKUP_DIR

# Бэкап базы данных
sqlite3 $SOURCE_DIR/data/database.sqlite ".backup $BACKUP_DIR/db_backup_$DATE.sqlite"

# Бэкап конфигурации
tar -czf $BACKUP_DIR/config_backup_$DATE.tar.gz $SOURCE_DIR/.env $SOURCE_DIR/data/

# Удаление старых бэкапов (старше 30 дней)
find $BACKUP_DIR -name "*.sqlite" -mtime +30 -delete
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete

echo "Backup completed: $DATE"
```

```bash
chmod +x ~/backup.sh

# Автоматический бэкап каждые 6 часов
crontab -e
# Добавить: 0 */6 * * * /home/telegram-sender/backup.sh
```

### Мониторинг

```bash
# Установка htop и iotop для мониторинга
sudo apt install htop iotop

# Мониторинг логов в реальном времени
sudo tail -f /var/log/telegram-sender/app.log

# Проверка статуса сервиса
sudo systemctl status telegram-sender

# Проверка ресурсов
htop
sudo iotop
```

## 🚨 Безопасность

### Дополнительные меры безопасности:

1. **Изменение SSH порта:**
```bash
sudo nano /etc/ssh/sshd_config
# Port 2222
sudo systemctl restart ssh
```

2. **Отключение root login:**
```bash
sudo nano /etc/ssh/sshd_config
# PermitRootLogin no
```

3. **Fail2Ban для защиты от атак:**
```bash
sudo apt install fail2ban
sudo systemctl enable fail2ban
```

4. **Обновление безопасности:**
```bash
# Автоматические обновления безопасности
sudo apt install unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

## 🔄 Обновление приложения

```bash
# Остановка сервиса
sudo systemctl stop telegram-sender

# Обновление кода
cd /home/telegram-sender/telegram-sender
git pull origin main

# Обновление зависимостей
bun install

# Сборка
bun run build

# Запуск
sudo systemctl start telegram-sender
```

## 📊 Мониторинг производительности

### Команды для диагностики:

```bash
# Использование ресурсов приложением
ps aux | grep telegram-sender

# Использование портов
sudo netstat -tlnp | grep :3000

# Проверка дискового пространства
df -h

# Проверка RAM
free -h

# Логи Nginx
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### Алерты и уведомления

Настройте мониторинг через:
- **Prometheus + Grafana** для детальной аналитики
- **UptimeRobot** для проверки доступности
- **Email/Telegram уведомления** при ошибках

## 🆘 Решение проблем

### Частые проблемы:

1. **Приложение не запускается:**
   - Проверьте логи: `sudo journalctl -u telegram-sender -f`
   - Проверьте права доступа к файлам
   - Убедитесь, что все зависимости установлены

2. **Ошибки базы данных:**
   - Проверьте права доступа к папке `data/`
   - Убедитесь, что SQLite файл не поврежден

3. **Проблемы с SSL:**
   - Проверьте сертификаты: `sudo certbot certificates`
   - Обновите сертификаты: `sudo certbot renew`

4. **Высокая нагрузка:**
   - Оптимизируйте настройки базы данных
   - Добавьте кэширование
   - Рассмотрите горизонтальное масштабирование

---

🎉 **Поздравляем!** Ваш Telegram Sender успешно развернут и готов к работе!

Для получения поддержки создайте issue в репозитории проекта.
