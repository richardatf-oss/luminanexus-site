import { GARDEN_MODES, gardenDirection, gardenChoices, gardenDeck } from './word-garden-model.js';
(() => {
  const byId = (id) => document.getElementById(id);
  const lessonRange = byId('lesson-range');
  const startButton = byId('start-round');
  const setup = byId('game-setup');
  const roundPanel = byId('round-panel');
  const resultsPanel = byId('round-results');
  const choices = byId('answer-choices');
  const feedback = byId('answer-feedback');
  const reviewLink = byId('review-lesson');
  const nextButton = byId('next-word');
  const modeControl = byId("garden-mode");
  let mode = "read";
  let direction = "read";
  let responses = [];
  let stages = [];
  let activeStage;
  let deck = [];
  let questionIndex = 0;
  let blooms = 0;
  let answered = false;
  let previousCorrectPosition = -1;

  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function loadStages(data) {
    stages = data.stages || [];
    lessonRange.replaceChildren();
    for (const stage of stages) {
      const option = document.createElement('option');
      option.value = String(stage.throughLesson);
      option.textContent = `Bet Lesson ${stage.throughLesson}`;
      lessonRange.append(option);
    }
    if (!stages.length) throw new Error('No vocabulary stages were found.');
    lessonRange.disabled = false;
    startButton.disabled = false;
  }

  function buildChoiceCards(card) {
    const options=gardenChoices(activeStage.cards,card,direction,GARDEN_MODES[mode].choices);
    let correctPosition=options.findIndex(option=>option.correct);
    if(options.length>1&&correctPosition===previousCorrectPosition){
      const alternate=(correctPosition+1)%options.length;
      [options[correctPosition],options[alternate]]=[options[alternate],options[correctPosition]];correctPosition=alternate;
    }
    previousCorrectPosition=correctPosition;
    return options;
  }

  function updateProgress() {
    const completed = questionIndex + (answered ? 1 : 0);
    byId('round-progress').setAttribute('aria-valuenow', String(completed));
    byId('round-progress-fill').style.width = `${(completed / deck.length) * 100}%`;
    byId('round-score').textContent = `Garden: ${blooms} ${blooms === 1 ? 'bloom' : 'blooms'}`;
  }

  function showQuestion() {
    answered = false;
    const card = deck[questionIndex];
    direction=gardenDirection(mode,questionIndex);
    byId('round-counter').textContent = `Card ${questionIndex + 1} of ${deck.length}`;
    byId('lesson-source').textContent = `From Bet Lesson ${card.lessonId}`;
    const prompt=byId('hebrew-word');
    prompt.textContent=direction==='reverse'?card.meaning:card.hebrew;
    prompt.lang=direction==='reverse'?'en':'he';
    prompt.dir=direction==='reverse'?'ltr':'rtl';
    prompt.classList.toggle('is-passage',direction==='reverse'||/\s/u.test(card.hebrew));
    byId('garden-instruction').textContent=direction==='reverse'?'Read the English meaning. Choose the matching Hebrew word or phrase.':'Read from right to left, then choose the meaning.';
    choices.setAttribute('aria-label',direction==='reverse'?'Choose the Hebrew word or phrase':'Choose the word meaning');
    byId('round-progress').setAttribute('aria-valuemax',String(deck.length));
    byId('answer-choices').replaceChildren();
    feedback.hidden = true;
    feedback.textContent = '';
    reviewLink.hidden = true;
    nextButton.hidden = true;

    for (const choice of buildChoiceCards(card)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'wg-choice';
      button.textContent = choice.label;
      if(direction==='reverse'){button.lang='he';button.dir='rtl';button.classList.add('is-hebrew');}
      button.addEventListener('click', () => chooseAnswer(button, choice.correct, card));
      choices.append(button);
    }
    updateProgress();
    prompt.focus();
  }

  function chooseAnswer(selectedButton, correct, card) {
    if (answered) return;
    answered = true;
    if (correct) blooms += 1;
    responses.push({card,correct});
    for (const button of choices.querySelectorAll('button')) {
      button.disabled = true;
      if (button === selectedButton) button.classList.add(correct ? 'is-correct' : 'is-practice');
      if (button !== selectedButton && button.textContent === (direction==='reverse'?card.hebrew:card.meaning)) button.classList.add('is-correct');
    }
    const quote=document.createElement('bdi');
    quote.lang='he';quote.dir='rtl';quote.textContent=card.hebrew;
    feedback.replaceChildren(document.createTextNode(correct?'That is right. ':'Keep practicing. '),quote,
      document.createTextNode(` means ${card.meaning}.${correct?'':' You can review the lesson before playing again.'}`));
    feedback.className = `wg-feedback ${correct ? 'is-positive' : 'is-gentle'}`;
    feedback.hidden = false;
    reviewLink.href = `/bet-track.html#lesson-${card.lessonId}`;
    reviewLink.hidden = false;
    nextButton.textContent = questionIndex === deck.length - 1 ? 'See your garden' : 'Next card';
    nextButton.hidden = false;
    updateProgress();
    nextButton.focus();
  }

  function finishRound() {
    roundPanel.hidden = true;
    resultsPanel.hidden = false;
    byId('final-score').textContent = `${blooms} of ${deck.length} ${mode==='read'?'meanings':'cards'} matched`;
    byId('result-message').textContent = blooms === deck.length
      ? 'Wonderful reading. Your garden is full of blooms.'
      : 'Every card was useful practice. Review the missed cards, then grow another garden when you are ready.';
    const garden = byId('garden-blooms');
    garden.replaceChildren();
    responses.forEach(({correct}) => {
      const token = document.createElement('span');
      token.className = `wg-seed ${correct ? 'is-bloom' : 'is-seed'}`;
      token.setAttribute('aria-hidden', 'true');
      token.textContent = correct ? '✿' : '❋';
      garden.append(token);
    });
    byId('garden-blooms').setAttribute('aria-label', `${blooms} blooms and ${deck.length - blooms} seeds for practice`);
    const missed=responses.filter(item=>!item.correct).map(item=>item.card);
    const review=byId('practice-review'),list=byId('practice-list');
    list.replaceChildren();review.hidden=missed.length===0;
    for(const card of missed){
      const li=document.createElement('li'),word=document.createElement('bdi'),link=document.createElement('a');
      word.lang='he';word.dir='rtl';word.textContent=card.hebrew;
      link.href=`/bet-track.html#lesson-${card.lessonId}`;link.textContent=`Review Bet Lesson ${card.lessonId}`;
      li.append(word,document.createTextNode(` — ${card.meaning} · `),link);list.append(li);
    }
    byId('retry-missed').hidden=missed.length===0;
    byId('results-title').focus?.({preventScroll: true});
  }

  function beginRound(cards) {
    deck=shuffle(cards);
    questionIndex=0;blooms=0;responses=[];previousCorrectPosition=-1;
    setup.hidden=true;resultsPanel.hidden=true;roundPanel.hidden=false;
    showQuestion();
  }
  function startRound() {
    activeStage=stages.find(stage=>stage.throughLesson===Number(lessonRange.value));
    if(!activeStage||activeStage.cards.length<5)return;
    mode=modeControl.value;
    beginRound(gardenDeck(activeStage.cards,GARDEN_MODES[mode].length));
  }

  startButton.addEventListener('click', startRound);
  nextButton.addEventListener('click', () => {
    if (!answered) return;
    if (questionIndex === deck.length - 1) {
      finishRound();
      return;
    }
    questionIndex += 1;
    showQuestion();
  });
  byId('play-again').addEventListener('click', startRound);
  byId('retry-missed').addEventListener('click',()=>{
    const missed=responses.filter(item=>!item.correct).map(item=>item.card);
    if(missed.length)beginRound(missed);
  });
  byId('change-lesson-range').addEventListener('click',()=>{
    resultsPanel.hidden=true;roundPanel.hidden=true;setup.hidden=false;
    lessonRange.focus();
  });

  fetch('/word-garden-data.json', {cache: 'no-store'})
    .then((response) => {
      if (!response.ok) throw new Error('Vocabulary could not be loaded.');
      return response.json();
    })
    .then(loadStages)
    .catch(() => {
      byId('load-error').textContent = 'The game could not load right now. Return to Bet Track and try again later.';
      byId('load-error').hidden = false;
    });
})();
