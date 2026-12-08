'use strict';

const prior = require('./functions-limits-delayed-r50');
const version = 'functions-limits-delayed-r52-20261208';
const edits = {
  'fl-r50-retention-3': { C: '区间内任意两个输入，较大的输入都有更大的输出' },
  'fl-r50-retention-6': { A: '连续，两侧的输出均趋近 1，该点的实际输出也是 1' }
};

function revise(item) {
  return { ...structuredClone(item), id: item.id.replace('fl-r50-', 'fl-r52-'), instrumentVersion: version,
    options: item.options.map(option => ({ ...option, label: edits[item.id]?.[option.value] ?? option.label })) };
}

module.exports = { version, retention: prior.retention.map(revise), transfer: prior.transfer.map(revise) };
