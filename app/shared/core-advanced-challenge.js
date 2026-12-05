(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.CoreAdvancedChallengeContent = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const version = 'extension-challenges-v2';
  const number = (id, label, min = -100, max = 100) => ({id, label, type:'number', min, max});
  const choice = (id, label, options) => ({id, label, type:'choice', options});
  const tasks = {
    'GH-01-K01': {
      title:'保留两个点，改变一个输出',
      keyFact:'新增项在 −2 和 3 处为零，在 0 处等于 −6k。',
      prompt:'从 g(x)=x²+1 出发，构造 h(x)=g(x)+k(x−r)(x−s)。保留 x=−2 和 3 的原输出，在 x=0 产生一个不同输出。填出 r、s、k 与 h(0)。',
      fields:[number('r','因子 x−r 中的 r'),number('s','因子 x−s 中的 s'),choice('k','选择一个 k',[['-3','−3'],['-2','−2'],['-1','−1'],['0','0'],['1','1'],['2','2'],['3','3']]),number('value','h(0) 的输出')],
      correct:a=>a.r!==a.s&&[a.r,a.s].includes(-2)&&[a.r,a.s].includes(3)&&a.k!==0&&a.value===1-6*a.k,
      retry:a=>a.k===0?'把你选的 k 代入新增项，在 x = 0 时它会改变原来的输出吗？':'把 x = 0 分别代入 g 和新增项，再将两部分相加。',
      feedback:'输入 −2 或 3 时，新增积为 0。输入 0 时，新增积为 −6k。只要 k 不为 0，有限样本就可以保持一致，同时出现新的反例。',
      answer:'r、s 分别取 −2 和 3，次序不限。k 取非零整数，h(0)=1−6k。',
      invitation:'能不能让一条新规则在两个已知输入处保持原样，却在另一个输入处给出不同输出？',
      followup:'分别核对两个旧输入和新输入。新旧输出的差，就是你加上的那一项。',
      hints:{
        L2:'想一想：新增项什么时候会改变原来的输出？',
        L3:'先检查两个旧输入会让哪个因子变成零，再把新输入代入两部分，比较新旧输出。',
        L5:'例如，要保留输入 4 时的输出，可以加上含有 (x − 4) 的项。把这个思路用到题目的两个旧输入上。'
      }
    },
    'GH-01-K02': {
      title:'追踪变换后的空心点与实心点',
      prompt:'图像按 y=2x+1 作图，在 x=−2 处挖去原来的点，并规定 f(−2)=2。将整张图沿横轴翻转，再右移 3 格。填出两个标记的新位置，并选择附近的规则。',
      fields:[number('x','两个标记的新横坐标'),number('hole','新空心圈高度'),number('point','新实心点高度'),choice('rule','附近的新规则',[['b','y=−2(x+3)−1'],['c','y=2(x−3)+1'],['a','y=−2(x−3)−1']])],
      correct:a=>a.x===1&&a.hole===3&&a.point===-2&&a.rule==='a',
      keyFact:'两个标记都移到 x=1。空心圈在 3，实心点在 −2。',
      feedback:'翻转使两个高度各自变号，右移使两个横坐标都增加 3。附近的新规则为 −f(x−3)。',
      answer:'空心圈 (1,3)，实心点 (1,−2)，附近按 y=−2(x−3)−1。',
      invitation:'如果一张图先翻转、再向右平移，原来的点会到哪里？',
      hints:{L2:'把横坐标和纵坐标的变化分开。', L3:'先追踪翻转怎样改变点的纵坐标，再追踪向右移动怎样改变横坐标。最后用新点核对规则。', L5:'例如，点 (4, 2) 沿横轴翻转后变成 (4, −2)。再向右移动两格时，只有横坐标变化。'}
    },
    'GH-01-K03': {
      title:'一条路线，四项约束',
      keyFact:'−3、−1、2、2 同时满足负值上升、跨轴、正值水平和总高度差 5。',
      prompt:'从负值出发构造四个连续端点。第一段上升并保持负值，第二段越过横轴到正值，第三段水平。终点比起点高 5。调整四个高度，看能否同时满足要求。',
      fields:[number('y0','起点',-8,8),number('y1','第二点',-8,8),number('y2','第三点',-8,8),number('y3','终点',-8,8)],
      graph:'route', initial:{y0:'-3',y1:'-3',y2:'1',y3:'1'},
      correct:a=>a.y0<0&&a.y1<0&&a.y1>a.y0&&a.y2>0&&a.y3===a.y2&&a.y3-a.y0===5,
      feedback:'四个要求要同时成立。把正负位置与相邻两点的增减分开，再计算终点与起点的高度差。',
      answer:'例如 −3、−1、2、2；所有满足四项条件的构造均可。',
      invitation:'能不能画一条在零线下上升、再越过横轴、最后保持水平的路线？',
      hints:{L2:'先考虑哪些点必须在横轴上方，哪些点必须在下方。', L3:'先选一个负的起点，再根据总高度差定终点，最后补出中间两个点。', L5:'例如，起点高 −2、终点高 4，总高度差是 4 − (−2) = 6。中间怎样走，由各段的条件决定。'}
    },
    'GH-02-K01': {
      title:'显示器重新校准',
      keyFact:'附近两侧分别从 8.6 和 9.4 靠近 9，校准后的点值为 −5。',
      prompt:'原设备在 x=2 附近的输出趋向 5，恰好 x=2 时读数为 −2。新设备将每个输出 y 转换为 2y−1。判断新设备的附近趋势和这一刻的真实读数。',
      table:[['位置','左侧接近','恰好在点上','右侧接近'],['原读数','4.8','−2','5.2']],
      fields:[number('limit','附近趋势'),number('point','这一刻的读数')],
      correct:a=>a.limit===9&&a.point===-5,
      feedback:'附近的输出分别转换为 8.6 和 9.4，继续靠近 9。点上的 −2 单独转换为 −5。',
      answer:'趋向 9，点值为 −5。',
      invitation:'换个显示器校准规则，附近的趋势和这一刻的读数会怎么变？',
      hints:{L2:'把目标点上的值与附近的趋势分开处理。', L3:'先把校准规则用在附近输出所靠近的数上，再用它计算目标点本身的读数。', L5:'例如，校准规则是 3y + 2，原读数趋向 4 时，新读数就会趋向 14。目标点的读数可以另外代入。'}
    },
    'GH-02-K02': {
      title:'两侧读数的平均会怎样',
      keyFact:'对称取样的平均趋向 3，原信号的左、右极限分别是 2 和 4。',
      prompt:'原信号在同一个目标位置的左侧趋向 2、右侧趋向 4。新设备每次在左右对称位置各取一个读数，再求平均。距离不断缩小时，平均读数趋向多少？这能说明原信号的双侧极限存在吗？',
      fields:[number('mean','平均读数的趋势'),choice('exists','原信号的双侧极限',[['yes','存在，两次读数的平均有固定趋势'],['no','不存在，两侧原读数趋向不同的数']])],
      correct:a=>a.mean===3&&a.exists==='no',
      feedback:'新设备平均的是两个不同位置的值，平均值趋向 3。原信号自身的左右极限仍分别为 2 和 4。',
      answer:'平均趋向 3；原信号双侧极限不存在。',
      invitation:'如果把左右两个读数取平均，能据此判断原信号的双侧极限吗？',
      hints:{L2:'分清平均后的信号和原来的信号。', L3:'先求左右两侧趋向值的平均，再回到原信号，检查它的两侧是否趋向同一个数。', L5:'例如，两个读数分别趋向 6 和 10。平均读数趋向 8，但原来的两侧读数仍趋向不同的数。'}
    },
    'GH-02-K03': {
      title:'从单点修复到规则修复',
      keyFact:'调整后左侧、右侧与点值都需要等于 3。',
      prompt:'一个信号左侧趋向 3、右侧趋向 5，目标点实测值为 1。现在你可以给右侧所有读数统一加一个数，也可以替换目标点的值。怎样让三项一致？',
      fields:[number('offset','右侧统一加上的数',-8,8),number('point','替换后的目标点值',-8,8)],
      graph:'repair', initial:{offset:'0',point:'1'},
      correct:a=>a.offset===-2&&a.point===3,
      feedback:'左侧保持 3。让右侧的 5 加上 −2 后也趋向 3，再让目标点取值 3，三项就一致了。',
      answer:'右侧加 −2，点值改为 3。',
      invitation:'如果连一侧的规则也能改，你能补上原来只改点值补不上的断口吗？',
      hints:{L2:'把左侧的趋势当成固定的参照。', L3:'先找一个数，让右侧趋向值加上它后与左侧一致，再决定目标点应该取什么值。', L5:'例如，要让原本趋向 7 的读数改为趋向 6，可以把这一侧每个读数都减 1。'}
    }
  };
  function grade(point, raw) {
    const task=tasks[point];
    if(!task||!raw||typeof raw!=='object')return null;
    const answer={};
    for(const field of task.fields){
      const value=raw[field.id];
      if(value==null||String(value).trim()==='')return null;
      if(field.type==='number'||field.id==='k'){
        const numeric=Number(value);
        if(!Number.isFinite(numeric)||(field.min!=null&&numeric<field.min)||(field.max!=null&&numeric>field.max))return null;
        if(field.type==='choice'&&!field.options.some(o=>o[0]===String(value)))return null;
        answer[field.id]=numeric;
      }else{
        if(!field.options.some(o=>o[0]===String(value)))return null;
        answer[field.id]=String(value);
      }
    }
    return {correct:task.correct(answer),answer};
  }
  function guidance(point, level, followup=false) {
    const task=tasks[point];
    if(!task)return null;
    if(followup)return task.followup||'挑一个还没核对的条件，写下代入前后的两个结果，再比较它们。';
    return task.hints?.[level]||'试着把刚学的关系用到一道新题里。';
  }
  return Object.freeze({version,tasks,grade,guidance});
});
