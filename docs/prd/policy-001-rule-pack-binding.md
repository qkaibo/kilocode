---
id: policy-001
title: BspBuddy 规则策略包绑定与 Kilo 自动同步
type: prd
related: [policy-01, skillhub-001, a2a-001]
---

# BspBuddy 规则策略包绑定与 Kilo 自动同步

## 概述

团队规范（Rules）以 **BspBuddy 为录入与绑定中心**，以 **Kilo 为同步消费端**。  
**不做「RulesHub 自选商店」**：RD 通常不知道该装哪些规则；规则是约束/基线，应由组织或项目负责人编排后 **下发**，RD 打开工程即生效。

与 SkillHub 对比：Skill 是可选能力（可逛、可选）；Rule Pack 是策略（绑定后默认同步）。

## 用户场景

| 角色 | 场景 | 动机 |
|---|---|---|
| 安全/平台管理员 | 录入「禁止提交密钥」等公司红线，绑到租户默认 Pack | RD 无法漏装、不能自选卸载 |
| TL / 项目配置者 | 为本仓库绑定「目录约定 + Review 清单」Pack | 新人 clone 后打开 Kilo 即对齐 |
| RD | 打开项目写代码，不知道也不用选规则 | 只要 Agent 行为符合团队约定 |
| RD | 切换到「Code Review」Mode | 自动叠加评审专项 Pack，无需记规则名 |
| RD | 选用某 A2A 专家 | 专家附属 Pack 一并生效（可选叠加） |
| RD | 出差/离线后回公司 | 能看到「策略已过期」并一键同步 |
| 管理员 | 升版 Pack | 客户端校验版本哈希后提示更新 |

## 功能清单

| # | 功能 | 说明 |
|---|---|---|
| 1 | Rule 原子录入（BspBuddy） | 单条规则：slug、标题、正文（md/mdc）、级别、状态 |
| 2 | Rule Pack 编排（BspBuddy） | 打包多条 Rule；类型：`org_baseline` / `project` / `mode` / `expert` |
| 3 | 绑定（BspBuddy） | Pack → 租户默认 / 项目（repo 标识）/ Mode slug / Expert agent_id |
| 4 | 解析生效集（API） | 给定 tenant + project[+mode][+expert] → 有序 Rule 列表 + pack 版本 |
| 5 | Kilo 自动同步 | 打开工作区 / 登录后拉取生效集，写入 `.kilo/rules/` 并挂 `instructions` |
| 6 | Kilo 策略面板 | 展示「已生效 Pack / 来源 / 版本 / 同步时间」；**不是**规则货架 |
| 7 | 手动「检查更新」 | 对比 etag/version；可更新 |
| 8 | 叠加策略 | 组织基线 ⊆ 项目 Pack ⊆ Mode Pack ⊆ Expert Pack（后者覆盖冲突时按优先级声明） |

**本版明确不做：**

- RD 面向的 Rules 商城浏览/自选安装（禁止做成第二个 SkillHub）
- 个人随意禁用组织强制 Pack（最多「申请例外」，后置）
- 用 Git 互拷规则文件作为团队共享主路径（可选提交生成物，但真相在 BspBuddy）

## 数据模型

| 实体 | 关键字段 |
|---|---|
| `Rule` | `id`, `tenant_id`, `slug`, `title`, `body_md`, `severity`（`required`/`recommended`），`status`, `updated_at`, `content_hash` |
| `RulePack` | `id`, `tenant_id`, `slug`, `name`, `description`, `kind`（`org_baseline`/`project`/`mode`/`expert`）, `rule_ids[]`（有序）, `version`, `updated_at` |
| `PolicyBinding` | `id`, `tenant_id`, `pack_id`, `target_type`（`tenant`/`project`/`mode`/`expert`）, `target_key`（如 repo URL / mode slug / agent_id）, `priority`, `enabled` |
| `ResolvedPolicy` | `packs[]`, `rules[]`（去重后有序）, `policy_version`, `resolved_at` |
| `LocalSyncState`（Kilo） | `project_key`, `policy_version`, `synced_at`, `files[]` |

### 优先级（默认）

1. `org_baseline`（强制）  
2. `project`  
3. `mode`（当前 Mode 时）  
4. `expert`（当前选中 A2A 专家时）  

同 slug 冲突：高优先级覆盖低优先级；面板展示最终生效来源。

## 页面与字段（核心）

### A. BspBuddy — 策略编排（管理员 / TL）

#### 布局

```
┌─ 策略 / 规范 ─────────────────────────────┐
│ [规则库] [策略包] [绑定]                    │
│ 策略包列表：公司基线 / 某项目 Pack …        │
│ 绑定：tenant_demo → baseline-v3            │
│       project:github.com/org/app → app-pack│
└────────────────────────────────────────────┘
```

#### 字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| Pack 名称 / slug | string | 是 | 对人 / 对机标识 |
| kind | enum | 是 | org_baseline / project / mode / expert |
| 包含规则 | 有序列表 | 是 | ≥1；可预览正文 |
| 绑定 target_key | string | 条件 | 项目建议用规范化 repo remote 或路径指纹 |
| priority | int | 否 | 同级绑定排序 |

