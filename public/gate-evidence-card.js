import {describeGateComparison} from './gate-comparison.js';
import {GATE_COMPARISON_SNAPSHOT as snapshot} from './gate-comparison-snapshot.js';
import {MAM_GATE_AUDIT} from './torah-mam-gates-audit.js';
import {gateAtlasHref,gateAuditHref} from './gate-links.js';

export const GATE_EVIDENCE_CARD_SCHEMA='lumina-gate-evidence-card-0.1';

// A deterministic, public-data-only study card, constructed from the same
// pinned evidence as the visible selected-gate comparison. The chosen
// direction is a study focus; neither directional evidence record is omitted.
export function createGateEvidenceCard(first,second,focus='forward'){
  const comparison=describeGateComparison(first,second);
  if(!comparison)throw new RangeError('A distinct canonical gate is required.');
  if(focus!=='forward'&&focus!=='reverse')throw new RangeError('Select either canonical direction.');
  const {identity,directions,source}=comparison;
  const selected=directions[focus==='forward'?0:1];
  const corpusUrl=`https://github.com/bdenckla/MAM-basics/tree/${source.torah.pin}/MAM-simple`;
  const ivritBase=`https://github.com/Richardatf/IvritCode`;
  const qecBase=`https://github.com/Richardatf/QuantumEtzChaim`;
  return {
    schema:GATE_EVIDENCE_CARD_SCHEMA,
    identity:{...identity},
    selectedDirection:{focus,from:selected.from,to:selected.to,orderedPair:`${selected.from}→${selected.to}`},
    evidenceClasses:{
      torahText:{
        evidenceClass:'observed-pinned-torah-adjacency',
        edition:'Miqra according to the Masorah (MAM-simple)',
        sourceCommit:source.torah.pin,
        corpusSha256:source.torah.corpusSha256,
        sourceUrl:corpusUrl,
        license:'CC BY-SA 4.0',
        licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',
        method:'Adjacent distinct normalized letters within the same text atom only; final forms folded; marks omitted; no crossing spaces, maqaf, punctuation or verse boundaries.',
        limitation:'Independent recount passed; scholarly review pending. Textual frequency is not a computational trace or evidence of QEC rule approval.',
        projections:['qere','ketiv'].map(projection=>({
          dataset:`Torah-${projection}`,
          projection,
          projectionLabel:projection==='qere'?'read':'written',
          corpusStats:{...MAM_GATE_AUDIT[`Torah-${projection}`].stats},
          directions:directions.map(row=>({from:row.from,to:row.to,count:row.torah[projection]}))
        }))
      },
      ivritCode:{
        evidenceClass:'sampled-local-classical-executed-instruction-adjacency',
        engine:source.ivrit.engine,
        sourceCommit:source.ivrit.commit,
        registryChecksum:source.ivrit.registryChecksum,
        registrySha256:source.ivrit.registrySha256,
        sourceUrl:`${ivritBase}/tree/${source.ivrit.commit}/packages/core`,
        analysisUrl:`${ivritBase}/blob/${source.ivrit.commit}/packages/analysis/src/index.ts`,
        method:source.ivrit.method,
        limitation:'The counts apply only to these eight seeded local classical VM reference runs; zero means absent in this sample, not impossible or unsupported.',
        sampleRunCount:source.runCount,
        sampleRuns:snapshot.programs.map(program=>({id:program.id,source:program.source,seed:program.seed,executedLetters:program.executedLetters,steps:program.steps})),
        directions:directions.map(row=>({from:row.from,to:row.to,count:row.ivrit.count,witnesses:row.ivrit.occurrences.map(witness=>({...witness}))}))
      },
      qec:{
        evidenceClass:'pinned-symbolic-directional-rule-status',
        profile:source.qec.profile,
        sourceCommit:source.qec.commit,
        profileSha256:source.qec.profileSha256,
        sourceUrl:`${qecBase}/blob/${source.qec.commit}/specifications/qec-gate-rules-v0.1.json`,
        method:'Directional approval is taken from the pinned QEC symbolic rule profile; evidence references use zero-based gate indices.',
        limitation:'An approved symbolic rule is not a textual-frequency conclusion, new QEC machine replay, or proof of quantum-hardware execution.',
        directions:directions.map(row=>({from:row.from,to:row.to,status:row.qec.status,executable:row.qec.executable,composition:row.qec.composition,witness:row.qec.evidence?{...row.qec.evidence}:null}))
      }
    },
    researchContext:{
      note:'These evidence classes answer distinct questions. They do not establish a mystical meaning or quantum-hardware execution. This record contains only public pinned reference data, not personal notes or a new run.',
      localStudyRoutes:{
        gateAtlas:gateAtlasHref(identity.left,identity.right),
        torahQere:gateAuditHref(identity.left,identity.right,'Torah-qere'),
        torahKetiv:gateAuditHref(identity.left,identity.right,'Torah-ketiv')
      }
    }
  };
}

