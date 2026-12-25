import {readFileSync, writeFileSync} from 'node:fs';

const root = new URL('../', import.meta.url);
const curriculum = JSON.parse(readFileSync(new URL('docs/curriculum/bet-track.json', root), 'utf8'));
// Five unique reading cards are available after lesson 2. Generate every
// actual completed lesson thereafter, not just six coarse checkpoints.
const stages = curriculum.lessons.flatMap(({id:throughLesson}) => {
  const bySpelling = new Map();
  for (const lesson of curriculum.lessons.filter(lesson => lesson.id <= throughLesson)) {
    for (const [hebrew, meaning] of lesson.words || []) {
      const spelling = hebrew.normalize('NFC');
      const previous = bySpelling.get(spelling);
      if (previous && previous.meaning !== meaning) throw new Error(`Ambiguous Word Garden answer for ${hebrew}`);
      if (!previous) bySpelling.set(spelling, {hebrew, meaning, lessonId: lesson.id});
    }
  }
  const cards=[...bySpelling.values()];
  if (cards.length < 5 || new Set(cards.map(card=>card.meaning)).size<3) return [];
  return [{throughLesson, cards}];
});

writeFileSync(
  new URL('public/word-garden-data.json', root),
  `${JSON.stringify({title: 'Word Garden', stages}, null, 2)}\n`,
);
