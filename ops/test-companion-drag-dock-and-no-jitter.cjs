'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright-core');

const root = path.resolve(__dirname, '..');
const companion = '#zhidi-floating-companion';
const tools = '#workspace-tools-toggle';
const notice = '#workspace-support-notice';
const panel = '.task-support-panel:visible,.learning-support-surface:visible';
const frameSelector = '[data-original-core-task] iframe[data-core-scene=true]';
const rendered = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

async function withReviewService(test) {
  const probe = net.createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const directory = fs.mkdtempSync(path.join(root, 'data/rehearsal/qa-companion-'));
  const base = `http://127.0.0.1:${port}/`;
  const env = {
    ...process.env, HOST:'127.0.0.1', BASE_PATH:'', NODE_ENV:'development', LOCAL_REVIEW_MODE:'true',
    DB_PATH:path.join(directory, 'isolated.db'), ADMIN_TOKEN:randomUUID(), TEAM_TEST_CHANNEL:'', TEAM_TEST_PUBLIC_ORIGIN:'',
    MAIN_LEARNING_PROTOCOL_FILE:'', LLM_PROVIDER:'mock', GRADING_LLM_PROVIDER:'mock', ASSESSMENT_LLM_ENABLED:'false',
    PROACTIVE_POLICY_MODE:'active', PROACTIVE_EXPERIMENT_ID:'companion-ux-qa', PROACTIVE_EXPERIMENT_CHAPTER_ID:'V14-C1',
    PROACTIVE_PARTICIPATION_MODE:'implicit-pilot', PROACTIVE_ASSIGNMENT_SALT:'companion-ux-qa',
    PROACTIVE_EXPERIMENT_ARMS:'treatment_full', PROACTIVE_DISPLAY_ARMS:'treatment_full',
    PROACTIVE_ADAPTER_VERSION:'functions-limits-adapter-r37', RESEARCH_CONTROLS_ENABLED:'true', RESEARCH_CONTROLS_DEMO:'true',
    ZHIDI_LOCAL_URL:base
  };
  const server = spawn(process.execPath, ['server.js', String(port)], { cwd:root, env, stdio:['ignore','ignore','pipe'] });
  let diagnostics = '';
  server.stderr.on('data', chunk => { diagnostics += chunk; });
  try {
    for (let attempt = 0; attempt < 150; attempt++) {
      if (await fetch(base + 'api/health').then(response => response.ok).catch(() => false)) return await test(env);
      assert.equal(server.exitCode, null, diagnostics);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.fail(`Review service did not start. ${diagnostics}`);
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      const exit = once(server, 'exit');
      server.kill();
      await exit;
    }
    fs.rmSync(directory, { recursive:true, force:true });
  }
}

async function savedPlacement(page) {
  return page.evaluate(() => {
    const key = 'calculus-quest-zhidi-pet-v2';
    const owner = localStorage.getItem(key + '-owner');
    return { owner, placement:JSON.parse(localStorage.getItem(key + ':owner:' + owner)) };
  });
}

async function startDrag(page) {
  const rect = await page.locator(companion).boundingBox();
  const pointer = { x:rect.x + rect.width / 2, y:rect.y + rect.height / 2 };
  await page.mouse.move(pointer.x, pointer.y);
  await page.mouse.down();
  await page.locator(`${companion}.is-pressing`).waitFor();
  return { rect, pointer };
}

