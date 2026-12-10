// Current-contract stage-one Web acceptance against an unpacked npm artifact; offline model only.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { listPresetTools } from "../../lib/preset-kit.js";

const [dshPrefix, playwrightPrefix, executablePath] = process.argv.slice(2);
assert.ok(dshPrefix && playwrightPrefix,
  "Pass the standalone DSH install prefix, Playwright install prefix, and optionally a Chromium executable");
const fromDsh = createRequire(join(resolve(dshPrefix), "package.json"));
const fromPlaywright = createRequire(join(resolve(playwrightPrefix), "package.json"));
const { chromium } = fromPlaywright("playwright-core");
const checkout = process.env.POWERPACK_BROWSER_BUNDLE ?? fileURLToPath(new URL("../../", import.meta.url));
const home = await mkdtemp(join(tmpdir(), "dsh-powerpack-browser-"));
const profileName = "powerpack-browser";
process.env.DSH_HOME = join(home, "dsh");
process.env.DSH_TELEMETRY_DISABLED = "1";
let root;
let browser;
let page;
let token;
let main;
let other;
let answerGate;
let finishGate;
let observedPrompt;
let observedModel;
let unregister;
const mainId = randomUUID();
const fixtureProvider = "powerpack-browser-fixture";
const sideModel = "alternate/fixture:v2";
const otherId = randomUUID();
const reply = "Browser fixture verified the independent reply.";
const answer = reply + '\n\n**Confirmed** with `read`.\n- Reviewed evidence\n\n```txt\nfixture\n```\n\n<example-widget>';
let legacy;
try {
  const { initializeProfileFromDefault, runProfile } =
    await import(pathToFileURL(fromDsh.resolve("@deepseek-ai/dsh/profile-boot")).href);
  const { loadLayeredEnv } =
    await import(pathToFileURL(fromDsh.resolve("@deepseek-ai/dsh-app-boot")).href);
  initializeProfileFromDefault(profileName, "web");
  const profileDir = join(process.env.DSH_HOME, "profiles", profileName);
  const manifestPath = join(profileDir, "package.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf-8"));
  const packName = "@local/dsh-powerpack";
  const packPath = join(home, "bundle");
  await mkdir(packPath);
  const bundle = JSON.parse(await readFile(join(checkout, "package.json"), "utf-8"));
  for (const entry of ["package.json", ...bundle.files]) {
    await cp(join(checkout, entry), join(packPath, entry), { recursive: true });
  }

  const destination = join(profileDir, "node_modules", packName);
  await mkdir(dirname(destination), { recursive: true });
  await symlink(packPath, destination, "junction");
  manifest.dsh.profile.bundles.push(packName);
  manifest.dependencies[packName] = `link:${packPath}`;
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  const overlay = join(home, "web.patch.yml");
  await writeFile(overlay, "- id: web-runtime\n  config:\n    openBrowser: false\n    printUrl: false\n");
  ({ ctx: root } = await runProfile({
    environment: loadLayeredEnv(profileName),
    profile: profileName,
    patchFiles: [overlay],
    args: ["--host", "127.0.0.1", "--port", "0", "--no-open"],
  }));

  legacy = typeof root.connection.createPeer !== "function";
  {
    const { LlmAdapter } = await import(pathToFileURL(fromDsh.resolve("@deepseek-ai/dsh-llm")).href);
    const provider = fixtureProvider;
    class Fixture extends LlmAdapter {
      async listModels(provider) {
        return [
          { provider, id: "fixture", name: "Default fixture" },
          { provider, id: sideModel, name: "Alternate fixture" },
        ];
      }
      async *stream({ messages, model }) {
        observedModel = model;
        observedPrompt = messages.filter(message => message.role === "user")
          .flatMap(({ content }) => content).filter(({ type }) => type === "text").map(({ text }) => text).join("\n");
        await answerGate?.promise;
        yield { type: "block-start", index: 0, blockType: "text" };
        yield { type: "text-delta", index: 0, text: answer };
        await finishGate?.promise;
        yield { type: "block-end", index: 0, block: { type: "text", text: answer } };
        yield { type: "finish", reason: { kind: "stop" } };
      }
    }
    unregister = root.llm.registerAdapter([provider], new Fixture());
    await root.agentDefaultModel.saveSelection({ provider, model: "fixture" });
    const cwd = join(home, "project");
    await mkdir(cwd);
    await root.workspaceRegistry.create(cwd);
    const create = sessionId => root.agents.create({
      sessionId,
      meta: { cwd, agentPreset: "pp-build" },
      agentOptions: { provider, model: "fixture" },
      setup: ctx => root.agentPresets.mount(ctx, "pp-build").then(() => undefined),
    });
    main = await create(mainId);
    other = await create(otherId);
    const audit = root.get("ppRuntime").audit;
    audit.record(mainId, "scope_conflict", "edit");
    audit.record(mainId, "audit_gate", "update_goal");
  }

  const baseUrl = `http://127.0.0.1:${root.webServer.port}`;
  const entryUrls = [];
  if (typeof root.connection.authenticatedUrl !== "function") {
    root.emit(root.webServer, "webserver/entry-url", baseUrl, entryUrls);
  }
  const authenticated = new URL(root.connection.authenticatedUrl?.(baseUrl) ??
    entryUrls.find(({ open }) => open)?.url ?? baseUrl);
  token = authenticated.searchParams.get("token");
  assert.ok(token, "DSH did not provide an authentication token");
  browser = await chromium.launch({ executablePath });
  page = await browser.newPage({ locale: "en-US", permissions: ["clipboard-read", "clipboard-write"] });
  page.setDefaultTimeout(15000);
  const browserErrors = [];
  let idleStatusRequests = 0;
  const sideRequests = [];
  const methodOf = request => {
    const pathname = new URL(request.url()).pathname;
    if (request.method() !== "POST" || !pathname.startsWith("/api")) return;
    return pathname === "/api" ? request.postDataJSON()?.method : pathname.slice("/api/".length);
  };
  let failFirstMode = false;
  let failFirstDotOpen = false;
  const isDotOpen = request => methodOf(request) === "powerpack/dotSession" &&
    !request.postDataJSON()?.payload?.args?.request?.action;
  await page.route(/\/api(?:\/|$)/, async route => {
    const request = route.request();
    if (failFirstMode && methodOf(request) === "agentPresets/select") failFirstMode = false;
    else if (failFirstDotOpen && isDotOpen(request)) failFirstDotOpen = false;
    else return route.continue();
    await route.fulfill({ json: { result: { ok: false, error: { code: "gateway/internal", message: "Browser fixture failure" } } } });
  });
  const countStatus = request => {
    const method = methodOf(request);
    if (method === "powerpack/status") idleStatusRequests++;
    if (method?.startsWith("powerpack/sidechat")) sideRequests.push(method);
  };
  page.on("request", countStatus);
  page.on("pageerror", (error) => browserErrors.push(error.message));
  await page.goto(authenticated.href);
  // Leave the initial page mounted for more than one status refresh interval.
  await new Promise(resolve => setTimeout(resolve, 3300));
  assert.deepEqual(sideRequests, [], "The closed drawer sent a sidecar request");
  assert.ok(idleStatusRequests <= 1, "Unopened SideChat polls global status");
  const plugins = page.getByRole("button", { name: /^(Plugins|插件)$/ });
  const notice = page.getByRole("dialog", { name: /Preview Notice|预览/ });
  const later = page.getByRole("dialog").getByRole("button", { name: /^(Configure later|稍后配置)$/ });
  const closeSignIn = page.getByRole("dialog", { name: /^(Get started|开始使用)$/ })
    .getByRole("button", { name: /^(Close|关闭)$/ });
  const onboarding = notice.getByRole("button", { name: /^(Continue|继续)$/ }).or(later).or(closeSignIn);
  async function clickThroughOnboarding(button) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await button.click({ timeout: 5000 });
        return;
      } catch (error) {
        if (!(await onboarding.isVisible())) {
          const dialogButtons = await page.getByRole("dialog").getByRole("button").allTextContents();
          throw new Error(`${error.message}\nActive dialog buttons: ${JSON.stringify(dialogButtons)}`);
        }
        await onboarding.click();
      }
    }
    await button.click();
  }
  const account = page.getByRole("button", { name: /^(Account menu|账号菜单)$/ });
  const settingsName = /^(Settings|设置)$/;
  const settings = page.getByRole("dialog", { name: settingsName });
  async function openSettings() {
    if (await account.isVisible()) {
      await clickThroughOnboarding(account);
      await page.getByRole("menu").getByText(settingsName).click();
    } else {
      await clickThroughOnboarding(page.getByRole("button", { name: settingsName }));
    }
    await settings.waitFor();
  }
  await openSettings();
  await settings.getByRole("button", { name: "DSH Powerpack", exact: true }).click();
  assert.equal(await settings.getByRole("combobox", { name: /New session default/ }).inputValue(), "chat");
  const advanced = settings.locator(".pp-settings > details.pp-disclosure").first();
  await advanced.locator("summary").click();
  const slotFields = [["Scout default model", "subagent_scout"], ["Worker default model", "subagent_worker"]];
  async function setRoleField(label, tool, value) {
    const field = settings.getByRole("textbox", { name: label, exact: true });
    await field.fill(value);
    await field.press("Enter");
    const expected = value.trim();
    const read = () => root.get("ppRuntime").modelConfig({ provider: "spawn", toolName: tool }, { agentOptions: {} }).agentOptions;
    for (let i = 0; i < 100 && (read()?.model ?? "") !== expected; i++) await new Promise(resolve => setTimeout(resolve, 50));
    assert.equal(read()?.model ?? "", expected, "Settings edit must reach the host's current role config");
  }
  for (const [label, tool] of slotFields) {
    assert.equal(await settings.getByRole("textbox", { name: label, exact: true }).inputValue(), "");
    await setRoleField(label, tool, "  ui-fixture  ");
  }
  await settings.getByRole("button", { name: /^(Close|关闭)$/ }).click();
  await openSettings();
  await settings.getByRole("button", { name: "DSH Powerpack", exact: true }).click();
  if (await advanced.getAttribute("open") === null) await advanced.locator("summary").click();
  for (const [label, tool] of slotFields) {
    assert.equal(await settings.getByRole("textbox", { name: label, exact: true }).inputValue(), "ui-fixture");
    await setRoleField(label, tool, "");
  }
  console.log("PASS Chromium settings: save, reopen and clear both role defaults");
  if (legacy) {
    const compat = settings.getByRole("checkbox", { name: /Allow.*legacy/ });
    assert.equal(await compat.isChecked(), false);
    await compat.click();
  }
  await settings.getByRole("button", { name: /^(Close|关闭)$/ }).click();
  await settings.waitFor({ state: "hidden" });
  const dock = page.locator(".pp-mode-dock");
  await dock.waitFor();
  await dock.getByRole("button", { name: "Work", exact: true }).click();
  await dock.getByRole("button", { name: /Choose work preset/ }).click();
  const popover = dock.locator(".pp-mode-popover");
  for (const id of ["pp-build", "pp-review", "pp-swarm-full"])
    assert.equal(await popover.getByText(id, { exact: true }).isVisible(), true);
  assert.equal(await popover.getByText("pp-delegate", { exact: true }).count(), 0);
  await popover.locator("summary").click();
  for (const id of ["pp-brief", "pp-architect", "pp-self-audit", "pp-batch", "pp-swarm-scout", "pp-swarm-lite", "pp-swarm-auto"])
    assert.equal(await popover.getByText(id, { exact: true }).isVisible(), true);
  await popover.getByText("pp-review", { exact: true }).click();
  const composer = page.locator('[data-composer-card]:visible');
  await page.waitForFunction(() => document.querySelector('[data-composer-card]')?.inert === false);
  await composer.getByRole("textbox").fill("Stage one main conversation");
  await composer.getByRole("textbox").press("Enter");
  await page.locator("p").getByText(reply, { exact: true }).waitFor();
  const content = page.locator('[data-conversation-content][data-conversation-session]:visible');
  const activeId = await content.getAttribute('data-conversation-session');
  assert.ok(activeId);
  const activeAgent = root.agents.get(activeId);
  assert.ok(activeAgent);
  await page.getByText("Read-only", { exact: true }).first().waitFor();
  const beforeSide = activeAgent.session.ownEvents().length;
  const launcher = page.getByRole("button", { name: "SideChat", exact: true });
  await launcher.click();
  const drawer = page.getByRole("dialog", { name: "SideChat", exact: true });
  await drawer.waitFor();
  assert.equal(await drawer.getByRole("combobox", { name: "Main session", exact: true }).count(), 0,
    "SideChat binds to the active conversation rather than selecting another one");
  const question = drawer.getByRole("textbox");
  const ask = page.waitForRequest(request => methodOf(request) === 'powerpack/sidechatAsk');
  await question.fill("Stage one read-only side question");
  await question.press("Enter");
  assert.ok(JSON.stringify((await ask).postDataJSON()).includes(activeId));
  await drawer.getByRole("log").getByText(reply, { exact: false }).waitFor();
  assert.equal(activeAgent.session.ownEvents().length, beforeSide);
  await drawer.getByRole("button", { name: "Close", exact: true }).click();
  await drawer.waitFor({ state: "hidden" });
  await page.keyboard.press("Alt+Slash");
  await drawer.waitFor();
  await page.keyboard.press("Alt+Slash");
  await drawer.waitFor({ state: "hidden" });
  const dotButton = page.getByRole("button", { name: "Assistant", exact: true });
  const opened = page.waitForResponse(response => isDotOpen(response.request()));
  await dotButton.click();
  const dotId = (await (await opened).json()).result.value.dotSessionId;
  assert.ok(root.agents.get(dotId));
  const options = page.getByRole("button", { name: "Assistant options", exact: true });
  await options.waitFor();
  await options.click();
  await page.getByRole("button", { name: "Long-term memory", exact: true }).click();
  const memoryPanel = page.locator(".pp-dot-memory .pp-mode-popover");
  await memoryPanel.getByRole("button", { name: "Edit", exact: true }).click();
  const notes = 'monkey: capuchin\nhockey: practice\nturnkey: solution\nOPENAI_API_KEY=example-value\npassword="line one\nline two"\n中文笔记 😊';
  await memoryPanel.getByRole("textbox").fill(notes);
  await memoryPanel.getByRole("textbox").press("Control+Enter");
  await memoryPanel.getByRole("status").getByText(/Saved/).waitFor();
  const saved = await readFile(join(process.env.DSH_HOME, "powerpack", "dot", "memory.md"), "utf8");
  for (const text of ['monkey: capuchin', 'hockey: practice', 'turnkey: solution', '中文笔记 😊'])
    assert.ok(saved.includes(text));
  assert.doesNotMatch(saved, /example-value|line one|line two/);
  assert.doesNotMatch(await memoryPanel.innerText(), /example-value|line one|line two/);
  await options.press("Escape");
  await memoryPanel.waitFor({ state: "hidden" });
  const dotInput = page.locator('[data-composer-card]:visible').getByRole("textbox");
  await dotInput.fill("Stage one assistant conversation");
  await dotInput.press("Enter");
  await page.locator("p").getByText(reply, { exact: true }).waitFor();
  assert.ok(root.agents.get(dotId).session.ownEvents().some(event => event.type === 'user/message'));
  if (process.env.POWERPACK_SCREENSHOTS) {
    await mkdir(process.env.POWERPACK_SCREENSHOTS, { recursive: true });
    await page.screenshot({ path: join(process.env.POWERPACK_SCREENSHOTS, 'assistant-desktop.png'), fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.reload();
  await dotButton.click();
  await options.waitFor();
  await options.click();
  await page.getByRole("button", { name: "Long-term memory", exact: true }).click();
  await memoryPanel.getByText(/monkey: capuchin/).waitFor();
  assert.equal(await readFile(join(process.env.DSH_HOME, "powerpack", "dot", "memory.md"), "utf8"), saved);
  assert.deepEqual(browserErrors, []);
  const version = JSON.parse(await readFile(join(resolve(dshPrefix), 'node_modules/@deepseek-ai/dsh/package.json'), 'utf8')).version;
  console.log('PASS ' + version + ' installed-artifact Web UI: settings, current presets, main send, bound read-only SideChat send/close/shortcut, Assistant send, multiline memory redaction, ordinary-note preservation, reload persistence');
} catch (error) {
  if (page && process.env.POWERPACK_SCREENSHOTS) {
    await mkdir(process.env.POWERPACK_SCREENSHOTS, { recursive: true });
    await page.screenshot({ path: join(process.env.POWERPACK_SCREENSHOTS, 'failure.png'), fullPage: true }).catch(() => {});
  }
  const details = error instanceof Error ? error.stack ?? error.message : String(error);
  throw new Error(token ? details.replaceAll(token, "[redacted]") : details);
} finally {
  try {
    await browser?.close();
    answerGate?.resolve();
    finishGate?.resolve();
    await other?.dispose();
    await main?.dispose();
    unregister?.();
    await root?.fiber.dispose();
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}
