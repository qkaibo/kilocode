---
id: skillhub-002-package-install
title: SkillHub 本地安装 — 对接 BspBuddy Runtime / Download
type: tech-spec
related: [skillhub-002, skillhub-02, skillhub-001]
---

# SkillHub 本地安装 — 技术规格

## 1. 概述

将 BspBuddy General Skill **完整包**安装到 Kilo 工作区 `.kilo/skills/{slug}/`，使 CLI Skill 发现与 `skill` 工具可加载 `SKILL.md`，并访问 `scripts/` / `references/` 等包内文件。

权威上游（已实现）：`D:\work\BspBuddy\docs\tech-spec\skills-003-agent-install-runtime.md`、`skills-001`、`skills-002`。

## 2. 设计目标

| 目标 | 做法 |
|---|---|
| 能跑脚本/参考文件 | 落盘完整包，不靠 preference 塞正文 |
| 与门禁一致 | L1–L3 走 BspBuddy 既有 `ensure_can_*`；Kilo 透传 Bearer |
| 优先复用现网 | **主路径 = runtime + files**；ZIP 为可选快路径 |
| 安装后可发现 | 写盘后 `POST /instance/reload`（busy → 409 可读提示） |

## 3. API（消费 BspBuddy）

Base：`{A2A_BASE}/api/enterprise/general-skills`  
认证：与现 SkillHub 相同 Bearer（`bba2a_*` / token）；query 常带 `tenant_id`。

### 3.1 主路径：Runtime 装壳 + Manifest 拉文件（推荐）

| 方法 | 路径 | 门禁 | 说明 |
|---|---|---|---|
| GET | `/{slug}/runtime?intent=install&tenant_id=` | `can_invoke` | 返回壳 + manifest；**不计** invoke_count |
| GET | `/{slug}/files/{path}?tenant_id=` | `can_invoke` | 包内单文件；禁 `..` |
| GET | `/{slug}/runtime?intent=invoke&tenant_id=` | `can_invoke` | 执行前刷新真源；**计** invoke_count |

**Runtime 200（节选，与 Buddy skills-003 对齐）**

```json
{
  "slug": "markdown-converter",
  "version": "1.0.0",
  "package_digest": "sha256:…",
  "access_level": "L1",
  "shortcut_skill_md": "---\nname: …\n---\n…",
  "skill_markdown": "…授权可见正文…",
  "manifest": [
    {
      "path": "scripts/foo.py",
      "sha256": "…",
      "size": 120,
      "download_url": "/api/enterprise/general-skills/markdown-converter/files/scripts%2Ffoo.py"
    }
  ],
  "instruction_for_agent": "…"
}
```

**Kilo 落盘约定**

```
.kilo/skills/{slug}/
  SKILL.md          ← 优先写 skill_markdown（若门禁可读全文）；否则 shortcut_skill_md
  scripts/…         ← 按 manifest[] 逐个 GET files
  references/…
  assets/…
```

- 相对路径剥掉多余 `{slug}/` 前缀（Buddy Cursor 安装同款）
- 校验：`SKILL.md` 必须存在；可选校验 manifest sha256
- **L3**：通常 `allow_local_download=false`，**禁止**走 ZIP；仍可用 runtime（invoke 门禁）拉授权可见内容；无授权 → 403 信封，UI 引导申请 use（非 Kilo 本迭代做审批 UI，只展示错误）

### 3.2 可选快路径：ZIP

| 方法 | 路径 | 门禁 | 说明 |
|---|---|---|---|
| GET | `/{slug}/download?tenant_id=` | `can_download` | `application/zip`；成功 `download_count+1` |

ZIP 内常见布局：`{slug}/SKILL.md`、`{slug}/scripts/...`。解压到 `.kilo/skills/{slug}/`（去掉顶层重复 slug 目录一层）。

| 级别 | ZIP | Runtime install |
|---|---|---|
| L1 + allow_local_download | ✅ | ✅ |
| L2 无 download 授权 | 403 | ✅（可 invoke 即可装壳） |
| L3 | 403 | 视 use 授权；无 download |

**Kilo 策略：** 默认走 **runtime+files**（覆盖面更广）；仅当用户明确「下载完整 ZIP」且 `can_download` 时用 ZIP。

