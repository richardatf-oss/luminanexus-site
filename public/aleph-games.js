import { letters, finals, vowels, makeSample } from './letter-lab-model.js';

const byId = id => document.getElementById(id);
const shuffle = items => {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
};
const takeChoices = (items, target, count = 4) => shuffle([
  target,
  ...shuffle(items.filter(item => item !== target)).slice(0, count - 1),
]);

const alphabet = letters.map(([letter, name]) => ({ letter, name }));
const endings = finals.map(item => ({ ...item, label: `Final ${item.name}` }));
const readingWords = [
  { id: 'light', word: 'אוֹר', reading: 'Or', meaning: 'Light' },
  { id: 'peace', word: 'שָׁלוֹם', reading: 'Shalom', meaning: 'Peace or hello' },
  { id: 'house', word: 'בַּיִת', reading: 'Bayit', meaning: 'House' },
];

function glyph(parent, text, label) {
  const span = document.createElement('span');
  span.className = 'aleph-game-hebrew';
  span.lang = 'he';
  span.dir = 'rtl';
  span.setAttribute('aria-label', label);
  span.textContent = text;
  parent.append(span);
}

function choiceButton(container, { value, label, sample }, onChoose) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'aleph-game-choice';
  button.dataset.value = value;
  button.setAttribute('aria-label', label);
  if (sample) glyph(button, sample, label);
  else button.textContent = label;
  button.addEventListener('click', () => onChoose(button));
  container.append(button);
}

function makeGame({ ids, total, nextLabel, allItems, newDeck, makeQuestion, makeChoices, isCorrect, goodMessage, retryMessage, doneMessage }) {
  const prompt = byId(ids.prompt);
  const choices = byId(ids.choices);
  const status = byId(ids.status);
  const progress = byId(ids.progress);
  const next = byId(ids.next);
  let deck = [];
  let index = 0;
  let score = 0;
  let locked = false;

  function showRound() {
    const target = deck[index];
    locked = false;
    prompt.replaceChildren();
    makeQuestion(prompt, target);
    choices.replaceChildren();
    status.textContent = '';
    status.removeAttribute('data-result');
    progress.textContent = `Round ${index + 1} of ${deck.length} · found ${score}`;
    next.hidden = true;
    next.textContent = index + 1 === deck.length ? 'Play again' : nextLabel;
    makeChoices(target, options => options.forEach(item => choiceButton(choices, item, button => {
      if (locked) return;
      if (!isCorrect(item, target)) {
        status.textContent = retryMessage(item, target);
        status.dataset.result = 'try';
        return;
      }
      locked = true;
      score++;
      choices.querySelectorAll('button').forEach(choice => { choice.disabled = true; });
      button.setAttribute('aria-pressed', 'true');
      status.textContent = index + 1 === deck.length ? doneMessage(score, deck.length) : goodMessage(item, target);
      status.dataset.result = 'correct';
      progress.textContent = `Round ${index + 1} of ${deck.length} · found ${score}`;
      next.hidden = false;
      next.textContent = index + 1 === deck.length ? 'Play again' : nextLabel;
      next.focus();
    })));
  }

  function start() {
    deck = newDeck ? newDeck() : shuffle(allItems);
    index = 0;
    score = 0;
    showRound();
  }

  next.addEventListener('click', () => {
    if (!locked) return;
    if (index + 1 >= deck.length) start();
    else { index++; showRound(); }
  });

  start();
}

makeGame({
  ids: { prompt: 'letter-hunt-prompt', choices: 'letter-hunt-choices', status: 'letter-hunt-status', progress: 'letter-hunt-progress', next: 'letter-hunt-next' },
  nextLabel: 'Next letter',
  allItems: alphabet.concat(endings),
  makeQuestion(node, target) { node.textContent = `Find ${target.label || target.name}.`; },
  makeChoices(target, render) {
    const options = takeChoices(alphabet.concat(endings), target);
    render(options.map(item => ({ value: item.letter, label: item.label || item.name, sample: item.letter })));
  },
  isCorrect(choice, target) { return choice.value === target.letter; },
  goodMessage(_, target) { return `Yes—that is ${target.label || target.name}.`; },
  retryMessage(choice, target) { return `That is ${choice.label}. Look again for ${target.label || target.name}.`; },
  doneMessage(score, total) { return `Round complete! You found ${score} of ${total} letters and forms.`; },
});

