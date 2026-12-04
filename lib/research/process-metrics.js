'use strict';
const rate=(n,d)=>d?n/d:null;
function computeProcessMetrics(rows=[],nested=false){
 const offered=rows.filter(r=>r.offered!==false),accepted=offered.filter(r=>r.resolution==='accepted').length,declined=offered.filter(r=>['declined','dismissed','postponed','paused','disabled'].includes(r.resolution)).length,ignored=offered.length-accepted-declined;
 const times=offered.filter(r=>Number.isFinite(r.offeredAt)&&Number.isFinite(r.nextActionAt)&&r.nextActionAt>=r.offeredAt).map(r=>r.nextActionAt-r.offeredAt).sort((a,b)=>a-b);
 const result={offered:offered.length,accepted,declined,ignored,acceptRate:rate(accepted,offered.length),declineRate:rate(declined,offered.length),ignoreRate:rate(ignored,offered.length),helpAppropriateness:rate(accepted,offered.length),interruptionCostMs:{samples:times.length,meanMs:times.length?times.reduce((a,b)=>a+b,0)/times.length:null,medianMs:times.length?times[Math.floor(times.length/2)]:null},unavailable:{hintJustificationScoring:'理由正确性需要依据量规判分'}};
 if(!nested)for(const [key,field] of [['byProactivityLevel','proactivityLevel'],['byCondition','condition']])result[key]=Object.fromEntries([...new Set(offered.map(r=>r[field]||'unknown'))].map(value=>[value,computeProcessMetrics(offered.filter(r=>(r[field]||'unknown')===value),true)]));return result;
}
function computeHintJustification(rows=[]){const accepted=rows.filter(r=>r.resolution==='accepted'),prompted=accepted.filter(r=>r.justificationRequested!==false),provided=prompted.filter(r=>typeof r.justification==='string'&&r.justification.trim()),substantive=provided.filter(r=>r.justification.trim().length>=8);return {accepted:accepted.length,prompted:prompted.length,provided:provided.length,substantive:substantive.length,providedRate:rate(provided.length,prompted.length),substantiveRate:rate(substantive.length,prompted.length),needsRubricScoring:substantive.length};}
module.exports={computeProcessMetrics,computeHintJustification};
