import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const source = track => JSON.parse(readFileSync(`docs/curriculum/${track}-track.json`, 'utf8'));
const normalized = text => text.normalize('NFC').replace(/\s+/gu, ' ').trim();

test('every Bet printable answer target is present in its student exercise', () => {
  for (const lesson of source('bet').lessons) {
    assert.equal(lesson.tasks.length, lesson.answers.length, `lesson ${lesson.id}: answer count`);
    assert.equal(lesson.tasks.length, lesson.answerTargets.length, `lesson ${lesson.id}: target count`);
    lesson.tasks.forEach((task, index) => {
      assert.ok(normalized(task[1]).includes(normalized(lesson.answerTargets[index])),
        `Bet lesson ${lesson.id}, exercise ${index + 1}: the student cannot choose the keyed answer`);
    });
  }
});

test('Bet family review offers all four family words as its correct option', () => {
  const lesson = source('bet').lessons[30];
  const answer = normalized(lesson.questions[0].options[lesson.questions[0].answer]);
  assert.equal(answer, normalized('אַבָּא · אִמָּא · בֵּן · בַּת'));
  assert.equal(normalized(lesson.answerTargets[1]), answer);
});

test('Aleph and Gimel student workbooks include every keyed question and all choices', () => {
  const script = `
import json, xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile
output={}
for track in ('Aleph','Gimel'):
 with ZipFile(Path('docs/workbooks-source') / f'{track}_Track_Curriculum.docx') as z:
  root=ET.fromstring(z.read('word/document.xml'))
  texts=[''.join(p.itertext()) for p in root.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}p')]
  key=texts.index('Teacher answer key')
  output[track.lower()]={'student':'\\n'.join(texts[:key]),'key':'\\n'.join(texts[key:])}
print(json.dumps(output))
`;
  const workbooks = JSON.parse(execFileSync('python3', ['-c', script], { encoding: 'utf8' }));
  for (const track of ['aleph', 'gimel']) {
    const { student, key } = workbooks[track];
    for (const lesson of source(track).lessons) {
      assert.ok(normalized(student).includes(normalized(lesson.question)), `${track} ${lesson.id}: missing student question`);
      for (const choice of lesson.options || lesson.choices) {
        assert.ok(normalized(student).includes(normalized(`○ ${choice}`)), `${track} ${lesson.id}: missing student choice ${choice}`);
      }
      assert.ok(normalized(key).includes(normalized(`Answer: ${(lesson.options || lesson.choices)[lesson.answer]}`)), `${track} ${lesson.id}: teacher answer differs`);
    }
  }
});

test('workbook integrity rejects a truncated PDF upload', () => {
  const directory = mkdtempSync(join(tmpdir(), 'workbook-integrity-'));
  try {
    const script = `
import sys
from pathlib import Path
from scripts.workbook_integrity import validate_pdf
source=Path('public/downloads/Bet_Track_Printable.pdf')
print(validate_pdf(source, minimum_pages=38))
broken=Path(sys.argv[1])/'broken.pdf'
broken.write_bytes(source.read_bytes()[:786444])
try:
 validate_pdf(broken)
except ValueError as error:
 assert 'incomplete PDF trailer' in str(error), str(error)
else:
 raise AssertionError('Truncated upload was accepted')
`;
    assert.ok(Number(execFileSync('python3', ['-c', script, directory], { encoding: 'utf8' }).trim()) >= 38);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
