# 提案：Moltbot 安全加固（前三项发现）

本提案将前三项安全发现转化为具体且可供社区采纳的改动。每一项包含背景理由、拟议的实施方案（含伪代码或文字示意图），以及以“在不破坏用户体验的前提下强化安全”为核心的影响评估。

## 1）对子代理强制执行沙箱会话隔离

### 理由
沙箱会话应当仅能访问其派生的子会话。当前子代理会话绕过了这一限制，导致跨会话读取与消息访问成为可能。这削弱了沙箱边界，为被提示注入或被攻陷的子代理提供了直接的数据暴露路径。将限制一致化执行可恢复“沙箱会话不能查看无关会话”的契约。

### 拟议实施
1）移除 `restrictToSpawned` 逻辑中的子代理例外，使其适用于所有沙箱会话。
2）在网关层为会话范围 API（`sessions.list`、`sessions.resolve`、`chat.history`）增加强制校验：验证请求方会话键与派生关系。
3）确保该校验在服务端执行，即便客户端或工具层遭到破坏也无法绕过。

文字示意图（请求流）：

```
[Agent Session]
    |
    | sessions.list / sessions.resolve / chat.history
    v
[Gateway]
    | verify requesterSessionKey
    | if sandboxed: require spawnedBy == requesterSessionKey
    v
[Session Store]
```

伪代码（网关拦截）：

```ts
function enforceSandboxScope(requesterSessionKey, targetSessionKey, requesterIsSandboxed) {
  if (!requesterSessionKey) throw new Error("missing requesterSessionKey");
  if (!requesterIsSandboxed) return; // normal access rules apply

  const target = sessionStore.get(targetSessionKey);
  if (!target) throw new Error("unknown session");

  if (target.spawnedBy !== requesterSessionKey) {
    throw new Error("sandbox scope violation");
  }
}
```

### 影响评估
- 安全性：消除沙箱子代理的跨会话可见性，恢复隔离保证。
- 体验：对常规用户透明；合法的子会话流程仍可正常工作；无关会话访问将按预期被阻断。
- 运营风险：低。该变更仅收紧授权，不改变非沙箱会话的生命周期或工具行为。

## 2）通过路径净化防止浏览器代理文件外带

### 理由
当前浏览器代理会基于浏览器路由返回的路径读取文件。由于这些路由接受用户提供的路径，攻击者可指向任意文件并通过代理进行外带。这在进程权限范围内构成直接的文件读写风险。以不透明 ID 替代原始路径并强制严格白名单，可消除路径穿越与符号链接滥用。

### 拟议实施
1）将浏览器响应中的 `path` 替换为不透明的 `fileId`。
2）将浏览器输出持久化到专用目录（如 `browser-artifacts/`）。
3）为调用会话维护短期有效的 `fileId -> realpath` 映射。
4）代理读取时：解析 `fileId`，验证其位于允许根目录内，拒绝符号链接，然后返回内容。

文字示意图（产物流）：

```
[Browser Route]
  writes file -> /browser-artifacts/<session>/<id>
  returns fileId
        |
        v
[Proxy read]
  resolves fileId -> realpath
  verifies under allowlisted root
  rejects symlink / traversal
  returns bytes
```

伪代码（代理读取）：

```ts
function readBrowserArtifact(sessionKey, fileId) {
  const record = artifactIndex.get(sessionKey, fileId);
  if (!record) throw new Error("unknown fileId");

  const real = fs.realpathSync(record.path);
  if (!real.startsWith(ALLOWED_ROOT + path.sep)) {
    throw new Error("artifact path outside allowlist");
  }
  if (fs.lstatSync(real).isSymbolicLink()) {
    throw new Error("symlink not allowed");
  }

  return fs.readFileSync(real);
}
```

### 影响评估
- 安全性：封堵通过浏览器工具进行的任意文件读写与符号链接外带。
- 体验：无用户可见变化；调用方使用 `fileId` 替代 `path`，更稳定也更安全。
- 运营风险：低。这是对浏览器产物处理的局部改动，边界清晰且易于回滚。

## 3）对浏览器控制要求会话范围授权

### 理由
当前浏览器控制服务接受未认证请求，网关亦会转发未绑定会话的浏览器调用。这使浏览器在不同会话之间事实上共享，存在跨会话数据泄露风险（标签页、Cookie、下载）。引入会话范围能力令牌与配置文件白名单，可明确所有权并防止低信任会话访问如 `chrome` 等高风险配置文件。

### 拟议实施
1）在会话创建时生成每会话能力令牌。
2）对每个浏览器路由强制携带令牌并在服务端验证。
3）将浏览器配置文件绑定到会话白名单（默认隔离配置文件）。访问 `profile="chrome"` 或其他高风险配置文件需显式审批。
4）记录被拒请求但不暴露令牌（使用现有脱敏工具）。

文字示意图（授权路径）：

```
[Session]
  browser.request(token, profile, route)
        |
        v
[Gateway]
  attaches sessionKey, enforces allowlist
        |
        v
[Browser Server]
  verifies token -> sessionKey
  authorizes profile + route
```

伪代码（浏览器鉴权）：

```ts
function authorizeBrowserRequest(token, sessionKey, profile) {
  const session = sessionStore.get(sessionKey);
  if (!session) throw new Error("unknown session");
  if (session.browserToken !== token) throw new Error("invalid token");

  if (!session.allowedProfiles.includes(profile)) {
    throw new Error("profile not allowed");
  }
}
```

### 影响评估
- 安全性：强化浏览器状态的会话所有权，防止跨会话标签页与 Cookie 访问。
- 体验：默认行为仍为隔离且安全；高风险配置文件需要显式审批，这一摩擦符合敏感访问的预期。
- 运营风险：中等但可控。需要在网关与浏览器服务间打通令牌，但属于增量改动，可通过特性开关逐步发布。

---

## 请求社区反馈

如对兼容性、工具易用性或替代设计有疑虑，请反馈。我们尤其关注：
- 网关拦截是否应覆盖其他会话范围 API。
- `fileId` 映射的最佳过期与存储策略。
- 最小化、对开发者友好的高风险浏览器配置文件授权流程。