async function verifyDragAndDock(page) {
  const launcher = page.locator(companion);
  await launcher.waitFor();
  await rendered(page);
  const { rect:initial, pointer } = await startDrag(page);
  await page.mouse.move(pointer.x - 210, pointer.y - 135, { steps:12 });
  const dropped = await launcher.boundingBox();
  assert.equal(dropped.x, initial.x - 210);
  assert.equal(dropped.y, initial.y - 135);
  await page.mouse.up();
  await rendered(page);
  assert.deepEqual(await launcher.boundingBox(), dropped, 'Free drop holds both coordinates');
  const saved = await savedPlacement(page);
  assert.ok(saved.owner && saved.placement.x > 0 && saved.placement.x < 1 && saved.placement.y > 0 && saved.placement.y < 1);
  assert.equal(saved.placement.dock, undefined);

  await page.reload();
  await launcher.waitFor();
  await rendered(page);
  assert.deepEqual(await savedPlacement(page), saved);
  assert.deepEqual(await launcher.boundingBox(), dropped, 'Reload restores the saved two-dimensional position');

  const { pointer:free } = await startDrag(page);
  await page.mouse.move(1, 1, { steps:12 });
  const safe = await launcher.evaluate(node => {
    const rect = node.getBoundingClientRect();
    const canvas = document.querySelector('#learn-view .player').getBoundingClientRect();
    const rail = document.querySelector('#learn-view .lesson-rail').getBoundingClientRect();
    const header = document.querySelector('.app-header').getBoundingClientRect();
    return rect.left === Math.ceil(Math.max(0, canvas.left, rail.right) + 12)
      && rect.top === Math.ceil(Math.max(0, header.bottom) + 12);
  });
  assert.ok(safe, 'Dragging toward the header and rail stops at the workspace inset');
  await page.mouse.move(page.viewportSize().width - 2, free.y, { steps:16 });
  assert.equal(await launcher.getAttribute('data-dock-preview'), 'right');
  await page.mouse.up();
  await page.mouse.move(16, 16);
  await page.waitForFunction(selector => document.querySelector(selector).getBoundingClientRect().left === innerWidth - 34, companion);
  assert.equal(await launcher.getAttribute('data-docked-edge'), 'right');
  assert.equal((await savedPlacement(page)).placement.dock, 'right');
  const docked = await launcher.boundingBox();
  assert.equal(docked.x, page.viewportSize().width - 34);
  assert.ok(docked.x + docked.width > page.viewportSize().width + 20);

  await page.mouse.move(page.viewportSize().width - 10, docked.y + docked.height / 2);
  await page.waitForFunction(selector => document.querySelector(selector).getBoundingClientRect().right === innerWidth, companion);
  const { pointer:revealed } = await startDrag(page);
  await page.mouse.move(revealed.x - 220, revealed.y - 60, { steps:12 });
  const undocked = await launcher.boundingBox();
  await page.mouse.up();
  await rendered(page);
  assert.equal(await launcher.getAttribute('data-docked-edge'), null);
  assert.equal((await savedPlacement(page)).placement.dock, undefined);
  assert.deepEqual(await launcher.boundingBox(), undocked);

  assert.equal(await page.evaluate(() => KnowledgeAssistant.toggleCompanionDock()), true);
  assert.equal(await launcher.getAttribute('data-docked-edge'), 'right');
  assert.equal(await page.evaluate(() => KnowledgeAssistant.toggleCompanionDock()), false);
  assert.deepEqual(await launcher.boundingBox(), undocked);
}

async function noOverlap(page, openPanel) {
  await openPanel.waitFor();
  await page.locator(companion).waitFor({ state:'hidden' });
  assert.equal(await page.locator(companion).evaluate(node => node.hidden && node.getClientRects().length === 0), true);
}

