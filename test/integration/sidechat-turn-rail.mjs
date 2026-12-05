// Real DSH Web/Chromium regression. All conversations and model replies are synthetic.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [dshPrefix, playwrightPrefix, executablePath] = process.argv.slice(2)
assert.ok(dshPrefix && playwrightPrefix, 'Pass DSH npm prefix, Playwright npm prefix, and Chromium path')
const requireHost = createRequire(join(resolve(dshPrefix), 'package.json'))
const host = async name => import(pathToFileURL(requireHost.resolve(name)).href)
const { chromium } = createRequire(join(resolve(playwrightPrefix), 'package.json'))('playwright-core')
const repo = process.env.POWERPACK_BROWSER_BUNDLE ?? fileURLToPath(new URL('../../', import.meta.url))
const home = await mkdtemp(join(tmpdir(), 'pp-rail-browser-'))
const profile = 'powerpack-rail-fixture', bundle = '@local/dsh-powerpack'
process.env.DSH_HOME = join(home, 'dsh')
process.env.DSH_TELEMETRY_DISABLED = '1'
let root, browser
try {
  const { initializeProfileFromDefault, runProfile } = await host('@deepseek-ai/dsh/profile-boot')
  const { loadLayeredEnv } = await host('@deepseek-ai/dsh-app-boot')
  const { LlmAdapter, createUserMessage } = await host('@deepseek-ai/dsh-llm')
  initializeProfileFromDefault(profile, 'web')
  const profileDir = join(process.env.DSH_HOME, 'profiles', profile)
  const manifestPath = join(profileDir, 'package.json')
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  const packDir = join(home, 'bundle')
  const spec = JSON.parse(await readFile(join(repo, 'package.json'), 'utf8'))
  await mkdir(packDir)
  for (const path of ['package.json', ...spec.files]) await cp(join(repo, path), join(packDir, path), { recursive: true })
  const link = join(profileDir, 'node_modules', bundle)
  await mkdir(dirname(link), { recursive: true })
  await symlink(packDir, link, 'junction')
  manifest.dsh.profile.bundles.push(bundle)
  manifest.dependencies[bundle] = 'link:' + packDir
  await writeFile(manifestPath, JSON.stringify(manifest))
  const overlay = join(home, 'test.yml')
  await writeFile(overlay, '- id: web-runtime\n  config:\n    openBrowser: false\n    printUrl: false\n- id: session-title-llm\n  disabled: true\n')
  ;({ ctx: root } = await runProfile({ environment: loadLayeredEnv(profile), profile, patchFiles: [overlay], args: ['--host', '127.0.0.1', '--port', '0', '--no-open'] }))
  const provider = 'pp-rail-local', model = 'offline'
  class Fixture extends LlmAdapter {
    async listModels() { return [{ provider, id: model, name: 'Offline fixture' }] }
    async *stream() {
      const text = 'Offline fixture reply'
      yield { type: 'block-start', index: 0, blockType: 'text' }
      yield { type: 'text-delta', index: 0, text }
      yield { type: 'block-end', index: 0, block: { type: 'text', text } }
      yield { type: 'finish', reason: { kind: 'stop' } }
    }
  }
  root.llm.registerAdapter([provider], new Fixture())
  await root.agentDefaultModel.saveSelection({ provider, model })
  if (!root.connection.createPeer) await root.get('settings').mutate('powerpack', [{op:'set', path:['features','allowLegacyLocalSideChat'], value:true}])
  const cwd = join(home, 'project')
  await mkdir(cwd)
  const ws = await root.workspaceRegistry.create(cwd)
  const sessionId = randomUUID()
  const controller = root.get('sessionController')
  await controller.create({ sessionId, workspaceId: ws.id, agentPreset: 'pp-build' })
  await controller.rename({ sessionId, title: 'Turn navigator fixture' })
  const agent = root.agents.get(sessionId)
  const addTurn = async i => {
    await agent.followup(createUserMessage({ source: { kind:'user',rpcId:randomUUID() },
      content:[{type:'text',text:'Fixture turn ' + i}] }))
    await agent.whenIdle()
  }
  await addTurn(0)

  const base = 'http://127.0.0.1:' + root.webServer.port
  const entries = []
  if (!root.connection.authenticatedUrl) root.emit(root.webServer,'webserver/entry-url',base,entries)
  const url = root.connection.authenticatedUrl?.(base) ?? entries.find(x=>x.open)?.url
  assert.ok(url)
  browser = await chromium.launch({executablePath})
  const page = await browser.newPage({locale:'en-US',viewport:{width:1700,height:880}})
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(12000)
  await page.goto(url)
  const row = page.locator(`[data-row-key="session:${sessionId}"]`)
  const project = page.getByRole('treeitem',{name:'project',exact:true})
  const onboarding = page.getByRole('dialog').getByRole('button',{name:/^(Continue|Configure later|Close)$/}).first()
  for (let n = 0; ; n++) {
    try {
      if (await project.getAttribute('aria-expanded', { timeout: 3500 }) === 'false') await project.click({timeout:3500})
      await row.click({timeout:3500})
      break
    } catch (e) {
      if (n >= 2 || !await onboarding.isVisible()) throw e
      await onboarding.click()
    }
  }
  const locator = page.locator(`[data-conversation-content][data-conversation-session="${sessionId}"]`)
  const open = page.getByRole('button',{name:'SideChat',exact:true})
  const rail = locator.getByRole('navigation',{name:'Turn navigation',exact:true})
  const edge = locator.locator('button.pp-side-trigger.pp-edge:visible')
  await edge.waitFor()
  assert.equal(await open.count(),1)
  // New turns can mount the rail without a resize or session switch.
  await addTurn(1)
  await rail.waitFor()
  await page.waitForFunction(() => parseFloat(document.querySelector('.pp-side-trigger.pp-edge')?.style.right) > 10)
  for (let i=2; i<=36; i++) await addTurn(i)
  const mark = rail.locator('button[data-index]').last()
  await mark.waitFor()
  await edge.waitFor()
  assert.equal(await open.count(),1)
  const railBox = await rail.boundingBox(), box = await edge.boundingBox(), chatBox = await locator.boundingBox()
  assert.ok(railBox && box && chatBox)
  assert.ok(box.x + box.width + 7 <= railBox.x, 'Opener has insufficient gap from the native rail')
  assert.ok(Math.abs(box.y + box.height / 2 - chatBox.y - chatBox.height / 2) <= 2, 'Opener is not vertically centered')
  await mark.click()
  const drawer = page.getByRole('dialog',{name:'SideChat',exact:true})
  await open.click()
  await drawer.waitFor()
  await drawer.getByRole('button',{name:'Close',exact:true}).click()
  await drawer.waitFor({state:'hidden'})
  await open.waitFor()
  await page.setViewportSize({width:1080,height:880})
  await rail.waitFor({state:'hidden'})
  await edge.waitFor()
  await page.waitForFunction(() => document.querySelector('.pp-side-trigger.pp-edge')?.style.right === '')
  assert.equal(await open.count(),1)
  await page.setViewportSize({width:1700,height:880})
  await rail.waitFor()
  await page.waitForFunction(() => parseFloat(document.querySelector('.pp-side-trigger.pp-edge')?.style.right) > 10)
  assert.equal(await open.count(),1)
  if (process.env.POWERPACK_TEST_MOTION === '1') {
    const rawDrawer = locator.locator('.pp-side-motion')
    await page.evaluate(() => {
      globalThis.ppMotionEvents = []
      document.addEventListener('transitionrun', event => {
        if (event.target.matches('.pp-side-motion')) globalThis.ppMotionEvents.push(event.propertyName)
      })
    })
    await open.click()
    await drawer.waitFor()
    await page.waitForFunction(() => globalThis.ppMotionEvents.includes('translate'))
    assert.equal(await rawDrawer.evaluate(el => getComputedStyle(el).transitionDuration.split(',')[0]), '0.18s')
    await rawDrawer.evaluate(async el => { await Promise.all(el.getAnimations().map(a => a.finished.catch(() => {}))) })
    await page.evaluate(() => { globalThis.ppMotionEvents.length = 0 })
    await drawer.getByRole('button',{name:'Close',exact:true}).press('Escape')
    assert.equal(await rawDrawer.evaluate(el => el.inert), true)
    await page.waitForFunction(() => globalThis.ppMotionEvents.includes('translate'))
    assert.equal(await rawDrawer.evaluate(el => getComputedStyle(el).transitionDuration.split(',')[0]), '0.14s')
    await open.click()
    await drawer.waitFor()
    assert.equal(await rawDrawer.evaluate(el => el.inert), false)
    await drawer.getByRole('button',{name:'Close',exact:true}).press('Escape')
    await drawer.waitFor({state:'hidden'})
    await page.waitForFunction(() => document.activeElement?.classList.contains('pp-side-trigger'))
    await page.emulateMedia({reducedMotion:'reduce'})
    await open.click()
    await drawer.waitFor()
    assert.equal(await rawDrawer.evaluate(el => el.getAnimations().length), 0)
    assert.equal(await rawDrawer.evaluate(el => getComputedStyle(el).transitionDuration), '0s')
    await drawer.getByRole('button',{name:'Close',exact:true}).click()
    await drawer.waitFor({state:'hidden'})
    console.log('PASS: 180ms open and 140ms close transitions, rapid reopen, Escape focus return, reduced motion without animation')
  }
  assert.deepEqual(errors,[])
  console.log('PASS: real long conversation, native turn mark clickable, unique SideChat opener stays centered and shifts left only while the rail is visible')
} finally {
  await browser?.close()
  await root?.fiber.dispose()
  await rm(home,{recursive:true,force:true})
}
