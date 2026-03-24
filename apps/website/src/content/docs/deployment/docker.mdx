---
title: Docker Self-Hosting Guide
description: Deploy the full Tracker-0 stack on your own server using Docker Compose.
---

import { Steps, Aside, Tabs, TabItem } from '@astrojs/starlight/components';

Tracker-0 is **fully self-hosted**. There is no cloud service or managed offering. Your bug reports, project data, and media attachments (screenshots, recordings) are stored entirely within your own infrastructure.

This guide walks you through deploying the complete stack — API, Dashboard, and MongoDB — using a single `docker-compose.yml` file.

## Prerequisites

- A Linux server (or any machine with Docker installed)
- [Docker](https://docs.docker.com/get-docker/) v24+
- [Docker Compose](https://docs.docker.com/compose/) v2.20+

## The `docker-compose.yml`

Create a directory for your deployment and place this file inside it:

```yaml
# docker-compose.yml
version: '3.9'

services:
  mongo:
    image: mongo:7
    container_name: tracker0-mongo
    restart: unless-stopped
    volumes:
      - mongo_data:/data/db
    environment:
      MONGO_INITDB_DATABASE: tracker0
    healthcheck:
      test: ['CMD', 'mongosh', '--eval', 'db.adminCommand("ping")']
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - tracker0-net

  api:
    image: ghcr.io/rahidmondal/tracker-0/api:latest
    container_name: tracker0-api
    restart: unless-stopped
    depends_on:
      mongo:
        condition: service_healthy
    ports:
      - '3001:3001'
    environment:
      MONGODB_URI: mongodb://mongo:27017/tracker0
      JWT_SECRET: ${JWT_SECRET}       # Required — set in .env
      PORT: 3001
    networks:
      - tracker0-net

  dashboard:
    image: ghcr.io/rahidmondal/tracker-0/dashboard:latest
    container_name: tracker0-dashboard
    restart: unless-stopped
    depends_on:
      - api
    ports:
      - '8080:80'
    networks:
      - tracker0-net

volumes:
  mongo_data:

networks:
  tracker0-net:
    driver: bridge
```

<Aside type="caution">
  Never hard-code secrets in `docker-compose.yml`. Use a `.env` file or your server's secret management system.
</Aside>

## Environment Variables

Create a `.env` file in the same directory as `docker-compose.yml`:

```env
# .env — Never commit this file
JWT_SECRET=replace-this-with-a-long-random-string
```

Generate a strong secret with:

```bash
openssl rand -base64 48
```

## Deployment Steps

<Steps>
1. **Create a project directory** and place both files inside it:
   ```
   tracker0-deploy/
   ├── docker-compose.yml
   └── .env
   ```

2. **Pull the latest images** (or skip — Compose will pull on first run):
   ```bash
   docker compose pull
   ```

3. **Start the stack** in detached mode:
   ```bash
   docker compose up -d
   ```

4. **Verify all services are healthy:**
   ```bash
   docker compose ps
   ```
   You should see all three services with state `running` or `healthy`.

5. **Access the dashboard** at `http://your-server-ip:8080`.

6. **Register the first (admin) account** via the dashboard's sign-up page.
</Steps>

## Useful Commands

```bash
# View real-time logs for all services
docker compose logs -f

# View logs for a specific service
docker compose logs -f api

# Stop the stack
docker compose down

# Stop and remove all data (destructive!)
docker compose down -v

# Update to the latest images
docker compose pull && docker compose up -d
```

## Exposing to the Internet (Recommended)

For a production deployment accessible over HTTPS, we recommend placing a reverse proxy in front of the stack:

<Tabs>
  <TabItem label="Nginx">
    Install Nginx and create a server block:
    ```nginx
    server {
        listen 80;
        server_name tracker.your-domain.com;

        # Dashboard
        location / {
            proxy_pass http://localhost:8080;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
        }

        # API
        location /api/ {
            proxy_pass http://localhost:3001/api/;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
        }
    }
    ```
    Then add TLS with [Certbot](https://certbot.eff.org/):
    ```bash
    sudo certbot --nginx -d tracker.your-domain.com
    ```
  </TabItem>
  <TabItem label="Caddy">
    Create a `Caddyfile`:
    ```
    tracker.your-domain.com {
        handle /api/* {
            reverse_proxy localhost:3001
        }
        handle {
            reverse_proxy localhost:8080
        }
    }
    ```
    Caddy handles TLS automatically via Let's Encrypt.
  </TabItem>
</Tabs>

## Data Persistence

MongoDB data is stored in the `mongo_data` Docker volume. To back up:

```bash
# Create a backup archive
docker exec tracker0-mongo mongodump --archive --gzip > tracker0-backup-$(date +%F).gz

# Restore from a backup
docker exec -i tracker0-mongo mongorestore --archive --gzip < tracker0-backup-2024-01-01.gz
```

## Updating

```bash
# Pull latest images and restart
docker compose pull
docker compose up -d --remove-orphans
```