async function verifyJitter(page, help) {
  const frame = page.frameLocator(frameSelector);
  const input = frame.locator('#out-a');
  const option = frame.locator('#input-grid button').filter({ hasText:/^2$/ });
  await input.scrollIntoViewIfNeeded();
  await option.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => !TaskSupport.layoutInteractionHeld);
  await rendered(page);

  await page.evaluate(selectors => {
    const nodes = selectors.map(selector => document.querySelector(selector));
    const read = () => nodes.map(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    });
    const probe = window.companionJitterProbe = { initial:read(), frames:[], mutations:[], read };
    probe.observer = new MutationObserver(records => probe.mutations.push(...records.map(record => record.attributeName || record.type)));
    probe.observer.observe(nodes[0], { attributes:true, attributeFilter:['title','aria-label'], childList:true, subtree:true });
    const sample = () => { probe.frames.push(read()); probe.animation = requestAnimationFrame(sample); };
    probe.animation = requestAnimationFrame(sample);
  }, [tools, '.workspace-canvas-tabs', '.lesson-player', frameSelector]);

  for (let i = 0; i < 8; i++) {
    await option.click();
    await input.fill(String(12 + i));
    await input.dispatchEvent('wheel', { deltaY:10 });
    await page.evaluate(() => {
      dispatchEvent(new Event('scroll'));
      KnowledgeAssistant.refreshSupportSurface();
    });
  }
  await page.waitForFunction(() => !TaskSupport.layoutInteractionHeld);
  await rendered(page);
  const probe = await page.evaluate(() => {
    const { observer, animation, initial, frames, mutations, read } = window.companionJitterProbe;
    observer.disconnect();
    cancelAnimationFrame(animation);
    return { initial, frames:[...frames, read()], mutations };
  });
  assert.equal(await page.locator(tools).innerText(), '查看知点的帮助');
  assert.equal(await page.locator(tools).getAttribute('title'), '查看知点的帮助');
  assert.equal(await page.locator(tools).getAttribute('aria-label'), '查看知点的帮助');
  assert.ok(probe.initial.every(rect => rect.width > 0 && rect.height > 0));
  assert.equal(probe.initial[0].width, 148);
  assert.ok(probe.frames.length > 8);
  for (const rectangles of probe.frames) assert.deepEqual(rectangles, probe.initial, 'Courseware activity causes 0px geometry changes');
  assert.deepEqual(probe.mutations, [], 'Steady help state does not rewrite visible or accessible labels');
  await noOverlap(page, help);
}

async function verifyNoticeHysteresis(page) {
  // Drive partial visibility independently of intentional page scrolling.
  await page.evaluate(() => {
    const targets = [...document.querySelectorAll('.task-support-panel,.learning-support-surface,.support-inquiry,.knowledge-proactive-inline-offer,.knowledge-proactive-verification')];
    for (const node of targets) node.getBoundingClientRect = () => new DOMRect();
    const target = document.createElement('div');
    target.className = 'support-inquiry';
    target.style.cssText = 'position:fixed;left:0;width:10px;height:100px;pointer-events:none';
    document.body.append(target);
    window.noticeProbe = ratio => {
      target.style.top = `${innerHeight - ratio * 100}px`;
      dispatchEvent(new Event('scroll'));
      return [document.querySelector('.player').offsetHeight, document.querySelector('.classroom-footer').offsetHeight,
        document.querySelector('#lesson-player').offsetHeight];
    };
  });
  const pill = page.locator(notice);
  const measure = async ratio => {
    const layout = await page.evaluate(ratio => window.noticeProbe(ratio), ratio);
    await rendered(page);
    return layout;
  };
  const layout = await measure(0.75);
  await pill.waitFor({ state:'hidden' });
  assert.deepEqual(await measure(0.26), layout);
  assert.equal(await pill.isVisible(), false);

  const frameInput = page.frameLocator(frameSelector).locator('#out-a');
  const bounds = await frameInput.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => TaskSupport.layoutInteractionHeld);
  assert.deepEqual(await measure(0.24), layout);
  assert.equal(await pill.isVisible(), false, 'An iframe pointer hold freezes hidden-to-visible changes');
  await page.mouse.up();
  await pill.waitFor({ state:'visible' });
  assert.equal(await pill.evaluate(node => getComputedStyle(node).position), 'fixed');
  assert.equal(await pill.innerText(), '查看知点的帮助');
  assert.deepEqual(await measure(0.59), layout);
  assert.equal(await pill.isVisible(), true);

  const header = await page.locator('.app-header').boundingBox();
  await page.mouse.move(header.x + header.width / 2, header.y + header.height / 2);
  await page.mouse.down();
  assert.deepEqual(await measure(0.61), layout);
  assert.equal(await pill.isVisible(), true, 'A window pointer hold freezes visible-to-hidden changes');
  await page.mouse.up();
  await pill.waitFor({ state:'hidden' });
  assert.deepEqual(await measure(0.75), layout);
}