#### 交互链

- 录入规则 → 编入 Pack → 绑定到 tenant/project → 发布 version  
- 升版 Pack → `version`/`content_hash` 变 → Kilo 下次同步提示更新  

### B. Kilo — 项目策略面板（RD 主界面）

#### 布局

```
┌─ Kilo · 项目策略 ─────────────────────────┐
│ 状态：已同步 · 2 小时前                     │
│ 生效：                                      │
│  • 公司基线 v3（组织强制）                  │
│  • 本仓 Pack「app-standards」v1.2           │
│  • Mode「review」叠加（当前未启用）         │
│ [检查更新]  [查看规则清单 ▾]                │
│ （清单只读：标题 + 来源 Pack，不可「卸载」）  │
└────────────────────────────────────────────┘
```

**禁止：** 大卡片货架、「安装此规则」、「搜索规则商店」作为主路径。

#### 字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| 同步状态 | enum | 是 | synced / stale / error / never |
| Pack 行 | — | 是 | name、kind、version、来源 |
| 规则清单 | 只读 | 否 | 展开后见 title/slug/来源；无安装按钮 |
| 检查更新 | 按钮 | 是 | 触发重新 resolve + 写盘 |

#### 交互链

- 打开工作区 → 解析 `project_key` → `GET resolved-policy` → 写入 `.kilo/rules/bspbuddy/*.md` → 确保 `instructions` 含该目录 glob  
- Mode / Expert 变化 → 重新 resolve（防抖）→ 增量同步叠加 Pack  
- **未打开工程文件夹** → **拒绝同步**（不写盘、不回落 `process.cwd()` / 扩展安装目录）；自动 sync 静默跳过；手动「检查更新」返回可读错误  
- 失败 → 可读错误（未打开工程 / 未启 BspBuddy / 401 / 未绑定项目）  

### C. 本地落盘（Kilo）

```
.kilo/
  rules/
    bspbuddy/                 ← 同步生成，建议 gitignore 或标明「生成物」
      _manifest.json          ← policy_version, packs, hashes
      {slug}.md
  kilo.jsonc                  ← instructions 含 ".kilo/rules/bspbuddy/*.md"
```

组织强制规则：**客户端不允许提供「删除强制 Pack」**；个人偏好规则不走本通道。

**工作区门禁（与 SkillHub 安装一致）：** 同步写盘目标必须是 VS Code/Qoder **已打开的工作区根**。无文件夹工作区时禁止同步，避免把策略写到扩展安装目录或其它 cwd。

## API 依赖

> BspBuddy 侧多为**新增**能力；现有 `GET /api/enterprise/agent-rules/bspbuddy-skills.mdc` 仅覆盖「装 Skill 用的平台引导规则」，**不能**替代本 PRD 的业务策略包。

| 端点（建议） | 触发场景 |
|---|---|
| `GET /api/enterprise/policy/resolved?tenant_id&project_key&mode=&expert_id=` | Kilo 同步 / 检查更新 |
| `GET /api/enterprise/policy/packs` | 管理端列表（BspBuddy UI） |
| `POST/PATCH .../policy/packs`、`.../bindings` | 管理端编排（可后置，先手工/脚本） |
| `GET /api/enterprise/policy/rules/{slug}` | 拉单条正文（若 resolved 不含全文） |

认证：与现网一致 Bearer（用户 JWT 或 `bba2a_*` / 策略用 token）。  
`project_key`：优先规范化 `git remote`；无 remote 时用工作区路径哈希并提示 TL 完成绑定。

## 页面关系

- **From:** Kilo 设置/侧栏「项目策略」；打开工作区自动  
- **To:** 本地 `.kilo/rules`；对话 instructions 加载  
- **数据耦合:** Mode 切换、A2A 专家选中（叠加 Pack）；与 SkillHub **并列、不合并货架**  
- **BspBuddy:** 规则库 / Pack / 绑定管理页  

## 验收标准

- [ ] RD 主路径无「规则商店自选安装」；仅有策略状态 / 清单 / 同步  
- [ ] 租户绑定 org_baseline 后，任意项目打开 Kilo 都能同步到基线规则文件  
- [ ] 项目绑定 Pack 后，仅该 `project_key` 同步到对应规则  
- [ ] 切换 Mode（已绑 mode Pack）→ 生效清单增加对应规则；切回后移除叠加（基线与项目保留）  
- [ ] 同步结果写入 `.kilo/rules/bspbuddy/`，且 Kilo 实际加载这些 instructions  
- [ ] **未打开工程文件夹时拒绝同步**（不写盘、不回落 cwd）；手动同步错误可读  
- [ ] 未启动 BspBuddy / 未绑定项目时错误可读，且不静默 `[]` 伪装「无规范」  
- [ ] 组织强制 Pack 在客户端不可卸载  
- [ ] 文档与 SkillHub PRD 表述区分清晰（能力商店 vs 策略下发）  

## 相关

- Plan：`docs/plans/policy-01-rule-pack-sync.md`  
- 对比：`docs/prd/skillhub-001-kilo-skillhub.md`（可逛可选）  
- BspBuddy 平台引导规则先例：`skills-003` agent-rules（范围更窄）  
