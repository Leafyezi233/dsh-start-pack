window.__ModuleLoader__.load({
  id: "@local/dsh-powerpack",
  factory(require) {
    const { useState, useSyncExternalStore } = require("react");
    const { jsx, jsxs } = require("react/jsx-runtime");
    const NAMESPACE = "powerpack";
    const LOCALE = "plugins.powerpack";
    const en = {
      title: "DSH Powerpack",
      loading: "Connecting to Powerpack…",
      offline: "Powerpack status is temporarily unavailable.",
      active: "billion-context compression",
      native: "Native compression",
      pending: "Waiting for compression arbitration",
      unknown: "Compression status unknown",
      skills: "Bundled skills",
      pinned: "Legacy explore pin enabled",
      unpinned: "Legacy explore pin disabled",
      pin: "Pin legacy explore subagents to read-only",
      pinHelp: "Subagents using pp-review always run in a read-only sandbox.",
      ring: "Retained audit events",
      settingsUnavailable: "Powerpack settings are unavailable.",
      readOnly: "Settings are read-only in this deployment.",
      saveFailed: "Could not save the setting. Please retry.",
      permission: "Recommended permissions",
      "pp-build": "Day-to-day coding",
      "pp-review": "Read-only review and research",
      "pp-batch": "Unattended work",
      "pp-delegate": "Explore and delegate",
      "pp-brief": "Minimal tools and stable context",
      audit: "Permission and sandbox audit",
      denied: "Denied",
      unavailable: "Approval unavailable",
      cancelled: "Cancelled",
      sandbox_corrupted: "Sandbox runner failure",
      fs_guard: "File observation guard",
      diagnose: "Run the diagnose-windows-sandbox-acl skill in a conversation to check the Windows runner.",
      empty: "No audit events recorded.",
      tools: "See dsh-context for context usage, /acp-cache for cache statistics, and dsh-ui-usage-billing for costs.",
    };
    const zh = {
      title: "DSH Powerpack",
      loading: "正在连接 Powerpack…",
      offline: "暂时无法获取 Powerpack 状态。",
      active: "billion-context 压缩",
      native: "原生压缩",
      pending: "正在等待压缩仲裁",
      unknown: "压缩状态未知",
      skills: "内嵌技能",
      pinned: "旧版探索只读限制已开启",
      unpinned: "旧版探索只读限制已关闭",
      pin: "为旧版探索子代理启用只读限制",
      pinHelp: "使用 pp-review 的子代理始终在只读沙箱中运行。",
      ring: "保留的审计事件数",
      settingsUnavailable: "当前无法读取 Powerpack 设置。",
      readOnly: "当前部署的设置为只读。",
      saveFailed: "设置保存失败，请重试。",
      permission: "权限搭配建议",
      "pp-build": "日常编码",
      "pp-review": "只读审查与调研",
      "pp-batch": "无人值守任务",
      "pp-delegate": "并行探索与委派",
      "pp-brief": "精简工具与稳定上下文",
      audit: "权限与沙箱审计",
      denied: "已拒绝",
      unavailable: "审批不可用",
      cancelled: "已取消",
      sandbox_corrupted: "沙箱运行器故障",
      fs_guard: "文件观察门禁",
      diagnose: "请在对话中运行 diagnose-windows-sandbox-acl 技能，检查 Windows 沙箱运行器。",
      empty: "暂无审计事件。",
      tools: "上下文用量见 dsh-context，缓存统计见 /acp-cache，费用见 dsh-ui-usage-billing。",
    };
    const auditTypes = ["denied", "unavailable", "cancelled", "sandbox_corrupted", "fs_guard"];
    const recommendations = [
      ["pp-build", "workspace-write"],
      ["pp-review", "read-only / readonly-batch"],
      ["pp-batch", "workspace-batch"],
      ["pp-delegate", "workspace-write"],
      ["pp-brief", "workspace-write"],
    ];
    const loading = { phase: "loading" };
    const muted = { color: "var(--dsw-alias-label-secondary)" };

    // Summary and detail share one read-only poll while either view is mounted.
    function statusStore(ctx) {
      const listeners = new Set();
      let current = loading;
      let controller;
      let timer;
      async function refresh(signal) {
        try {
          const rpc = ctx.get("connection")?.rpc;
          const result = await rpc?.call("/api", NAMESPACE + "/status", { args: {} }, signal);
          if (signal.aborted) return;
          current = result?.ok && result.value ? { phase: "ready", value: result.value } : { phase: "offline" };
        } catch {
          if (signal.aborted) return;
          current = { phase: "offline" };
        }
        timer = setTimeout(() => refresh(signal), 3000);
        for (const listener of listeners) listener();
      }
      return {
        getSnapshot: () => current,
        subscribe(listener) {
          listeners.add(listener);
          if (listeners.size === 1) {
            controller = new AbortController();
            void refresh(controller.signal);
          }
          return () => {
            listeners.delete(listener);
            if (listeners.size === 0) {
              controller.abort();
              clearTimeout(timer);
              current = loading;
            }
          };
        },
      };
    }

    function Health({ snapshot, t }) {
      if (snapshot.phase !== "ready") return jsx("span", { style: muted, children: t(snapshot.phase) });
      const { compaction, skillCount, pinExploreSubagentReadonly } = snapshot.value;
      const modes = { active: "active", native: "native", pending: "pending" };
      return jsx("span", {
        children: [
          t(Object.hasOwn(modes, compaction) ? compaction : "unknown"),
          Number.isInteger(skillCount) && t("skills") + " " + skillCount,
          typeof pinExploreSubagentReadonly === "boolean" && t(pinExploreSubagentReadonly ? "pinned" : "unpinned"),
        ].filter(Boolean).join(" · "),
      });
    }

    function Settings({ form, t }) {
      const [saveState, setSaveState] = useState("");
      const state = form?.state;
      const config = state?.value ?? {};
      const writable = state?.status === "ready" && state.writable && typeof form?.mutate === "function";
      const disabled = !writable || saveState === "saving";
      const ring = config.auditRingSize ?? 200;
      async function save(field, value) {
        if (disabled) return;
        setSaveState("saving");
        try {
          const accepted = await form.mutate([{ op: "set", path: [field], value }]);
          setSaveState(accepted ? "" : "saveFailed");
        } catch {
          setSaveState("saveFailed");
        }
      }
      return jsxs("div", { style: { display: "grid", gap: 8 }, children: [
        state?.status !== "ready" && jsx("p", { style: muted, children: t("settingsUnavailable") }),
        state?.status === "ready" && !writable && jsx("p", { style: muted, children: t("readOnly") }),
        saveState === "saveFailed" && jsx("p", { role: "alert", children: t("saveFailed") }),
        jsxs("label", { children: [
          jsx("input", {
            type: "checkbox",
            checked: config.pinExploreSubagentReadonly ?? true,
            "aria-describedby": "powerpack-pin-help",
            disabled,
            onChange: ({ currentTarget }) => save("pinExploreSubagentReadonly", currentTarget.checked),
          }),
          " ", t("pin"),
        ] }),
        jsx("small", { id: "powerpack-pin-help", style: muted, children: t("pinHelp") }),
        jsxs("label", { children: [
          t("ring"), " ",
          jsx("input", {
            type: "number", min: 1, max: 1000, step: 1, defaultValue: ring, disabled,
            style: { width: "6em" },
            onBlur: async ({ currentTarget: input }) => {
              const next = input.valueAsNumber;
              if (!input.validity.valid || !Number.isInteger(next)) input.value = String(ring);
              else if (next !== ring) await save("auditRingSize", next);
            },
            onKeyDown: ({ key, currentTarget }) => { if (key === "Enter") currentTarget.blur(); },
          }, ring + ":" + saveState),
        ] }),
      ] });
    }

    function Audit({ audit, t }) {
      return jsxs("section", { children: [
        jsx("h4", { children: t("audit") }),
        jsx("p", { children: auditTypes.map((type) => t(type) + " " + (audit.counts[type] ?? 0)).join(" · ") }),
        audit.counts.sandbox_corrupted > 0 && jsx("p", {
          style: { color: "var(--dsw-alias-state-warning-primary)" },
          children: t("diagnose"),
        }),
        audit.recent.length === 0 ? jsx("p", { style: muted, children: t("empty") }) :
          jsx("ol", { style: { maxHeight: "16rem", overflowY: "auto" }, children: audit.recent.map((event, index) => {
            const date = new Date(event.timestamp);
            return jsxs("li", { children: [
              Number.isFinite(date.getTime()) && jsxs("time", { dateTime: date.toISOString(), children: [date.toLocaleTimeString(), " · "] }),
              t(event.type), event.tool && " · " + event.tool,
            ] }, index);
          }) }),
      ] });
    }

    function Powerpack({ view, form, t, status }) {
      const snapshot = useSyncExternalStore(status.subscribe, status.getSnapshot);
      if (view === "summary") return jsx(Health, { snapshot, t });
      return jsxs("div", { children: [
        jsx(Settings, { form, t }),
        jsx("h4", { children: t("permission") }),
        jsx("dl", { children: recommendations.map(([preset, permission]) =>
          jsxs("div", { children: [
            jsxs("dt", { children: [jsx("code", { children: preset }), " · ", t(preset)] }),
            jsx("dd", { children: jsx("code", { children: permission }) }),
          ] }, preset)) }),
        snapshot.value?.audit && jsx(Audit, { audit: snapshot.value.audit, t }),
        jsx("p", { style: muted, children: t("tools") }),
      ] });
    }

    function apply(ctx) {
      const t = ctx.locale.bind(LOCALE);
      const status = statusStore(ctx);
      ctx.effect(() => ctx.locale.register(LOCALE, { zh, en }), "powerpack: locales");
      ctx.effect(() => ctx.configForms.whileServed([NAMESPACE], () => ctx.slots.inject("plugins.item", () =>
        ctx.slots.register({
          name: "plugins.item",
          id: NAMESPACE,
          order: 900,
          label: () => t("title"),
          locale: LOCALE,
          inject: () => ({ status }),
        }, Powerpack))), "powerpack: plugins page");
    }

    return {
      [Symbol.toStringTag]: "Module",
      apply,
      name: NAMESPACE,
      inject: ["slots", "locale", "configForms"],
    };
  },
});
