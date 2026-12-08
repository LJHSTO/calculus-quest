'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright-core');
const { withStudyServer, button, openRehearsal } = require('./r47-browser-fixture.cjs');
const { version, mathSummary } = require('../lib/assessments/regulation-transfer-r50');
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
    assert.equal(version, 'regulation-transfer-r50-20261208');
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
        ...node.querySelectorAll('.reg-live-table, .reg-composite-chart, .reg-model-formulas, .reg-quota-pill, .reg-causal-strip, .reg-setting, .reg-preview-card, .reg-mission-bar, .reg-ai-intervention, .reg-ai-followup, .reg-behavior-preview, .reg-behavior-row')]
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
      assert.match(await dialog.locator('.reg-ai-followup').innerText(), /什么条件|什么边界/);
      assert.equal(await dialog.locator('input[name=reg-reflect-decision]').count(), task.decisions.length);
    };
    const mission = async index => {
      assert.equal(await missionBar.locator('.is-done').count(), index);
      assert.equal(await missionBar.locator('.is-pending').count(), 3 - index);
      assert.match(await missionBar.locator('[aria-current=step]').innerText(), new RegExp(`^${index + 1}\\.`));
      assert.equal(await missionBar.locator('.is-done .reg-mission-number').allTextContents().then(values => values.every(value => value === '✓')), true);
    };
    await dialog.getByRole('heading', { name: '主动式 AI 伴学实战：核验提示与调优设置' }).waitFor();
    assert.deepEqual(await missionBar.locator('li > span:last-child').allTextContents(), ['微沙盒 1：双级转换器复合连续性校验', '微沙盒 2：含测量波动的三候选分段控制律辨识', '调优台 1：帮小林调设置', '调优台 2：帮小周调设置']);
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

    const chart = dialog.locator('.reg-composite-chart');
    const quota = dialog.locator('.reg-quota-pill');
    const verifyQuota = async (opened, unopened) => {
      const before = await state();
      assert.equal(before.task.maxInspections, 2);
      assert.match(await quota.innerText(), /已用 2 \/ 2 项/);
      for (const key of opened) {
        const probe = dialog.locator(`[data-inspection=${key}]`);
        assert.equal(await probe.isEnabled(), true);
        assert.equal(await probe.locator('.reg-inspected').innerText(), '✓ 已查看');
      }
      for (const key of unopened) assert.equal(await dialog.locator(`[data-inspection=${key}]`).isDisabled(), true);
      const rejected = await api('study/regulation', { ...identity, status: 400, body: {
        action: 'inspect', runId, revision: before.revision, requestId: randomUUID(),
        taskId: before.taskId, phase: before.phase, answers: { inspection: unopened[0] }
      } });
      assert.equal(rejected.message, '本步最多只能调取 2 项核验记录。');
      assert.equal((await state()).revision, before.revision);
      await inspect(opened[0]);
      assert.deepEqual((await state()).draft.inspections, opened);
    };
    const closure = dialog.locator('.reg-closure');
    const continued = '继续做一道新题';
    const save = '保存，继续下一步';
    const advance = '保存，进入下一任务';
    await mission(0);
    await step(1, /判断弹出的提示/);
    assert.match(await dialog.locator('.reg-ai-intervention .reg-ai-mode').innerText(), /直接弹出提示/);
    assert.match(await dialog.locator('.reg-ai-intervention .reg-companion-message').innerText(), /因此复合输出.*不连续/);
    assert.equal(await chart.getAttribute('data-visual'), 'composite_t2');
    assert.equal(await chart.locator('svg[role=img]').count(), 2);
    assert.equal(await chart.locator('[data-mask]').count(), 2);
    assert.equal(await chart.locator('[data-curve]').count(), 0);
    assert.match(await chart.textContent(), /4 − \|t − 2\|.*外层 G\(u\)/s);
    await choose('initialAnswer', 'B');
    await choose('initialReason', 'A');
    await next(save);
    await step(2, /点开路径核查/);
    assert.equal(await chart.locator('[data-mask]').count(), 2);
    assert.match(await quota.innerText(), /已用 0 \/ 2 项/);
    await inspect('left');
    assert.equal(await chart.locator('[data-mask=left]').count(), 0);
    assert.equal(await chart.locator('[data-curve=left]').count(), 1);
    assert.equal(await chart.locator('[data-mask=right]').count(), 1);
    assert.match(await chart.textContent(), /t → 2⁻：u < 4，P → 9/);
    assert.equal(await closure.count(), 0);
    await inspect('right');
    assert.equal(await chart.locator('[data-curve=right]').count(), 1);
    assert.equal(await chart.locator('[data-mask]').count(), 0);
    assert.match(await closure.textContent(), /两侧.*小于 4.*9\.0.*实际连续/);
    assert.equal(await closure.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(234, 247, 239)');
    await verifyQuota(['left', 'right'], ['outer', 'hint']);
    await next(continued);
    await step(3, /独立检验变式/);
    assert.equal(await chart.getAttribute('data-visual'), 'composite_v2');
    assert.match(await chart.textContent(), /u < 4，P → 9.*右侧规则尚未载入/s);
    assert.equal(await chart.locator('[data-curve=right]').count(), 0);
    assert.equal((await state()).task.visual.rightLoaded, false);
    const sensorCheck = await independentCheck('C');
    await next(save);
    await step(4, /新数据到齐/);
    await recap(sensorCheck);
    assert.match(await chart.textContent(), /u < 4，P → 9.*u > 4，P → 14/s);
    assert.equal(await chart.locator('[data-curve=right].is-warm').count(), 1);
    await dialog.locator('textarea').waitFor();
    const draftSaved = page.waitForResponse(response => response.url().endsWith('/api/study/regulation') && response.request().method() === 'POST'
      && response.request().postDataJSON().action === 'draft' && response.request().postDataJSON().answers.reflectionDecision === 'A');
    await choose('reflect-decision', 'A');
    assert.equal((await draftSaved).status(), 200);
    assert.equal((await state()).draft.reflectionDecision, 'A');
    await choose('reflect-decision', 'B');
    assert.equal(await choice('reflect-decision', 'A').isChecked(), false);
    await dialog.locator('textarea').fill('左侧 u < 4，输出趋近 9；右侧 u > 4，输出趋近 14。知点应先提示核查内层落点。');
    await next(advance);

    await mission(1);
    await step(1, /回应知点的询问/);
    assert.match(await dialog.locator('.reg-ai-intervention .reg-ai-mode').innerText(), /小步后主动询问/);
    assert.match(await dialog.locator('.reg-ai-intervention .reg-companion-message').innerText(), /模型甲.*补测/);
    const table = dialog.locator('.reg-live-table');
    const formulas = dialog.locator('.reg-model-formulas dt');
    const measurement = input => table.locator(`[data-input="${input}"] [data-measurement]`);
    assert.equal(await table.getAttribute('data-visual'), 'table_models_abc');
    assert.deepEqual(await formulas.allTextContents(), ['模型甲（全程线性）', '模型乙（阈值阶跃跳变）', '模型丙（阈值连续转折）']);
    assert.equal(await table.locator('tbody tr').count(), 6);
    assert.equal(await measurement(1).innerText(), '3.02');
    assert.equal(await measurement(2).innerText(), '4.98');
    for (const x of [2.5, 3, 3.1, 4]) assert.equal(await measurement(x).innerText(), '待选测');
    assert.doesNotMatch(JSON.stringify((await state()).task), /7\.33|10\.96|9\.20/);
    await choose('initialAnswer', 'B');
    await choose('initialReason', 'D');
    await next(save);
    await step(2, /动手补测数据/);
    assert.match(await quota.innerText(), /已用 0 \/ 2 项/);
    await inspect('near_right');
    assert.equal(await measurement(3.1).innerText(), '7.33');
    assert.equal(await measurement(4).innerText(), '待选测');
    assert.equal(await closure.count(), 0);
    await inspect('four');
    assert.equal(await measurement(4).innerText(), '10.96');
    assert.match(await closure.textContent(), /7\.33.*10\.96.*锁定模型丙/);
    await verifyQuota(['near_right', 'four'], ['left_near', 'three']);
    await next(continued);
    await step(3, /独立检验变式/);
    assert.equal(await table.getAttribute('data-visual'), 'table_models_cd');
    assert.deepEqual(await formulas.allTextContents(), ['方案丙（连续转折型）', '方案丁（阈值跳变型）']);
    assert.deepEqual(await table.locator('thead th').allTextContents(), ['输入 x', '实测输出']);
    assert.equal(await measurement(4).innerText(), '19.05');
    assert.equal(await measurement(2.1).innerText(), '测量中…');
    assert.equal((await state()).task.visual.nearLoaded, false);
    const ruleCheck = await independentCheck('D');
    await next(save);
    await step(4, /新数据到齐/);
    await recap(ruleCheck);
    assert.equal(await measurement(2.1).innerText(), '11.38');
    assert.equal(await table.locator('[data-input="2.1"].is-new td').count(), 1);
    await choose('reflect-decision', 'B');
    await choose('reflect-decision', 'A');
    assert.equal(await choice('reflect-decision', 'B').isChecked(), false);
    await dialog.locator('textarea').fill('x = 2.1 实测 11.38，与丁的 11.40 相差 0.02，在 ±0.15 内；与丙的 7.41 相差 3.97。');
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
      assert.match(await causal.innerText(), taskId === 'pause_case' ? /0\.5 秒.*压缩至半屏.*6 秒后.*独立检查题一次答对/s : /连续 3 次.*近 4 分钟.*第 4 次.*独立检查题也答错/s);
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
    assert.equal(final.scoringPolicy, 'logged_behavior_evidence_and_action_human_update_independent_scenario_rubric_r50');
    assert.deepEqual(final.sourceRaters.sort(), ['independent_one', 'independent_two']);
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(consoleErrors, []);
    assert.deepEqual(failedRequests, []);
    console.log(`PASS r50 ${viewport.width}×${viewport.height}: interactive sandboxes, scaffold fading, causal replay, neutral live previews, 4/4 math, 12/12 scores, zero browser errors or overflow`);
  } finally { await page.close(); }
}

withStudyServer('jump', async server => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) await journey(browser, server, viewport);
  } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
