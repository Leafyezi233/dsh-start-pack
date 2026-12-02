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

function mountClient(loaded, rpc) {
  let slot;
  let component;
  let dictionaries;
  loaded.client.apply({
    get: (service) => service === "connection" && { rpc },
    effect: (register) => register(),
    locale: {
      register(namespace, dicts) { dictionaries = dicts; },
      bind: () => (key) => dictionaries.en[key],
    },
    configForms: {
      whileServed(namespaces, register) {
        assert.deepEqual(Array.from(namespaces), [loaded.client.name]);
        return register();
      },
    },
    slots: {
      inject(name, register) {
        if(name!=="plugins.item")return undefined;
        return register();
      },
      register(options, render) {
        slot = options;
        component = render;
      },
    },
  });
  assert.equal(slot.name, "plugins.item");
  const { status, drawerProps } = slot.inject();
  const draw = (view, form) => component({ view, form, status, drawerProps, t: (key) => dictionaries.en[key] });
  return { slot, status, draw };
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
  const [toggle, count] = inputs();
  await toggle.props.onChange({ currentTarget: { checked: false } });
  await count.props.onBlur({ currentTarget: { valueAsNumber: 50, validity: { valid: true } } });
  assert.deepEqual(operations, [
    { op: "set", path: ["pinExploreSubagentReadonly"], value: false },
    { op: "set", path: ["auditRingSize"], value: 50 },
  ]);
  form.state.writable = false;
  assert.ok(inputs().every(({ props }) => props.disabled));
});