async function main() {
  await withReviewService(async env => {
    process.env.ZHIDI_LOCAL_URL = env.ZHIDI_LOCAL_URL;
    const { learner, coreIntervention } = require('./test-intervention-panel-replies.cjs');
    const browser = await chromium.launch({ channel:'chrome', headless:true });
    try {
      const page = await learner(browser, 'inline', 'ask');
      await verifyDragAndDock(page);
      const help = await coreIntervention(page, 'ask', 'inline');
      await noOverlap(page, help);
      await help.getByRole('button', { name:'请知点点拨一下', exact:true }).click();
      await page.waitForFunction(() => document.querySelector('#workspace-tools-toggle span').textContent === '查看知点的帮助');
      await verifyJitter(page, help);
      await verifyNoticeHysteresis(page);
      await page.close();

      const sidebar = await learner(browser, 'sidebar', 'ask');
      const invitation = await coreIntervention(sidebar, 'ask', 'sidebar');
      await noOverlap(sidebar, invitation);
      const postpone = sidebar.waitForResponse(response => response.url().endsWith('/support-cycle')
        && response.request().postDataJSON()?.action === 'postpone');
      await invitation.getByRole('button', { name:'加入待复盘', exact:true }).click();
      assert.equal((await postpone).status(), 200);
      await sidebar.waitForFunction(() => KnowledgeAssistant.designSpaceSnapshot().supportCycle?.closeReason === 'inquiry_postponed');
      const cycle = await sidebar.evaluate(() => KnowledgeAssistant.designSpaceSnapshot().supportCycle);
      assert.equal(Date.parse(cycle.blockedUntil) - Date.parse(cycle.responseAt), 180000);
      const receipt = sidebar.locator('.workspace-support-action-status');
      await receipt.getByRole('button', {name:'打开待复盘',exact:true}).click();
      const list = sidebar.locator('#deferred-review-dialog');
      await list.getByText('输入、输出和函数规则', {exact:true}).waitFor();
      await sidebar.evaluate(() => syncLearningSnapshot('deferred_review_reload_test'));
      await sidebar.reload();
      await sidebar.waitForFunction(() => KnowledgeAssistant.designSpaceSnapshot().deferredReviews.length === 1);
      await sidebar.setViewportSize({width:390,height:844});
      const entry = sidebar.locator('#workspace-deferred-review');
      if (!await entry.isVisible()) await sidebar.getByRole('tab', {name:'课程路径',exact:true}).click();
      await entry.click();
      await list.getByRole('button', {name:'回到课件',exact:true}).click();
      await list.waitFor({state:'hidden'});
      await sidebar.waitForFunction(() => getUnit()?.id === 'GH-01-K01' && KnowledgeAssistant.designSpaceSnapshot().sceneType === 'game');
      if (!await entry.isVisible()) await sidebar.getByRole('tab', {name:'课程路径',exact:true}).click();
      await entry.click();
      await list.getByRole('button', {name:'标为已复盘',exact:true}).click();
      await list.getByText('待复盘清单已清空。', {exact:true}).waitFor();
      await sidebar.reload();
      await sidebar.waitForFunction(() => KnowledgeAssistant.designSpaceSnapshot().loaded);
      assert.equal(await sidebar.evaluate(() => KnowledgeAssistant.designSpaceSnapshot().deferredReviews.length), 0);
    } finally {
      await browser.close();
    }
  });
  console.log('PASS companion 2D persistence, right-edge docking, panel exclusion, 0px courseware jitter, locator hysteresis and 180s snooze');
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { withReviewService };
