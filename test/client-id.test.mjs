import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { parse } from "yaml";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf-8");
const manifest = JSON.parse(read("package.json"));

function loadClient() {
  const render = (type, props) => ({ type, props });
  let loader;
  let timer;
  runInNewContext(read(manifest.exports["./client"]), {
    window: { __ModuleLoader__: { load: (entry) => { loader = entry; } } },
    AbortController,
    setTimeout: (fn) => { timer = fn; return 1; },
    clearTimeout: () => { timer = undefined; },
  });
  const modules = {
    react: {
      useEffect: () => {},
      useId: () => "mock-id",
      useMemo: (get) => get(),
      useRef: (current) => ({ current }),
      useState: (value) => [value, () => {}],
      useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
    },
    "react/jsx-runtime": { jsx: render, jsxs: render },
  };
  const client = loader.factory((id) => {
    assert.ok(modules[id], `Unexpected browser dependency ${id}`);
    return modules[id];
  });
  return { loader, client, timer: () => timer };
}

function mountClient(loaded, rpc, sharedForm) {
  const slots = new Map();
  let dictionaries;
  loaded.client.apply({
    get: (service) => service === "connection" && { rpc },
    effect: (register) => register(),
    locale: {
      register(namespace, dicts) { dictionaries = dicts; },
      bind: () => (key) => dictionaries.en[key],
    },
    configForms: {
      get(namespace) {
        assert.equal(namespace, "powerpack");
        return sharedForm;
      },
      whileServed(namespaces, register) {
        assert.deepEqual(Array.from(namespaces), [loaded.client.name]);
        return register();
      },
    },
    slots: {
      inject(name, register) {
        assert.ok(name);
        return register();
      },
      register(options, render) {
        slots.set(options.name, { options, render });
      },
    },
  });
  const slot = slots.get("plugins.item").options;
  const { status } = slot.inject();
  const draw = (view, form, name = "plugins.item", close) => {
    const { options, render } = slots.get(name);
    return render({ ...options.inject(), view, form, close, t: (key) => dictionaries.en[key] });
  };
  return { slot, slots, status, draw };
}

function* elements(node) {
  if (Array.isArray(node)) {
    for (const child of node) yield* elements(child);
  } else if (typeof node?.type === "function") {
    yield* elements(node.type(node.props));
  } else if (node?.type) {
    yield node;
    yield* elements(node.props.children);
  } else if (typeof node === "string") {
    yield node;
  }
}

test("the package, classic script module ID, host row and plugin namespace agree", () => {
  const loaded = loadClient();
  const host = parse(read("cordis.patch.yml"), {
    customTags: [{ tag: "tag:yaml.org,2002:js", resolve: (source) => source }],
  }).flatMap((entry) => entry.insert ?? [entry]);
  const entry = host.find(({ name }) => name === manifest.name);
  assert.ok(entry, "Missing Powerpack host row");
  assert.equal(manifest.name, "@local/dsh-powerpack");
  assert.equal(loaded.loader.id, manifest.name);
  assert.equal(loaded.client.name, entry.id);
  assert.equal(entry.id, "powerpack");
  assert.equal(mountClient(loaded).slot.id, entry.id);
});

test("status uses the native gateway envelope, shares polling and recovers", async () => {
  const loaded = loadClient();
  const calls = [];
  const value = {
    compaction: "active",
    skillCount: 12,
    pinExploreSubagentReadonly: true,
    audit: { counts: { sandbox_corrupted: 1 }, recent: [{ type: "sandbox_corrupted", timestamp: 1000 }] },
  };
  const { status, draw } = mountClient(loaded, {
    async call(channel, endpoint, payload, signal) {
      calls.push({ channel, endpoint, payload, signal });
      return calls.length === 1 ? { ok: false } : { ok: true, value };
    },
  });
  const first = status.subscribe(() => {});
  const second = status.subscribe(() => {});
  assert.equal(calls.length, 1);
  await new Promise(setImmediate);
  assert.equal(status.getSnapshot().phase, "offline");
  assert.equal(calls[0].channel, "/api");
  assert.equal(calls[0].endpoint, "powerpack/status");
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0].payload)), { args: {} });
  await loaded.timer()();
  assert.equal(status.getSnapshot().phase, "ready");
  assert.match([...elements(draw("summary"))].join(" "), /billion-context compression · Bundled skills 12/);
  assert.match([...elements(draw("page"))].join(" "), /diagnose-windows-sandbox-acl/);
  first();
  assert.equal(calls[0].signal.aborted, false);
  second();
  assert.equal(calls[0].signal.aborted, true);
  assert.equal(loaded.timer(), undefined);
});

