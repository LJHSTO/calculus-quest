'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { withStudyServer, button, registerTeamLearner, openRehearsal } = require('./r47-browser-fixture.cjs');
const { nativeLesson, survey, quiz, guidance } = require('./test-three-arm-browser.js');
const registry = require('../lib/assessments/functions-limits-registry');
const { order } = require('../app/shared/study-stages');
const pre = 'V14-C1-pre', post = 'V14-C1-post';
const formative = id => id + '-formative';
const units = order.flatMap(id => [id, formative(id)]).concat(post);
async function clickUnit(page, id) {
  const rail = page.locator('#lesson-rail');
  if (!await rail.isVisible()) await page.locator('#lesson-rail-toggle').click();
  const target = rail.locator(`[data-unit="${id}"]`);
  const group = target.locator('xpath=ancestor::details[1]');
  if (await group.count() && await group.getAttribute('open') === null) await group.locator('summary').click();
  await target.click();
}
const current = page => page.evaluate(() => currentUnitId);
const studentView = page => page.locator('#learn-view.active');

async function blocked(page, target, original, message) {
  const status = studentView(page).locator('[data-learning-nav-notice][role=status][aria-live=polite]');
  await clickUnit(page, target);
  await status.waitFor({ state: 'visible' });
  const text = await status.innerText();
  assert.match(text, message, target);
  assert.doesNotMatch(text, /第四课|读表检测/);
  assert.equal(await current(page), original);
  assert.equal(await page.locator(`#lesson-list [data-unit="${target}"] em`).textContent(), '未解锁');
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    await withStudyServer('sequence', async ({ base, api }) => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 940 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      try {
        await page.goto(`${base}/team-test/`);
        await page.locator('button[name=arm][value=A]').click();
        const token = await registerTeamLearner(page);
        const { items } = await api('study/survey?stage=baseline', { token });
        await survey(page, items.length);
        await page.waitForFunction(id => currentUnitId === id && window.StudyEntry && !window.LOCAL_REVIEW, pre);
        await studentView(page).waitFor();
        assert.equal(await page.locator('#learning-action-dock').isVisible(), false);
        const player = page.locator('#lesson-player');
        const playerHeight = await player.evaluate(node => node.offsetHeight);
        for (const id of units) await blocked(page, id, pre, /^请先独立完成知识前测并提交/);
        assert.equal(await player.evaluate(node => node.offsetHeight), playerHeight, 'the notice leaves the player layout unchanged');
        const notice = page.locator('[data-learning-nav-notice]');
        await page.locator('#lesson-rail-toggle').click();
        assert.equal(await page.locator('#lesson-rail').isVisible(), false);
        assert.match(await notice.innerText(), /独立完成知识前测/);
        assert.equal(await notice.evaluate(node => getComputedStyle(node).position), 'fixed');
        await page.setViewportSize({ width: 390, height: 844 });
        await page.locator('button[data-workspace-pane="path"]').click();
        await blocked(page, order[0], pre, /^请先独立完成知识前测并提交/);
        assert.ok(await notice.evaluate(node => {
          const rect = node.getBoundingClientRect();
          return rect.width > 0 && rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight;
        }));
        await page.locator('button[data-workspace-pane="course"]').click();
        await page.setViewportSize({ width: 1440, height: 940 });
        const learner = (await api('study/state', { token })).run;
        await quiz(page, pre, registry.forVersion().questions('pre', learner.assessmentOrder[0]));
        await page.locator('[data-quiz-path-action=pilot-next]:visible').last().click();
        await guidance(page, 'A');
        await page.waitForFunction(id => currentUnitId === id, order[0]);
        await blocked(page, formative(order[0]), order[0], /第 1 课.*讲解与核心互动/);
        for (const id of [...order.slice(1), post]) await blocked(page, id, order[0], /按顺序学习.*第 1 课/);
        await page.waitForFunction(() => !document.querySelector('[data-learning-nav-notice]').textContent, null, { timeout: 5500 });
        await nativeLesson(page, order[0], 'A', { openQuiz: false });
        await page.waitForFunction(id => state.completed.includes(id), order[0]);
        for (const id of [...order.slice(1), post]) await blocked(page, id, order[0], /先提交第 1 课.*本节检测/);
        await clickUnit(page, formative(order[0]));
        assert.equal(await current(page), formative(order[0]));
        assert.equal(await page.locator('[data-learning-nav-notice]').textContent(), '');
        const route = registry.routeFor(require('../data/multi-scene-learning-route.json'));
        const point = route.chapters.find(chapter => chapter.id === 'V14-C1').modules.flatMap(module => module.knowledgePoints).find(point => point.id === order[0]);
        await quiz(page, formative(order[0]), point.formativeQuiz.questions);
        await page.locator('#learning-action-dock .primary:visible').last().click();
        await page.waitForFunction(id => currentUnitId === id, order[1]);
        await clickUnit(page, order[0]);
        assert.equal(await current(page), order[0]);
        for (const id of [...order.slice(2), post]) await blocked(page, id, order[0], /按顺序学习.*第 2 课/);
        await page.evaluate(() => syncLearningSnapshot('r47_navigation_reload'));
        await page.reload();
        await page.locator('#app-loader.hidden').waitFor({ state: 'attached' });
        assert.equal(await current(page), order[0]);
        await blocked(page, post, order[0], /按顺序学习.*第 2 课/);
        await clickUnit(page, order[1]);
        assert.equal(await current(page), order[1]);
        assert.equal(await page.locator('[data-learning-nav-notice]').textContent(), '');
        const result = await api('learning/quiz/submit', { token, status: 409,
          body: { unitId: formative(order[5]), chapterId: 'V14-C1', phase: 'formative', answers: [] } });
        assert.equal(result.code, 'study_sequence_required');
        assert.match(result.message, /第 2 课/);
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
    await withStudyServer('jump', async ({ base }) => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 940 } });
      try {
        await openRehearsal(page, base);
        await page.getByLabel('体验环节').selectOption(post);
        await button(page, '进入环节').click();
        await page.waitForFunction(id => window.LOCAL_REVIEW && currentUnitId === id, post);
        for (const id of [...units].reverse().concat(pre)) {
          await clickUnit(page, id);
          assert.equal(await current(page), id);
        }
      } finally { await page.close(); }
    });
    console.log('PASS student pretest and lesson prerequisites, visible stable notices, timeout and navigation clearing, reload, backend order and unrestricted jump mode');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
