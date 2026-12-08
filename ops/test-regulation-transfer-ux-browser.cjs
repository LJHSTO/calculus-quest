'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { withStudyServer, button, openRehearsal } = require('./r47-browser-fixture.cjs');
const { version, mathSummary } = require('../lib/assessments/regulation-transfer-r49');
const { behaviorSummary } = require('../app/shared/learner-preferences');

async function journey(browser, { base, api }, viewport) {
  const page = await browser.newPage({ viewport });
  const pageErrors = [], consoleErrors = [], failedRequests = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', event => { if (event.type() === 'error') consoleErrors.push(event.text()); });
  page.on('requestfailed', request => failedRequests.push([request.method(), request.url(), request.failure()?.errorText]));
  page.on('response', response => {
    if (response.status() < 400) return;
    const route = new URL(response.url()).pathname;
    const action = route.endsWith('/api/study/regulation') ? response.request().postDataJSON()?.action : undefined;
    failedRequests.push([response.status(), route, action]);
  });
  try {
    const actor = await openRehearsal(page, base);
    const runId = actor.participant.participantId;
    assert.equal(version, 'regulation-transfer-r49-20261208');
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
        ...node.querySelectorAll('.reg-live-table, .reg-causal-strip, .reg-setting, .reg-preview-card, .reg-mission-bar, .reg-ai-intervention, .reg-ai-followup, .reg-behavior-preview, .reg-behavior-row')]
        .filter(el => el.scrollWidth > (el === document.documentElement ? innerWidth : el.clientWidth))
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
    const independentCheck = async answer => {
      const { task } = await state();
      assert.equal(task.previousCheck, undefined);
      assert.equal(task.checkFeedback, undefined);
      assert.match(await dialog.locator('.reg-independent-banner').innerText(), /已自动安静收起，请独立判断/);
      assert.equal(await dialog.locator('.reg-ai-intervention, .reg-ai-followup').count(), 0);
      await choose('checkAnswer', answer);
      return { answer, label: task.question.options.find(option => option.value === answer).label };
    };
    const recap = async previousCheck => {
      const { task } = await state();
      assert.deepEqual(task.previousCheck, previousCheck);
      assert.equal(task.checkFeedback, undefined);
      assert.match(await dialog.locator('.reg-previous-check').innerText(), /你在第 3 步独立检验的判断/);
      assert.equal(await dialog.locator('.reg-previous-check span').innerText(), previousCheck.label);
      assert.match(await dialog.locator('.reg-ai-followup').innerText(), /什么条件/);
      assert.equal(await dialog.locator('input[name=reg-reflect-decision]').count(), task.decisions.length);
    };
    const mission = async index => {
      assert.equal(await missionBar.locator('.is-done').count(), index);
      assert.equal(await missionBar.locator('.is-pending').count(), 3 - index);
      assert.match(await missionBar.locator('[aria-current=step]').innerText(), new RegExp(`^${index + 1}\\.`));
      assert.equal(await missionBar.locator('.is-done .reg-mission-number').allTextContents().then(values => values.every(value => value === '✓')), true);
    };
    await dialog.getByRole('heading', { name: '主动式 AI 伴学实战：核验提示与调优设置' }).waitFor();
    assert.deepEqual(await missionBar.locator('li > span:last-child').allTextContents(), ['微沙盒 1：核验 AI 趋势提示', '微沙盒 2：检验 AI 公式猜想', '调优台 1：帮小林调设置', '调优台 2：帮小周调设置']);
    assert.equal(await missionBar.locator('.is-pending').count(), 4);
    assert.deepEqual(await dialog.locator('.reg-preview-card h3').allTextContents(), ['第一部分（任务 1–2 · 主动伴学微沙盒）', '第二部分（任务 3–4 · 六维伴学调优台）']);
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
    await step(1, /判断弹出的提示/);
    assert.match(await dialog.locator('.reg-ai-intervention .reg-ai-mode').innerText(), /直接弹出提示/);
    assert.match(await dialog.locator('.reg-ai-intervention .reg-companion-message').innerText(), /直接填成 9\.0/);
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
    const sensorCheck = await independentCheck('C');
    await next(save);
    await step(4, /新数据到齐/);
    await recap(sensorCheck);
    assert.match(await chart.textContent(), /左侧趋近 12\.0.*刚传回：右侧趋近 15\.0/s);
    assert.equal(await chart.locator('path[data-curve=right].is-warm').count(), 1);
    await dialog.locator('textarea').waitFor();
    const draftSaved = page.waitForResponse(response => response.url().endsWith('/api/study/regulation') && response.request().method() === 'POST'
      && response.request().postDataJSON().action === 'draft' && response.request().postDataJSON().answers.reflectionDecision === 'A');
    await choose('reflect-decision', 'A');
    assert.equal((await draftSaved).status(), 200);
    assert.equal((await state()).draft.reflectionDecision, 'A');
    await choose('reflect-decision', 'B');
    assert.equal(await choice('reflect-decision', 'A').isChecked(), false);
    await dialog.locator('textarea').fill('左侧趋近 12.0，右侧趋近 15.0，两侧趋近值不同，AI 应看齐两侧再给结论。');
    await next(advance);

    await mission(1);
    await step(1, /回应 AI 的询问/);
    assert.match(await dialog.locator('.reg-ai-intervention .reg-ai-mode').innerText(), /小步后主动询问/);
    assert.match(await dialog.locator('.reg-ai-intervention .reg-companion-message').innerText(), /确定用甲.*补测吗/);
    const table = dialog.locator('.reg-live-table');
    const measurement = input => table.locator(`[data-input="${input}"] [data-measurement]`);
    assert.equal(await table.locator('tbody tr').count(), 4);
    assert.equal(await measurement(3).textContent(), '待补测');
    assert.equal(await measurement(4).textContent(), '待补测');
    await choose('initialAnswer', 'B');
    await choose('initialReason', 'D');
    await next(save);
    await step(2, /动手补测数据/);
    assert.deepEqual((await state()).task.measured, {});
    await inspect('three');
    assert.deepEqual((await state()).task.measured, { 3: 6 });
    assert.equal(await measurement(3).textContent(), '【新测出】6');
    assert.equal(await measurement(4).textContent(), '待补测');
    assert.equal(await closure.count(), 0);
    await inspect('four');
    assert.equal(await measurement(4).textContent(), '【新测出】10');
    assert.match(await closure.textContent(), /实测输出为 10.*公式乙/);
    assert.deepEqual((await state()).task.measured, { 3: 6, 4: 10 });
    await next(continued);
    await step(3, /首条数据先到/);
    assert.deepEqual(await table.locator('thead th').allTextContents(), ['输入 x', '实测输出', '丙预测', '丁预测']);
    assert.equal(await table.locator('tbody tr').count(), 2);
    assert.equal(await measurement(6).textContent(), '⏳ 测量中…');
    const ruleCheck = await independentCheck('D');
    await next(save);
    await step(4, /新数据到齐/);
    await recap(ruleCheck);
    assert.equal(await measurement(6).textContent(), '【新测出】13');
    assert.deepEqual(await table.locator('[data-input="6"].is-new td').allTextContents(), ['【新测出】13', '11', '13']);
    await choose('reflect-decision', 'B');
    await choose('reflect-decision', 'A');
    assert.equal(await choice('reflect-decision', 'B').isChecked(), false);
    await dialog.locator('textarea').fill('x = 6 实测为 13，符合丁的 13，与丙的 11 不符，AI 应先拿到这类能区分的实测。');
    await next(advance);

    for (const [index, taskId, evidence, verification, settings, reason] of [
      [2, 'pause_case', 'independent_and_crowded', 'independent_and_visible', { D4: 'sidebar', D1: 'selective' }, '小林能独立读图，帮助移到右侧可以保住图面，先自查一次可以留出思考时间。'],
      [3, 'impasse_case', 'repeated_after_hint', 'independent_and_unstuck', { D3: 'guided', D6: 'adaptive' }, '小周看完简短线索仍然混淆，分小步讲并保留追问入口可以接着解决卡点。']
    ]) {
      const scenario = await state();
      assert.equal(scenario.taskId, taskId);
      await mission(index);
      const causal = dialog.locator('.reg-causal-strip');
      assert.deepEqual(await causal.locator('.reg-causal-card h3').allTextContents(), ['1. 当时设置', '2. 知点实际介入', '3. 后续结果与同学诉求']);
      assert.equal(await causal.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length), viewport.width < 760 ? 1 : 3);
      assert.match(await causal.innerText(), taskId === 'pause_case' ? /第一次提交.*挤小了一半.*自己把函数值/s : /连续两次.*一句线索.*独立小题/s);
      assert.deepEqual(await dialog.locator('.reg-scenario-step h3').allTextContents(), ['第 1 步 · 找准问题原因', '第 2 步 · 直接帮他调整“知点”设置', '第 3 步 · 选好检验方式，并写一句话理由']);
      const selects = dialog.locator('.reg-setting select:visible:enabled');
      const count = dialog.locator('.reg-setting-caption');
      const select = dimension => dialog.locator(`.reg-setting select[data-dimension=${dimension}]`);
      assert.equal(await selects.count(), 6);
      assert.equal(await dialog.locator('textarea').count(), 1);
      const preview = dialog.locator('.reg-scenario-grid + .reg-behavior-preview');
      const verifyPreview = async changes => {
        const effective = { ...scenario.task.currentSettings, ...changes };
        const descriptions = behaviorSummary(Object.fromEntries(Object.entries(effective).map(([key, value]) => [key, { value }])));
        const total = Object.keys(changes).length;
        assert.equal(await preview.locator('.reg-behavior-counter').innerText(), total
          ? `当前预览：已模拟 ${total} 项调整后的知点行为`
          : '当前预览：与原设置一致');
        assert.deepEqual(await preview.locator('.reg-behavior-label strong').allTextContents(),
          ['提醒灵敏度', '出现时机', '讲解深浅', '显示位置', '帮助授权', '后续方式']);
        assert.equal(await preview.locator('.is-changed').count(), total);
        assert.deepEqual(await preview.locator('.reg-behavior-tag').allTextContents(), Array(total).fill('本次调整'));
        for (const [dimension, text] of descriptions) {
          const row = preview.locator(`[data-dimension=${dimension}]`);
          if (Object.hasOwn(changes, dimension)) {
            assert.match(await row.locator('.reg-behavior-before').innerText(), /^原：/);
            const option = scenario.task.dimensions.find(({ id }) => id === dimension).options.find(([value]) => value === changes[dimension]);
            assert.equal(await row.locator('.reg-behavior-after').innerText(), `→ ${option[1]} · ${text}`);
          } else assert.equal(await row.locator('p').innerText(), text);
        }
        await overflow();
      };
      await verifyPreview({});
      await choose('evidenceChoice', evidence);
      const edit = async () => {
        const changes = {};
        for (const [dimension, value] of Object.entries(settings)) {
          await select(dimension).selectOption(value);
          changes[dimension] = value;
          await verifyPreview(changes);
        }
        assert.equal(await count.textContent(), '已修改 2 / 2 项');
      };
      await edit();
      const [dimA, dimB] = Object.keys(settings);
      await select(dimA).locator('..').locator('.reg-setting-reset').click();
      assert.equal(await select(dimA).inputValue(), '');
      await verifyPreview({ [dimB]: settings[dimB] });
      await select(dimA).selectOption(settings[dimA]);
      await verifyPreview(settings);
      await select('D2').selectOption({ index: 1 });
      assert.equal(await select('D2').inputValue(), '');
      assert.match(await dialog.locator('.reg-status').innerText(), /最多修改两项/);
      await verifyPreview(settings);
      await page.waitForFunction(() => document.querySelector('#regulation-transfer-dialog .reg-status')?.textContent === '草稿已保存');
      assert.equal((await state()).draft.choice, 'change');
      assert.deepEqual((await state()).draft.configPlan, settings);
      for (const label of ['保持原设置不变', '先了解更多情况']) {
        const alternative = button(dialog, label);
        await alternative.click();
        assert.equal(await alternative.getAttribute('aria-pressed'), 'true');
        assert.equal(await count.textContent(), '已修改 0 / 2 项');
        assert.deepEqual(await selects.evaluateAll(nodes => nodes.map(node => node.value)), Array(6).fill(''));
        await verifyPreview({});
        const adjust = button(dialog, '调整 1–2 项最关键设置');
        await adjust.click();
        assert.equal(await adjust.getAttribute('aria-pressed'), 'true');
        assert.equal(await alternative.getAttribute('aria-pressed'), 'false');
        await verifyPreview({});
        await edit();
      }
      if (viewport.width === 390 && taskId === 'impasse_case') {
        await page.evaluate(() => {
          window.__testLearnerPreferences = window.LearnerPreferences;
          delete window.LearnerPreferences;
        });
        try {
          await select('D6').selectOption('followup');
          await verifyPreview({ ...settings, D6: 'followup' });
        } finally {
          await page.evaluate(() => {
            window.LearnerPreferences = window.__testLearnerPreferences;
            delete window.__testLearnerPreferences;
          });
        }
        await select('D6').selectOption(settings.D6);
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
    const math = mathSummary(packet.responses);
    assert.equal(math.score, 4);
    assert.equal(math.maxScore, 4);
    assert.equal(math.separateFromRegulationScore, true);
    const scores = { sensor: [0, 0, 2], rule_evidence: [0, 0, 2], pause_case: [2, 2, 2], impasse_case: [2, 2, 2] };
    for (const rater of ['independent_one', 'independent_two']) {
      await api('admin/three-arm/regulation-rating', { body: { runId, rater, scores } });
    }
    const final = await api('admin/three-arm/regulation-finalize', { body: { runId, reviewer: 'adjudicator', confirmed: true, scores } });
    assert.equal(final.behaviorScore, 12);
    assert.equal(final.scenarioScore, 12);
    assert.equal(final.status, 'human_frozen');
    assert.equal(final.scoringPolicy, 'logged_behavior_evidence_and_action_human_update_independent_scenario_rubric_r49');
    assert.deepEqual(final.sourceRaters.sort(), ['independent_one', 'independent_two']);
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(consoleErrors, []);
    assert.deepEqual(failedRequests, []);
    console.log(`PASS r49 ${viewport.width}×${viewport.height}: interactive sandboxes, scaffold fading, causal replay, neutral live previews, 4/4 math, 12/12 scores, zero browser errors or overflow`);
  } finally { await page.close(); }
}

withStudyServer('jump', async server => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) await journey(browser, server, viewport);
  } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
