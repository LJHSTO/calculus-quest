'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { withStudyServer, button, openRehearsal } = require('./r47-browser-fixture.cjs');
const { version } = require('../lib/assessments/regulation-transfer-r38');

withStudyServer('jump', async ({ base, api }) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', event => { if (event.type() === 'error') errors.push(event.text()); });
  try {
    const actor = await openRehearsal(page, base);
    const runId = actor.participant.participantId;
    assert.equal(actor.participant.study.regulationVersion, version);
    await page.getByLabel('体验环节').selectOption('regulation');
    await button(page, '进入环节').click();
    const dialog = page.locator('#regulation-transfer-dialog[open]');
    const state = () => api('study/regulation', { arm: 'B', token: actor.token });
    const choose = (field, value) => dialog.locator(`input[name="reg-${field}"][value="${value}"]`).check();
    const step = async (number, label) => {
      assert.equal(await dialog.locator('.reg-stepper li').count(), 4);
      assert.equal(await dialog.locator('.reg-stepper [aria-current=step]').innerText(), `${number}. ${label}`);
    };
    const go = async (label, action) => {
      const [response] = await Promise.all([
        page.waitForResponse(response => response.url().endsWith('/api/study/regulation') && response.request().method() === 'POST'
          && response.request().postDataJSON().action === action),
        button(dialog, label).click()
      ]);
      assert.equal(response.status(), 200);
      await page.waitForFunction(() => !document.querySelector('#regulation-transfer-dialog')?.hasAttribute('aria-busy'));
    };
    await go('阅读任务说明', 'start');
    await dialog.getByRole('heading', { name: '新情境中的判断与帮助设置' }).waitFor();
    await dialog.getByText('共 4 个短任务', { exact: true }).waitFor();
    assert.match(await dialog.locator('.reg-orientation').innerText(), /看图、读表.*四步判断.*任务 3–4.*帮助设置.*一句话/s);
    assert.equal(await dialog.getByRole('button', { name: /重新读取|重新同步/ }).count(), 0);
    await page.evaluate(() => {
      const fetchNormally = window.fetch;
      let remaining = 2;
      window.fetch = (url, options) => {
        if (remaining && String(url).endsWith('api/study/regulation') && options?.method === 'POST'
            && JSON.parse(options.body).action === 'begin') {
          remaining--;
          return Promise.reject(new TypeError('Synthetic network interruption'));
        }
        return fetchNormally(url, options);
      };
    });
    await button(dialog, '我了解了，进入第一个任务').click();
    const synchronize = button(dialog.locator('.reg-status'), '重新同步已保存记录');
    await synchronize.waitFor();
    assert.equal(await dialog.locator('.reg-footer').getByRole('button', { name: /重新读取|重新同步/ }).count(), 0);
    await synchronize.click();
    await synchronize.waitFor({ state: 'detached' });
    await go('我了解了，进入第一个任务', 'begin');

    for (const [index, id, evidence, independent, update] of [[1, 'sensor', 'A', 'C', 'B'], [2, 'rule_evidence', 'D', 'D', 'A']]) {
      assert.equal((await state()).taskId, id);
      assert.equal(await dialog.locator('.reg-header .reg-progress').innerText(), `任务 ${index} / 4`);
      await step(1, '初步判断与依据');
      if (id === 'sensor') {
        assert.match(await dialog.locator('.reg-body').innerText(), /交接便签上只写了.*第 7 分钟读数是 9/);
        await dialog.locator('img').evaluate(image => image.decode());
      }
      await choose('initialAnswer', 'B');
      await choose('initialReason', evidence);
      await go('保存，继续下一步', 'next');
      await step(2, '自主核对信息');
      await dialog.getByText(/也可以直接跳过核对/).waitFor();
      assert.equal(await dialog.locator('input[type=range]').count(), 0);
      const actions = id === 'sensor' ? [['left', '查看第 7 分钟左侧附近的读数'], ['right', '查看第 7 分钟右侧附近的读数']]
        : [['three', '查看编号 3 的实测结果'], ['four', '查看编号 4 的实测结果']];
      for (const [key, label] of [...actions, ['hint', await dialog.locator('[data-inspection=hint]').innerText()]]) {
        await go(label, 'inspect');
        assert.equal(await dialog.locator(`[data-inspection=${key}] .reg-inspected`).innerText(), '✓ 已查看');
      }
      if (id === 'sensor') await dialog.getByText('便签上记的 9，只是第 7 分钟那一刻的单点读数。').waitFor();
      assert.equal(await dialog.locator('.reg-inspected').count(), 3);
      await go('继续做一道新题', 'next');
      await step(3, '同类新题独立检验');
      assert.match(await dialog.locator('.reg-notice').innerText(), id === 'sensor' ? /核对结束.*新仪表.*第 3 分钟.*独立/ : /核对结束.*新数据.*独立/);
      await choose('checkAnswer', independent);
      await go('保存，继续下一步', 'next');
      await step(4, '根据补充记录决策');
      assert.match(await dialog.locator('.reg-notice').innerText(), /补充记录.*点选.*一句话/);
      const label = (await state()).task.decisions.find(option => option.value === update).label;
      await go(label, 'update');
      assert.equal(await dialog.locator('.reg-selected-action').innerText(), `已选做法 · ${label}`);
      await dialog.locator('textarea').fill('再核对补充记录里两种情况的结果。');
      await go('保存，进入下一任务', 'next');
    }

    for (const [index, id, evidence, verification, plan] of [
      [3, 'pause_case', 'independent_and_crowded', 'independent_and_visible', { D4: 'sidebar', D1: 'selective' }],
      [4, 'impasse_case', 'repeated_after_hint', 'independent_and_unstuck', { D3: 'guided', D6: 'adaptive' }]
    ]) {
      assert.equal((await state()).taskId, id);
      assert.equal(await dialog.locator('.reg-progress').innerText(), `任务 ${index} / 4`);
      const sections = dialog.locator('.reg-scenario-step');
      assert.deepEqual(await sections.locator('h3').allTextContents(), ['第 1 步 · 找出关键线索', '第 2 步 · 选择调整方案', '第 3 步 · 一句话说明理由', '第 4 步 · 选择下一题的检验方式', '第 5 步 · 写下判断调整是否奏效的标准']);
      assert.equal(await dialog.locator('.reg-setting').count(), 6);
      assert.equal(await dialog.locator('.reg-setting select:visible').count(), 0);
      assert.match(await dialog.locator('.reg-setting-caption').innerText(), /调整一至两项.*最多 2 项/);
      await choose('evidenceChoice', evidence);
      await choose('choice', 'change');
      assert.equal(await dialog.locator('.reg-settings-grid.is-editable select:visible').count(), 6);
      for (const [dimension, value] of Object.entries(plan)) await sections.nth(1).locator(`[data-dimension=${dimension}]`).selectOption(value);
      assert.equal(await dialog.locator('.reg-setting-caption').innerText(), '已调整 2 / 2 项');
      const third = sections.nth(1).locator('[data-dimension=D2]');
      await third.selectOption({ index: 1 });
      assert.equal(await third.inputValue(), '');
      assert.match(await dialog.locator('.reg-status').innerText(), /最多调整两项/);
      assert.equal(await dialog.locator('.reg-setting-caption').innerText(), '已调整 2 / 2 项');
      assert.equal(await dialog.getByRole('button', { name: /重新读取|重新同步/ }).count(), 0);
      assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
      await sections.nth(2).locator('textarea').fill('同学的作答表现说明目前的帮助设置可以调整。');
      await choose('verificationChoice', verification);
      await sections.nth(4).locator('textarea').fill('下一题请他独立解释，仍卡住时再调整。');
      await go('保存，进入下一任务', 'next');
    }
    await dialog.getByText('4 个任务的作答已保存', { exact: true }).waitFor();
    assert.equal(await dialog.locator('.reg-footer').getByRole('button', { name: /重新读取|重新同步/ }).count(), 0);
    await go('提交本次任务', 'finish');
    assert.equal((await state()).status, 'submitted');
    const packet = await api(`admin/three-arm/regulation-rating?runId=${encodeURIComponent(runId)}`);
    assert.deepEqual(packet.automaticEvidence.behavior.sensor.scores, [2, 2]);
    assert.deepEqual(packet.automaticEvidence.behavior.rule_evidence.scores, [2, 2]);
    assert.equal(packet.automaticEvidence.scenarioAutoScore, 12);
    assert.deepEqual(errors, []);
    console.log('PASS regulation orientation, all four tasks, visible inspection/decision states, phone layout, six-setting editing and server scoring with no browser errors');
  } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
