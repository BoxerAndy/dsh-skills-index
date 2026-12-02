# dsh-skills-index

English | [中文](#中文)

A **Skills** button beside the DeepSeek Harness composer. It opens a searchable panel of the skills you have, and lets you read any `SKILL.md` without leaving the conversation.

- Lists the skills the default agent preset can load, read from DSH's own skill registry.
- Also lists `SKILL.md` files under `~/.codex/skills` that DSH does not already have.
- Filter by source (Personal, Built-in, Plugin, Codex) or by groups you define; search by name or description.
- Click a card to read the full `SKILL.md`.

Sources: **Personal** is your own skill folders (`~/.agents/skills`, `~/.dsh/skills`); **Built-in** ships with DSH itself; **Plugin** comes from an installed third-party plugin; **Codex** is `~/.codex/skills`.

Read-only. It does not edit files, call a model, or send anything off the machine. Its routes require the same sign-in as the DSH Web UI.

## Install

```sh
dsh plugin --profile <profile> add github:BoxerAndy/dsh-skills-index
```

Desktop: **Plugins → Add plugin**, enter the same spec.

## Install from a plugin index

This repository also publishes its own index at `index.json`, so the plugin can be installed from the Plugins page without a terminal:

1. Plugins → enable **Custom plugin indexes** under experimental plugins.
2. Discover → **Add index source** → paste the index URL below.
3. Pick **Skills browser** and install the listed version.

```
https://cdn.jsdelivr.net/gh/BoxerAndy/dsh-skills-index@main/index.json
```

Requires DSH `0.2.2-rc.3` or later in the 0.2 line (both the `0.2.2` and `0.2.3` pre-release lines are accepted). The composer insert action needs a DSH that supplies `inputActions` to the composer slot; on older builds the button simply does not appear.

## Configure (optional)

Nothing needs configuring: without `config`, skills are grouped by source. Both keys below are optional and go under `config:` of the `skills-index` row in your profile patch. The group names and skill names are placeholders; replace them with your own.

```yaml
- id: skills-index
  name: dsh-skills-index
  config:
    # Optional. Your own groups. A trailing * matches a prefix. Unmatched skills fall back to their source.
    groups:
      Docs: [my-report-skill, my-slides-skill]
      Animation: ["gsap-*"]
    # Extra folders scanned for <name>/SKILL.md. Default: [{ id: codex, dir: ~/.codex/skills }]. Use [] to turn off.
    extraRoots:
      - { id: codex, dir: ~/.codex/skills }
```

## Limits

- Skills that only a non-default agent preset mounts are not listed.
- Project skills (`.agents/skills` in a workspace) are not listed, because the panel is not tied to one workspace.
- Bodies over 256 KiB are truncated.

## License

MIT

---

## 中文

在 DeepSeek Harness 输入框旁加一个 **Skills** 按钮，打开后可搜索本机已有的 skill，并在对话里直接读 `SKILL.md`。

- 列出默认 agent 预设能加载的 skill，数据来自 DSH 自己的 skill 注册表。
- 另外列出 `~/.codex/skills` 里 DSH 没有的 `SKILL.md`。
- 按来源（个人、内置、插件、Codex）或自定义分组筛选，按名称和说明搜索。
- 点卡片查看完整 `SKILL.md`。

来源含义：**个人**是你自己的 skill 目录（`~/.agents/skills`、`~/.dsh/skills`）；**内置**是 DSH 自带的；**插件**来自已安装的第三方插件；**Codex** 是 `~/.codex/skills`。

只读：不改文件、不调用模型、不外发数据。接口需要与 DSH Web 界面相同的登录态。

不配置也能用，默认按来源分组。可选配置见上方 **Configure**（示例里的分组名和 skill 名都是占位，换成自己的）：`groups` 定义自己的分组（`*` 结尾表示前缀匹配，未命中的按来源归类），`extraRoots` 指定额外扫描的目录（默认 `~/.codex/skills`，写 `[]` 关闭）。

限制：仅非默认预设挂载的 skill 不显示；工作区内的项目 skill 不显示；超过 256 KiB 的正文会截断。
