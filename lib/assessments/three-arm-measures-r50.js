'use strict';

const instrument = structuredClone(require('./three-arm-measures-r45'));
instrument.version = 'three-arm-measures-functions-r50';

const updates = {
  operation_help_entry: {
    options: {
      proactive_trigger: '知点可能根据学习线索和设置主动提醒；我也能主动打开，并决定是否接受或结束帮助',
      manual_only: '学习线索只会影响我打开知点后看到的内容，是否出现帮助完全由我手动打开决定',
      automatic_solution: '知点可以主动提醒，但一旦出现提醒，我必须接受并完成这次帮助才能继续课件'
    },
    explanation: '知点结合学习线索和当前设置主动提供知识提示或帮助邀请。你也可以主动打开知点提问，并决定接受、暂缓或结束一轮帮助。'
  },
  operation_end_help: {
    options: {
      end_current_help: '点击“结束这轮帮助”，再回到课件尝试',
      skip_question: '回到课件继续操作，知点会据此自动把当前帮助记为结束',
      uncertain: '先按知点给出的步骤完成题目，完成后才可以结束这轮帮助'
    },
    explanation: '点“结束这轮帮助”会关闭当前这轮，你可以马上回到课件自己尝试。'
  },
  operation_check: {
    options: {
      ask_again: '保留题目旁的知点讲解，边看边做一道新题，把结果作为独立检查',
      independent: '进入独立检查，等知点收起讲解，再自己作答',
      close: '选择暂不检查；只要原题已在提示下改对，系统就会记为通过检查'
    },
    explanation: '独立检查记录收起帮助后的作答；暂不检查会留下跳过记录。'
  },
  operation_authorize: {
    options: {
      decline_action: '选择先不演示，继续自己的尝试；稍后仍可请知点协助',
      must_allow: '既然已经接受这一轮帮助，后续演示也一并得到授权，无须另作选择',
      auto_submit: '选择先不演示后，知点会永久关闭这类辅助动作，需要重新设置才能使用'
    },
    explanation: '每次辅助动作由你单独确认。暂缓这次演示后，你可以继续当前任务，稍后仍可请求演示。'
  }
};

instrument.onboardingChecks = instrument.onboardingChecks.map(item => {
  const update = updates[item.id];
  return update ? { ...item, explanation: update.explanation,
    options: item.options.map(option => ({ ...option, label: update.options[option.value] })) } : item;
});
module.exports = instrument;
