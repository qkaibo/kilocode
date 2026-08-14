# A2A → Kilo（BspBuddy）

推荐方式：**Kilo Plugin bridge**（不改 VS Code 插件源码）。

你的服务：

- Base: `http://127.0.0.1:52020`
- Agents: `GET /a2a/agents`
- Card: `GET /a2a/agents/{agent_id}`
- Task SSE: `POST /a2a/agents/{agent_id}/tasks`
- Auth: `Authorization: Bearer <token>`（登录 `POST /api/auth/login`）

## 推荐接入步骤

### 1. 设置 token（不要写进仓库）

PowerShell：

```powershell
$env:A2A_TOKEN = "把你的 bearer token 粘这里"
```

长期可写用户环境变量，或每次开 IDE 前设置。

### 2. 注册 plugin

编辑全局或项目配置（二选一）：

- 全局：`~/.config/kilo/kilo.jsonc`
- 项目：`<你的工作区>/.kilo/kilo.jsonc`

```jsonc
{
  "plugin": [
    [
      "D:/work/kilocode-main/examples/a2a-kilo-bridge/plugin.ts",
      { "baseUrl": "http://127.0.0.1:52020" }
    ]
  ]
}
```

`baseUrl` 写根地址即可；写 `.../a2a/agents` 也会自动剥掉后缀。

### 3. 重启 Kilo / 新开 session

确保 BspBuddy 后端 `52020` 在跑，然后新开对话。

### 4. 对话里这样用

> 先 a2a_list_agents，再把「xxx」委托给合适的专家。

会用到：

| Tool | 作用 |
|---|---|
| `a2a_list_agents` | 列出专家，带 `agent_id` |
| `a2a_get_agent` | 看单个 Agent Card |
| `a2a_delegate_task` | SSE 委托任务并汇总回复 |

## 安全提醒

- Token 只放环境变量 / 本机配置，不要提交 git，也不要贴到 issue。
- Token 过期后重新 `POST /api/auth/login` 再更新 `A2A_TOKEN`。

## 自检

```powershell
Invoke-RestMethod `
  -Uri "http://127.0.0.1:52020/a2a/agents" `
  -Headers @{ Authorization = "Bearer $env:A2A_TOKEN" }
```

能列出 agents 后，Kilo 对话即可用。
