window.__ModuleLoader__.load({
  id: "dsh-skills-index",
  factory(require) {
    "use strict";

    const React = require("react");
    const h = React.createElement;
    const { useEffect, useMemo, useRef, useState } = React;
    let ReactDOM = null;
    try { ReactDOM = require("react-dom"); } catch (error) { ReactDOM = null; }

    const ENDPOINT = "/plugins/dsh-skills-index/skills";
    const DETAIL = "/plugins/dsh-skills-index/skill";
    const ALL = "\u0000all";
    const PRIMARY_LIMIT = 6;
    const SOURCE_ORDER = ["personal", "project", "plugin", "builtin"];

    const DICT = {
      en: {
        trigger: "Skills", title: "Skills", close: "Close", back: "Back", search: "Search name or description",
        all: "All", loading: "Loading…", reading: "Reading…", retry: "Retry", empty: "No matching skills",
        loadFailed: "Failed to load", readFailed: "Failed to read", count: (n) => n + (n === 1 ? " skill" : " skills"),
        personal: "Personal", project: "Project", plugin: "Plugin", builtin: "Built-in"
      },
      zh: {
        trigger: "Skills", title: "Skills", close: "关闭", back: "返回", search: "搜索名称或说明",
        all: "全部", loading: "加载中…", reading: "读取中…", retry: "重试", empty: "没有匹配的 skill",
        loadFailed: "加载失败", readFailed: "读取失败", count: (n) => n + " 个",
        personal: "个人", project: "项目", plugin: "插件", builtin: "内置"
      }
    };

    let localeService = null;
    function currentDict() {
      let active = "";
      try { active = localeService ? localeService.getLocale().active : ""; } catch (error) { active = ""; }
      if (!active) active = document.documentElement.lang || navigator.language || "en";
      return /^zh/i.test(active) ? DICT.zh : DICT.en;
    }
    function useDict() {
      const [, bump] = useState(0);
      useEffect(() => {
        if (!localeService || typeof localeService.subscribe !== "function") return undefined;
        return localeService.subscribe(() => bump((value) => value + 1));
      }, []);
      return currentDict();
    }
    function sourceLabel(t, source) {
      if (t[source] && typeof t[source] === "string") return t[source];
      return source ? source.charAt(0).toUpperCase() + source.slice(1) : "";
    }
    function categoryOf(skill) {
      return skill.group || "source:" + skill.source;
    }
    // A source chip matches every skill of that source, grouped or not.
    function inCategory(skill, key) {
      return key.indexOf("source:") === 0 ? skill.source === key.slice(7) : categoryOf(skill) === key;
    }
    function categoryLabel(t, key) {
      return key.indexOf("source:") === 0 ? sourceLabel(t, key.slice(7)) : key;
    }

    const CSS = [
      ".si-wrap,.si-panel{--si-accent:#b4553a}",
      "body[data-ds-dark-theme] :is(.si-wrap,.si-panel){--si-accent:#e59478}",
      ".si-wrap{display:inline-flex;align-items:center;flex:none}",
      ".si-trigger{display:inline-flex;align-items:center;gap:6px;flex:none;padding:1px 8px;border:none;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-tertiary,color-mix(in srgb,CanvasText 55%,transparent));font-family:inherit;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);font-weight:400;line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));white-space:nowrap;cursor:pointer;min-height:24px}",
      ".si-trigger:focus-visible{outline:2px solid var(--dsw-alias-label-primary,CanvasText);outline-offset:1px}",
      ".si-trigger:hover,.si-trigger[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb,CanvasText 7%,transparent));color:var(--dsw-alias-label-secondary,CanvasText)}",
      ".si-dot{width:6px;height:6px;border-radius:50%;background:var(--si-accent);flex:0 0 auto}",
      ".si-panel{--si-fg:var(--dsw-alias-label-primary,CanvasText);--si-fg2:var(--dsw-alias-label-secondary,color-mix(in srgb,var(--si-fg) 66%,transparent));--si-bg:var(--dsw-alias-bg-layer-2,Canvas);margin:auto auto 88px;padding:0;width:min(760px,calc(100% - 32px));max-width:none;max-height:min(72vh,640px);flex-direction:column;background:var(--si-bg);color:var(--si-fg);border:1px solid color-mix(in srgb,var(--si-fg) 15%,transparent);border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.22);overflow:hidden;color-scheme:light;font:13px/1.5 -apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif}",
      ".si-panel[open]{display:flex;height:min(72vh,640px)}",
      "body[data-ds-dark-theme] .si-panel{color-scheme:dark}",
      ".si-panel:modal{overscroll-behavior:contain}",
      ".si-panel :is(button,a):focus-visible{outline:2px solid var(--si-fg);outline-offset:2px}",
      ".si-panel .si-card:focus-visible{outline-offset:-2px}",
      ".si-panel::backdrop{background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.24));overflow:hidden;overscroll-behavior:contain}",
      ".si-head{display:flex;align-items:center;gap:10px;padding:14px 16px 10px;flex:0 0 auto}",
      ".si-title{margin:0;font-size:15px;font-weight:650;letter-spacing:-.01em}",
      ".si-sub{color:var(--si-fg2);font-size:11px}",
      ".si-close{margin-left:auto;width:26px;height:26px;display:grid;place-items:center;border:0;border-radius:7px;background:transparent;color:inherit;font-size:18px;line-height:1;cursor:pointer}",
      ".si-close:hover{background:color-mix(in srgb,var(--si-fg) 8%,transparent)}",
      ".si-search{margin:0 16px 10px;height:34px;padding:0 11px;border-radius:8px;border:1px solid color-mix(in srgb,var(--si-fg) 16%,transparent);background:transparent;color:inherit;font:inherit;outline:none;flex:0 0 auto}",
      ".si-search:focus-visible{border-color:var(--si-accent);outline:1px solid var(--si-accent);outline-offset:0}",
      ".si-chips{position:relative;display:flex;flex-wrap:wrap;gap:4px;padding:0 16px 10px;overflow:visible;flex:0 0 auto}",
      ".si-chip{flex:none;height:24px;padding:0 5px;border-radius:999px;border:1px solid color-mix(in srgb,var(--si-fg) 14%,transparent);background:transparent;color:color-mix(in srgb,var(--si-fg) 62%,transparent);font-size:11px;line-height:1;font-family:inherit;cursor:pointer;white-space:nowrap}",
      ".si-chip.on{background:var(--si-fg);color:var(--si-bg);border-color:var(--si-fg)}",
      ".si-chip.si-more{border-style:dashed;border-color:color-mix(in srgb,var(--si-accent) 45%,transparent);color:var(--si-accent)}",
      ".si-chip.si-more[aria-expanded=true]{border-style:solid;background:color-mix(in srgb,var(--si-accent) 9%,transparent)}",
      ".si-chip.si-more.on{border-style:solid;background:var(--si-fg);color:var(--si-bg);border-color:var(--si-fg)}",
      ".si-menu{position:absolute;top:28px;z-index:2;min-width:112px;padding:4px;background:var(--si-bg);border:1px solid color-mix(in srgb,var(--si-fg) 15%,transparent);border-radius:9px;box-shadow:0 10px 24px rgba(0,0,0,.16)}",
      ".si-menu button{display:block;width:100%;text-align:left;border:0;background:transparent;color:inherit;font:inherit;font-size:12px;padding:5px 9px;border-radius:6px;cursor:pointer;white-space:nowrap}",
      ".si-menu button:hover{background:color-mix(in srgb,var(--si-fg) 6%,transparent)}",
      ".si-menu button.on{font-weight:650;background:color-mix(in srgb,var(--si-fg) 8%,transparent)}",
      ".si-list{overflow:auto;padding:0 16px 16px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-content:start;flex:1 1 auto}",
      ".si-card{text-align:left;border:1px solid color-mix(in srgb,var(--si-fg) 12%,transparent);border-radius:10px;background:transparent;color:inherit;padding:11px 12px;display:flex;flex-direction:column;gap:5px;cursor:pointer;font:inherit}",
      ".si-card:hover{background:color-mix(in srgb,var(--si-fg) 5%,transparent);border-color:color-mix(in srgb,var(--si-fg) 22%,transparent)}",
      ".si-meta{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--si-fg2)}",
      ".si-src{border:1px solid color-mix(in srgb,var(--si-fg) 16%,transparent);border-radius:4px;padding:1px 5px}",
      ".si-src.dsh{color:var(--si-accent);border-color:color-mix(in srgb,var(--si-accent) 40%,transparent)}",
      ".si-cat{margin-left:auto}",
      ".si-name{font-size:12.5px;font-weight:640;line-height:1.3;letter-spacing:-.01em;word-break:break-word}",
      ".si-desc{color:var(--si-fg2);font-size:11.5px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:0}",
      ".si-detail{display:flex;flex-direction:column;min-height:0;flex:1 1 auto}",
      ".si-back{display:flex;align-items:center;gap:6px;padding:0 16px 10px;flex:0 0 auto}",
      ".si-back button{width:26px;height:26px;margin-left:-6px;display:grid;place-items:center;border:0;border-radius:7px;background:transparent;color:inherit;font:inherit;font-size:15px;line-height:1;cursor:pointer;padding:0}",
      ".si-back .si-icon:hover{background:color-mix(in srgb,var(--si-fg) 8%,transparent)}",
      ".si-detail-title{margin:0;font-size:13px;font-weight:650;line-height:1.3}",
      ".si-detail-path{font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--si-fg2);padding:0 16px 8px;flex:0 0 auto}",
      ".si-doc{margin:0;padding:0 16px 16px;overflow:auto;white-space:pre-wrap;font:11.5px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;color:color-mix(in srgb,var(--si-fg) 82%,transparent);flex:1 1 auto}",
      ".si-state{padding:24px 16px;color:var(--si-fg2);font-size:12px}",
      ".si-state button{margin-left:8px;border:1px solid color-mix(in srgb,var(--si-fg) 18%,transparent);border-radius:6px;background:transparent;color:inherit;font:inherit;padding:3px 8px;cursor:pointer}",
      "@media(max-width:720px){.si-list{grid-template-columns:1fr}.si-panel{margin-bottom:76px;width:calc(100% - 24px)}}"
    ].join("\n");

    function useSkills(t) {
      const [refresh, setRefresh] = useState(0);
      const [state, setState] = useState({ loading: true, error: "", data: null });
      useEffect(() => {
        let cancelled = false;
        setState((current) => ({ ...current, loading: true, error: "" }));
        fetch(ENDPOINT, { headers: { accept: "application/json" } })
          .then((response) => {
            if (!response.ok) throw new Error("HTTP " + response.status);
            return response.json();
          })
          .then((data) => {
            if (!cancelled) setState({ loading: false, error: "", data });
          })
          .catch((error) => {
            if (!cancelled) setState({ loading: false, error: t.loadFailed + (error && error.message ? " · " + error.message : ""), data: null });
          });
        return () => { cancelled = true; };
      }, [refresh]);
      return { state, refresh: () => setRefresh((value) => value + 1) };
    }

    function SkillsPanel({ onClose, t }) {
      const { state, refresh } = useSkills(t);
      const [query, setQuery] = useState("");
      const [cat, setCat] = useState(ALL);
      const [moreOpen, setMoreOpen] = useState(false);
      const [selected, setSelected] = useState(null);
      const [doc, setDoc] = useState({ loading: false, error: "", content: "", path: "" });
      const dialogRef = useRef(null);
      const searchRef = useRef(null);
      const backRef = useRef(null);
      const returnKey = useRef("");
      const docRequest = useRef(null);
      const moreOpenRef = useRef(false);
      const onCloseRef = useRef(onClose);
      moreOpenRef.current = moreOpen;
      onCloseRef.current = onClose;

      // Native modal: the browser handles Esc, inert background, focus containment and focus return.
      useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || typeof dialog.showModal !== "function") return undefined;
        function onCancel(event) {
          if (moreOpenRef.current) { event.preventDefault(); setMoreOpen(false); }
        }
        function onDialogClose() { onCloseRef.current(); }
        dialog.addEventListener("cancel", onCancel);
        dialog.addEventListener("close", onDialogClose);
        // closedby="any" fallback (Safari): close only when both press and release land outside the panel.
        let pressedOutside = false;
        function outside(event) {
          const r = dialog.getBoundingClientRect();
          return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
        }
        function onDown(event) { pressedOutside = outside(event); }
        function onUp(event) { if (pressedOutside && outside(event)) dialog.close(); pressedOutside = false; }
        const needsFallback = !("closedBy" in HTMLDialogElement.prototype);
        if (needsFallback) {
          dialog.addEventListener("pointerdown", onDown);
          dialog.addEventListener("pointerup", onUp);
        }
        if (!dialog.open) dialog.showModal();
        if (searchRef.current) searchRef.current.focus();
        return () => {
          dialog.removeEventListener("cancel", onCancel);
          dialog.removeEventListener("close", onDialogClose);
          if (needsFallback) {
            dialog.removeEventListener("pointerdown", onDown);
            dialog.removeEventListener("pointerup", onUp);
          }
          if (docRequest.current) docRequest.current.abort();
        };
      }, []);

      // Keep focus on screen when switching between the list and a skill's detail.
      useEffect(() => {
        if (selected) {
          if (backRef.current) backRef.current.focus();
          return;
        }
        const key = returnKey.current;
        if (!key || !dialogRef.current) return;
        returnKey.current = "";
        const card = Array.from(dialogRef.current.querySelectorAll("[data-si-key]")).find((node) => node.getAttribute("data-si-key") === key);
        if (card) card.focus();
      }, [selected]);

      useEffect(() => {
        if (!moreOpen) return undefined;
        function onDown(event) {
          if (!(event.target instanceof Element) || !event.target.closest("[data-si-more]")) setMoreOpen(false);
        }
        document.addEventListener("mousedown", onDown);
        return () => document.removeEventListener("mousedown", onDown);
      }, [moreOpen]);

      const skills = state.data && Array.isArray(state.data.skills) ? state.data.skills : [];
      const configuredGroups = state.data && Array.isArray(state.data.groups) ? state.data.groups : [];

      const categories = useMemo(() => {
        const present = new Set(skills.map(categoryOf));
        const ordered = configuredGroups.filter((group) => present.has(group));
        const sources = Array.from(new Set(skills.map((skill) => skill.source)));
        sources.sort((a, b) => {
          const ai = SOURCE_ORDER.indexOf(a);
          const bi = SOURCE_ORDER.indexOf(b);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi) || a.localeCompare(b);
        });
        return ordered.concat(sources.map((source) => "source:" + source));
      }, [skills, configuredGroups]);
      const primary = categories.length <= PRIMARY_LIMIT + 1 ? categories : categories.slice(0, PRIMARY_LIMIT);
      const more = categories.slice(primary.length);

      const filtered = useMemo(() => {
        const term = query.trim().toLowerCase();
        return skills.filter((skill) => {
          if (cat !== ALL && !inCategory(skill, cat)) return false;
          if (!term) return true;
          return (skill.name + " " + (skill.description || "")).toLowerCase().includes(term);
        });
      }, [skills, query, cat]);

      function skillKey(skill) {
        return skill.source + ":" + skill.name;
      }

      function pick(skill) {
        if (docRequest.current) docRequest.current.abort();
        const controller = new AbortController();
        docRequest.current = controller;
        returnKey.current = skillKey(skill);
        setSelected(skill);
        setDoc({ loading: true, error: "", content: "", path: skill.path || "" });
        const url = DETAIL + "?source=" + encodeURIComponent(skill.source) + "&name=" + encodeURIComponent(skill.name);
        fetch(url, { headers: { accept: "application/json" }, signal: controller.signal })
          .then((response) => {
            if (!response.ok) throw new Error("HTTP " + response.status);
            return response.json();
          })
          .then((data) => {
            if (docRequest.current === controller) setDoc({ loading: false, error: "", content: data.content || "", path: data.path || skill.path || "" });
          })
          .catch((error) => {
            if (controller.signal.aborted || docRequest.current !== controller) return;
            setDoc({ loading: false, error: t.readFailed + (error && error.message ? " · " + error.message : ""), content: "", path: skill.path || "" });
          });
      }

      function back() {
        if (docRequest.current) { docRequest.current.abort(); docRequest.current = null; }
        setSelected(null);
      }

      function close() {
        const dialog = dialogRef.current;
        if (dialog && dialog.open) dialog.close();
        else onClose();
      }

      function chip(key) {
        return h("button", {
          key,
          type: "button",
          className: "si-chip" + (key === cat ? " on" : ""),
          "aria-pressed": key === cat ? "true" : "false",
          onClick: () => { setCat(key); setMoreOpen(false); }
        }, key === ALL ? t.all : categoryLabel(t, key));
      }

      const head = h("div", { className: "si-head" },
        h("h1", { className: "si-title", id: "si-title" }, t.title),
        state.data ? h("div", { className: "si-sub" }, t.count(skills.length)) : null,
        h("button", { className: "si-close", type: "button", "aria-label": t.close, onClick: close }, "×")
      );

      const detail = selected ? h("div", { className: "si-detail" },
        h("div", { className: "si-back" },
          h("button", { type: "button", className: "si-icon", ref: backRef, "aria-label": t.back, onClick: back }, h("span", { "aria-hidden": true }, "←")),
          h("h2", { className: "si-detail-title" }, selected.name)
        ),
        doc.path ? h("div", { className: "si-detail-path" }, doc.path) : null,
        doc.loading ? h("div", { className: "si-state" }, t.reading) : null,
        doc.error ? h("div", { className: "si-state" }, doc.error, h("button", { type: "button", onClick: () => pick(selected) }, t.retry)) : null,
        !doc.loading && !doc.error ? h("pre", { className: "si-doc" }, doc.content) : null
      ) : null;

      const browser = h("div", { style: { display: "flex", flexDirection: "column", minHeight: 0, flex: "1 1 auto" } },
        h("input", {
          className: "si-search",
          type: "search",
          ref: searchRef,
          value: query,
          placeholder: t.search,
          "aria-label": t.search,
          onChange: (event) => setQuery(event.target.value)
        }),
        categories.length > 1 ? h("div", { className: "si-chips" },
          chip(ALL),
          primary.map(chip),
          more.length ? h("span", { "data-si-more": "", style: { position: "relative", display: "inline-flex" } },
            h("button", {
              type: "button",
              className: "si-chip si-more" + (more.indexOf(cat) !== -1 ? " on" : ""),
              "aria-expanded": moreOpen ? "true" : "false",
              onClick: () => setMoreOpen(!moreOpen)
            }, more.indexOf(cat) !== -1 ? categoryLabel(t, cat) + " ▾" : "+" + more.length),
            moreOpen ? h("div", { className: "si-menu" },
              more.map((key) => h("button", {
                key,
                type: "button",
                "aria-pressed": key === cat ? "true" : "false",
                className: key === cat ? "on" : "",
                onClick: () => { setCat(key); setMoreOpen(false); }
              }, categoryLabel(t, key)))
            ) : null
          ) : null
        ) : null,
        state.loading ? h("div", { className: "si-state" }, t.loading) : null,
        state.error ? h("div", { className: "si-state" }, state.error, h("button", { type: "button", onClick: refresh }, t.retry)) : null,
        !state.loading && !state.error ? h("div", { className: "si-list" },
          filtered.length ? filtered.map((skill) => h("button", {
            key: skillKey(skill),
            "data-si-key": skillKey(skill),
            type: "button",
            className: "si-card",
            onClick: () => pick(skill)
          },
            // Under an active filter the card's own source/group label only repeats the chip.
            cat.indexOf("source:") === 0 && !skill.group ? null : h("div", { className: "si-meta" },
              cat.indexOf("source:") === 0 ? null : h("span", { className: "si-src" + (skill.source === "personal" ? " dsh" : "") }, sourceLabel(t, skill.source)),
              skill.group && cat !== skill.group ? h("span", { className: "si-cat" }, skill.group) : null
            ),
            h("div", { className: "si-name" }, skill.name),
            h("p", { className: "si-desc" }, skill.description || "—")
          )) : h("div", { className: "si-state" }, t.empty)
        ) : null
      );

      return h("dialog", { className: "si-panel", ref: dialogRef, closedby: "any", "aria-labelledby": "si-title" }, head, detail || browser);
    }

    function Skills() {
      const t = useDict();
      const [open, setOpen] = useState(false);
      const panel = open ? h(SkillsPanel, { onClose: () => setOpen(false), t }) : null;
      return h("div", { className: "si-wrap" },
        h("style", null, CSS),
        h("button", {
          className: "si-trigger",
          type: "button",
          "aria-expanded": open ? "true" : "false",
          "aria-haspopup": "dialog",
          onClick: () => setOpen(!open)
        },
          h("span", { className: "si-dot", "aria-hidden": true }),
          t.trigger
        ),
        open ? (ReactDOM ? ReactDOM.createPortal(panel, document.body) : panel) : null
      );
    }

    return {
      inject: ["slots"],
      apply(ctx) {
        try { localeService = typeof ctx.get === "function" ? ctx.get("locale") || null : null; } catch (error) { localeService = null; }
        ctx.slots.inject("conversation.input.right", () => ctx.slots.register({
          name: "conversation.input.right",
          id: "skills-index",
          order: 30
        }, Skills));
      }
    };
  }
});
