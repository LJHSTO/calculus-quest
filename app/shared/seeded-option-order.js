(function(root){
  'use strict';
  function hash(text){
    let value=2166136261;
    for(const char of text)value=Math.imul(value^char.codePointAt(0),16777619);
    value^=value>>>16;
    value=Math.imul(value,0x85ebca6b);
    return (value^(value>>>13))>>>0;
  }
  function shuffle(options,seed,key=option=>option.value??option.id){
    return options.map(option=>({option,rank:hash(JSON.stringify([...seed,key(option)]))}))
      .sort((a,b)=>a.rank-b.rank).map(row=>row.option);
  }
  function verification(options,{learner,itemId,point,level,attempt=0,correctValue}){
    const choices=shuffle(options.filter(o=>o.value!=='__unknown__'),[learner,itemId,level,attempt]);
    const index=choices.findIndex(o=>o.value===correctValue);
    if(index>=0){
      const [correct]=choices.splice(index,1);
      // Reconstruct the earlier slots so reloads preserve the order and consecutive checks differ.
      let slot=hash(JSON.stringify([learner,point]))%(choices.length+1);
      for(let i=1;i<=attempt&&choices.length;i++){
        const candidate=hash(JSON.stringify([learner,point,i]))%choices.length;
        slot=candidate+(candidate>=slot?1:0);
      }
      choices.splice(slot,0,correct);
    }
    return [...choices,...options.filter(o=>o.value==='__unknown__')];
  }
  const api=Object.freeze({hash,shuffle,verification});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SeededOptionOrder=api;
})(globalThis);
