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
  const roundLength = 5;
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
    const distractorsByMeaning = new Map(activeStage.cards
      .filter((item) => item.meaning !== card.meaning)
      .map((item) => [item.meaning, item]));
    const distractors = [...distractorsByMeaning.values()];
    const selected = shuffle(distractors).slice(0, 2);
    if (selected.length < 2) throw new Error('This lesson range needs more vocabulary to make a round.');
    const options = shuffle([
      {meaning: card.meaning, correct: true},
      ...selected.map((item) => ({meaning: item.meaning, correct: false})),
    ]);
    let correctPosition = options.findIndex((option) => option.correct);
    if (options.length > 1 && correctPosition === previousCorrectPosition) {
      const alternate = (correctPosition + 1) % options.length;
      [options[correctPosition], options[alternate]] = [options[alternate], options[correctPosition]];
      correctPosition = alternate;
    }
    previousCorrectPosition = correctPosition;
    return options;
  }

  function updateProgress() {
    const completed = questionIndex + (answered ? 1 : 0);
    byId('round-progress').setAttribute('aria-valuenow', String(completed));
    byId('round-progress-fill').style.width = `${(completed / roundLength) * 100}%`;
    byId('round-score').textContent = `Garden: ${blooms} ${blooms === 1 ? 'bloom' : 'blooms'}`;
  }

  function showQuestion() {
    answered = false;
    const card = deck[questionIndex];
    byId('round-counter').textContent = `Word ${questionIndex + 1} of ${roundLength}`;
    byId('lesson-source').textContent = `From Bet Lesson ${card.lessonId}`;
    byId('hebrew-word').textContent = card.hebrew;
    byId('answer-choices').replaceChildren();
    feedback.hidden = true;
    feedback.textContent = '';
    reviewLink.hidden = true;
    nextButton.hidden = true;

    for (const choice of buildChoiceCards(card)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'wg-choice';
      button.textContent = choice.meaning;
      button.addEventListener('click', () => chooseAnswer(button, choice.correct, card));
      choices.append(button);
    }
    updateProgress();
  }

  function chooseAnswer(selectedButton, correct, card) {
    if (answered) return;
    answered = true;
    if (correct) blooms += 1;
    for (const button of choices.querySelectorAll('button')) {
      button.disabled = true;
      if (button === selectedButton) button.classList.add(correct ? 'is-correct' : 'is-practice');
      if (button !== selectedButton && button.textContent === card.meaning) button.classList.add('is-correct');
    }
    feedback.textContent = correct
      ? `That is right. ${card.hebrew} means ${card.meaning}.`
      : `Keep practicing. ${card.hebrew} means ${card.meaning}. You can review the lesson before playing again.`;
    feedback.className = `wg-feedback ${correct ? 'is-positive' : 'is-gentle'}`;
    feedback.hidden = false;
    reviewLink.href = `/bet-track.html#lesson-${card.lessonId}`;
    reviewLink.hidden = false;
    nextButton.textContent = questionIndex === roundLength - 1 ? 'See your garden' : 'Next word';
    nextButton.hidden = false;
    updateProgress();
    nextButton.focus();
  }

  function finishRound() {
    roundPanel.hidden = true;
    resultsPanel.hidden = false;
    byId('final-score').textContent = `${blooms} of ${roundLength} words read correctly`;
    byId('result-message').textContent = blooms === roundLength
      ? 'Wonderful reading. Your garden is full of blooms.'
      : 'Every word was useful practice. Review one, then grow another garden when you are ready.';
    const garden = byId('garden-blooms');
    garden.replaceChildren();
    deck.forEach((card, index) => {
      const token = document.createElement('span');
      token.className = `wg-seed ${index < blooms ? 'is-bloom' : 'is-seed'}`;
      token.setAttribute('aria-hidden', 'true');
      token.textContent = index < blooms ? '✿' : '❋';
      garden.append(token);
    });
    byId('garden-blooms').setAttribute('aria-label', `${blooms} blooms and ${roundLength - blooms} seeds for practice`);
    byId('results-title').focus?.({preventScroll: true});
  }

  function startRound() {
    activeStage = stages.find((stage) => stage.throughLesson === Number(lessonRange.value));
    if (!activeStage || activeStage.cards.length < roundLength) return;
    deck = shuffle(activeStage.cards).slice(0, roundLength);
    questionIndex = 0;
    blooms = 0;
    previousCorrectPosition = -1;
    setup.hidden = true;
    resultsPanel.hidden = true;
    roundPanel.hidden = false;
    showQuestion();
    choices.querySelector('button')?.focus();
  }

  startButton.addEventListener('click', startRound);
  nextButton.addEventListener('click', () => {
    if (!answered) return;
    if (questionIndex === roundLength - 1) {
      finishRound();
      return;
    }
    questionIndex += 1;
    showQuestion();
    choices.querySelector('button')?.focus();
  });
  byId('play-again').addEventListener('click', () => {
    resultsPanel.hidden = true;
    setup.hidden = false;
    startRound();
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