### 3.3 列表 / 安装态（已有 + 本地）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/store?tenant_id=` | 001 已用；项含 `version`、`access_level`、计数 |
| 本地扫描 | `.kilo/skills/*/SKILL.md` | 读 front matter `version` 与 store 对比 → `missing` / `installed` / `update` |

### 3.4 Install-prompt（可选，文案）

| 方法 | 路径 | 现状 |
|---|---|---|
| GET | `/{slug}/install-prompt?platform=&tenant_id=` | Buddy 接受 `cursor` \| `bspbuddy` \| **`tsbuddy`** |

**平台品牌：** IDE 消费端平台 ID 为 **`tsbuddy`（TsBuddy）**，勿用 `kilo` 作为我方枚举。落盘目录仍为 `.kilo/skills/{slug}/`（Kilo 引擎技能发现约定，与品牌名解耦）。

扩展端可不依赖此接口（自行 runtime+files 装盘）；`platform=tsbuddy` 用于统一「一键安装提示」文案。

### 3.5 发现刷新（Kilo CLI）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/instance/reload` | 重载 skills；会话 busy → 409 |

## 4. 扩展侧模型

| 类型 | 字段 |
|---|---|
| LocalSkillInstall | `slug`, `version`, `path`, `digest?`, `installedAt` |
| InstallProgress | `slug`, `phase`=`fetch\|write\|reload\|done\|error`, `message?` |

## 5. 核心流程

### 5.1 安装（默认）

```
UI「安装」
  → GET runtime?intent=install
  → 若 403：展示 Buddy 信封 / 提示无权限
  → 写 .kilo/skills/{slug}/SKILL.md
  → for manifest: GET files/{path} → 写相对路径
  → POST instance.reload（非 busy）
  → UI：installed（已装即对本工作区可用；无按对话启用）
```

### 5.2 Agent 使用

```
已装落盘后由 CLI 发现 `.kilo/skills`
  → 模型 skill 工具 → SKILL.md + skill_files 列表 → bash/读 scripts
  → 发送消息不注入 skill preference
```

### 5.3 卸载

```
确认 → 删 .kilo/skills/{slug}/ → reload
```

## 6. 安全

- 使用与 SkillHub 相同 token；禁止把 token 写入 SKILL.md 或对话  
- path traversal：只写 manifest 声明路径；拒绝 `..`  
- L3 / `allow_local_download=false`：不调用 `/download`  
- 工作区安装默认；**未打开文件夹时拒绝安装/卸载**（不回落 `process.cwd()`）；不默认写 `~/.kilo/skills`（Plan P1）

## 7. 与 PRD 差异 / 待 Buddy 项

| 项 | 结论 |
|---|---|
| 完整包下载 API「是否存在」 | **已存在**：runtime+files 与 ZIP |
| `platform=tsbuddy` | **已实现**（Buddy install-prompt）；落盘路径仍为 `.kilo/skills`；扩展可不依赖本接口 |
| 真·文件监视热加载 | 仍属 skillhub-02 P2；本规格仅要求安装后 reload |
| 远端 `POST .../run` 代跑 | 不做于本规格（Agent 本地执行） |

## 8. 文件落点（Kilo 实现指引）

```
packages/kilo-vscode/src/a2a/skillhub.ts          ← 已有 store
packages/kilo-vscode/src/a2a/skillhub-install.ts  ← runtime/files/zip + 落盘
packages/kilo-vscode/src/KiloProvider.ts          ← IPC install/uninstall/listLocal
webview SkillHubView                               ← 安装态与按钮
docs/prd/skillhub-002-local-install.md             ← 产品
docs/plans/skillhub-02-local-install.md            ← 批次
```

## 9. 验收（技术）

- [ ] L1 技能：runtime+files 装入 `.kilo/skills/{slug}/`，含至少 1 个 `scripts/` 文件时磁盘可见  
- [ ] reload 后 `skill` 工具列表含该技能；人工抽测能按 SKILL 指引执行脚本  
- [ ] L2 无 download 授权：ZIP 失败可预期；runtime 安装仍可成功（若可 invoke）  
- [ ] L3 禁止 ZIP；无 use 时 runtime 403 可读  
- [ ] busy 时 reload 409 不标「安装成功」
