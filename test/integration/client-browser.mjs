// Optional real Web UI acceptance. Install DSH and Playwright outside the checkout.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const [dshPrefix, playwrightPrefix, executablePath] = process.argv.slice(2);
assert.ok(dshPrefix && playwrightPrefix,
  "Pass the standalone DSH install prefix, Playwright install prefix, and optionally a Chromium executable");
const fromDsh = createRequire(join(resolve(dshPrefix), "package.json"));
const fromPlaywright = createRequire(join(resolve(playwrightPrefix), "package.json"));
const { chromium } = fromPlaywright("playwright");
const checkout = fileURLToPath(new URL("../../", import.meta.url));
const home = await mkdtemp(join(tmpdir(), "dsh-powerpack-browser-"));
const profileName = "powerpack-browser";
process.env.DSH_HOME = join(home, "dsh");
process.env.DSH_TELEMETRY_DISABLED = "1";
let root;
let browser;
let token;
let main;
let unregister;
const mainId = randomUUID();
const reply = "Browser fixture verified the independent reply.";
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

  if (typeof root.connection.createPeer === "function") {
    const { LlmAdapter } = await import(pathToFileURL(fromDsh.resolve("@deepseek-ai/dsh-llm")).href);
    const provider = "powerpack-browser-fixture";
    class Fixture extends LlmAdapter {
      async *stream() {
        yield { type: "block-start", index: 0, blockType: "text" };
        yield { type: "text-delta", index: 0, text: reply };
        yield { type: "block-end", index: 0, block: { type: "text", text: reply } };
        yield { type: "finish", reason: { kind: "stop" } };
      }
    }
    unregister = root.llm.registerAdapter([provider], new Fixture());
    const cwd = join(home, "project");
    await mkdir(cwd);
    main = await root.agents.create({
      sessionId: mainId,
      meta: { cwd, agentPreset: "pp-build" },
      agentOptions: { provider, model: "fixture" },
      setup: ctx => root.agentPresets.mount(ctx, "pp-build").then(() => undefined),
    });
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
  const page = await browser.newPage({ locale: "en-US" });
  page.setDefaultTimeout(15000);
  const browserErrors = [];
  let idleStatusRequests = 0;
  const countStatus = request => {
    if (new URL(request.url()).pathname === "/api" && request.method() === "POST"
      && request.postDataJSON()?.method === "powerpack/status") idleStatusRequests++;
  };
  page.on("request", countStatus);
  page.on("pageerror", (error) => browserErrors.push(error.message));
  await page.goto(authenticated.href);
  // Leave the initial page mounted for more than one status refresh interval.
  await new Promise(resolve => setTimeout(resolve, 3300));
  page.off("request", countStatus);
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
  await clickThroughOnboarding(plugins);

  const card = page.locator('[data-plugin-item="powerpack"]');
  await card.getByText(/(Install or activate billion-context|请安装或启用 billion-context).*7/).waitFor();
  const openPowerpack = card.getByRole("button");
  await clickThroughOnboarding(openPowerpack);
  const panel = page.locator('[data-plugin-item-detail="powerpack"]');
  await panel.getByText(/Permission and sandbox audit|权限与沙箱审计/).waitFor();
  for (const id of ["pp-build", "pp-review", "pp-batch", "pp-delegate", "pp-brief"]) {
    assert.equal(await panel.locator('dl').getByText(id, { exact: true }).count(), 1, id);
  }

  if (main) {
    const policyAudit = panel.getByRole("heading", { name: "Powerpack policy audit" }).locator("..");
    const filter = policyAudit.getByRole("combobox", { name: "Powerpack policy audit" });
    await filter.selectOption("scope_conflict");
    await policyAudit.getByRole("listitem").filter({ hasText: "edit" }).waitFor();
    assert.equal(await policyAudit.getByRole("listitem").count(), 1);
    const initialEvents = main.agent.session.ownEvents().length;
    const launcher = panel.getByRole("button", { name: /^(SideChat|伴生聊天)$/i });
    await launcher.click();
    const drawer = page.getByRole("dialog", { name: /^(SideChat|伴生聊天)$/i });
    await drawer.waitFor();
    await drawer.getByRole("button", { name: /^(Current progress|当前进度)$/ }).click();
    await drawer.getByRole("log").getByText(reply).waitFor();
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await drawer.getByRole("button", { name: /Copy as instruction|复制为给主会话/ }).click();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /independent reply/);
    assert.equal(main.agent.session.ownEvents().length, initialEvents);
    await drawer.getByRole("button", { name: /^(Close|关闭)$/ }).click();
    await drawer.waitFor({ state: "hidden" });
  }

  const toggle = panel.getByRole("checkbox").first();
  const ring = panel.getByRole("spinbutton", { name: /Retained audit events|保留的审计事件数/ });
  assert.equal(await toggle.isChecked(), true);
  assert.equal(await ring.inputValue(), "200");
  await toggle.click();
  await panel.getByText(/Legacy explore pin disabled|旧版探索只读限制已关闭/).waitFor();

  await ring.fill("25");
  await ring.press("Enter");
  await panel.locator('input[type="number"][value="25"]:enabled').waitFor();
  const profilePatch = join(profileDir, "cordis.patch.yml");
  assert.match(await readFile(profilePatch, "utf-8"), /auditRingSize: 25/);

  await page.reload();
  await clickThroughOnboarding(plugins);
  await card.getByText(/(Install or activate billion-context|请安装或启用 billion-context).*7/).waitFor();
  await clickThroughOnboarding(openPowerpack);
  await panel.getByText(/Legacy explore pin disabled|旧版探索只读限制已关闭/).waitFor();
  assert.equal(await toggle.isChecked(), false);
  assert.equal(await ring.inputValue(), "25");

  // The native settings flow can verify the gate without starting a model session.
  const account = page.getByRole("button", { name: /^(Account menu|账号菜单)$/ });
  const settingsName = /^(Settings|设置)$/;
  if (await account.isVisible()) {
    await clickThroughOnboarding(account);
    await page.getByRole("menu").getByText(settingsName).click();
  } else {
    await clickThroughOnboarding(page.getByRole("button", { name: settingsName }));
  }
  const settings = page.getByRole("dialog", { name: /^(Settings|设置)$/ });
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
  console.log("Powerpack Web UI passed: live status, preset recommendations, persistent settings, SideChat availability, and native risk confirmation.");
} catch (error) {
  const details = error instanceof Error ? error.stack ?? error.message : String(error);
  throw new Error(token ? details.replaceAll(token, "[redacted]") : details);
} finally {
  try {
    await browser?.close();
    await main?.dispose();
    unregister?.();
    await root?.fiber.dispose();
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}
