'use strict';

const instrument = structuredClone(require('./three-arm-measures-r50'));
instrument.version = 'three-arm-measures-functions-r51';

instrument.commonFeatureIntroduction = instrument.commonFeatureIntroduction.map(item => {
  const copy = {
    D1: {
      label: '提醒条件',
      meaning: '决定出现哪些困难线索后，知点会提醒。',
      example: '可在一条线索出现后提醒、先留一次自查，或等到两类线索出现后提醒。'
    },
    D2: {
      label: '提醒间隔',
      meaning: '决定一次主动提醒后，知点安静多久才可能再次提醒。',
      example: '较短间隔约 1 分钟，较长间隔约 3 分钟。'
    },
    D3: {
      label: '讲解方式',
      meaning: '选择先看关键线索、用小问题拆解，还是看一个局部例子。'
    },
    D4: {
      label: '显示位置',
      meaning: '选择帮助显示在课件或题目旁，还是右侧知点栏；也可以先收起完整内容。'
    },
    D5: {
      label: '提醒方式',
      meaning: '选择知点先询问、直接显示一条线索，还是由你主动打开知点提问。'
    },
    D6: {
      label: '继续帮助',
      meaning: '选择看完第一条提示后先自己试、需要时再问，还是选择下一步帮助。'
    }
  }[item.id];
  return copy ? { ...item, ...copy } : item;
});

module.exports = instrument;
