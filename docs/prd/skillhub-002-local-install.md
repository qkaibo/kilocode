---
id: skillhub-002
title: Skill 安装到本地并可供 Agent 调用（含脚本/参考文件）
type: prd
related: [skillhub-001, skillhub-02, a2a-001]
---

# Skill 安装到本地并可供 Agent 调用

## 概述

在 `skillhub-001` 之上，补齐完整 Skill 运行路径：把 BspBuddy SkillHub 中的技能**安装为本地 Skill 包**（含 `SKILL.md`、`scripts/` 等），进入 Kilo 标准 Skill 发现目录，由 Agent 通过 **`skill` 工具**按需加载。

信息架构对齐 **VS Code 扩展**：**商店 | 已安装**。  
**已安装 = 对本工作区可用**；**不再做「按对话启用/绑定」**，也不再为已装 Skill 注入 `<bspbuddy_skill_preference>`。用户若要指定技能，用自然语言或 Agent 自行 `skill` 发现即可。

## 用户场景

| 角色 | 场景 | 动机 |
|---|---|---|
| 开发者 | 安装带脚本的 Skill，希望 Agent 能跑 | 落盘后走 skill 工具 |
| 开发者 | 管理本机已装包（更新/卸载） | 像 VS Code Installed |
| 开发者 | 装了很多 Skill | 不必每个对话再勾选一遍 |
| 开发者 | BspBuddy 无包或下载失败 | 错误可读 |

## 功能清单

| # | 功能 | 说明 |
|---|---|---|
| 1 | 安装到本地 | runtime+files → `.kilo/skills/{slug}/` |
| 2 | 商店 / 已安装 | 商店：浏览安装；已安装：扫盘列表，卸载/更新 |
| 3 | ~~按对话启用~~ | **已取消**——已装即对本工作区可用 |
| 4 | 卸载 | 确认 → 删目录 → reload |
| 5 | 安装后发现 | `instance.reload`（busy → 409 可读） |
| 6 | 加载/错误 | 无工作区拒绝装/卸；失败态齐全 |

**本版不做：**

- 按对话绑定 / Composer Skill 芯片 / 发送 preference 注入（已装路径）
- 远端代跑脚本、绑专家、排行榜
- 全局 `~/.kilo/skills`（默认工作区）
- 把 `scripts/` 塞进 prompt

## 数据模型

| 实体 | 关键字段 |
|---|---|
| SkillHubItem | `slug`, `name`, `description`, `version`, … |
| LocalSkillInstall | `slug`, `version`, `path`, `installedAt`, `name?` |
| SkillPackage | `SKILL.md` + 可选 scripts/references/assets |

（已删除 `SessionSkillEnable`。）

## 页面与字段

```
┌─ SkillHub ─────────────────────────────┐
│ [商店] [已安装]                         │
│ [搜索…………] [刷新]                      │
│ 商店：安装 /「在已安装中管理」           │
│ 已安装：卸载 / 更新                     │
└─────────────────────────────────────────┘
```

- 有本地包默认进「已安装」
- 已安装含商店未收录的磁盘包
- **无**顶端启用条、**无**对话芯片轨（Skill）

#### 交互链

- 打开 → store + 扫盘合并 → 有本地则「已安装」  
- 安装 → 写盘 → reload → 切「已安装」（不写会话启用）  
- 卸载 → 删目录 → reload  
- Agent 使用：发现目录中的已装包 + `skill` 工具；**发送消息不再附带 skill preference**

#### 持久化

| 数据 | 存储 |
|---|---|
| 本地包 | `.kilo/skills/{slug}/` |
| ~~会话启用~~ | 已取消 |

重启后已安装列表仍扫盘可见。

## 与 001 关系

`skillhub-001` 的「选中 → preference」对**未安装**浏览的弱提醒可保留为历史能力；**本版已装主路径不再依赖 preference**。商店以安装为准。

## 验收标准

- [ ] 商店 \| 已安装；有本地包默认已安装  
- [ ] 已安装列出全部磁盘 skill  
- [ ] 安装/卸载/更新可用；无「启用/停用」  
- [ ] 发送消息**不含** skill preference 块（已装路径）  
- [ ] Composer **无** Skill 启用芯片  
- [ ] 无工作区拒绝装/卸；busy reload 可读  

## 相关

- Plan：`docs/plans/skillhub-02-local-install.md`
- Tech Spec：`docs/tech-spec/skillhub-002-package-install.md`
- 前置：`docs/prd/skillhub-001-kilo-skillhub.md`