test("the settings controls write host form operations and honor read-only forms", async () => {
  const { draw } = mountClient(loadClient());
  const operations = [];
  const form = {
    state: {
      status: "ready",
      writable: true,
      value: { auditRingSize: 200, pinExploreSubagentReadonly: true },
    },
    async mutate(ops) {
      operations.push(...JSON.parse(JSON.stringify(ops)));
      return true;
    },
  };
  const inputs = () => [...elements(draw("page", form))].filter(({ type }) => type === "input");
  assert.match([...elements(draw("page", form))].join(" "), /pp-review always run in a read-only sandbox/);
  const toggle = inputs().find(({ props }) => /Pin legacy explore/.test(props['aria-label']));
  const count = inputs().find(({ props }) => props['aria-label'] === 'Retained audit events');
  const hud = [...elements(draw("page", form))].find(node => node.type === "select" && node.props.value === "warn-only");
  await toggle.props.onChange({ currentTarget: { checked: false } });
  await count.props.onBlur({ currentTarget: { valueAsNumber: 50, validity: { valid: true } } });
  await hud.props.onChange({ currentTarget: { value: "always" } });
  assert.deepEqual(operations, [
    { op: "set", path: ["pinExploreSubagentReadonly"], value: false },
    { op: "set", path: ["auditRingSize"], value: 50 },
    { op: "set", path: ["headerWatermarkHud"], value: "always" },
  ]);
  form.state.writable = false;
  assert.ok(inputs().every(({ props }) => props.disabled));
});

test("all settings surfaces register and use the host's shared form when props omit it", async () => {
  const operations = [];
  const sharedForm = {
    state: { status: "ready", writable: true, value: { auditRingSize: 125 } },
    getSnapshot() { return this.state; },
    subscribe() { return () => {}; },
    async mutate(ops) {
      operations.push(...JSON.parse(JSON.stringify(ops)));
      assert.equal(this, sharedForm);
      return true;
    },
  };
  const { slots, draw } = mountClient(loadClient(), undefined, sharedForm);
  assert.equal(slots.get("settings.section").options.label, "DSH Powerpack");
  assert.equal(slots.get("settings.section").options.id, "powerpack");
  assert.equal(slots.get("plugins.bundle.config").options.key, "@local/dsh-powerpack");
  assert.equal(slots.get("plugins.row.config").options.key, "@local/dsh-powerpack#powerpack");
  for (const name of ["settings.section", "plugins.bundle.config", "plugins.row.config", "plugins.item"]) {
    const inputs = [...elements(draw("page", undefined, name))].filter(node => node.type === "input");
    const toggle = inputs.find(({ props }) => /Pin legacy explore/.test(props['aria-label']));
    const ring = inputs.find(({ props }) => props['aria-label'] === 'Retained audit events');
    assert.equal(toggle.props.type, "checkbox", name);
    assert.equal(ring.props.defaultValue, 125, name);
    await ring.props.onBlur({ currentTarget: { valueAsNumber: 50, validity: { valid: true } } });
  }
  assert.deepEqual(operations, Array(4).fill({ op: "set", path: ["auditRingSize"], value: 50 }));
  assert.equal([...elements(draw(undefined, undefined, "settings.section"))].some(node => node.type === "input"), true);
});

test("a launcher checks authorization without scheduling a status poll", async () => {
  const loaded = loadClient();
  const observed = [];
  const { status } = mountClient(loaded, {
    async call(_channel, method) {
      observed.push(method);
      return { ok: true, value: { capabilities: { sideChat: false } } };
    },
  });
  const stop = status.watch(() => {});
  await new Promise(setImmediate);
  assert.deepEqual(observed, ["powerpack/status"]);
  assert.equal(status.getSnapshot().value.capabilities.sideChat, false);
  assert.equal(loaded.timer(), undefined);
  stop();
});

test("Markdown builds inert text and its limited formatting with DOM nodes", () => {
  const source = read(manifest.exports["./client"]);
  assert.doesNotMatch(source, /\b(?:innerHTML|outerHTML|insertAdjacentHTML|dangerouslySetInnerHTML)\b/);
  assert.doesNotMatch(source, /[💬🛠✦⚙▾↑■●]/u);
  const start = source.indexOf("function makeElement(");
  const markdown = source.indexOf("function renderMarkdown(");
  const context = runInNewContext(source.slice(start, source.indexOf("function mountGauge", start))
    + source.slice(markdown, source.indexOf("const chipKeys", markdown)) + "\n({renderMarkdown})");
  const node = tag => ({
    tag,
    children: [],
    append(...children) { this.children.push(...children); },
  });
  const doc = { createElement: node, createDocumentFragment: () => node("fragment") };
  const message = '<img src=x onerror="evil()"> [click](javascript:evil())\n\n**bold** and `code`\n- one\n- two\n```html\n<script>evil()</script>\n```';
  const rendered = context.renderMarkdown(doc, message);
  const flatten = n => [n, ...(n.children ?? []).flatMap(flatten)];
  const result = flatten(rendered);
  assert.deepEqual(result.map(n => n.tag).filter(Boolean), ["fragment", "p", "p", "strong", "code", "ul", "li", "li", "pre", "code"]);
  assert.ok(result.includes('<img src=x onerror="evil()"> [click](javascript:evil())'));
  assert.ok(result.some(n => n.tag === "code" && n.textContent === "<script>evil()</script>"));
});
