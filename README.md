# AI 视觉看图管家

在浏览器中选择或拖入一张图片，预览后点击「开始分析」。页面显示图片类别、核心文字摘要、分组标签和可复制的建议文件名。支持 JPEG、PNG 和 WebP，单张最大 8 MiB。

## 本地启动

需要 [uv](https://docs.astral.sh/uv/) 和 Python 3.11 或更新版本。首次配置时，把 `.env.example` 复制为 `.env`，并填入自己的 `AI_BUILDER_TOKEN`。然后在项目目录执行：

```sh
uv run --env-file .env python app.py
```

浏览器打开 <http://127.0.0.1:8765>。端口被占用时，可以在命令末尾追加 `--port 8766`。按 `Ctrl+C` 停止服务。

## TOTP 登录

在另一个终端窗口，从项目目录运行下列命令。它只在本机显示当前六位验证码，将验证码填入登录页即可。

```sh
uv run --env-file .env python auth.py
```

后端按 [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238) 使用 `AI_BUILDER_TOKEN` 的 UTF-8 字节作为 TOTP 种子，生成 30 秒一轮的六位验证码。后端接受当前轮和上一轮，每轮验证码成功使用一次后即失效。

登录 Cookie 固定有效 24 小时。服务端在 Git 忽略的 `.photo-steward/` 目录内用 SQLite 保存会话摘要、到期时间和有效状态。点击「退出」只清除当前浏览器的 Cookie；对应会话记录仍保留至到期，已复制的会话凭证也会在到期前保持有效。

## 图片分析

Python 后端通过 AI Builders 的 `/backend/v1/chat/completions` 接口调用 `gemini-3.8-flash`。预览在浏览器生成，点击分析才会发送图片原始字节给 AI Builders。应用不会在磁盘上保存图片或分析结果，也不会修改原文件。可从随课图片目录直接选图，无需将图片复制进项目。

## AI Builders 云端部署

将包含根目录 `Dockerfile` 的提交推送到 GitHub 公开仓库，再通过 AI Builders 部署该分支。容器在平台提供的 `PORT` 上同时提供页面、静态文件和接口。`GET /healthz` 可用于检查服务是否启动。

部署时将 `PHOTO_STEWARD_PUBLIC_ORIGIN` 设为 `https://<服务名>.ai-builders.space`。平台自动注入 `AI_BUILDER_TOKEN`，部署请求只传公开站点地址。公开服务共享部署账户的模型额度，每个实例每小时最多发起 30 次模型调用，并同时处理最多 2 个图片请求。本地启动维持回环监听。

接口规范见 [AI Builders Space OpenAPI](https://space.ai-builders.com/backend/openapi.json)。
