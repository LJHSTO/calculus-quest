(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LearnerPreferences = api;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';
  const version = 'learner-preferences-20261203-v12';
  const dimensions = [
    {id:'D1',title:'做题卡住或看讲义停顿时，知点在什么情况下提醒你？',short:'提醒灵敏度',description:'决定知点在什么情况下主动提醒你。',options:[
      ['standard','有明确线索就提醒','一旦某一步提交出错，或在同一页讲义、题目停顿较久，知点就温和提醒你。'],
      ['selective','小失误快提醒，概念题多留白','代入算错、看漏条件或讲义久停时及时点醒你；遇到概念推理判断时，先留一次机会让你自己想。'],
      ['cautious','多次受阻再提醒','不管哪类问题，都先留足自己思考和尝试的空间；连续出错或长时间卡住没进展时再提醒你。']],default:'standard',preview:'知点会根据你选择的提醒灵敏度，在遇到困难线索时出现。'},
    {id:'D2',title:'知点在什么时候出现最不打断你？',short:'出现时机',description:'做题输入、拖动图像和独立测验时都会保持安静，你可以决定平时何时提醒。',options:[
      ['boundary','做完一小步再提醒','等你点完提交或看完当前这一小步，再在空档处提醒你。'],
      ['quiet','隔一段时间再提醒','两次主动提醒之间多留一些安静时间，减少连续打扰。']],default:'boundary',preview:'知点会在你完成眼前的小步后提醒你。'},
    {id:'D3',title:'知点先怎样帮我？',short:'讲解深浅',description:'选择知点第一次帮助你的讲法。',options:[
      ['hint','给一条关键线索','只点出关键方向，把推理留给你自己完成。'],
      ['guided','拆成小步骤引导','把难点拆成一两步小问题，带你顺着想清楚。'],
      ['example','先看一个直观例子','先用另一个简单例子演示一遍，再回到当前题目试一试。']],default:'hint',preview:'你可以选择先看线索、小步骤或直观例子。'},
    {id:'D4',title:'帮助显示在哪里？',short:'显示位置',description:'选择帮助在当前题目旁还是右侧助教栏显示。',options:[
      ['inline','任务旁并排','直接显示在当前题目或课件右侧，边看题边对照。'],['compact','任务旁 · 点击展开正文'],
      ['sidebar','右侧助教栏','收在右侧助教栏里，需要时集中阅读和连续对话。'],['sidebar_compact','侧栏 · 点击展开正文']],default:'inline',preview:'你可以在题目旁或右侧助教栏阅读帮助。'},
    {id:'D5',title:'知点先问我，还是直接给提示？',short:'帮助授权',description:'决定知点如何开始帮助你。',options:[
      ['ask','先询问我，同意后再展开讲解','知点先轻轻问一句要不要帮忙，你点头后才展开讲解；演示或计算也会先征求你的同意。'],
      ['cue','直接显示简短提示','发现卡点时直接显示一条简短提示，你可以接着追问，也可以随时收起。'],
      ['request','只在我主动求助时出现','知点只在你主动提问时回应。']],default:'ask',preview:'知点会按你的选择开始帮助。'},
    {id:'D6',title:'看完一次帮助后，怎样继续？',short:'后续方式',description:'选择看完提示后的安排。',options:[
      ['stop','看一次后先自己试','每次看完一条提示就先收住，留给你独立尝试；有需要随时可以主动再问。'],
      ['adaptive','小失误点到即止，难点再拆一步','核对计算或读图细节时点醒即止；遇到概念和思路难点还没懂时，保留继续拆解或看例子的快捷追问。'],
      ['followup','还没懂时再帮我一次','看完一次提示后保留“再拆细一点 / 看个简单例子”快捷跟进，方便把卡点一步步理顺。']],default:'followup',preview:'你可以看完提示后自己试，也可以请知点再讲一步。'}
  ];
  const reasons = [['fit','适合我平时的学习方式'],['independence','想保留自己思考的空间'],['support','希望卡住时更容易得到支持'],['focus','希望减少打断或操作负担'],['try','不确定，先试用这个选择'],['default','先使用默认设置'],['other','其他原因'],['decline','暂不说明理由']];
  const dimensionReasons={
    D1:[['evidence','希望知点根据可靠的学习记录判断'],['missed_help','担心困难没有被及时发现'],['false_alarm','不希望知点误判我需要帮助']],
    D2:[['finish_step','想先完成眼前这一步'],['less_interrupt','希望集中学习，少被打断'],['timely','希望困难出现后不用等太久']],
    D3:[['think_first','想保留自己推理的过程'],['small_steps','希望把困难拆成几个小步骤'],['example_first','看到具体例子更容易理解']],
    D4:[['near_task','希望不用离开当前题目或课件'],['less_space','希望提示少占屏幕空间'],['separate_chat','希望把帮助和课件分开放']],
    D5:[['confirm_first','想先决定是否需要这次帮助'],['direct_cue','希望直接看到所选的知识提示，少点一次'],['predictable','希望清楚知道知点下一步会做什么']],
    D6:[['try_after','看过提示后想先独立尝试'],['continue_help','担心一次提示仍然不够'],['control_end','希望由我决定这次帮助何时结束']]
  };
  const previews={
    D1:{standard:'一旦提交出错或在同一页讲义、题目停顿较久，知点就温和提醒你。',selective:'算错或读图看漏时及时提醒。概念判断先自己再试一次，看讲义停久了也可以一起梳理。',cautious:'知点会等到连续出错或明显卡住时再提醒你。'},
    D2:{boundary:'完成当前小步后，知点会在空档处提醒你。',quiet:'两次主动提醒之间会多留一些安静时间。'},
    D3:{hint:'只点出关键方向，把推理留给你自己完成。',guided:'把难点拆成一两步小问题，带你顺着想清楚。',example:'先用另一个简单例子演示一遍，再回到当前题目试一试。'},
    D4:{inline:'直接显示在当前题目或课件旁边。',compact:'点开后可在任务旁阅读完整帮助。',sidebar:'收在右侧助教栏里，需要时集中阅读和对话。'},
    D5:{ask:'知点先问你要不要帮忙，同意后再展开讲解。',cue:'发现卡点时直接显示一条简短提示。',request:'知点只在你主动提问时回应。'},
    D6:{stop:'看完一条提示就先收住，留给你独立尝试。',adaptive:'小失误先回去核对，遇到难点可以再拆一步或看个例子。',followup:'看完提示还没懂，可以再拆细一点或看个简单例子。'}
  };
  // Retain legacy values for reading historical records; new choices use two locations.
  const optionsFor=(id,experimental=false)=>dimensions.find(d=>d.id===id).options.filter(o=>!(experimental&&id==='D5'&&o[0]==='request')&&!(id==='D4'&&o[0].includes('compact')));
  // Goals concern the dimension, not a preferred setting. Keep all historic
  // reason codes readable, without changing the meaning of earlier responses.
  const currentReasons={
    D1:[['evidence_quality','我在意判断依据是否可靠'],['noticed_difficulty','我在意真正的困难能否被发现'],['mistaken_need','我在意正常思考会不会被当成困难']],
    D2:[['thinking_rhythm','我在意能否连贯地完成思考'],['wait_for_help','我在意遇到困难后要等多久'],['timing_fit','我想看看提醒能否出现在合适的时刻']],
    D3:[['connect_knowledge','我想把新内容和已经懂的内容连起来'],['find_reason','我想弄清自己为什么会卡住或做错'],['explain_alone','我想在看过帮助后，能自己说明并完成新题']],
    D4:[['compare_material','我在意能否方便地对照帮助和课件'],['visual_attention','我在意阅读时注意力怎样分配'],['continue_dialogue','我在意能否方便地找到并继续这段讨论']],
    D5:[['choose_help','我在意能否自己决定接受这次帮助'],['effort_to_open','我在意看到帮助需要多少操作'],['expected_behavior','我想让知点的出现方式符合自己的预期']],
    D6:[['sufficient_help','我在意一次帮助是否足够解决困难'],['practice_chance','我在意看过帮助后是否有机会自己尝试'],['end_control','我在意能否清楚地继续或结束帮助']]
  };
  const allReasonsFor=id=>[...(currentReasons[id]||[]),...(dimensionReasons[id]||[]),...reasons];
  const reasonLabel=(id,value)=>allReasonsFor(id).find(r=>r[0]===value)?.[1]||'';
  const reasonsFor=(id,savedReason='')=>{
    const choices=[...(currentReasons[id]||[]),...reasons.filter(r=>['try','other'].includes(r[0]))];
    const saved=allReasonsFor(id).find(r=>r[0]===savedReason);
    if(saved&&!choices.some(r=>r[0]===savedReason))choices.push(saved);
    return choices;
  };
  const previewFor=(id,value)=>previews[id]?.[value]||dimensions.find(d=>d.id===id).preview;
  const configurationPolicy={version:'context-edits-20261203-v3',studyWindows:['initial_configuration','first_lesson_calibration','stage_review_configuration','final_review_configuration'],editing:'before_learning_or_after_submitted_formative',rehearsalEditing:'knowledge_units_with_assessment_and_support_protection',experimentalD5:['ask','cue'],defaultRationale:'默认会在小步骤后先询问你，在任务旁给出线索；仍有困难时可以再请知点帮一次。',defaultProvenance:'designer_selected_not_empirically_optimal'};
  const defaults = () => Object.fromEntries(dimensions.map(d=>[d.id,{value:d.default,reason:'',note:''}]));
  function validate(input,context={}) {
    if(!input || typeof input!=='object' || Array.isArray(input) || Object.keys(input).some(k=>!dimensions.some(d=>d.id===k))) throw new Error('请完成六项学习偏好');
    return Object.fromEntries(dimensions.map(d=>{
      const a=input[d.id];
      if(context.experimental&&d.id==='D5'&&a?.value==='request')throw new Error('请选择先询问或直接显示提示');
      if(!a || !d.options.some(o=>o[0]===a.value) || !allReasonsFor(d.id).some(r=>r[0]===a.reason))throw new Error('请选择'+d.short+'及选择理由');
      if(typeof a.note!=='string'||a.note.length>500)throw new Error('补充说明请控制在500字内');
      if(a.reason==='other'&&!a.note.trim())throw new Error('选择其他原因时，请补充说明');
      return [d.id,{value:a.value,reason:a.reason,note:a.note.trim()}];
    }));
  }
  function profile(answers,base) {
    const a=validate(answers),p={...base,proactivity:'adaptive',supportGoal:'auto',supportStrategy:'auto',timingMode:'adaptive',ttlSeconds:900,cooldownSeconds:600,representationSwitch:false,reviewAfterHours:24};
    Object.assign(p, {
      standard:{helpNeed:.70,minimumEvidenceFamilies:1,interventionFocus:'balanced'},
      selective:{helpNeed:.72,minimumEvidenceFamilies:1,interventionFocus:'slip_first'},
      cautious:{helpNeed:.80,minimumEvidenceFamilies:2,interventionFocus:'cautious_all'}
    }[a.D1.value]);
    p.boundaryOnly=true;p.cooldownSeconds=a.D2.value==='quiet'?180:60;p.interruptibility=.75;p.uncertainty=.3;
    Object.assign(p,({hint:{initialSupportLevel:'L2',maxSupportLevel:'L3',supportDose:'brief'},guided:{initialSupportLevel:'L3',maxSupportLevel:'L5',supportDose:'guided'},example:{initialSupportLevel:'L5',maxSupportLevel:'L5',supportDose:'guided'}})[a.D3.value]);
    const display=displayParts(a.D4.value);p.placement=display.placement;p.presentationFormat=display.format;
    p.authorityLevel=a.D5.value==='cue'?'A2':'A1';p.supportInquiryEnabled=a.D5.value==='ask';if(a.D5.value==='request')p.proactivity='reactive';
    p.followupPolicy=({stop:'none',adaptive:'adaptive',followup:'always'})[a.D6.value];
    p.supportFollowups=p.maxEscalations=p.followupPolicy==='none'?0:1;
    return p;
  }
  const surveys={
    baseline:[['efficacy','不借助知点，我有把握理解并完成本次函数与极限任务。'],['interest','我对学习本次内容感兴趣。'],['value','我觉得本次学习内容值得投入时间。']],
    final:[['agency','本次学习中，我能按自己的目标决定学习和求助方式。'],['efficacy','不借助知点，我有把握完成同类函数与极限任务。'],['interest','本次学习内容让我感兴趣。'],['value','我觉得本次学习内容有用。'],['workload','本次学习让我感到费力。'],['disruption','学习过程中出现的信息打断了我的思路。'],['usability','我能顺利找到并使用需要的功能。']],
    configuration:[['understood','我理解这些设置会怎样影响知点。'],['burden','选择和调整设置让我感到负担。'],['alignment','知点的实际行为符合我对设置的理解。']]
  };
  // Preserve complete satisfaction subscales, not a new total "agency" score.
  // Chinese source: BPNSFS manual (2022), pp.29–30; task-specific instructions
  // are an adaptation and require cognitive interviews in this pilot.
  const needsItems=[
    ['autonomy1','对于我所做的事情，我有可以自己去自由选择的感觉'],
    ['competence5','我有信心自己能把事情做好'],
    ['autonomy7','我感觉我的决定反映了我真正想要的'],
    ['competence11','我觉得自己做事能力挺强的'],
    ['autonomy13','我感觉我所做的选择表达了我真实的自己'],
    ['competence17','我觉得我有能力去达成自己的目标'],
    ['autonomy19','我感觉我一直在做自己真正感兴趣的事情'],
    ['competence23','我感到我能成功完成有难度的任务']
  ];
  const taskConfidence=[['efficacy_rule','不借助知点，我有把握根据给定规则比较输出并说明理由。'],['efficacy_nearby','不借助知点，我有把握区分一个点的取值和它附近的变化。'],['efficacy_evidence','不借助知点，我有把握判断一条函数结论是否被现有证据支持。']];
  surveys.baseline=[...taskConfidence,['interest','我对继续了解函数与极限感兴趣。'],['value','我觉得理解函数与极限值得投入时间。']];
  surveys.final=[...needsItems,...taskConfidence,...surveys.baseline.filter(([k])=>['interest','value'].includes(k)),['workload','完成这次学习任务需要我投入多少脑力？'],['disruption','知点主动出现的信息打断了我的思路。'],['usability','我能顺利找到并使用需要的学习功能。']];
  const instrument={version:'pilot-questionnaire-functions-r10-20261106',source:'https://selfdeterminationtheory.org/wp-content/uploads/2022/08/BPNSFS_Complete_2022.pdf',sourcePages:'29–30',status:'Chinese_source_task_instruction_adaptation_not_revalidated',instructions:'请只回想刚才这一次学习，包括讲解、交互和应用例子，判断下面的描述有多符合你的实际感受。有关知点的问题按你实际遇到的帮助作答，不需要猜测。1＝完全不符合，5＝完全符合；请完成每一道必答题。',groups:{autonomySatisfaction:['autonomy1','autonomy7','autonomy13','autonomy19'],competenceSatisfaction:['competence5','competence11','competence17','competence23']},interpretation:'自主需求满足不等于完整 agency；能力需求满足不等于任务自我效能。兴趣与价值单项分别描述体验，不等于内在动机总量表或学习成绩；其他单项及设置问卷为自编预试条目。'};
  function scoreSurvey(input){return Object.fromEntries(Object.entries(instrument.groups).map(([k,ids])=>{const complete=ids.every(id=>Number.isInteger(input?.[id])&&input[id]>=1&&input[id]<=5);return [k,{mean:complete?ids.reduce((s,id)=>s+input[id],0)/ids.length:null,answered:ids.filter(id=>Number.isInteger(input?.[id])).length,total:ids.length,missingRule:'all_four_required_no_imputation'}];}));}
  function displayParts(value){return {placement:value.startsWith('sidebar')?'sidebar':'inline',format:value.includes('compact')?'disclosure':'plain'};}
  function displayValue(placement,format){return placement==='sidebar'?(format==='disclosure'?'sidebar_compact':'sidebar'):(format==='disclosure'?'compact':'inline');}
  function behaviorSummary(answers) {
    // A preview uses the same mapping as the saved policy, without requiring a rationale yet.
    const draft=Object.fromEntries(dimensions.map(d=>[d.id,{value:answers?.[d.id]?.value||d.default,reason:'default',note:''}]));
    const p=profile(draft,{});
    return [
      ['D1',({balanced:'提交出错或在讲义、题目停顿较久时提醒',slip_first:'小失误快提醒，概念判断先留一次机会',cautious_all:'连续出错或长时间没进展时提醒'})[p.interventionFocus]],
      ['D2',draft.D2.value==='quiet'?'两次主动提醒之间多留安静时间':'完成当前小步后在空档处提醒'],
      ['D3',({L2:'给一条关键线索',L3:'拆成小步骤引导',L5:'先看一个直观例子'})[p.initialSupportLevel]],
      ['D4',p.placement==='inline'?'在当前题目或课件旁显示':'收在右侧助教栏里'],
      ['D5',p.proactivity==='reactive'?'只在你主动求助时出现':p.supportInquiryEnabled?'先询问你，再展开讲解':'直接显示简短提示'],
      ['D6',({none:'看完提示后先自己试',adaptive:'小失误点到即止，难点可以再拆一步',always:'看完提示可以再拆一步或看个例子'})[p.followupPolicy]]
    ];
  }
  const windowLabels={rehearsal_configuration:'体验设置',common_baseline:'共同默认设置',initial_configuration:'开局设置',first_lesson_calibration:'首课微调',stage_review_configuration:'中段调整',final_review_configuration:'终局设定'};
  const focusLabels={slip:'计算或读图细节',concept:'概念推理',dwell:'阅读或操作停顿',review:'检测回顾',enrichment:'拓展与反思'};
  const reasonLabels={selective_concept_space_reserved:'概念题先留一次尝试机会',slide_dwell_reading_pause:'在同一页讲义停留较久',unproductive_stage_dwell:'反复操作后仍停在同一步',verified_slide_dwell:'讲义停顿已核实',stage_progression_unlocked:'新一步已有新的学习线索',declined_stage_waiting_for_attempt:'学生选择先试，等下一次作答'};
  function planLabels(plan, choices=dimensions) {
    return Object.entries(plan||{}).map(([id,value])=>{const d=choices.find(d=>d.id===id);return [d?.short||d?.label||id,d?.options.find(o=>o[0]===value)?.[1]||'未记录'];});
  }
  return {version,windowLabels,focusLabels,reasonLabels,planLabels,dimensions,reasons,defaults,validate,profile,surveys,instrument,scoreSurvey,optionsFor,reasonsFor,reasonLabel,previewFor,behaviorSummary,configurationPolicy,displayParts,displayValue};
});
