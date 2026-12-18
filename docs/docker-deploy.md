# Docker 服务器部署

本文使用 Docker Compose v2 在 Linux 服务器运行 Status Watch。SQLite 数据放在命名卷中，应用容器可随时重建。

## 准备服务器

安装 Docker Engine 与 Docker Compose v2，并确认服务器有可用的 3000 端口。若计划用 Nginx、Caddy 或 1Panel 反向代理，3000 端口可以只允许本机访问。

## 获取项目并配置口令

将项目克隆或上传到服务器目录，例如 /opt/status-watch：

    git clone 仓库地址 /opt/status-watch
    cd /opt/status-watch
    cp .env.example .env

编辑 .env，将 NUXT_ADMIN_TOKEN 替换成至少 32 个字符的随机值。也可以用 openssl 生成：

    openssl rand -hex 32

不要把 .env 文件提交到 Git，也不要把管理口令放进 Compose 文件或截图。

## 启动

    docker compose up -d --build
    docker compose ps
    docker compose logs -f app

打开 http://服务器IP:3000 并使用 NUXT_ADMIN_TOKEN 登录。健康检查接口是 /api/health。

Compose 文件配置了自动重启和容器健康检查。SQLite 文件位于容器 /app/.data/status-watch.sqlite，数据卷名称为 status_watch_data。

## 使用反向代理

将域名代理到 http://127.0.0.1:3000，并启用 HTTPS。对外开放 80/443 即可；如果不需要直连，可以从公网防火墙关闭 3000 端口。保留 Host、X-Real-IP、X-Forwarded-For 和 X-Forwarded-Proto 请求头。

## 升级

先备份数据，再拉取代码并重新构建：

    docker compose stop app
    # 备份 Docker 命名卷 status_watch_data
    git pull
    docker compose up -d --build
    docker compose ps

确认容器健康状态正常、/api/health 返回 status 为 ok，并检查面板中的监控记录。SQLite 使用 WAL 模式，备份时请先停止应用，且不要只复制 status-watch.sqlite 而遗漏同目录中的 WAL 文件。

## 备份与恢复

备份整个 status_watch_data 卷。可在 1Panel 的容器卷页面操作，或用 Docker 临时容器打包：

    docker volume ls | grep status_watch_data
    docker run --rm -v 实际卷名称:/data -v "$PWD:/backup" alpine tar czf /backup/status-watch-data.tgz -C /data .

恢复前先停止应用，然后将备份内容还原到同名卷；恢复后重新启动编排并检查健康状态。保留一份异机备份，避免服务器和本地备份同时损坏。

## 常见维护命令

    docker compose ps
    docker compose logs --tail=200 app
    docker compose restart app
    docker compose down

docker compose down 不会删除命名卷。只有明确要清空所有监控数据时才使用会删除卷的命令。
