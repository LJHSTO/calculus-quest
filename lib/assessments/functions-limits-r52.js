'use strict';

const prior = require('./functions-limits-r37');
const version = 'functions-limits-blueprint-r52-20261208';
const formativeVersion = 'functions-limits-formative-r52-20261208';
const formLabels = {
  'X-6': [
    '不连续：折线在 x = 2 处形成尖角，图像不光滑',
    '连续：两侧都趋近 4，x = 2 处的函数值也是 4',
    '连续：x = 2 有实心点，这个输入有确定的输出',
    '不连续：x = 2 左侧的线段上升，右侧的线段下降'
  ],
  'Y-5': [
    '左侧趋近 6，右侧趋近 3，两侧的目标不同',
    '左侧趋近 3，右侧趋近 6，两侧的目标不同',
    '左侧和右侧都趋近实心点给出的高度 5',
    '左侧和右侧都趋近两个端点高度的平均值 4.5'
  ],
  'Y-6': [
    '在 x = 3 的竖直线上，图上画出了一个实心点',
    '靠近 x = 3 时，一侧线段朝上，另一侧线段朝下',
    '在 x = 3 处，两侧都趋近 4，点值也等于 4',
    'x = 3 左右两侧的线段与横轴所成的锐角相等'
  ]
};
const formativeLabels = {
  3: [
    '两式只在 x = 5 处不同，原式在这里取 0',
    'f 没有图像，因为原式的分母可以取到 0',
    '两式在 x ≠ 5 时相等，定义域有一处不同',
    '两个函数完全相同，因为分式能化为 x + 5'
  ],
  9: [
    '不能，两侧仍分别趋近 14 和 15',
    '能，把点值设为两侧的平均值',
    '能，把点值设为左侧趋近的 14',
    '能，给该点任意一个有限值'
  ],
  10: [
    '存在，因为两个方向都在向上增长',
    '不存在，因为两侧的值都无界增大',
    '存在且等于 0，因为目标输入是 0',
    '由 f(0) 决定，先求出该点的函数值'
  ],
  12: [
    '点值改为 7，与右侧趋近值对接',
    '点值改为 4，取两侧趋近值的平均',
    '点值改为 1，与左侧趋近值对接',
    '只修改这个点，两侧趋近值仍不等'
  ]
};

function relabel(item, labels, keys) {
  if (!labels) return item;
  return { ...item, options: item.options.map(option => {
    const label = labels[keys.indexOf(option.value)];
    return label ? { ...option, label } : option;
  }) };
}

function reviseForm(form, item, index) {
  return { ...relabel(item, formLabels[`${form}-${index + 1}`], 'ABCD'),
    id: item.id.replace('fl-r37-', 'fl-r52-'), pairId: item.pairId.replace('FLR37-', 'FLR52-'), instrumentVersion: version };
}

function forms(form = 'X') {
  return prior.forms(form).map((item, index) => reviseForm(form, item, index));
}

function questions(phase, form) {
  const selected = form || { pre: 'X', post: 'Y', retention: 'Z' }[phase];
  return prior.questions(phase, selected).map((item, index) => reviseForm(selected, item, index));
}

function publicForm(phase, form) {
  return { ...prior.publicForm(phase, form), instrumentVersion: version,
    items: questions(phase, form).map(({ answer, analysis, rubric, referenceAnswer, commentPrompt, hasAnswer, ...item }) => item) };
}

function reviseFormative(number, original) {
  return { ...relabel(prior.reviseFormative(number, original), formativeLabels[number], ['0', '1', '2', '3']),
    instrumentVersion: formativeVersion };
}

module.exports = { ...prior, version, formativeVersion, forms, questions, publicForm, reviseFormative };
