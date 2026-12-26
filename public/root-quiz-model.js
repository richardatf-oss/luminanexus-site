// Finite, deterministic study rounds over curated examples. No learner storage.
export const ROOT_ROUND_SIZE=10;

export function buildRootQuizDeck(families) {
  const cards=[];
  const longest=Math.max(0,...families.map(f=>f.words.length));
  // Interleave families so a learner has to identify roots, rather than
  // answering several consecutive examples from the same family.
  for(let column=0;column<longest;column++){
    for(let familyIndex=0;familyIndex<families.length;familyIndex++){
      const family=families[familyIndex];
      if(!family.words[column])continue;
      const index=cards.length;
      const distractors=families.filter(f=>f!==family);
      const offset=(index*7)%distractors.length;
      const choices=[family,distractors[offset],distractors[(offset+4)%distractors.length]];
      const shift=index%3;
      cards.push({id:family.root+':'+column,family,word:family.words[column],
        choices:choices.slice(shift).concat(choices.slice(0,shift))});
    }
  }
  return cards;
}
export function buildRootQuizRounds(cards) {
  const rounds=[];
  for(let i=0;i<cards.length;i+=ROOT_ROUND_SIZE)rounds.push(cards.slice(i,i+ROOT_ROUND_SIZE));
  return rounds;
}

export function startRootQuiz(cards) {
  if(!cards.length||new Set(cards.map(card=>card.id)).size!==cards.length)throw Error('A study round requires distinct cards.');
  return {cards,index:0,results:cards.map(()=>({solved:false,skipped:false,hadError:false})),complete:false};
}

export function answerRootQuiz(state,root) {
  if(state.complete||state.results[state.index].solved||
    !state.cards[state.index].choices.some(f=>f.root===root))return state;
  const result=state.results[state.index];
  const correct=state.cards[state.index].family.root===root;
  return {...state,results:state.results.map((r,i)=>i===state.index?{
    ...result,solved:correct,hadError:result.hadError||!correct
  }:r)};
}

export function advanceRootQuiz(state) {
  if(state.complete)return state;
  const result=state.results[state.index];
  const results=state.results.map((r,i)=>i===state.index&&!result.solved?{...r,skipped:true}:r);
  return state.index===state.cards.length-1
    ? {...state,results,complete:true}
    : {...state,results,index:state.index+1};
}

export function summarizeRootQuiz(state) {
  return {
    size:state.cards.length,
    solved:state.results.filter(r=>r.solved).length,
    skipped:state.results.filter(r=>r.skipped).length,
    completed:state.results.filter(r=>r.solved||r.skipped).length,
    missed:state.cards.filter((_,i)=>state.results[i].hadError||state.results[i].skipped)
  };
}
