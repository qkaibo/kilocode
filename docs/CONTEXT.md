# 领域术语（节选）

## 核心实体

### Rule（规则）
- 定义：对 Agent 行为的约束或规范文本（通常 md/mdc）。
- _Avoid_：与 Skill（可选能力包）、SOP（多步作业流）混称。
- 关键词：(`slug`, `body_md`, `severity`)

### Rule Pack（策略包）
- 定义：多条 Rule 的有序集合，用于一次性绑定下发。
- _Avoid_：RulesHub 货架上的「单条自选商品」。
- 关键词：(`kind`, `rule_ids`, `version`)

### Policy Binding（策略绑定）
- 定义：将 Pack 挂到租户 / 项目 / Mode / Expert 的关系。
- _Avoid_：让 RD 在客户端逐条安装规则。
- 关键词：(`target_type`, `target_key`, `priority`)
- 同步门禁：未打开工程文件夹时拒绝写盘（与 Skill 安装一致；不回落 `process.cwd()`）

### Extension identity（TsBuddy）
- Marketplace ID：`tsbuddy.tsbuddy-code`（勿与官方 `kilocode.kilo-code` 混淆）
- 命令/设置前缀：`tsbuddy.new.*`；侧栏：`tsbuddy.SidebarProvider`
- Qoder 热替换：`%USERPROFILE%\.qoder-cn\extensions\tsbuddy.tsbuddy-code-*\dist\`

### SkillHub
- 定义：BspBuddy General Skill 商店 + 工作区已安装管理（对齐 VS Code 扩展）。
- _Avoid_：按对话绑定已装 Skill；往每轮 prompt 塞 skill preference；顶端启用芯片墙。
- 关键词：(`store`, `installed`, `.kilo/skills`, `platform=tsbuddy`)

### Local Skill Install
- 定义：完整包落到 `.kilo/skills/{slug}/`，Agent 用 `skill` 工具发现/加载。
- _Avoid_：未落盘却声称能跑脚本；会话级启用列表。
- 关键词：(`SKILL.md`, `scripts/`, `instance.reload`)

### A2A Expert
- 定义：可通过 A2A 委托的外部专家 Agent。
- _Avoid_：与本地 Mode、与 Rule Pack 本身等同。
- 关键词：(`agent_id`, `a2a_delegate_task`)

### Multica Task Inbox
- 定义：侧栏「任务」Tab；弱官方直连 `GET /api/issues/?assignee_id=<me>`；列表/看板；点开预填 Composer；可改状态 / 回写评论。未配置时回落演示数据。
- _Avoid_：与 BspBuddy A2A 任务混称；自动静默发送；走 Daemon；直接渲染 `/api/inbox` 原始行（若用 inbox 须去重）。
- 关键词：(`tasks tab`, `personal board`, `PAT`, `assignee_id=me`, `status columns`)

### Weak Official Integration（弱官方集成）
- 定义：Multica 只做 Issue 真相源；执行全在 IDE（人 + 主模型）；扩展用 PAT + `X-Workspace-ID` 直连 `GET/PUT /api/issues/{id}` 与 `POST /api/issues/{id}/comments`，不经 Daemon、不调 Agent CLI。
- _Avoid_：强官方（daemon 自动 claim + Agent CLI）；中模式（daemon 当信使等人在 IDE 完成）；持 daemon 凭据调 `/api/daemon/...`。
- 关键词：(`member` assignee, `WillEnqueueRun=false`, `PAT mul_…`, `status` 回写)
