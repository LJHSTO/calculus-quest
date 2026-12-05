'use strict';

const instrument = structuredClone(require('./three-arm-measures-r44'));
instrument.version = 'three-arm-measures-functions-r45';
instrument.commonFeatureIntroduction = (instrument.commonFeatureIntroduction || []).map(item => item.id === 'D1'
  ? {...item,label:'提醒灵敏度',meaning:'选择出错或看讲义停顿多久后提醒你。',example:'可以在单步出错时提醒、先留一次自查机会，或等到多次受阻后再提醒。'}
  : item.id === 'D2' ? {...item,label:'出现时机',meaning:'决定知点什么时候出现最不打断你。'}
  : item.id === 'D3' ? {...item,label:'讲解深浅',meaning:'决定先看线索、小步骤还是直观例子。'}
  : item.id === 'D4' ? {...item,label:'显示位置'}
  : item.id === 'D5' ? {...item,label:'帮助授权',meaning:'决定知点先询问你，还是直接显示提示。'}
  : item.id === 'D6' ? {...item,label:'后续方式',meaning:'选择看完一次提示后怎样继续。',example:'可以看一轮就回题、点「还没懂」再继续，或保留后续点拨与检验入口。'}
  : item);
const review=instrument.surveys.find(item=>item.id==='mc_linked_review');
if(review)review.options[1]='页面分开列出了基础记录（如答题对错、设置或帮助次数），由我自己对照回想，没有把它们串联起来';
module.exports = instrument;