makeGame({
  ids: { prompt: 'vowel-match-prompt', choices: 'vowel-match-choices', status: 'vowel-match-status', progress: 'vowel-match-progress', next: 'vowel-match-next' },
  nextLabel: 'Next vowel',
  allItems: vowels,
  newDeck: () => shuffle(vowels),
  makeQuestion(node, target) { node.textContent = `Find the mark named ${target.name}${target.contextual ? ' (shape only)' : ''}.`; },
  makeChoices(target, render) {
    const options = takeChoices(vowels, target);
    render(options.map(item => {
      const carrier = item.carrier ? 'ו' : 'א';
      const sample = makeSample(carrier, item.id).display;
      return { value: item.id, label: `${item.name} on ${carrier === 'ו' ? 'Vav' : 'Aleph'}`, sample };
    }));
  },
  isCorrect(choice, target) { return choice.value === target.id; },
  goodMessage(_, target) { return target.contextual ? 'Correct. Sheva is recognized by its two-dot mark; use a whole word and your teacher’s model for its sound.' : `Correct—that is ${target.name}.`; },
  retryMessage(choice, target) { return `That pattern shows ${choice.label.split(' on ')[0]}. Try the ${target.name} pattern again.`; },
  doneMessage(score, total) { return `All ${total} vowel signs completed. You found ${score} patterns.`; },
});

makeGame({
  ids: { prompt: 'ending-pair-prompt', choices: 'ending-pair-choices', status: 'ending-pair-status', progress: 'ending-pair-progress', next: 'ending-pair-next' },
  nextLabel: 'Next pair',
  allItems: endings,
  newDeck: () => shuffle(endings),
  makeQuestion(node, target) {
    node.append('Find the regular partner of ');
    glyph(node, target.letter, `Final ${target.name}`);
    node.append(` (${target.label}).`);
  },
  makeChoices(target, render) {
    const partner = alphabet.find(item => item.letter === target.normal);
    const options = takeChoices(alphabet, partner);
    render(options.map(item => ({ value: item.letter, label: item.name, sample: item.letter })));
  },
  isCorrect(choice, target) { return choice.value === target.normal; },
  goodMessage(_, target) { return `Yes. ${target.letter} pairs with ${target.normal} in this shape family.`; },
  retryMessage(choice, target) { return `${choice.label} is a different letter. Find the regular partner of ${target.letter}.`; },
  doneMessage(score, total) { return `You matched all five final forms. Score: ${score} of ${total}.`; },
});

makeGame({
  ids: { prompt: 'word-reader-prompt', choices: 'word-reader-choices', status: 'word-reader-status', progress: 'word-reader-progress', next: 'word-reader-next' },
  nextLabel: 'Next word',
  allItems: readingWords,
  newDeck: () => shuffle(readingWords),
  makeQuestion(node, target) {
    node.append('Read this word from right to left: ');
    glyph(node, target.word, target.reading);
    node.append(' Which meaning fits?');
  },
  makeChoices(target, render) {
    const options = takeChoices(readingWords, target, readingWords.length);
    render(options.map(item => ({ value: item.id, label: item.meaning })));
  },
  isCorrect(choice, target) { return choice.value === target.id; },
  goodMessage(_, target) { return `Correct. ${target.word} (${target.reading}) means ${target.meaning.toLowerCase()}.`; },
  retryMessage(choice, target) { return `${choice.label} does not fit this word. Read ${target.word} from the right, then try again.`; },
  doneMessage(score, total) { return `Word round complete! You matched ${score} of ${total} meanings.`; },
});