export function serializeGateEvidenceCard(card){
  return JSON.stringify(card,null,2)+'\n';
}

export function formatGateStudyCard(card){
  const {identity,selectedDirection,evidenceClasses:classes,researchContext:context}=card;
  const {torahText:torah,ivritCode:ivrit,qec}=classes;
  const lines=[
    'LUMINANEXUS — GATE RESEARCH STUDY CARD',
    card.schema,
    `Canonical ID: ${identity.id} | Atlas gate ${identity.atlasNumber} | IvritCode pair ${identity.ivritPairId} (zero-based index ${identity.ivritIndex})`,
    `Selected study direction: ${selectedDirection.orderedPair} (canonical ${selectedDirection.focus}); both directions are recorded below.`,
    '',
    '1. TORAH TEXT — observed pinned text adjacency',
    `Edition: ${torah.edition} | ${torah.license}`,
    `Source commit: ${torah.sourceCommit}`,
    `Corpus SHA-256: ${torah.corpusSha256}`,
    torah.sourceUrl,torah.method,torah.limitation
  ];
  for(const projection of torah.projections){
    const stats=projection.corpusStats;
    lines.push(
      '',
      `${projection.dataset} (${projection.projectionLabel}): ${stats.verses} verses; ${stats.atoms} atoms; ${stats.letters} letters; ${stats.eligible_transitions} eligible transitions; ${stats.distinct_pair_transitions} distinct-letter transitions; ${stats.repeated_letter_transitions} repeated-letter transitions; recount: ${stats.independent_recount}.`,
      ...projection.directions.map(row=>`  ${row.from}→${row.to}: ${row.count}`)
    );
  }
  lines.push(
    '',
    '2. IVRITCODE — sampled local classical instruction trace',
    `Engine: ${ivrit.engine} | Source commit: ${ivrit.sourceCommit}`,
    `Registry checksum: ${ivrit.registryChecksum} | Registry SHA-256: ${ivrit.registrySha256}`,
    ivrit.sourceUrl,ivrit.analysisUrl,ivrit.method,ivrit.limitation,
    `Sample reference runs (${ivrit.sampleRunCount}):`
  );
  for(const run of ivrit.sampleRuns)lines.push(`  ${run.id} | source ${run.source} | seed ${run.seed} | executed ${run.executedLetters} | ${run.steps} steps`);
  for(const direction of ivrit.directions){
    lines.push(`${direction.from}→${direction.to}: ${direction.count} sampled occurrence(s)`);
    for(const witness of direction.witnesses)lines.push(`  ${witness.programId} | source ${witness.source} | seed ${witness.seed} | steps ${witness.fromStep}–${witness.toStep}`);
    if(!direction.witnesses.length)lines.push('  No occurrence in this finite sample.');
  }
  lines.push(
    '',
    '3. QEC — pinned symbolic directional rule status',
    `Profile: ${qec.profile} | Source commit: ${qec.sourceCommit}`,
    `Profile SHA-256: ${qec.profileSha256}`,
    qec.sourceUrl,qec.method,qec.limitation
  );
  for(const direction of qec.directions){
    lines.push(`${direction.from}→${direction.to}: ${direction.status} | executable in profile: ${direction.executable?'yes':'no'}${direction.composition?` | composition: ${direction.composition}`:''}`);
    lines.push(direction.witness?`  Rule witness: ${direction.witness.programId} | gate index ${direction.witness.gateIndex} (zero-based)`:'  No cited approved directional rule in this snapshot.');
  }
  lines.push(
    '',
    'RESEARCH BOUNDARY',
    context.note,
    'Local study routes (same site):',
    `  Gate Atlas: ${context.localStudyRoutes.gateAtlas}`,
    `  Torah qere audit: ${context.localStudyRoutes.torahQere}`,
    `  Torah ketiv audit: ${context.localStudyRoutes.torahKetiv}`,
    ''
  );
  return lines.join('\n');
}

export function gateEvidenceDownload(card,format){
  const basename=`${card.identity.id}-${card.selectedDirection.focus}-evidence`;
  if(format==='json')return {filename:`${basename}.json`,mime:'application/json;charset=utf-8',text:serializeGateEvidenceCard(card)};
  if(format==='text')return {filename:`${basename}.txt`,mime:'text/plain;charset=utf-8',text:formatGateStudyCard(card)};
  throw new RangeError('Choose JSON or text.');
}
