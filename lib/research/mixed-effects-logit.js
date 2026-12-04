'use strict';
const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>sum(a)/a.length;
function inverse(matrix){
  const n=matrix.length,a=matrix.map((row,i)=>[...row,...Array.from({length:n},(_,j)=>+(i===j))]);
  for(let j=0;j<n;j++){
    let pivot=j;for(let i=j+1;i<n;i++)if(Math.abs(a[i][j])>Math.abs(a[pivot][j]))pivot=i;
    if(Math.abs(a[pivot][j])<1e-10)throw Error('设计矩阵奇异或共线');
    [a[j],a[pivot]]=[a[pivot],a[j]];const divisor=a[j][j];a[j]=a[j].map(x=>x/divisor);
    for(let i=0;i<n;i++)if(i!==j){const k=a[i][j];a[i]=a[i].map((x,c)=>x-k*a[j][c]);}
  }return a.map(row=>row.slice(n));
}
const multiply=(a,b)=>a.map(row=>b[0].map((_,j)=>sum(row.map((v,k)=>v*b[k][j]))));
function logGamma(z){const c=[676.5203681218851,-1259.1392167224028,771.3234287776531,-176.6150291621406,12.507343278686905,-.13857109526572012,9.984369578019572e-6,1.5056327351493116e-7];if(z<.5)return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z))-logGamma(1-z);z--;let x=.9999999999998099;for(let i=0;i<c.length;i++)x+=c[i]/(z+i+1);const t=z+c.length-.5;return .5*Math.log(2*Math.PI)+(z+.5)*Math.log(t)-t+Math.log(x);}
function betaFraction(a,b,x){let c=1,d=1-(a+b)*x/(a+1);d=1/(Math.abs(d)<1e-30?1e-30:d);let h=d;for(let m=1;m<=200;m++){let aa=m*(b-m)*x/((a+2*m-1)*(a+2*m));d=1+aa*d;c=1+aa/c;d=1/(Math.abs(d)<1e-30?1e-30:d);if(Math.abs(c)<1e-30)c=1e-30;h*=d*c;aa=-(a+m)*(a+b+m)*x/((a+2*m)*(a+2*m+1));d=1+aa*d;c=1+aa/c;d=1/(Math.abs(d)<1e-30?1e-30:d);if(Math.abs(c)<1e-30)c=1e-30;const delta=d*c;h*=delta;if(Math.abs(delta-1)<3e-14)break;}return h;}
function beta(x,a,b){if(x<=0)return 0;if(x>=1)return 1;const f=Math.exp(logGamma(a+b)-logGamma(a)-logGamma(b)+a*Math.log(x)+b*Math.log1p(-x));return x<(a+1)/(a+b+2)?f*betaFraction(a,b,x)/a:1-f*betaFraction(b,a,1-x)/b;}
function tail(t,df){if(!Number.isFinite(t))return 0;if(df>0)return beta(df/(df+t*t),df/2,.5);const x=Math.abs(t)/Math.sqrt(2),v=1/(1+.3275911*x);return Math.max(0,Math.min(1,(((((1.061405429*v-1.453152027)*v)+1.421413741)*v-.284496736)*v+.254829592)*v*Math.exp(-x*x)));}
function tCritical95(df){if(!(df>0))return 1.959963984540054;let lo=0,hi=1000;for(let i=0;i<80;i++){const m=(lo+hi)/2;if(tail(m,df)>.05)lo=m;else hi=m;}return (lo+hi)/2;}
function fitLogit({y,x,names=[],cluster=null}){
  if(!Array.isArray(y)||!Array.isArray(x)||y.length!==x.length||!y.length||cluster&&cluster.length!==y.length)throw Error('长度不一致');
  const n=y.length,k=x[0].length;if(x.some(r=>r.length!==k||r.some(v=>!Number.isFinite(v)))||y.some(v=>v!==0&&v!==1))throw Error('无效观测');
  inverse(Array.from({length:k},(_,a)=>Array.from({length:k},(_,b)=>sum(x.map(row=>row[a]*row[b])))));
  const penalty=1e-6;
  let coefficients=Array(k).fill(0),information,predicted,converged=false;
  const update=()=>{
    predicted=x.map(row=>1/(1+Math.exp(-sum(row.map((v,j)=>v*coefficients[j])))));
    information=Array.from({length:k},(_,a)=>Array.from({length:k},(_,b)=>{
      return sum(x.map((row,i)=>row[a]*row[b]*Math.max(1e-12,predicted[i]*(1-predicted[i]))))+(a===b?penalty:0);
    }));
  };
  for(let iteration=0;iteration<100;iteration++){update();const inv=inverse(information),score=Array.from({length:k},(_,a)=>sum(x.map((row,i)=>row[a]*(y[i]-predicted[i])))-penalty*coefficients[a]);const step=inv.map(row=>sum(row.map((v,j)=>v*score[j])));coefficients=coefficients.map((v,j)=>v+step[j]);if(Math.max(...step.map(Math.abs))<1e-8){converged=true;break;}}
  if(!converged)throw Error('Logit 拟合未收敛，检查完全分离');update();const bread=inverse(information);let covariance=bread,clusters=null,df=0;
  if(cluster){const scores=new Map();for(let i=0;i<n;i++){if(!scores.has(cluster[i]))scores.set(cluster[i],Array(k).fill(0));const s=scores.get(cluster[i]);for(let j=0;j<k;j++)s[j]+=x[i][j]*(y[i]-predicted[i]);}clusters=scores.size;if(clusters<2||n<=k)throw Error('聚类或残差自由度不足');df=clusters-1;const correction=clusters/(clusters-1)*(n-1)/(n-k),meat=Array.from({length:k},(_,a)=>Array.from({length:k},(_,b)=>sum([...scores.values()].map(s=>s[a]*s[b]))*correction));covariance=multiply(multiply(bread,meat),bread);}
  const critical=tCritical95(df);return {n,clusters,converged,ridgePenalty:penalty,coefficients:coefficients.map((estimate,i)=>{const standardError=Math.sqrt(Math.max(0,covariance[i][i])),z=estimate/standardError;return {name:names[i]||String(i),estimate,standardError,z,p:tail(z,df),oddsRatio:Math.exp(estimate),oddsRatioCi:[Math.exp(estimate-critical*standardError),Math.exp(estimate+critical*standardError)]};})};
}
function pairedWithinSubject({rows=[]}={}){
  const people=new Map();for(const r of rows){if(!['rule','adaptive'].includes(r.condition)||![0,1].includes(r.outcome))continue;if(!people.has(r.studentId))people.set(r.studentId,{rule:[],adaptive:[]});people.get(r.studentId)[r.condition].push(r.outcome);}
  const differences=[...people.values()].filter(p=>p.rule.length&&p.adaptive.length).map(p=>mean(p.adaptive)-mean(p.rule)),students=differences.length;
  if(!students)return {students:0,meanDifference:null,df:0,sd:null,t:null,p:null,ci95:[null,null]};const difference=mean(differences),df=students-1,sd=df?Math.sqrt(sum(differences.map(x=>(x-difference)**2))/df):0,se=sd/Math.sqrt(students),t=se?difference/se:difference?Math.sign(difference)*Infinity:0,margin=tCritical95(df)*se;
  return {students,meanDifference:difference,df,sd,t,p:tail(t,df),ci95:[difference-margin,difference+margin]};
}
module.exports={fitLogit,pairedWithinSubject,tCritical95};
