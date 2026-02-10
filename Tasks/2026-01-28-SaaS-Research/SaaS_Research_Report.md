# Clawdbot/Moltbot SaaS 化调研报告

> **目标**: 让普通用户注册账号即可使用，免去繁琐的手动部署流程。
> **核心挑战**: Clawdbot 设计初衷是“单用户、本地优先、数据自持”的个人助理，原生架构并非为多租户 SaaS 设计。

---

## 1. 总体架构方案：容器化多租户 (Container-per-User)

由于 Clawdbot (Moltbot) 严重依赖本地文件系统 (`~/clawd` 工作区) 和独立的进程状态 (Gateway Daemon)，最可行的 SaaS 方案是为每个用户动态分配一个**独立的 Docker 容器**。

### 架构图示
```mermaid
[User Browser] -> [SaaS Frontend (Next.js)] -> [Auth Proxy] -> [User's Moltbot Container]
                                                  |
                                           [Orchestrator]
                                           (K8s / Fly.io)
```

## 2. 关键实现步骤

### 2.1 用户注册与实例创建
**流程**:
1.  用户在你的官网注册账号 (Email/Password)。
2.  后端触发 Orchestrator (如 Kubernetes API 或 Fly.io API)。
3.  **自动生成的动作**:
    - 分配一个持久化存储卷 (Persistent Volume, 1GB+)，挂载到 `/home/node/clawd`。
    - 启动一个新的 `moltbot` 容器实例。
    - 注入随机生成的 `GATEWAY_TOKEN` 到环境变量。
    - 将容器的 Web UI 端口映射到子域名 (如 `jim.your-saas.com`)。

### 2.2 解决“即刻可用”问题 (Pre-configured)
普通用户不懂配置 API Key。SaaS 版应该：
- **统一计费**: 用户向你的平台付费，你的平台统一配置一个企业级 Anthropic/OpenAI API Key (通过环境变量注入容器)。
- **预装 Skills**: 容器镜像中预置常用技能 (Web Search, Weather 等)，跳过 Onboarding 向导。

### 2.3 降低成本：Scale-to-Zero (关键)
Clawdbot 是常驻进程，如果 1000 个用户就要跑 1000 个容器，成本极高。
**解决方案**: 利用 Serverless 容器技术 (如 Knative 或 Fly.io Machines)。
- 当用户没有交互时，容器自动休眠 (Scale to 0)。
- 当用户访问网页或收到 Webhook (消息推送) 时，容器在几百毫秒内冷启动。

## 3. 推荐技术栈 (对于独立开发者)

如果你想快速搭建这个 SaaS，不要自建 K8s。推荐使用支持 API 控制的 PaaS：

| 组件 | 推荐方案 | 理由 |
|---|---|---|
| **前端/用户系统** | **Next.js + Supabase** | 处理注册、登录、订阅付费 (Stripe)。 |
| **容器托管** | **Railway** 或 **Fly.io** | 提供 API 可以代码控制“创建服务/挂载卷”。支持从 Github 镜像自动构建。 |
| **反向代理** | **Caddy** / **Nginx** | 将 `user-id.saas.com` 转发到对应的内网容器 IP。 |

## 4. 替代方案：一键部署模板 (One-Click Deploy)

如果做 SaaS 开发成本太高，可以退一步，为用户提供**托管平台的一键部署按钮**。
这不需要你维护服务器，用户自己付费给云厂商，但操作极简。

- **Railway Template**: 制作一个 `railway.json` 模板。用户点击 "Deploy on Railway"，自动填入 Key，自动拉起镜像。
- **Zeabur / Render**: 类似的 PaaS 平台，支持一键部署 Docker 应用。

## 5. 结论

目前官方没有直接的“注册即用”服务。
**最佳路径**:
1.  **短期**: 制作一个 **Railway One-Click Deploy** 模板。用户只需注册 Railway 账号，点击一次按钮即可拥有自己的 Clawdbot。
2.  **长期**: 开发一个基于 **Fly.io API** 的 SaaS 壳子，用户在你的界面注册，后台自动在 Fly.io 上为他们开通并管理容器。

---
*附: 官方 Docker 镜像名称为 `moltbot/moltbot` (需确认 Docker Hub 是否公开，或使用 GitHub Packages)*
