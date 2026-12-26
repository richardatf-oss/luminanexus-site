import test from 'node:test';
import assert from 'node:assert/strict';
import {families} from '../public/root-explorer-data.js';
import {buildRootQuizDeck,buildRootQuizRounds,startRootQuiz,answerRootQuiz,advanceRootQuiz,summarizeRootQuiz} from '../public/root-quiz-model.js';

const deck=buildRootQuizDeck(families), rounds=buildRootQuizRounds(deck);
test('all 145 attested examples appear exactly once in varied bounded rounds',()=>{
  assert.equal(deck.length,145);
  assert.equal(new Set(deck.map(card=>card.id)).size,145);
  assert.equal(new Set(deck.map(card=>card.word[0].normalize('NFC'))).size,145);
  assert.equal(rounds.length,15);
  assert.deepEqual(rounds.map(r=>r.length),[...Array(14).fill(10),5]);
  assert.equal(new Set(rounds[0].map(card=>card.family.root)).size,10);
  for(const card of deck){
    assert.equal(new Set(card.choices.map(f=>f.root)).size,3);
    assert.ok(card.choices.includes(card.family));
    assert.ok(card.family.words.includes(card.word));
  }
});
test('incorrect attempts are retriable, wrong/skipped cards separately reviewed, duplicate answers do not inflate score',()=>{
  let state=startRootQuiz(rounds[0]);
  const first=state.cards[0],wrong=first.choices.find(f=>f!==first.family);
  state=answerRootQuiz(state,wrong.root);
  assert.equal(summarizeRootQuiz(state).solved,0);
  state=answerRootQuiz(state,first.family.root);
  assert.equal(summarizeRootQuiz(state).solved,1);
  assert.equal(answerRootQuiz(state,first.family.root),state);
  state=advanceRootQuiz(state);
  state=advanceRootQuiz(state);
  while(!state.complete){
    state=answerRootQuiz(state,state.cards[state.index].family.root);
    state=advanceRootQuiz(state);
  }
  assert.equal(advanceRootQuiz(state),state);
  assert.equal(answerRootQuiz(state,first.family.root),state);
  const complete=summarizeRootQuiz(state);
  assert.deepEqual([complete.solved,complete.skipped,complete.completed],[9,1,10]);
  assert.deepEqual(complete.missed.map(c=>c.id),rounds[0].slice(0,2).map(c=>c.id));
  let review=startRootQuiz(complete.missed);
  while(!review.complete){
    review=answerRootQuiz(review,review.cards[review.index].family.root);
    review=advanceRootQuiz(review);
  }
  assert.deepEqual(summarizeRootQuiz(review),{size:2,solved:2,skipped:0,completed:2,missed:[]});
  assert.deepEqual(summarizeRootQuiz(state),complete);
});
test('final five-word round ends, skip is not solved, no automatic wrap',()=>{
  let state=startRootQuiz(rounds.at(-1));
  for(let i=0;i<5;i++)state=advanceRootQuiz(state);
  assert.equal(state.complete,true);
  assert.equal(state.index,4);
  assert.deepEqual(summarizeRootQuiz(state),{size:5,solved:0,skipped:5,completed:5,missed:rounds.at(-1)});
  assert.equal(advanceRootQuiz(state),state);
  assert.throws(()=>startRootQuiz([]));
  assert.throws(()=>startRootQuiz([deck[0],deck[0]]));
});
