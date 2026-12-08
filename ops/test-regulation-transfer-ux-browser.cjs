'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { withStudyServer, button, openRehearsal } = require('./r47-browser-fixture.cjs');
const { version } = require('../lib/assessments/regulation-transfer-r48');

async function journey(browser, { base, api }, viewport) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  const failedRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', event => { if (event.type() === 'error') errors.push(event.text()); });
  page.on('response', async response => {
    if (response.status() < 400) return;
    const payload = await response.json().catch(() => ({}));
    const route = new URL(response.url()).pathname;
    const action = route.endsWith('/api/study/regulation') ? response.request().postDataJSON()?.action : undefined;
    failedRequests.push([response.status(), route, action, payload.message]);
  });
  try {
    const actor = await openRehearsal(page, base);
    const runId = actor.participant.participantId;
    assert.equal(actor.participant.study.regulationVersion, version);
    const identity = { arm: 'B', token: actor.token };
    const state = () => api('study/regulation', identity);
    await page.getByLabel('体验环节').selectOption('regulation');
    await button(page, '进入环节').click();
    const dialog = page.locator('#regulation-transfer-dialog[open]');
    const missionBar = dialog.locator('.reg-mission-bar');
    const choice = (field, value) => dialog.locator(`input[name="reg-${field}"][value="${value}"]`);
    const choose = (field, value) => choice(field, value).check();
    const overflow = async () => {
      const overflowing = await dialog.evaluate(node => [document.documentElement, node, node.querySelector('.reg-body'),
        ...node.querySelectorAll('.reg-live-table, .reg-case-card, .reg-setting, .reg-preview-card, .reg-mission-bar')]
        .filter(el => el.scrollWidth > el.clientWidth)
        .map(el => el.className || el.tagName));
      assert.deepEqual(overflowing, [], `horizontal overflow at ${viewport.width}px`);
    };
    const go = async (control, action) => {
      const [response] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/api/study/regulation') && response.request().method() === 'POST'
          && response.request().postDataJSON().action === action), control.click()
      ]);
      assert.equal(response.status(), 200, response.status() === 200 ? undefined : await response.text());
      await page.waitForFunction(() => !document.querySelector('#regulation-transfer-dialog')?.hasAttribute('aria-busy'));
      await overflow();
    };
    const next = label => go(button(dialog, label), 'next');
    const inspect = key => go(dialog.locator(`[data-inspection=${key}]`), 'inspect');
    const step = async (number, stage) => {
      assert.equal(await dialog.locator('.reg-stepper li').count(), 4);
      assert.match(await dialog.locator('.reg-stepper [aria-current=step]').innerText(), new RegExp(`^${number}\\.`));
      assert.match(await dialog.locator('.reg-body > .reg-stage-label').innerText(), stage);
    };
    const mission = async index => {
      assert.equal(await missionBar.locator('.is-done').count(), index);
      assert.equal(await missionBar.locator('.is-pending').count(), 3 - index);
      assert.match(await missionBar.locator('[aria-current=step]').innerText(), new RegExp(`^${index + 1}\\.`));
      assert.equal(await missionBar.locator('.is-done .reg-mission-number').allTextContents().then(values => values.every(value => value === '✓')), true);
    };
    await dialog.getByRole('heading', { name: 'AI 学习搭档实战：核查结论与调优设置' }).waitFor();
    assert.deepEqual(await missionBar.locator('li > span:last-child').allTextContents(), ['核查趋势草稿', '核查公式草稿', '帮小林调设置', '帮小周调设置']);
    assert.equal(await missionBar.locator('.is-pending').count(), 4);
    assert.deepEqual(await dialog.locator('.reg-preview-card h3').allTextContents(), ['核查 AI 草稿并点开数据验证', '直接在卡片上帮同学调好“知点”设置']);
    await overflow();
    if (viewport.width === 1440) {
      // Read the persisted orientation while the learner's begin request is in flight.
      const endpoint = '**/api/study/regulation';
      let releaseBegin;
      const waitToBegin = new Promise(resolve => { releaseBegin = resolve; });
      const intercept = route => route.request().postDataJSON()?.action === 'begin'
        ? waitToBegin.then(() => route.continue()) : route.continue();
      await page.route(endpoint, intercept);
      const beginning = go(button(dialog, '开始任务 1 →'), 'begin');
      try {
        await page.waitForRequest(request => request.url().endsWith('/api/study/regulation') && request.method() === 'POST'
          && request.postDataJSON().action === 'begin');
        assert.equal((await state()).phase, 'orientation');
        assert.equal(await dialog.locator('.reg-preview-card').count(), 2);
        await overflow();
      } finally {
        releaseBegin();
        await beginning;
        await page.unroute(endpoint, intercept);
      }
    } else await go(button(dialog, '开始任务 1 →'), 'begin');

    const chart = dialog.locator('svg.reg-svg-chart[role=img]');
    const closure = dialog.locator('.reg-closure');
    const continued = '继续做一道新题';
    const save = '保存，继续下一步';
    const advance = '保存，进入下一任务';
    await mission(0);
    await step(1, /核查 AI 草稿/);
    assert.match(await dialog.locator('.reg-ai-draft').innerText(), /AI 小助手草稿.*9\.0/s);
    assert.equal(await chart.getAttribute('viewBox'), '0 0 640 240');
    assert.equal(await chart.locator('[data-mask]').count(), 2);
    assert.equal(await chart.locator('path[data-curve]').count(), 0);
    assert.match(await chart.textContent(), /t=7 整点读数 9\.0/);
    assert.equal((await state()).task.chartData, undefined);
    await choose('initialAnswer', 'B');
    await choose('initialReason', 'A');
    await next(save);
    await step(2, /点开数据核查/);
    assert.equal(await chart.locator('[data-mask]').count(), 2);
    await inspect('left');
    assert.equal(await chart.locator('[data-mask=left]').count(), 0);
    assert.equal(await chart.locator('path[data-curve=left]').count(), 1);
    assert.equal(await chart.locator('[data-mask=right]').count(), 1);
    assert.match(await chart.textContent(), /左侧趋近 5\.0/);
    assert.equal(await closure.count(), 0);
    assert.deepEqual(Object.keys((await state()).task.chartData), ['left']);
    await inspect('right');
    assert.equal(await chart.locator('path[data-curve=right]').count(), 1);
    assert.equal(await chart.locator('[data-mask]').count(), 0);
    assert.match(await chart.textContent(), /右侧趋近 5\.0/);
    assert.match(await closure.textContent(), /两侧.*5\.0.*9\.0/);
    assert.equal(await closure.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(234, 247, 239)');
    await next(continued);
    await step(3, /半边数据先到/);
    assert.equal(await chart.getAttribute('data-visual'), 'sensor_t3');
    assert.match(await chart.textContent(), /左侧趋近 12\.0.*右侧数据尚未传回/s);
    assert.equal(await chart.locator('path[data-curve=right]').count(), 0);
    assert.equal((await state()).task.chartData, undefined);
    await choose('checkAnswer', 'C');
    await next(save);
    await step(4, /新数据到齐/);
    assert.match(await chart.textContent(), /左侧趋近 12\.0.*刚传回：右侧趋近 15\.0/s);
    assert.equal(await chart.locator('path[data-curve=right].is-warm').count(), 1);
    await dialog.locator('textarea').waitFor();
    const draftSaved = page.waitForResponse(response => response.url().endsWith('/api/study/regulation') && response.request().method() === 'POST'
      && response.request().postDataJSON().action === 'draft' && response.request().postDataJSON().answers.reflectionDecision === 'A');
    await choose('reflectionDecision', 'A');
    assert.equal((await draftSaved).status(), 200);
    assert.equal((await state()).draft.reflectionDecision, 'A');
    await choose('reflectionDecision', 'B');
    assert.equal(await choice('reflectionDecision', 'A').isChecked(), false);
    await dialog.locator('textarea').fill('左侧趋近 12.0，右侧趋近 15.0，两侧趋近的数不同。');
    await next(advance);

    await mission(1);
    await step(1, /核查 AI 草稿/);
    assert.match(await dialog.locator('.reg-ai-draft').innerText(), /实验规律肯定是公式甲/);
    const table = dialog.locator('.reg-live-table');
    const measurement = input => table.locator(`[data-input="${input}"] [data-measurement]`);
    assert.equal(await table.locator('tbody tr').count(), 4);
    assert.equal(await measurement(3).textContent(), '待补测');
    assert.equal(await measurement(4).textContent(), '待补测');
    await choose('initialAnswer', 'B');
    await choose('initialReason', 'D');
    await next(save);
    await step(2, /动手补测数据/);
    await inspect('three');
    assert.equal(await measurement(3).textContent(), '【新测出】6');
    assert.equal(await measurement(4).textContent(), '待补测');
    assert.equal(await closure.count(), 0);
    await inspect('four');
    assert.equal(await measurement(4).textContent(), '【新测出】10');
    assert.match(await closure.textContent(), /实测输出为 10.*公式乙/);
    await next(continued);
    await step(3, /首条数据先到/);
    assert.deepEqual(await table.locator('thead th').allTextContents(), ['输入 x', '实测输出', '丙预测', '丁预测']);
    assert.equal(await table.locator('tbody tr').count(), 2);
    assert.equal(await measurement(6).textContent(), '⏳ 测量中…');
    await choose('checkAnswer', 'D');
    await next(save);
    await step(4, /新数据到齐/);
    assert.equal(await measurement(6).textContent(), '【新测出】13');
    assert.deepEqual(await table.locator('[data-input="6"].is-new td').allTextContents(), ['【新测出】13', '11', '13']);
    await choose('reflectionDecision', 'B');
    await choose('reflectionDecision', 'A');
    assert.equal(await choice('reflectionDecision', 'B').isChecked(), false);
    await dialog.locator('textarea').fill('x = 6 实测为 13，符合丁的 13，与丙的 11 不符。');
    await next(advance);

    for (const [index, taskId, evidence, verification, settings, reason] of [
      [2, 'pause_case', 'independent_and_crowded', 'independent_and_visible', { D4: 'sidebar', D1: 'selective' }, '小林能独立读图，帮助移到右侧可以保住图面，先自查一次可以留出思考时间。'],
      [3, 'impasse_case', 'repeated_after_hint', 'independent_and_unstuck', { D3: 'guided', D6: 'adaptive' }, '小周看完简短线索仍然混淆，分小步讲并保留追问入口可以接着解决卡点。']
    ]) {
      assert.equal((await state()).taskId, taskId);
      await mission(index);
      assert.deepEqual(await dialog.locator('.reg-case-card dt').allTextContents(), ['学习表现', '刚遇到的困扰', '同学原话']);
      assert.deepEqual(await dialog.locator('.reg-scenario-step h3').allTextContents(), ['第 1 步 · 找准问题原因', '第 2 步 · 直接帮他调整“知点”设置', '第 3 步 · 选好检验方式，并写一句话理由']);
      const selects = dialog.locator('.reg-setting select:visible:enabled');
      const count = dialog.locator('.reg-setting-caption');
      const select = dimension => dialog.locator(`.reg-setting select[data-dimension=${dimension}]`);
      assert.equal(await selects.count(), 6);
      assert.equal(await dialog.locator('.reg-setting-preview').allTextContents().then(values => values.filter(Boolean).length), 6);
      assert.equal(await dialog.locator('textarea').count(), 1);
      await choose('evidenceChoice', evidence);
      const edit = async () => {
        for (const [dimension, value] of Object.entries(settings)) await select(dimension).selectOption(value);
        assert.equal(await count.textContent(), '已修改 2 / 2 项');
        assert.equal(await dialog.locator('.reg-setting.is-changed .reg-setting-badge:visible').count(), 2);
      };
      await edit();
      await select('D2').selectOption({ index: 1 });
      assert.equal(await select('D2').inputValue(), '');
      assert.match(await dialog.locator('.reg-status').innerText(), /最多修改两项/);
      await page.waitForFunction(() => document.querySelector('#regulation-transfer-dialog .reg-status')?.textContent === '草稿已保存');
      assert.equal((await state()).draft.choice, 'change');
      assert.deepEqual((await state()).draft.configPlan, settings);
      for (const [value, label] of [['keep', '不修改，保持他当前的全部设置'], ['more_info', '暂不修改，先了解更多情况']]) {
        const alternative = button(dialog, label);
        await alternative.click();
        assert.equal(await alternative.getAttribute('aria-pressed'), 'true');
        assert.equal(await count.textContent(), '已修改 0 / 2 项');
        assert.deepEqual(await selects.evaluateAll(nodes => nodes.map(node => node.value)), Array(6).fill(''));
        await edit();
        assert.equal(await alternative.getAttribute('aria-pressed'), 'false');
      }
      await choose('verificationChoice', verification);
      await dialog.locator('textarea').fill(reason);
      await next(advance);
    }
    assert.equal(await missionBar.locator('.is-done').count(), 4);
    await go(button(dialog, '提交本次任务'), 'finish');
    assert.equal((await state()).status, 'submitted');
    const packet = await api(`admin/three-arm/regulation-rating?runId=${encodeURIComponent(runId)}`);
    assert.equal(packet.instrumentVersion, version);
    assert.ok(packet.blindId);
    assert.equal(Object.hasOwn(packet, 'arm'), false);
    assert.equal(packet.rubric.length, 4);
    for (const [taskId, finalChoice] of [['sensor', 'B'], ['rule_evidence', 'A']]) {
      assert.deepEqual(packet.automaticEvidence.behavior[taskId].scores, [2, 2]);
      assert.deepEqual(packet.events.filter(event => event.taskId === taskId && event.type === 'update_executed').map(event => event.choice), [finalChoice]);
    }
    assert.equal(packet.automaticEvidence.scenarioAutoScore, 12);
    assert.deepEqual(packet.automaticEvidence.scenarioBreakdown, { pause_case: [2, 2, 2], impasse_case: [2, 2, 2] });
    const scores = { sensor: [0, 0, 2], rule_evidence: [0, 0, 2], pause_case: [2, 2, 2], impasse_case: [2, 2, 2] };
    for (const rater of ['independent_one', 'independent_two']) {
      await api('admin/three-arm/regulation-rating', { body: { runId, rater, scores } });
    }
    const final = await api('admin/three-arm/regulation-finalize', { body: { runId, reviewer: 'adjudicator', confirmed: true, scores } });
    assert.equal(final.behaviorScore, 12);
    assert.equal(final.scenarioScore, 12);
    assert.equal(final.status, 'human_frozen');
    assert.deepEqual(errors, [], JSON.stringify(failedRequests));
    console.log(`PASS r48 ${viewport.width}×${viewport.height}: four missions, live charts and tables, editable decisions and settings, blind ratings, no console errors or horizontal overflow`);
  } finally { await page.close(); }
}

withStudyServer('jump', async server => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) await journey(browser, server, viewport);
  } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
