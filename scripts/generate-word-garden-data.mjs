import {readFileSync, writeFileSync} from 'node:fs';

const root = new URL('../', import.meta.url);
const curriculum = JSON.parse(readFileSync(new URL('docs/curriculum/bet-track.json', root), 'utf8'));
const checkpoints = [6, 12, 18, 24, 30, 36];

const stages = checkpoints.map((throughLesson) => {
  const cards = curriculum.lessons
    .filter((lesson) => lesson.id <= throughLesson)
    .flatMap((lesson) => (lesson.words || []).map(([hebrew, meaning]) => ({
      hebrew,
      meaning,
      lessonId: lesson.id,
    })))
    .filter((card, index, all) => all.findIndex((other) => other.hebrew === card.hebrew && other.meaning === card.meaning) === index);

  if (cards.length < 5) throw new Error(`Word Garden checkpoint ${throughLesson} needs at least five vocabulary cards.`);
  return {throughLesson, cards};
});

writeFileSync(
  new URL('public/word-garden-data.json', root),
  `${JSON.stringify({title: 'Word Garden', stages}, null, 2)}\n`,
);
