// Optional real Web UI acceptance. Install DSH and Playwright outside the checkout.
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
const drawerMode = process.env.POWERPACK_TEST_DRAWER;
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
  if (drawerMode) {
    // Force the plugin page's React slot, leaving its production renderer unchanged.
    const client = join(packPath, bundle.exports["./client"]);
    const source = await readFile(client, "utf8");
    const nativeSlots = "conversation.session.header.actions";
    const fallback = "ctx.effect(() => mountGlobalSideChatFallback(drawerProps), 'powerpack: global SideChat fallback');";
    assert.ok(source.includes(nativeSlots) && source.includes(fallback));
    const isolated = source.replace("conversation.session.header.actions", "powerpack.fixture.unmounted");
    await writeFile(client, drawerMode === "page" ? isolated.replace(fallback, "") : isolated);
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
  const page = await browser.newPage({ locale: "en-US", permissions: ["clipboard-read", "clipboard-write"] });
  page.setDefaultTimeout(15000);
  const browserErrors = [];
  let idleStatusRequests = 0;
  const sideRequests = [];
  const methodOf = request => {
    const pathname = new URL(request.url()).pathname;
    if (request.method() !== "POST" || !pathname.startsWith("/api")) return;
    return pathname === "/api" ? request.postDataJSON()?.method : pathname.slice("/api/".length);
  };
  let failFirstMode = true;
  let failFirstDotOpen = true;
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
  const drawer = page.getByRole("dialog", { name: /^(SideChat|伴生聊天)$/i });
  const launcherName = /^(SideChat|伴生聊天)$/i;
  const ringName = /Retained audit events|保留的审计事件数/;
  const saveFeedback = /✓ Saved|✓ 已保存/;
  async function openAdvanced(surface) {
    const advanced = surface.locator(".pp-settings > details.pp-disclosure").first();
    await advanced.waitFor();
    if (!(await advanced.evaluate(node => node.open))) await advanced.locator("summary").click();
  }
  async function saveRing(surface, value) {
    await openAdvanced(surface);
    const field = surface.getByRole("spinbutton", { name: ringName });
    await field.fill(value);
    await field.press("Enter");
    await surface.getByRole("status").filter({ hasText: saveFeedback }).waitFor();
  }
  await openSettings();
  await settings.getByRole("button", { name: "DSH Powerpack", exact: true }).click();
  const defaultMode = settings.getByRole("combobox", { name: /New session default|新会话默认模式/ });
  const hudSetting = settings.getByRole("combobox", { name: /Header context meter|顶栏上下文水位/ });
  assert.equal(await hudSetting.inputValue(), "warn-only");
  assert.equal(await defaultMode.inputValue(), "chat");
  assert.deepEqual(await defaultMode.locator("option").evaluateAll(rows => rows.map(row => row.value)), ["chat", "work", "remember"]);
  assert.equal(await settings.getByRole("spinbutton", { name: ringName }).isVisible(), false);
  await openAdvanced(settings);
  assert.equal(await settings.getByRole("spinbutton", { name: ringName }).inputValue(), "200");
  await saveRing(settings, "27");
  const imageProtection = settings.getByRole("checkbox", { name: /Image 413 protection|图片 413 自动保护/ });
  assert.equal(await imageProtection.isChecked(), true);
  assert.equal(await imageProtection.evaluate(node => getComputedStyle(node).appearance), "none");
  assert.equal(await settings.getByRole("spinbutton", { name: /Recent images to keep|默认保留最近图片数/ }).inputValue(), "2");
  assert.equal(await settings.getByRole("heading", { name: /Web search|联网搜索/ }).count(), 0);
  if (legacy) {
    assert.equal(await page.getByRole("button", { name: launcherName }).count(), 0);
    const compat = settings.getByRole("checkbox", { name: /Allow.*legacy|允许旧版/ });
    assert.equal(await compat.isChecked(), false);
    await compat.click();
  }
  if (drawerMode !== "page") {
    await settings.getByRole("button", { name: launcherName }).click();
    await settings.waitFor({ state: "hidden" });
    await drawer.waitFor();
    if (legacy) await drawer.getByText(/Local compat|本机兼容/).waitFor();
    await drawer.getByRole("button", { name: /^(Close|关闭)$/ }).click();
    await drawer.waitFor({ state: "hidden" });
  } else {
    await settings.getByRole("button", { name: /^(Close|关闭)$/ }).click();
    await settings.waitFor({ state: "hidden" });
  }

  // A real host blank session exposes Chat and the curated Work choices.
  const dock = page.locator(".pp-mode-dock");
  await dock.waitFor({ state: 'attached' });
  const chat = dock.getByRole("button", { name: /Chat/ });
  const modeError = dock.getByRole("alert").filter({ hasText: /Could not switch mode/ });
  await modeError.waitFor();
  const composer = page.locator('[data-composer-card]:visible');
  await page.waitForFunction(() => {
    const card = document.querySelector('[data-composer-card]');
    return card && !card.inert;
  });
  assert.equal(await composer.evaluate(card => card.inert), false);
  const composerInput = composer.getByRole("textbox");
  await composerInput.fill("Native draft after mode selection failure");
  await composerInput.clear();
  await chat.click();
  await modeError.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.querySelector('.pp-mode-dock button[aria-pressed="true"]')?.textContent.includes('Chat'));
  const heroPlaceholder = composer.locator("[data-composer-placeholder]");
  await heroPlaceholder.getByText("Ask something", { exact: true }).waitFor();
  assert.equal(await composerInput.getAttribute("aria-label"), "Ask something");
  const modelTrigger = composer.locator('button[aria-haspopup="menu"][class$="_trigger"]:visible');
  await modelTrigger.waitFor();
  assert.equal(await modelTrigger.evaluate(button => getComputedStyle(button).borderTopWidth), "0px");
  await modelTrigger.click();
  const modelMenu = page.locator('[id$="-menu"][class$="_menu"]:visible');
  await modelMenu.waitFor();
  assert.equal(await modelMenu.evaluate(menu => getComputedStyle(menu).borderTopLeftRadius), "12px");
  await page.keyboard.press("Escape");
  await modelMenu.waitFor({ state: "hidden" });
  await dock.getByRole("button", { name: "Work", exact: true }).click();
  await heroPlaceholder.getByText("Describe what you want to get done", { exact: true }).waitFor();
  assert.equal(await composerInput.getAttribute("aria-label"), "Describe what you want to get done");
  const workMenu = dock.getByRole("button", { name: /Choose work preset|选择工作预设/ });
  await workMenu.click();
  const popover = dock.locator(".pp-mode-popover");
  await workMenu.press("Escape");
  await popover.waitFor({ state: "hidden" });
  assert.equal(await workMenu.evaluate(button => button === document.activeElement), true);
  await workMenu.click();
  await composerInput.click({ position: { x: 6, y: 6 } });
  await popover.waitFor({ state: "hidden" });
  await workMenu.click();
  for (const id of ["pp-build", "pp-review", "pp-swarm-full"]) {
    assert.equal(await popover.getByText(id, { exact: true }).isVisible(), true, id);
  }
  assert.equal(await popover.getByText("pp-chat", { exact: true }).count(), 0);
  assert.equal(await popover.getByText("pp-dot", { exact: true }).count(), 0);
  const specialists = ["pp-brief", "pp-architect", "pp-self-audit", "pp-batch", "pp-swarm-scout", "pp-swarm-lite", "pp-swarm-auto", "pp-delegate"];
  for (const id of specialists) assert.equal(await popover.getByText(id, { exact: true }).isVisible(), false, id);
  await popover.locator("summary").click();
  for (const id of specialists) assert.equal(await popover.getByText(id, { exact: true }).isVisible(), true, id);
  assert.equal(await popover.evaluate(panel => getComputedStyle(panel).overflowY), "auto");
  assert.ok(await popover.evaluate(panel => parseFloat(getComputedStyle(panel).maxHeight)) <= 420);
  await popover.getByText("pp-review", { exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.pp-mode-dock button[aria-pressed="true"]')?.textContent.includes('Work'));
  await page.reload();
  await page.waitForFunction(() => document.querySelector('.pp-mode-dock button[aria-pressed="true"]')?.textContent.includes('Work'));
  await workMenu.click();
  assert.equal(await popover.getByRole("button").filter({ hasText: "pp-review" }).getAttribute("aria-pressed"), "true");
  await chat.click();
  await page.waitForFunction(() => document.querySelector('.pp-mode-dock button[aria-pressed="true"]')?.textContent.includes('Chat'));
  await dock.getByRole("button", { name: "Work", exact: true }).click();
  await workMenu.click();
  assert.equal(await popover.getByRole("button").filter({ hasText: "pp-review" }).getAttribute("aria-pressed"), "true");
  await chat.click();
  await page.waitForFunction(() => document.querySelector('.pp-mode-dock button[aria-pressed="true"]')?.textContent.includes('Chat'));

  const examples = dock.getByRole("group", { name: "Example prompts" }).getByRole("button");
  const viewport = page.viewportSize();
  try {
    const work = dock.getByRole("button", { name: "Work", exact: true });
    const measureModes = async () => {
      const [a, b] = await Promise.all([chat.boundingBox(), work.boundingBox()]);
      return [a.x, b.x, (a.x + b.x + b.width) / 2];
    };
    for (const width of [430, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await page.waitForTimeout(380); // The native sidebar can animate when the viewport changes.
      const before = await measureModes();
      const card = await composer.boundingBox();
      assert.ok(Math.abs(before[2] - (card.x + card.width / 2)) <= 1, "Modes should center over the composer");
      assert.equal(await examples.count(), 3);
      for (const button of await examples.all()) {
        assert.equal(await button.isVisible(), true);
        const rect = await button.boundingBox();
        assert.ok(rect.height >= 24 && rect.x >= 0 && rect.x + rect.width <= width,
          "Examples should stay available with a usable hit area in a narrow viewport");
      }
      await work.click();
      await workMenu.waitFor();
      for (const [i, x] of (await measureModes()).entries()) {
        assert.ok(Math.abs(x - before[i]) <= 1, "Opening Work must not shift either mode button");
      }
      const trigger = await workMenu.boundingBox();
      assert.ok(trigger.x >= before[1] && trigger.x + trigger.width <= width);
      await chat.click();
      await workMenu.waitFor({ state: "hidden" });
    }
  } finally {
    await page.setViewportSize(viewport);
  }

  const suggestion = "Map the project directories and entry points";
  assert.equal(await page.locator(".pp-session-hud").count(), 0);
  await dock.getByRole("button", { name: "Map the project", exact: true }).click();
  assert.equal(await composerInput.evaluate(element => element.value ?? element.innerText), suggestion);
  assert.equal(await composerInput.evaluate(element => element === document.activeElement &&
    (element.selectionEnd === undefined ? element.contains(getSelection().focusNode) : element.selectionEnd === element.value.length)), true);
  assert.equal(observedPrompt, undefined, "Suggestion should not send a model request");
  await composerInput.press("Enter");
  await page.locator("p").getByText(reply, { exact: true }).waitFor();
  assert.ok(observedPrompt.includes(suggestion));
  await page.locator(".pp-hud-readonly").getByText("Read-only").waitFor();
  const dotButton = page.getByRole("button", { name: /^Assistant$/ });
  const dotOpen = () => page.waitForResponse(response => isDotOpen(response.request()));
  await dotButton.click();
  await page.getByRole("alert").filter({ hasText: /Dot needs an authenticated owner/ }).waitFor();
  let opened = dotOpen();
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  const firstDot = (await (await opened).json()).result.value.dotSessionId;
  assert.match(firstDot, /^[0-9a-f-]{36}$/i);
  const dotAgent = root.agents.get(firstDot);
  assert.ok(dotAgent, "Dot agent is mounted");
  const dotTools = new Set(listPresetTools(dotAgent.ctx.tools, dotAgent).map(({ name }) => name));
  for (const name of ["swarm_board", "dot_memory", "subagent_scout", "subagent_coder", "subagent_verifier"])
    assert.ok(dotTools.has(name), `Dot is missing ${name}`);
  const memory = page.getByRole("button", { name: /Long-term memory|长期记忆/ });
  const assistantOptions = page.getByRole("button", { name: /Assistant options|助手选项/ });
  const memoryPopover = page.locator(".pp-dot-memory .pp-mode-popover");
  await assistantOptions.click();
  await memory.click();
  await page.getByText(/No saved notes yet|暂无已保存的记忆/).waitFor();
  await memoryPopover.getByRole("button", { name: "Edit", exact: true }).click();
  const notes = memoryPopover.getByRole("textbox");
  await notes.fill("- **Fixture memory**\n- redacted value token=local-pretend-secret");
  await notes.press("Escape");
  await memoryPopover.getByText(/Unsaved draft retained/).waitFor();
  await memoryPopover.getByRole("button", { name: "Edit", exact: true }).click();
  assert.match(await notes.inputValue(), /Fixture memory/);
  await notes.press("Control+Enter");
  await memoryPopover.getByRole("status").getByText(/Saved/).waitFor();
  await memoryPopover.locator("strong").getByText("Fixture memory").waitFor();
  assert.doesNotMatch(await memoryPopover.innerText(), /local-pretend-secret/);
  await assistantOptions.press("Escape");
  await memoryPopover.waitFor({ state: "hidden" });
  assert.equal(await assistantOptions.evaluate(button => button === document.activeElement), true);
  await assistantOptions.click();
  await memory.click();
  await memoryPopover.getByText("Fixture memory", { exact: true }).waitFor();
  await memoryPopover.getByRole("button", { name: "Edit", exact: true }).click();
  const clearMemory = memoryPopover.getByRole("button", { name: "Clear", exact: true });
  await clearMemory.click();
  await memoryPopover.getByText("Clear saved memory?", { exact: true }).waitFor();
  assert.match(await readFile(join(process.env.DSH_HOME, "powerpack", "dot", "memory.md"), "utf8"), /Fixture memory/);
  await memoryPopover.getByRole("button", { name: "Cancel", exact: true }).click();
  await clearMemory.click();
  await memoryPopover.getByRole("button", { name: "Clear saved memory", exact: true }).click();
  await memoryPopover.getByText(/No saved notes yet/).waitFor();
  assert.equal(await readFile(join(process.env.DSH_HOME, "powerpack", "dot", "memory.md"), "utf8"), "");
  await page.getByRole("textbox").last().click();
  await memoryPopover.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: /^New session$/i }).first().click();
  await dock.waitFor({ state: 'attached' });
  await assistantOptions.waitFor({ state: "hidden" });
  opened = dotOpen();
  await dotButton.click();
  assert.equal((await (await opened).json()).result.value.dotSessionId, firstDot);
  await assistantOptions.waitFor();
  assert.equal(await page.locator(`[data-row-key="session:${firstDot}"]:visible`).count(), 0);
  const dotInput = page.getByRole("textbox").last();
  await dotInput.fill("Hello Dot fixture");
  await dotInput.press("Enter");
  await page.getByText("Hello Dot fixture", { exact: true }).waitFor();
  await page.locator("p").getByText(reply, { exact: true }).waitFor();
  assert.match(observedPrompt, /Hello Dot fixture/);
  const runtime = root.get("ppRuntime");
  const meter = page.locator('[data-powerpack-hud="watermark"]');
  const swarmHud = page.locator('[data-powerpack-hud="swarm"]');
  const hudPanel = page.locator(".pp-hud-panel");
  const nextStatus = () => page.waitForResponse(response => methodOf(response.request()) === "powerpack/status");
  const tokenMeter = dotAgent.ctx.get("tokenMeter");
  const nativePressure = tokenMeter.contextPressure?.bind(tokenMeter) ??
    (session => dotAgent.ctx.get("sessionProjections")?.stateOf(session, "contextPressure"));
  let dotTokens = 136000;
  tokenMeter.contextPressure = session => session.id === firstDot ? { pressureTokens: dotTokens } : nativePressure(session);
  await nextStatus();
  assert.equal(await meter.count(), 0);
  assert.equal(await swarmHud.count(), 0);
  const changePowerpack = (path, value) => root.get("settings").mutate("powerpack", [{ op: "set", path, value }]);
  async function setHud(value) {
    await openSettings();
    await settings.getByRole("button", { name: "DSH Powerpack", exact: true }).click();
    const updated = page.waitForResponse(async response => {
      if (methodOf(response.request()) !== "powerpack/status") return false;
      return (await response.json()).result?.value?.headerWatermarkHud === value;
    });
    await hudSetting.selectOption(value);
    await updated;
    await settings.getByRole("button", { name: /^(Close|关闭)$/ }).click();
    await settings.waitFor({ state: "hidden" });
  }
  const legacyPath = ["features", "allowLegacyLocalSideChat"];
  if (legacy) {
    const limitedStatus = page.waitForResponse(async response => {
      if (methodOf(response.request()) !== "powerpack/status") return false;
      const { value } = (await response.json()).result ?? {};
      return value?.sideChatAuth?.legacyOptIn === false && value?.hudSession?.id === firstDot;
    });
    await changePowerpack(legacyPath, false);
    const { value } = (await (await limitedStatus).json()).result;
    assert.equal(value.sessions, undefined);
    assert.equal(value.capabilities.sideChat, false);
  }
  await setHud("always");
  await meter.getByText("68.0%").waitFor();
  await setHud("off");
  await meter.waitFor({ state: "hidden" });
  dotTokens = 156000;
  runtime.audit.record(otherId, "image_offload_recovery", undefined, undefined, { offloaded: 9, kept: 0 });
  runtime.audit.record(firstDot, "image_offload_switch", undefined, undefined, { offloaded: 2, kept: 1 });
  await setHud("warn-only");
  await meter.getByText("78.0%").waitFor();
  assert.equal(await meter.getAttribute("data-tone"), "warn");
  await meter.click();
  await hudPanel.getByText(/Offloaded 2.*Kept 1/).waitFor();
  assert.doesNotMatch(await hudPanel.innerText(), /Offloaded 9/);
  await hudPanel.getByRole("button", { name: "Insert /pp-handoff" }).click();
  assert.equal(await dotInput.evaluate(element => element.value ?? element.innerText), "/pp-handoff");
  runtime.swarm.plan(firstDot, dotAgent.session.header.cwd, [{ id: "hud-task", role: "coder", writeScopes: ["fixture.js"] }]);
  const auditPath = ["guardrails", "selfAuditMode"];
  await changePowerpack(auditPath, "warn");
  await swarmHud.getByText(/Verification pending/).waitFor();
  assert.doesNotMatch(await swarmHud.innerText(), /Verification blocked/);
  const auditOff = page.waitForResponse(async response => methodOf(response.request()) === "powerpack/status" &&
    (await response.json()).result?.value?.verificationMode === "off");
  await changePowerpack(auditPath, "off");
  await auditOff;
  await swarmHud.getByText("Swarm board", { exact: true }).waitFor();
  assert.doesNotMatch(await swarmHud.innerText(), /Verification blocked|Verification pending/);
  await changePowerpack(auditPath, "strict");
  await swarmHud.click();
  await hudPanel.getByText("hud-task", { exact: true }).waitFor();
  await hudPanel.getByText(/fixture\.js/).waitFor();
  await hudPanel.getByRole("button", { name: "Insert /pp-swarm" }).click();
  await hudPanel.getByText(/Use an empty composer/).waitFor();
  assert.equal(await dotInput.evaluate(element => element.value ?? element.innerText), "/pp-handoff");
  await hudPanel.getByRole("button", { name: "Copy command" }).click();
  await hudPanel.getByRole("status").getByText("Copied").waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "/pp-swarm");
  await dotInput.press("Control+A");
  await dotInput.press("Backspace");
  if (!(await hudPanel.isVisible())) await swarmHud.click();
  await hudPanel.getByRole("button", { name: "Insert /pp-swarm" }).click();
  assert.equal(await dotInput.evaluate(element => element.value ?? element.innerText), "/pp-swarm");
  const commandRun = page.waitForResponse(response => methodOf(response.request()) === "commands/execute" &&
    JSON.stringify(response.request().postDataJSON()).includes("/pp-swarm"));
  await dotInput.press("Enter");
  const commandReply = await (await commandRun).json();
  assert.equal(commandReply.result.ok, true);
  assert.match(JSON.stringify(commandReply.result.value), /hud-task/);
  if (legacy) {
    const enabledAgain = page.waitForResponse(async response => methodOf(response.request()) === "powerpack/status" &&
      (await response.json()).result?.value?.capabilities?.sideChat === true);
    await changePowerpack(legacyPath, true);
    await enabledAgain;
  }
  if (!drawerMode) {
    await page.keyboard.press("Alt+Slash");
    await drawer.waitFor();
    await page.keyboard.press("Alt+Slash");
    await drawer.waitFor({ state: "hidden" });
    await page.keyboard.insertText("Existing main draft");
    await page.keyboard.press("Alt+Slash");
    await drawer.waitFor();
    await drawer.getByRole("combobox", { name: "Main session", exact: true }).selectOption(firstDot);
    const sideInput = drawer.getByRole("textbox");
    const beforeStop = dotAgent.session.ownEvents().length;
    finishGate = Promise.withResolvers();
    await sideInput.fill("Pause a streaming reply");
    await sideInput.press("Enter");
    await drawer.getByRole("log").getByText(reply).waitFor();
    await sideInput.fill("Next draft stays here");
    const stopRpc = page.waitForResponse(response => methodOf(response.request()) === "powerpack/sidechatClose");
    await drawer.getByRole("button", { name: "Stop", exact: true }).click();
    finishGate.resolve();
    finishGate = undefined;
    assert.ok((await stopRpc).ok());
    await drawer.getByText("(Stopped)", { exact: true }).waitFor();
    assert.equal(await sideInput.inputValue(), "Next draft stays here");
    await drawer.getByRole("button", { name: "Insert into main chat" }).click();
    await drawer.waitFor({ state: "hidden" });
    assert.match(await dotInput.evaluate(element => element.value ?? element.innerText), /^Existing main draft\nBrowser fixture verified/);
    assert.ok(await dotInput.evaluate(element => document.activeElement === element));
    assert.equal(dotAgent.session.ownEvents().length, beforeStop, "Draft insertion must not send a main message");
    await dotInput.press("Control+A");
    await dotInput.press("Backspace");
  }
  await page.getByRole("button", { name: /^New session$/i }).first().click();
  opened = dotOpen();
  await dotButton.click();
  assert.equal((await (await opened).json()).result.value.dotSessionId, firstDot);
  await assistantOptions.waitFor();
  await clickThroughOnboarding(plugins);
  const bundleCard = page.locator('[data-plugin-package="@local/dsh-powerpack"]');
  const bundlePanel = page.locator('[data-plugin-detail="@local/dsh-powerpack"]');
  await bundleCard.click();
  await openAdvanced(bundlePanel);
  await bundlePanel.getByRole("spinbutton", { name: ringName }).waitFor();
  const bundleRing = bundlePanel.getByRole("spinbutton", { name: ringName });
  assert.equal(await bundleRing.inputValue(), "27");
  await openSettings();
  await settings.getByRole("button", { name: "DSH Powerpack", exact: true }).click();
  await saveRing(settings, "28");
  await settings.getByRole("button", { name: /^(Close|关闭)$/ }).click();
  await settings.waitFor({ state: "hidden" });
  assert.equal(await bundleRing.inputValue(), "28");
  await saveRing(bundlePanel, "30");
  const row = bundlePanel.locator('[data-plugin-row]').filter({
    has: page.getByRole("button", { name: /^(Configure|配置).*(powerpack)/i }),
  });
  try {
    await row.getByRole("button", { name: /Configure|配置/ }).click();
  } catch (error) {
    const rows = await bundlePanel.locator('[data-plugin-row]').evaluateAll(nodes => nodes.map(node => ({
      id: node.getAttribute('data-plugin-row'),
      labels: [...node.querySelectorAll('button')].map(button => button.getAttribute('aria-label')),
    })));
    throw new Error(error.message + "\nBundle rows: " + JSON.stringify(rows));
  }
  const rowPanel = page.locator('[data-plugin-row-detail="@local/dsh-powerpack#powerpack"]');
  await openAdvanced(rowPanel);
  await rowPanel.getByRole("spinbutton", { name: ringName }).waitFor();
  assert.equal(await rowPanel.getByRole("spinbutton", { name: ringName }).inputValue(), "30");
  await saveRing(rowPanel, "29");
  await rowPanel.getByRole("button", { name: /^Back to |^返回 / }).click();
  await bundlePanel.getByRole("button", { name: /Back to plugins|返回插件列表/i }).click();


  const card = page.locator('[data-plugin-item="powerpack"]');
  await card.getByText(/(Install or activate billion-context|请安装或启用 billion-context).*7/).waitFor();
  const openPowerpack = card.getByRole("button");
  await clickThroughOnboarding(openPowerpack);
  const panel = page.locator('[data-plugin-item-detail="powerpack"]');
  await panel.getByText(/Permission and sandbox audit|权限与沙箱审计/).waitFor();
  const searchCard = panel.getByRole("heading", { name: /^(Web search|联网搜索)$/ }).locator("../..");
  await searchCard.getByText(/Default DeepSeek provider|使用 DeepSeek 默认搜索源/).waitFor();
  for (const provider of ["aggregation", "searxng"]) {
    const command = "dsh plugin --profile web add dsh-web-search-" + provider;
    const row = searchCard.getByText(command, { exact: true }).locator("..");
    await row.getByRole("button", { name: /^(Copy command|复制命令)$/ }).click();
    await row.getByRole("button", { name: /^(Copied|已复制)$/ }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), command);
  }
  const primary = ["pp-chat", "pp-build", "pp-review", "pp-swarm-full"];
  const advanced = ["pp-brief", "pp-architect", "pp-self-audit", "pp-batch", "pp-swarm-scout", "pp-swarm-lite", "pp-swarm-auto", "pp-delegate"];
  for (const id of [...primary, ...advanced])
    assert.equal(await panel.getByText(id, { exact: true }).count(), 1, id);
  for (const id of primary) assert.equal(await panel.getByText(id, { exact: true }).isVisible(), true);
  for (const id of advanced) assert.equal(await panel.getByText(id, { exact: true }).isVisible(), false);
  const more = panel.locator("summary").filter({ hasText: /Specialized and advanced presets|更多专项与进阶预设/ });
  await more.click();
  for (const id of advanced) await panel.getByText(id, { exact: true }).waitFor();
  await more.click();


  if (main) {
    const policyAudit = panel.getByRole("heading", { name: "Powerpack policy audit" }).locator("..");
    const filter = panel.getByRole("combobox", { name: "All audit categories" });
    await filter.selectOption("scope_conflict");
    await policyAudit.getByRole("listitem").filter({ hasText: "edit" }).waitFor();
    assert.equal(await policyAudit.getByRole("listitem").count(), 1);
    const initialEvents = main.agent.session.ownEvents().length;
    const launcher = panel.getByRole("button", { name: /^(SideChat|伴生聊天)$/i });
    await launcher.click();
    await drawer.waitFor();
    if (drawerMode === "page") assert.equal(await panel.getByRole("dialog", { name: /^(SideChat|伴生聊天)$/i }).count(), 1);
    else if (drawerMode === "dom") assert.equal(await page.locator('[data-powerpack-sidechat="fallback"]').getByRole("dialog").isVisible(), true);
    assert.equal(await page.locator("style[data-pp-ui]").count(), 1);
    await page.emulateMedia({ colorScheme: "light" });
    const light = await drawer.evaluate(node => getComputedStyle(node).backgroundColor);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForFunction(light => getComputedStyle(document.querySelector(".pp-drawer:not([hidden])")).backgroundColor !== light, light);
    await page.emulateMedia({ colorScheme: "light" });
    const waterline = drawer.getByRole("button", { name: /Context budget|上下文水位/ });
    assert.equal(await waterline.getAttribute("aria-expanded"), "false");
    await waterline.click();
    assert.equal(await waterline.getAttribute("aria-expanded"), "true");
    await waterline.click();
    const selector = drawer.getByRole("combobox", { name: /^(Main session|主会话)$/ });
    const sideModelSelector = drawer.getByRole("combobox", { name: /SideChat model|伴生聊天模型/ });
    assert.equal(await selector.evaluate(node => node.closest(".pp-context-bar") !== null), true);
    assert.equal(await sideModelSelector.evaluate(node => node.closest(".pp-composer-bar") !== null), true);
    await selector.selectOption(mainId);
    await drawer.getByRole("log").getByText(/Choose a shortcut|点下方卡片/).waitFor();
    const steer = drawer.getByRole("button", { name: /Draft steer prompt|提炼纠偏指令/ });
    answerGate = Promise.withResolvers();
    await steer.click();
    await drawer.getByRole("status").getByText(/Answering|回答中/).waitFor();
    assert.equal(await steer.isDisabled(), true);
    assert.equal(await selector.isDisabled(), true);
    assert.equal(await sideModelSelector.isDisabled(), true);
    answerGate.resolve();
    await drawer.getByRole("log").getByText(reply).waitFor();
    await drawer.locator(".pp-md strong").getByText("Confirmed").waitFor();
    await drawer.locator(".pp-md pre > code").getByText("fixture").waitFor();
    await drawer.locator(".pp-md").getByText("<example-widget>", { exact: true }).waitFor();
    assert.equal(await drawer.locator("example-widget").count(), 0);
    assert.match(observedPrompt, /draft a concise 2-4 line steering instruction|提炼 2-4 行可直接粘贴/);
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    const copy = drawer.getByRole("button", { name: /^(Copy|复制)$/ });
    await copy.click();
    await drawer.getByRole("button", { name: /✓ Copied|✓ 已复制/ }).waitFor();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /independent reply/);
    await copy.waitFor();
    await drawer.getByRole("button", { name: "Insert into main chat" }).click();
    await drawer.getByRole("button", { name: /✓ Copied|✓ 已复制/ }).waitFor();
    await copy.waitFor();
    await page.evaluate(() => {
      Object.defineProperty(navigator.clipboard, "writeText", { value: () => Promise.reject(new Error("closed")) });
    });
    await copy.click();
    await drawer.getByRole("alert").getByText(/Clipboard unavailable|剪贴板不可用/).waitFor();
    const input = drawer.getByRole("textbox", { name: /Ask about the main session|询问主会话现状/ });
    await input.fill("Retain my draft");
    const switched = page.waitForResponse(response => methodOf(response.request()) === "powerpack/sidechatClose");
    const explicit = JSON.stringify([fixtureProvider, sideModel]);
    await sideModelSelector.selectOption(explicit);
    await switched;
    assert.equal(await input.inputValue(), "Retain my draft");
    await drawer.getByText(/Switched to Alternate fixture/).waitFor();
    assert.equal(await drawer.getByRole("log").getByText(reply).count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("powerpack.sidechat.model")), explicit);
    await input.press("Enter");
    await drawer.getByRole("log").getByText(reply).waitFor();
    await drawer.getByText(/Switched to Alternate fixture/).waitFor({ state: "hidden" });
    assert.equal(observedModel, sideModel);
    await selector.selectOption(otherId);
    assert.equal(await drawer.getByRole("log").getByText(reply).count(), 0);
    await drawer.getByRole("log").getByText(/Choose a shortcut|点下方卡片/).waitFor();
    const beforeAsk = sideRequests.filter(method => method === "powerpack/sidechatAsk").length;
    await input.fill("Enter key verification");
    const composed = await input.evaluate(node => node.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter", isComposing: true, bubbles: true, cancelable: true,
    })));
    assert.equal(composed, true);
    await input.press("End");
    await input.press("Shift+Enter");
    await input.pressSequentially("second line");
    assert.equal(await input.inputValue(), "Enter key verification\nsecond line");
    assert.equal(sideRequests.filter(method => method === "powerpack/sidechatAsk").length, beforeAsk);
    const asking = page.waitForRequest(request => methodOf(request) === "powerpack/sidechatAsk");
    await input.press("Enter");
    const envelope = (await asking).postDataJSON();
    assert.ok(JSON.stringify(envelope).includes(JSON.stringify("Enter key verification\nsecond line")));
    await drawer.getByRole("log").getByText(reply).waitFor();
    assert.match(observedPrompt, /Enter key verification(?:\n|\\n)second line/);
    const closing = page.waitForResponse(response => methodOf(response.request()) === "powerpack/sidechatClose");
    await drawer.getByRole("button", { name: /^(Close|关闭)$/ }).press("Escape");
    await drawer.waitFor({ state: "hidden" });
    assert.ok((await closing).ok());
    assert.ok(sideRequests.filter(method => method === "powerpack/sidechatClose").length >= 2);
    assert.equal(main.agent.session.ownEvents().length, initialEvents);
    await launcher.click();
    await drawer.getByRole("button", { name: /^(Close|关闭)$/ }).click();
    await drawer.waitFor({ state: "hidden" });
  }

  await openAdvanced(panel);
  const toggle = panel.getByRole("checkbox", { name: /Pin legacy explore to read-only|为旧版探索子代理启用只读限制/ });
  const ring = panel.getByRole("spinbutton", { name: /Retained audit events|保留的审计事件数/ });
  assert.equal(await toggle.isChecked(), true);
  assert.equal(await ring.inputValue(), "29");
  await toggle.click();
  await panel.getByText(/Legacy explore pin disabled|旧版探索只读限制已关闭/).waitFor();

  const advancedSettings = panel.locator("summary").filter({ hasText: /Advanced settings|高级设置/ });
  const warnRatio = panel.getByRole("spinbutton", { name: /Warning ratio|预警比例/ });
  await advancedSettings.click();
  assert.equal(await warnRatio.isVisible(), false);
  await advancedSettings.click();
  await warnRatio.fill("0.95");
  await warnRatio.press("Enter");
  await panel.getByRole("alert").getByText(/warning ratio must|预警比例必须/).waitFor();
  assert.equal(await warnRatio.inputValue(), "0.75");
  await ring.fill("25");
  await ring.press("Enter");
  await panel.locator('input[type="number"][value="25"]:enabled').waitFor();
  await panel.getByRole("status").getByText(/✓ Saved|✓ 已保存/).waitFor();
  const profilePatch = join(profileDir, "cordis.patch.yml");
  assert.match(await readFile(profilePatch, "utf-8"), /auditRingSize: 25/);

  await page.reload();
  await clickThroughOnboarding(plugins);
  await card.getByText(/(Install or activate billion-context|请安装或启用 billion-context).*7/).waitFor();
  await clickThroughOnboarding(openPowerpack);
  await panel.getByText(/Legacy explore pin disabled|旧版探索只读限制已关闭/).waitFor();
  await openAdvanced(panel);
  assert.equal(await toggle.isChecked(), false);
  assert.equal(await ring.inputValue(), "25");

  // The native settings flow can verify the gate without starting a model session.
  await openSettings();
  await settings.getByRole("button", { name: "DSH Powerpack", exact: true }).click();
  await openAdvanced(settings);
  assert.equal(await settings.getByRole("spinbutton", { name: ringName }).inputValue(), "25");
  await settings.getByRole("button", { name: /^(General|通用)$/ }).click();
  const permission = settings.getByRole("button", { name: /^(Workspace Write|工作区内修改)$/ });
  await permission.click();
  const beforeConfirmation = await readFile(profilePatch, "utf-8");
  await page.getByRole("menu").getByText(/^(Full access|完全权限)$/i).click();
  const confirm = page.getByRole("dialog", { name: /Enable Full access|确认启用完全权限/ });
  const enable = confirm.getByRole("button", { name: /Enable Full access|启用完全权限/ });
  await enable.waitFor();
  assert.equal(await enable.isDisabled(), true);
  assert.equal(await confirm.getByRole("checkbox").isChecked(), false);
  await confirm.getByRole("button", { name: /^(Cancel|取消)$/ }).click();
  await confirm.waitFor({ state: "hidden" });
  await permission.waitFor();
  assert.equal(await readFile(profilePatch, "utf-8"), beforeConfirmation);
  assert.deepEqual(browserErrors, []);
  console.log("Powerpack Web UI passed: session modes, draft insertion, context and swarm HUD, Dot memory, SideChat controls, settings, audits and native risk confirmation.");
} catch (error) {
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
