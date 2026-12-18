# Status Watch

![Status Watch 管理面板示意图](docs/assets/monitor-preview.svg)

项目介绍页：[Status Watch on GitHub Pages](https://ice-a.github.io/status-watch/)

基于 Nuxt 4 的站点监控面板。使用本地 SQLite 保存监控项、检查历史和通知设置；监控状态变化时可通过 Webhook 发送故障与恢复通知。

## 服务器直接运行

需要 Node.js 24 或更高版本。首次部署时在项目目录运行：

    npm ci
    cp .env.example .env

编辑 .env，将 NUXT_ADMIN_TOKEN 换成随机长口令，然后构建并启动：

    npm run build
    npm run start

面板默认监听 http://localhost:3000。SQLite 数据默认保存在 .data/status-watch.sqlite，首次运行时会自动创建目录和表。可以用 NUXT_DATABASE_PATH 指向其他位置；请确保运行服务的用户有该目录的读写权限，并把数据库文件纳入备份。

服务端进程会每 5 秒扫描一次到期的监控项。面板若要从服务器外访问，保持 NITRO_HOST=0.0.0.0，并在防火墙或反向代理中开放所需端口。请为公开访问配置 HTTPS，并设置足够强的管理口令。

## Docker Compose

需要 Docker 和 Docker Compose。在项目目录创建 .env 并设置 NUXT_ADMIN_TOKEN，然后启动：

    docker compose up -d --build

面板运行在 http://服务器地址:3000。命名卷 status_watch_data 保存 SQLite 文件，容器重建后数据仍保留。查看服务日志：

    docker compose logs -f app

## 配置

- NUXT_ADMIN_TOKEN：管理页面口令。生产环境必须设置。
- NUXT_DATABASE_PATH：SQLite 文件路径，默认 .data/status-watch.sqlite。
- NITRO_HOST / NITRO_PORT：监听地址和端口，默认 0.0.0.0:3000。
- STATUS_WATCH_DISABLE_SCHEDULER=true：需要时关闭进程内定时检查。

## 功能和数据

- 检查 HTTP 状态码、请求超时和可选的响应关键词。
- 只在监控状态发生故障或恢复变化时产生事件，防止重复推送。
- Webhook 支持飞书、企业微信、Slack 或自建通知服务。
- 检查历史保留 30 天，事件保留 90 天，由应用定期清理。
- SQLite 数据包含监控项、检查记录、状态事件和 Webhook 设置。删除监控项会一并删除它的检查记录与事件。

监控地址由服务端发起请求。只添加你有权监控的站点，并避免把管理口令提供给不可信用户。
