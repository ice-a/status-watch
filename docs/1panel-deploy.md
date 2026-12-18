# 1Panel 部署 Status Watch

本文按 1Panel 的容器编排和网站反向代理流程编写。不同版本的菜单名称可能略有差异，但配置项保持一致。

## 1. 准备项目文件

把项目上传到服务器，例如 /opt/status-watch。至少需要这些文件：

- Dockerfile
- docker-compose.yml
- .env.example
- package.json 和源代码目录

在项目目录复制 .env.example 为 .env，设置一个随机的 NUXT_ADMIN_TOKEN。不要把真实 Token 写进公开仓库。

## 2. 创建编排项目

1. 登录 1Panel，打开「容器」→「编排」。
2. 点击「创建编排」或「编排项目」。
3. 名称填写 status-watch，路径选择项目目录，例如 /opt/status-watch。
4. 选择使用已有的 docker-compose.yml，或把仓库中的 Compose 内容粘贴到编辑器。
5. 确认环境变量中存在 NUXT_ADMIN_TOKEN，保存并启动。
6. 在容器列表确认 status-watch-app 为运行状态，并查看日志确认没有数据库或端口错误。

本项目已经在 Compose 中配置了：

- status_watch_data 命名卷，用于保存 SQLite 数据。
- restart: unless-stopped，服务器重启后自动恢复。
- /api/health 健康检查。
- NITRO_HOST=0.0.0.0 和 NITRO_PORT=3000。

如果 1Panel 要求填写端口映射，使用 3000:3000。若只通过反向代理访问，可以只监听服务器本机端口，并在代理中使用 127.0.0.1:3000。

## 3. 首次访问

直接访问 http://服务器IP:3000，或先完成下一节的域名代理。登录口令就是 .env 中的 NUXT_ADMIN_TOKEN。

健康检查地址：

    http://服务器IP:3000/api/health

返回 JSON 且 status 为 ok 即表示应用可用。

## 4. 绑定域名和 HTTPS

1. 打开 1Panel「网站」→「创建网站」→「反向代理」。
2. 填写域名，例如 status.example.com。
3. 代理地址填写 http://127.0.0.1:3000。
4. 创建后进入网站设置，在「SSL」中申请或上传证书并开启 HTTPS。
5. 在「配置文件」中确认代理保留以下请求头：

       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;

6. DNS 将域名解析到服务器公网 IP，使用 HTTPS 地址打开面板。

防火墙只需要开放 80 和 443。若使用本机反向代理，可以不开放 3000 到公网。

## 5. 备份与升级

在 1Panel「容器」中先停止编排，再备份命名卷 status_watch_data，或者备份 Compose 使用的宿主机数据目录。SQLite 使用 WAL 模式，备份时要保证应用已停止，避免只复制主数据库文件。

升级流程：

1. 备份数据卷。
2. 拉取新代码或替换项目文件。
3. 在「容器 → 编排」中点击重新构建并启动。
4. 打开 /api/health，确认服务返回 status: ok。
5. 登录面板，确认监控项和历史记录仍然存在。

## 6. 常见问题

### 容器不断重启

查看编排日志。最常见原因是没有设置 NUXT_ADMIN_TOKEN、3000 端口被占用，或挂载目录没有写权限。

### 页面能打开但无法登录

确认浏览器输入的口令与当前容器环境变量一致。修改 .env 后必须重新创建或重启编排项目。

### 健康检查失败

确认容器内部监听 0.0.0.0:3000，并检查 1Panel 编排是否保留了 healthcheck 配置。可以在容器终端执行：

    node -e "fetch('http://127.0.0.1:3000/api/health').then(r => r.text()).then(console.log)"

### 监控没有按时执行

定时器在应用进程内运行。确认没有设置 STATUS_WATCH_DISABLE_SCHEDULER=true，并且编排只运行一个应用副本。多副本部署会重复执行检查任务。
