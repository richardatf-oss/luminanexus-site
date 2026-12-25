// Descriptive per-verse ELS search, not evidence of intentional encoding.
// The probability model assumes independent letters and a Poisson count;
// overlapping windows and textual structure violate those assumptions.
export const ELS_MODEL='els-poisson-screen-v2';
const LOG_TWO_PI=Math.log(2*Math.PI);
function logMass(k,lambda){
  if(k===0)return -lambda;
  if(k<256){
    let logFact=0;
    for(let i=2;i<=k;i++)logFact+=Math.log(i);
    return k*Math.log(lambda)-lambda-logFact;
  }
  const inv=1/k,inv2=inv*inv;
  const stirlingError=inv/12-inv*inv2/360+inv*inv2*inv2/1260;
  const delta=(k-lambda)/lambda;
  const logRatio=Math.abs(delta)<0.5?Math.log1p(delta):Math.log(k/lambda);
  return k-lambda-k*logRatio-0.5*(LOG_TWO_PI+Math.log(k))-stirlingError;
}
export function poissonUpper(k,lambda){
  if(!Number.isSafeInteger(k)||k<0||!Number.isFinite(lambda)||lambda<0)throw Error('Invalid Poisson parameters.');
  if(k===0)return 1;
  if(lambda===0)return 0;
  // Sum away from the mode, beginning with a unit-scaled PMF at the
  // boundary. This avoids exp(-lambda) underflow and 1-CDF cancellation.
  let term=1,sum=1;
  if(k>lambda){
    for(let n=k+1;term>0;n++){
      term*=lambda/n;sum+=term;
      if(term<=sum*Number.EPSILON/4)break;
    }
    return Math.min(1,Math.exp(logMass(k,lambda)+Math.log(sum)));
  }
  for(let n=k-1;n>0;n--){
    term*=n/lambda;sum+=term;
    if(term<=sum*Number.EPSILON/4)break;
  }
  return Math.max(0,Math.min(1,-Math.expm1(logMass(k-1,lambda)+Math.log(sum))));
}
export function elsPlan(verses,needle,maxWanted,direction){
  if(needle.length<2||!Number.isSafeInteger(maxWanted)||maxWanted<2||maxWanted>100||!['forward','backward','both'].includes(direction))throw Error('Invalid sequence experiment.');
  let maxPossible=0,totalLetters=0;
  const freq=new Map();
  for(const v of verses){
    maxPossible=Math.max(maxPossible,Math.floor((v.letters.length-1)/(needle.length-1)));
    for(const letter of v.letters){freq.set(letter,(freq.get(letter)||0)+1);totalLetters++;}
  }
  const phraseProb=[...needle].reduce((p,l)=>p*(freq.get(l)||0)/Math.max(totalLetters,1),1);
  const maxSkip=Math.min(maxWanted,maxPossible),directions=direction==='both'?['forward','backward']:[direction],hypotheses=[];
  for(let skip=2;skip<=maxSkip;skip++)for(const dir of directions)hypotheses.push({skip,direction:dir});
  return {maxPossible,maxSkip,phraseProb,totalLetters,hypotheses};
}
export function scanElsHypothesis(verses,needle,{skip,direction},phraseProb,limit=100){
  let opportunities=0,matches=0;
  const shown=[];
  const reversed=direction==='backward';
  for(const v of verses){
    const last=v.letters.length-1-(needle.length-1)*skip;
    if(last<0)continue;
    opportunities+=last+1;
    for(let start=0;start<=last;start++){
      let ok=true;
      for(let k=0;k<needle.length;k++){
        if(v.letters[start+(reversed?needle.length-1-k:k)*skip]!==needle[k]){ok=false;break;}
      }
      if(ok){
        matches++;
        if(shown.length<limit)shown.push({ref:v.ref,text:v.text,positions:[...needle].map((_,k)=>start+(reversed?needle.length-1-k:k)*skip+1),source:v.source});
      }
    }
  }
  const lambda=opportunities*phraseProb;
  return {skip,direction,opportunities,matches,lambda,rawP:poissonUpper(matches,lambda),shown};
}
