# Status Watch

![Status Watch 管理面板示意图](docs/assets/monitor-preview.svg)

项目介绍页：[Status Watch on GitHub Pages](https://ice-a.github.io/status-watch/)

基于 Nuxt 4 的前后端一体站点监控，适合部署到 Vercel，数据保存在 MongoDB Atlas。监控状态变化时通过 Webhook 发送故障和恢复通知。

## 部署到 Vercel

1. 在 MongoDB Atlas 创建免费的 M0 集群和数据库用户。在 Network Access 中允许 Vercel 连接；Atlas 没有固定的 Vercel 出站 IP 时，可按 Atlas 提示使用 0.0.0.0/0，并使用强数据库密码。该规则会允许公网发起连接，因此必须启用数据库身份验证。
2. 将仓库导入 Vercel，Framework Preset 选择 Nuxt.js。
3. 在 Vercel 项目环境变量中设置：
   - NUXT_MONGO_URI：Atlas 提供的 mongodb+srv 连接串。
   - NUXT_DATABASE_NAME：数据库名，例如 status_watch。
   - NUXT_ADMIN_TOKEN：管理页面口令，使用随机长字符串。
   - CRON_SECRET：另一个随机长字符串，用于验证定时检查请求。
4. 部署生产环境。vercel.json 配置了每 15 分钟调用一次 /api/cron 的 Vercel Schedule。首次部署后到 Vercel 项目的 Schedules 页面确认任务已创建并启用。

免费部署按 15 分钟周期计划检查，Vercel Hobby 的调度窗口最长 15 分钟，因此实际触发会有延迟。Hobby 套餐每月包含 5,000 次 Schedule 运行，此配置约运行 2,880 次。更密集的检查需要调整套餐或接入独立调度服务，并相应调整界面允许的检查间隔。

## 本地运行

需要 Node.js 22 或更高版本。复制 .env.example 为 .env，填写 Atlas 连接串和口令，然后执行 npm install 和 npm run dev。

Vercel 部署中由 Schedules 触发检查。本地开发时服务端会运行一个 5 秒扫描一次的轻量调度器；设置 STATUS_WATCH_DISABLE_SCHEDULER=true 可以关闭它。

## 功能和数据

- 检查 HTTP 状态码、请求超时和可选的响应关键词。
- 只在状态由正常变异常或由异常恢复正常时产生事件，防止每轮都推送。
- Webhook JSON 字段包括 title、status、monitor、url、detail、time 和 text，可接入飞书、企业微信、Slack 或自建通知服务。
- 检查历史保留 30 天，事件保留 90 天，由 MongoDB TTL 索引自动清理。
- MongoDB 连接池每个运行实例最多 5 个连接；不要在 Vercel 上启动常驻定时器，Serverless Function 会按请求启动和回收。

监控地址由服务端发起请求。只添加你有权监控的站点，并避免把管理面板开放给不可信用户。
