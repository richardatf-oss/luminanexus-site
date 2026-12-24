import {MAM_GATE_AUDIT} from './torah-mam-gates-audit.js';
import {MAM_PIN,MAM_OFFLINE_CORPUS_SHA256} from './torah-corpus-mam-manifest.js';
import {GATE_COMPARISON_SNAPSHOT as evidence} from './gate-comparison-snapshot.js';

import {GATE_ALPHABET,canonicalGateIdentity} from "./gate-links.js";
export {GATE_ALPHABET,canonicalGateIdentity};

export function describeGateComparison(first,second){
  const identity=canonicalGateIdentity(first,second);
  if(!identity)return null;
  const directions=[[identity.left,identity.right],[identity.right,identity.left]].map(([from,to])=>{
    const a=GATE_ALPHABET.indexOf(from),b=GATE_ALPHABET.indexOf(to);
    const occurrences=evidence.programs.flatMap(program=>program.occurrences
      .filter(row=>row.left===from&&row.right===to)
      .map(row=>({programId:program.id,source:program.source,seed:program.seed,fromStep:row.startInstruction+1,toStep:row.endInstruction+1})));
    const rule=evidence.qec.explicitDirections[`${from}→${to}`]??{status:evidence.qec.defaultRule.status,executable:false,composition:null,evidence:null};
    return {from,to,torah:{qere:MAM_GATE_AUDIT['Torah-qere'].counts[a][b],ketiv:MAM_GATE_AUDIT['Torah-ketiv'].counts[a][b]},ivrit:{count:occurrences.length,occurrences},qec:{...rule}};
  });
  return {identity,directions,source:{
    torah:{edition:'MAM-simple',pin:MAM_PIN,corpusSha256:MAM_OFFLINE_CORPUS_SHA256,verses:MAM_GATE_AUDIT['Torah-qere'].stats.verses},
    ivrit:evidence.ivrit,
    qec:{commit:evidence.qec.commit,profile:evidence.qec.profile,profileSha256:evidence.qec.profileSha256},
    runCount:evidence.programs.length
  }};
}

function element(tag,value){
  const node=document.createElement(tag);node.textContent=value;return node;
}
function words(value){return value.toLocaleString('en-US');}

export function renderGateComparison(container,first,second,names){
  const result=describeGateComparison(first,second);
  if(!container||!result)return;
  const {identity,directions,source}=result;
  const fragment=document.createDocumentFragment();
  const id=element('p',`Shared ID: ${identity.id} · Atlas gate ${identity.atlasNumber} · IvritCode pair `);
  id.className='source';
  const pair=document.createElement('bdi');pair.dir='ltr';
  const firstGlyph=element('bdi',identity.left),secondGlyph=element('bdi',identity.right);
  for(const node of [firstGlyph,secondGlyph]){node.lang='he';node.dir='rtl';}
  pair.append(firstGlyph,document.createTextNode('-'),secondGlyph);
  id.append(pair,document.createTextNode(` (index ${identity.ivritIndex})`));
  fragment.append(id);
  for(const direction of directions){
    const card=document.createElement('div');card.className='gate-evidence-direction';
    const title=element('h4',`${names[direction.from]} → ${names[direction.to]}`);
    const glyph=document.createElement('bdi');glyph.dir='ltr';
    const fromGlyph=element('bdi',direction.from),toGlyph=element('bdi',direction.to);
    for(const node of [fromGlyph,toGlyph]){node.lang='he';node.dir='rtl';}
    glyph.append(fromGlyph,document.createTextNode(' → '),toGlyph);
    title.append(document.createTextNode(' · '),glyph);
    card.append(title);
    const metrics=document.createElement('dl');
    metrics.append(element('dt','Torah text'),element('dd',`Qere (read): ${words(direction.torah.qere)} · ketiv (written): ${words(direction.torah.ketiv)}`));
    metrics.append(element('dt','IvritCode local trace'),element('dd',`${direction.ivrit.count} distinct adjacent executed-letter occurrence${direction.ivrit.count===1?'':'s'} in ${source.runCount} reference runs.`));
    if(direction.ivrit.occurrences.length){
      const witnesses=document.createElement('ul');witnesses.className='source';
      for(const occurrence of direction.ivrit.occurrences){
        const row=element('li',`${occurrence.programId} · steps ${occurrence.fromStep}–${occurrence.toStep}`);witnesses.append(row);
      }
      metrics.lastElementChild.append(witnesses);
    }else metrics.lastElementChild.append(element('p','A zero is limited to this small sample.'));
    const rule=direction.qec;
    const status=rule.status==='approved'?`Approved · ${rule.composition}`:(rule.status==='rejected'?'Rejected':'Reserved · not executable');
    const ruleValue=element('dd',status);
    if(rule.evidence)ruleValue.append(element('p',`QEC rule witness: ${rule.evidence.programId} · gate index ${rule.evidence.gateIndex} (zero-based).`));
    else ruleValue.append(element('p','No cited approved directional rule in this snapshot.'));
    metrics.append(element('dt','QEC rule profile'),ruleValue);card.append(metrics);fragment.append(card);
  }
  container.replaceChildren(fragment);
}
