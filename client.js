window.__ModuleLoader__.load({
  id: "dsh-skills-index",
  factory(require) {
    "use strict";

    const React = require("react");
    const h = React.createElement;
    const { useEffect, useLayoutEffect, useMemo, useRef, useState } = React;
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
        results: (n) => n + (n === 1 ? " result" : " results"), clear: "Clear filters", insert: "Insert", inputBusy: "The composer is busy. Try again in a moment.",
        personal: "Personal", project: "Project", plugin: "Plugin", builtin: "Built-in"
      },
      zh: {
        trigger: "Skills", title: "Skills", close: "关闭", back: "返回", search: "搜索名称或说明",
        all: "全部", loading: "加载中…", reading: "读取中…", retry: "重试", empty: "没有匹配的 skill",
        loadFailed: "加载失败", readFailed: "读取失败", count: (n) => n + " 个",
        results: (n) => n + " 个结果", clear: "清除筛选", insert: "插入", inputBusy: "输入框正忙，稍后再试",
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
    /** SKILL.md frontmatter (name/description) is shown as a header; the body keeps its Markdown. */
    function splitDoc(raw) {
      const text = String(raw || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
      const meta = {};
      if (!text.startsWith("---\n")) return { meta, body: text };
      const end = text.indexOf("\n---", 3);
      if (end === -1) return { meta, body: text };
      // Block scalars (description: >- / |) continue on indented lines.
      let key = "";
      let block = null;
      const flush = () => {
        if (block) meta[block.key] = block.lines.join(" ").replace(/\s+/g, " ").trim();
        block = null;
      };
      for (const line of text.slice(4, end).split("\n")) {
        if (block) {
          if (/^\s+\S/.test(line)) { block.lines.push(line.trim()); continue; }
          if (line.trim() === "") continue;
          flush();
        }
        const match = /^([A-Za-z0-9_.-]+):\s*(.*)$/.exec(line);
        if (!match) continue;
        key = match[1];
        const raw = match[2].trim();
        if (/^[>|][-+]?$/.test(raw)) block = { key, lines: [] };
        else {
          const value = raw.replace(/^["']|["']$/g, "");
          if (value) meta[key] = value;
        }
      }
      flush();
      return { meta, body: text.slice(end + 4).replace(/^\n+/, "") };
    }

    function icon(d, size) {
      return h("svg", { viewBox: "0 0 16 16", width: size || 16, height: size || 16, fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true }, h("path", { d }));
    }
    const ICON_CLOSE = "M4 4l8 8M12 4l-8 8";
    const ICON_BACK = "M10 3L5 8l5 5";
    const ICON_CHEVRON = "M4 6l4 4 4-4";
    const ICON_INSERT = "M13 3v5a2 2 0 0 1-2 2H4M7 7l-3 3 3 3";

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

    // Scale: type 11/12/13/15, radius 6/10/14 (+pill), spacing in steps of 4.
    // Motion: state changes only, opacity and transform only, no layout animation.
    const CSS = [
      ".si-wrap,.si-panel{--si-accent:#b4553a;--si-dur-1:120ms;--si-dur-2:180ms;--si-ease-out:cubic-bezier(.2,.8,.2,1);--si-ease-in:cubic-bezier(.4,0,1,1)}",
      "body[data-ds-dark-theme] :is(.si-wrap,.si-panel){--si-accent:#e59478}",
      ".si-wrap{display:inline-flex;align-items:center;flex:none}",
      ".si-trigger{display:inline-flex;align-items:center;gap:4px;flex:none;min-height:24px;padding:0 8px;border:none;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-tertiary,color-mix(in srgb,CanvasText 55%,transparent));font-family:inherit;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);font-weight:400;line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));white-space:nowrap;cursor:pointer;transition:background-color var(--si-dur-1),color var(--si-dur-1)}",
      ".si-trigger:focus-visible{outline:2px solid var(--dsw-alias-label-primary,CanvasText);outline-offset:1px}",
      ".si-trigger:hover,.si-trigger[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb,CanvasText 7%,transparent));color:var(--dsw-alias-label-secondary,CanvasText)}",
      ".si-dot{width:6px;height:6px;border-radius:50%;background:var(--si-accent);flex:0 0 auto}",
      ".si-panel{--si-fg:var(--dsw-alias-label-primary,CanvasText);--si-fg2:var(--dsw-alias-label-secondary,color-mix(in srgb,var(--si-fg) 66%,transparent));--si-bg:var(--dsw-alias-bg-layer-2,Canvas);--si-line:var(--dsw-alias-border-l2,color-mix(in srgb,var(--si-fg) 12%,transparent));--si-line-soft:var(--dsw-alias-border-l1,color-mix(in srgb,var(--si-fg) 6%,transparent));--si-hover:color-mix(in srgb,var(--si-fg) 6%,transparent);--si-selected:color-mix(in srgb,var(--si-fg) 10%,transparent);margin:auto auto 88px;padding:0;width:min(760px,calc(100% - 32px));max-width:none;max-height:min(72vh,640px);flex-direction:column;background:var(--si-bg);color:var(--si-fg);border:1px solid var(--si-line);border-radius:14px;box-shadow:0 16px 48px rgba(0,0,0,.2);overflow:hidden;color-scheme:light;font:13px/1.5 var(--dsh-font-family-text,-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif);transform-origin:50% 100%}",
      ".si-panel[open]{display:flex;height:min(72vh,640px)}",
      "body[data-ds-dark-theme] .si-panel{color-scheme:dark}",
      ".si-panel:modal{overscroll-behavior:contain}",
      ".si-panel :is(button,a):focus-visible{outline:2px solid var(--si-fg);outline-offset:2px}",
      ".si-panel .si-card:focus-visible{outline-offset:-2px}",
      ".si-panel::backdrop{background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.24));overflow:hidden;overscroll-behavior:contain}",
      ".si-panel svg{display:block;flex:none}",
      ".si-head{display:flex;align-items:center;gap:8px;padding:16px 16px 12px;flex:0 0 auto}",
      ".si-title{margin:0;font-size:15px;font-weight:600}",
      ".si-sub{color:var(--si-fg2);font-size:12px;font-variant-numeric:tabular-nums}",
      ".si-spacer{flex:1 1 auto}",
      ".si-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}",
      ".si-insert{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 12px;border:1px solid var(--si-line);border-radius:6px;background:transparent;color:inherit;font:inherit;font-size:12px;font-weight:600;cursor:pointer;transition:background-color var(--si-dur-1)}",
      ".si-insert:hover:not(:disabled){background:var(--si-hover)}",
      ".si-insert:disabled{opacity:.5;cursor:not-allowed}",
      ".si-note{padding:0 16px 8px;font-size:12px;color:var(--dsw-alias-state-error-primary,var(--si-fg))}",
      ".si-list>.si-state{grid-column:1/-1;display:flex;align-items:center;gap:8px;padding:24px 0}",
      ".si-close{width:28px;height:28px;display:grid;place-items:center;border:0;border-radius:6px;background:transparent;color:inherit;cursor:pointer;transition:background-color var(--si-dur-1)}",
      ".si-close:hover{background:var(--si-hover)}",
      ".si-search{margin:0 16px 12px;height:36px;padding:0 12px;border-radius:10px;border:1px solid var(--si-line);background:transparent;color:inherit;font:inherit;outline:none;flex:0 0 auto;transition:border-color var(--si-dur-1),box-shadow var(--si-dur-1)}",
      ".si-search:focus-visible{border-color:var(--si-accent);box-shadow:0 0 0 1px var(--si-accent)}",
      ".si-chips{position:relative;display:flex;flex-wrap:wrap;gap:4px;padding:0 16px 12px;overflow:visible;flex:0 0 auto}",
      ".si-chip{display:inline-flex;align-items:center;gap:4px;flex:none;height:24px;padding:0 8px;border-radius:999px;border:1px solid var(--si-line);background:transparent;color:var(--si-fg2);font-size:12px;line-height:1;font-family:inherit;cursor:pointer;white-space:nowrap;transition:background-color var(--si-dur-1),border-color var(--si-dur-1),color var(--si-dur-1)}",
      ".si-chip:hover{background:var(--si-hover)}",
      ".si-chip.on{background:var(--si-selected);border-color:transparent;color:var(--si-fg);font-weight:600}",
      ".si-chip.si-more{border-style:dashed}",
      ".si-chip.si-more[aria-expanded=true]{border-style:solid;background:var(--si-hover)}",
      ".si-chip.si-more.on{border-style:solid;border-color:transparent;background:var(--si-selected)}",
      ".si-menu{position:absolute;top:28px;z-index:2;min-width:112px;max-height:min(240px,50vh);overflow:auto;padding:4px;background:var(--si-bg);border:1px solid var(--si-line);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.16);transform-origin:0 0}",
      ".si-menu button{display:block;width:100%;text-align:left;border:0;background:transparent;color:inherit;font:inherit;font-size:12px;padding:4px 8px;border-radius:6px;cursor:pointer;white-space:nowrap;transition:background-color var(--si-dur-1)}",
      ".si-menu button:hover{background:var(--si-hover)}",
      ".si-menu button.on{font-weight:600;background:var(--si-selected)}",
      ".si-browser,.si-detail{display:flex;flex-direction:column;min-height:0;flex:1 1 auto}",
      ".si-list{overflow:auto;padding:0 16px 16px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-content:start;flex:1 1 auto}",
      ".si-card{text-align:left;border:1px solid var(--si-line);border-radius:10px;background:transparent;color:inherit;padding:12px;display:flex;flex-direction:column;gap:4px;cursor:pointer;font:inherit;transition:background-color var(--si-dur-1),border-color var(--si-dur-1)}",
      ".si-card:hover{background:var(--si-hover);border-color:color-mix(in srgb,var(--si-fg) 20%,transparent)}",
      ".si-name{font-size:13px;font-weight:600;line-height:1.4;word-break:break-word}",
      ".si-desc{color:var(--si-fg2);font-size:12px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:0}",
      ".si-meta{margin-top:4px;font-size:11px;line-height:1.4;color:var(--si-fg2)}",
      ".si-detail-path{font:11px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--si-fg2);padding:0 16px 8px;flex:0 0 auto}",
      ".si-lead{margin:0;padding:0 16px 8px;font-size:13px;line-height:1.6;color:var(--si-fg2);max-width:72ch;flex:0 0 auto;max-height:4.8em;overflow:hidden}",
      ".si-doc{margin:0;padding:0 16px 16px;overflow:auto;white-space:pre-wrap;font-family:inherit;font-size:13px;line-height:1.7;max-width:72ch;color:var(--si-fg);flex:1 1 auto}",
      ".si-state{padding:24px 16px;color:var(--si-fg2);font-size:12px}",
      ".si-state.si-loading{opacity:0;animation:si-fade-in 150ms var(--si-ease-out) 200ms both}",
      "@keyframes si-fade-in{to{opacity:1}}",
      ".si-state button{margin-left:8px;border:1px solid var(--si-line);border-radius:6px;background:transparent;color:inherit;font:inherit;padding:4px 8px;cursor:pointer;transition:background-color var(--si-dur-1)}",
      ".si-state button:hover{background:var(--si-hover)}",
      // Motion. Base rules are opacity-only and short (also what reduced motion gets);
      // movement and scale are added only for users without a reduced-motion preference.
      ".si-panel[open]:not([data-closing]){opacity:1;transition:opacity 100ms var(--si-ease-out)}",
      "@starting-style{.si-panel[open]:not([data-closing]){opacity:0}}",
      ".si-panel[open]::backdrop{transition:opacity 100ms var(--si-ease-out)}",
      "@starting-style{.si-panel[open]::backdrop{opacity:0}}",
      ".si-panel[data-closing]{opacity:0;transition:opacity 120ms var(--si-ease-in)}",
      ".si-panel[data-closing]::backdrop{opacity:0;transition:opacity 120ms var(--si-ease-in)}",
      ".si-in-forward,.si-in-back,.si-menu{animation:si-fade 100ms var(--si-ease-out) both}",
      "@keyframes si-fade{from{opacity:0}}",
      "@media (prefers-reduced-motion:no-preference){",
      "  .si-panel[open]:not([data-closing]){transform:none;transition:opacity var(--si-dur-2) var(--si-ease-out),transform var(--si-dur-2) var(--si-ease-out)}",
      "  @starting-style{.si-panel[open]:not([data-closing]){opacity:0;transform:translateY(8px) scale(.98)}}",
      "  .si-panel[data-closing]{transform:translateY(8px) scale(.98)}",
      "  .si-panel[open]:not([data-closing])::backdrop{transition-duration:var(--si-dur-2)}",
      "  .si-in-forward{animation:si-slide-forward 160ms var(--si-ease-out) both}",
      "  .si-in-back{animation:si-slide-back 160ms var(--si-ease-out) both}",
      "  .si-menu{animation:si-drop var(--si-dur-1) var(--si-ease-out) both}",
      "  .si-card,.si-chip{transition-property:background-color,border-color,color,transform}",
      "  .si-card:active,.si-chip:active{transform:scale(.985)}",
      "}",
      "@keyframes si-slide-forward{from{opacity:0;transform:translateX(12px)}}",
      "@keyframes si-slide-back{from{opacity:0;transform:translateX(-12px)}}",
      "@keyframes si-drop{from{opacity:0;transform:translateY(-4px)}}",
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

    function SkillsPanel({ onClose, t, query, setQuery, cat, setCat, inputActions, inputBusy }) {
      const { state, refresh } = useSkills(t);
      const [announce, setAnnounce] = useState("");
      // Filtering waits for an IME composition to finish; the field itself stays responsive.
      const [committed, setCommitted] = useState(query);
      const [insertError, setInsertError] = useState("");
      const [moreOpen, setMoreOpen] = useState(false);
      const [selected, setSelected] = useState(null);
      const [doc, setDoc] = useState({ loading: false, error: "", content: "", path: "" });
      const [nav, setNav] = useState("");
      const docView = useMemo(() => splitDoc(doc.content), [doc.content]);
      const menuRef = useRef(null);
      const dialogRef = useRef(null);
      const searchRef = useRef(null);
      const backRef = useRef(null);
      const returnKey = useRef("");
      const listScroll = useRef(0);
      const composingRef = useRef(false);
      const docRequest = useRef(null);
      const moreOpenRef = useRef(false);
      const closingRef = useRef(false);
      const onCloseRef = useRef(onClose);
      moreOpenRef.current = moreOpen;
      onCloseRef.current = onClose;

      // Native modal: the browser handles Esc, inert background, focus containment and focus return.
      useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || typeof dialog.showModal !== "function") return undefined;
        function onCancel(event) {
          // Esc and light dismiss both land here; run the exit transition instead of an instant close.
          event.preventDefault();
          if (moreOpenRef.current) setMoreOpen(false);
          else closeAnimated();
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
        function onUp(event) { if (pressedOutside && outside(event)) closeAnimated(); pressedOutside = false; }
        const needsFallback = !("closedBy" in HTMLDialogElement.prototype);
        if (needsFallback) {
          dialog.addEventListener("pointerdown", onDown);
          dialog.addEventListener("pointerup", onUp);
        }
        if (!dialog.open) dialog.showModal();
        if (searchRef.current) {
          searchRef.current.focus();
          // A kept query is selected, so typing replaces it.
          if (searchRef.current.value) searchRef.current.select();
        }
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
        if (card) {
          card.focus({ preventScroll: true });
          const list = dialogRef.current.querySelector(".si-list");
          if (list) list.scrollTop = listScroll.current;
        }
      }, [selected]);

      // The "+N" chip can sit at the end of a wrapped row; open the menu leftward when it would overflow.
      useLayoutEffect(() => {
        const menu = menuRef.current;
        if (!menu || !dialogRef.current) return;
        menu.style.left = ""; menu.style.right = "";
        if (menu.getBoundingClientRect().right > dialogRef.current.getBoundingClientRect().right - 8) {
          menu.style.left = "auto"; menu.style.right = "0"; menu.style.transformOrigin = "100% 0";
        }
      }, [moreOpen]);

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

      // A kept category that no longer exists falls back to All.
      useEffect(() => {
        if (state.data && cat !== ALL && categories.indexOf(cat) === -1) setCat(ALL);
      }, [state.data, categories, cat]);

      const filtered = useMemo(() => {
        const term = committed.trim().toLowerCase();
        return skills.filter((skill) => {
          if (cat !== ALL && !inCategory(skill, cat)) return false;
          if (!term) return true;
          return (skill.name + " " + (skill.description || "")).toLowerCase().includes(term);
        });
      }, [skills, committed, cat]);

      const filtering = cat !== ALL || committed.trim() !== "";
      // Announce the result count to screen readers once typing pauses.
      useEffect(() => {
        if (!state.data) return undefined;
        const timer = setTimeout(() => setAnnounce(filtering ? t.results(filtered.length) : ""), 300);
        return () => clearTimeout(timer);
      }, [filtered.length, filtering, state.data]);

      function clearFilters() {
        setQuery(""); setCommitted(""); setCat(ALL);
        if (searchRef.current) searchRef.current.focus();
      }

      function onSearchKey(event) {
        if (event.key === "Enter") {
          // Enter while an IME is composing confirms the text, not a result.
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          event.preventDefault();
          if (filtered.length) pick(filtered[0]);
        } else if (event.key === "Escape" && event.currentTarget.value) {
          // Skip the native "Esc clears the field" so closing keeps the query for next time.
          event.preventDefault();
          if (moreOpen) setMoreOpen(false);
          else close();
        } else if (event.key === "ArrowDown") {
          const first = dialogRef.current && dialogRef.current.querySelector(".si-card");
          if (first) { event.preventDefault(); first.focus(); }
        }
      }

      function insertSkill(skill) {
        setInsertError("");
        let accepted = false;
        try { accepted = inputActions.insertText("/" + skill.name + " ", inputActions.captureInsertion()) === true; } catch (error) { accepted = false; }
        if (accepted) close();
        else setInsertError(t.inputBusy);
      }

      function skillKey(skill) {
        return skill.source + ":" + skill.name;
      }

      function pick(skill) {
        if (docRequest.current) docRequest.current.abort();
        const controller = new AbortController();
        docRequest.current = controller;
        returnKey.current = skillKey(skill);
        const list = dialogRef.current && dialogRef.current.querySelector(".si-list");
        listScroll.current = list ? list.scrollTop : 0;
        setInsertError("");
        setNav("forward");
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
        setNav("back");
        setSelected(null);
      }

      // Exit transition: mark the panel, let it fade, then close. Reduced motion skips the wait.
      function closeAnimated() {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (!dialog.open) { onCloseRef.current(); return; }
        if (closingRef.current) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { dialog.close(); return; }
        closingRef.current = true;
        dialog.setAttribute("data-closing", "");
        void dialog.offsetWidth;
        const running = dialog.getAnimations({ subtree: true });
        const settled = running.length ? Promise.allSettled(running.map((a) => a.finished)) : Promise.resolve();
        const cap = new Promise((resolve) => setTimeout(resolve, 300));
        Promise.race([settled, cap]).then(() => {
          closingRef.current = false;
          if (dialog.open) dialog.close();
        });
      }

      function close() { closeAnimated(); }

      // Under an active filter the card's own source or group only repeats the chip.
      function cardMeta(skill) {
        const parts = [];
        if (cat.indexOf("source:") !== 0) parts.push(sourceLabel(t, skill.source));
        if (skill.group && cat !== skill.group) parts.push(skill.group);
        return parts.length ? h("div", { className: "si-meta" }, parts.join(" · ")) : null;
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

      const canInsert = selected && selected.invocable === true && inputActions && typeof inputActions.insertText === "function" && typeof inputActions.captureInsertion === "function";
      const closeButton = h("button", { className: "si-close", type: "button", "aria-label": t.close, onClick: close }, icon(ICON_CLOSE));
      const head = selected ? h("div", { className: "si-head" },
        h("button", { type: "button", className: "si-close", ref: backRef, "aria-label": t.back, onClick: back }, icon(ICON_BACK)),
        h("h1", { className: "si-title", id: "si-title" }, selected.name),
        h("span", { className: "si-spacer" }),
        canInsert ? h("button", { type: "button", className: "si-insert", disabled: inputBusy, onClick: () => insertSkill(selected) }, icon(ICON_INSERT, 14), t.insert) : null,
        closeButton
      ) : h("div", { className: "si-head" },
        h("h1", { className: "si-title", id: "si-title" }, t.title),
        state.data ? h("div", { className: "si-sub" }, filtering ? filtered.length + " / " + t.count(skills.length) : t.count(skills.length)) : null,
        h("span", { className: "si-spacer" }),
        h("span", { className: "si-hidden", role: "status" }, announce),
        closeButton
      );

      const detail = selected ? h("div", { className: "si-detail si-in-forward" },
        insertError ? h("div", { className: "si-note", role: "status" }, insertError) : null,
        doc.loading ? h("div", { className: "si-state" }, t.reading) : null,
        doc.error ? h("div", { className: "si-state" }, doc.error, h("button", { type: "button", onClick: () => pick(selected) }, t.retry)) : null,
        !doc.loading && !doc.error && docView.meta.description ? h("p", { className: "si-lead" }, docView.meta.description) : null,
        doc.path ? h("div", { className: "si-detail-path" }, doc.path) : null,
        !doc.loading && !doc.error ? h("pre", { className: "si-doc" }, docView.body) : null
      ) : null;

      const browser = h("div", { className: "si-browser" + (nav === "back" ? " si-in-back" : ""), "aria-busy": state.loading ? "true" : "false" },
        h("input", {
          className: "si-search",
          type: "search",
          ref: searchRef,
          value: query,
          placeholder: t.search,
          "aria-label": t.search,
          onChange: (event) => {
            setQuery(event.target.value);
            if (!composingRef.current) setCommitted(event.target.value);
          },
          onCompositionStart: () => { composingRef.current = true; },
          onCompositionEnd: (event) => {
            composingRef.current = false;
            setCommitted(event.currentTarget.value);
          },
          onKeyDown: onSearchKey
        }),
        categories.length > 1 ? h("div", { className: "si-chips" },
          chip(ALL),
          primary.map(chip),
          more.length ? h("span", {
            "data-si-more": "",
            style: { position: "relative", display: "inline-flex" },
            onBlur: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setMoreOpen(false); }
          },
            h("button", {
              type: "button",
              className: "si-chip si-more" + (more.indexOf(cat) !== -1 ? " on" : ""),
              "aria-expanded": moreOpen ? "true" : "false",
              onClick: () => setMoreOpen(!moreOpen)
            }, more.indexOf(cat) !== -1 ? [categoryLabel(t, cat), h("span", { key: "c" }, icon(ICON_CHEVRON, 12))] : "+" + more.length),
            moreOpen ? h("div", { className: "si-menu", ref: menuRef },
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
        state.loading ? h("div", { className: "si-state si-loading" }, t.loading) : null,
        state.error ? h("div", { className: "si-state" }, state.error, h("button", { type: "button", onClick: refresh }, t.retry)) : null,
        !state.loading && !state.error ? h("div", { className: "si-list" },
          filtered.length ? filtered.map((skill) => h("button", {
            key: skillKey(skill),
            "data-si-key": skillKey(skill),
            type: "button",
            className: "si-card",
            onClick: () => pick(skill)
          },
            h("div", { className: "si-name" }, skill.name),
            h("p", { className: "si-desc" }, skill.description || "—"),
            cardMeta(skill)
          )) : h("div", { className: "si-state" }, t.empty, filtering ? h("button", { type: "button", onClick: clearFilters }, t.clear) : null)
        ) : null
      );

      return h("dialog", { className: "si-panel", ref: dialogRef, closedby: "any", "aria-labelledby": "si-title" }, head, detail || browser);
    }

    const PLAIN = () => "plain";
    function Skills(props) {
      const t = useDict();
      const [open, setOpen] = useState(false);
      // Kept across close and reopen within this session's composer.
      const [query, setQuery] = useState("");
      const [cat, setCat] = useState(ALL);
      const inputActions = props && props.inputActions;
      const useInput = props && typeof props.useInput === "function" ? props.useInput : null;
      const phase = useInput ? useInput((input) => input.phase) : PLAIN();
      const panel = open ? h(SkillsPanel, { onClose: () => setOpen(false), t, query, setQuery, cat, setCat, inputActions, inputBusy: phase !== "plain" }) : null;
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
