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

test('Aleph standalone son uses Tsere consistently in lessons and workbook', () => {
  const aleph = source('aleph');
  const word = normalized('בֵּן');
  const linked = normalized('בֶּן־');
  const html = normalized(readFileSync('public/aleph-track.html', 'utf8'));
  for (const id of [37, 40]) {
    const lesson = aleph.lessons[id-1];
    assert.ok(normalized(lesson.focus).includes(word));
    assert.ok(lesson.examples.some(example => normalized(example) === word + ' · son'));
    const section = html.split('id="lesson-' + id + '"')[1].split('</section>')[0];
    assert.ok(section.includes(word));
    assert.ok(!section.includes(normalized('בֶּן · son')));
  }
  const lesson = aleph.lessons[36];
  assert.equal(normalized(lesson.options[lesson.answer]), word);
  assert.ok(lesson.teach[0].includes('AY, as in brake') && lesson.teach[0].includes('EH, as in egg'));
  assert.ok(normalized(lesson.teacher_note).includes(linked));
  assert.ok(lesson.teacher_note.includes('Genesis 4:25') && lesson.teacher_note.includes('Genesis 5:32'));
  const docx = 'docs/workbooks-source/Aleph_Track_Curriculum.docx';
  assert.deepEqual(readFileSync(docx), readFileSync('public/downloads/Aleph_Track_Printable.docx'));
  const text = normalized(execFileSync('python3', ['-c', `
import sys, xml.etree.ElementTree as ET
from zipfile import ZipFile
with ZipFile(sys.argv[1]) as z:
 root=ET.fromstring(z.read('word/document.xml'))
 print(' '.join(''.join(p.itertext()) for p in root.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}p')))
`, docx], {encoding:'utf8'}));
  assert.ok(text.includes(word + ' · son'));
  assert.ok(text.includes('Answer: ' + word));
  assert.ok(text.includes(linked));
  assert.ok(!text.includes(normalized('בֶּן · son')));
  assert.ok(text.includes(`A ${aleph.lessons.length}-lesson first Hebrew sequence`));
  assert.ok(!text.includes('A 36-lesson first Hebrew sequence'));
});

test('Aleph final print review preserves all five examples in a readable two-column grid', () => {
  const lesson = source('aleph').lessons[39];
  assert.equal(lesson.print_example_columns, 2);
  const script = `
import json, re, xml.etree.ElementTree as ET
from zipfile import ZipFile
w='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
with ZipFile('docs/workbooks-source/Aleph_Track_Curriculum.docx') as z:
 body=ET.fromstring(z.read('word/document.xml')).find(w+'body')
items=list(body)
start=next(i for i,p in enumerate(items) if ''.join(p.itertext())=='Lesson 40: Aleph Reading Trail')
end=next(i for i,p in enumerate(items[start:],start) if ''.join(p.itertext())=='Teacher answer key')
grid=next(p for p in items[start:end] if p.tag==w+'tbl')
rows=grid.findall(w+'tr')
cells=[cell for row in rows for cell in row.findall(w+'tc')]
fonts=[]
for cell in cells:
 for run in cell.iter(w+'r'):
  if re.search(r'[\\u0590-\\u05ff]', ''.join(run.itertext())):
   print_font=run.find(w+'rPr')
   fonts.append([print_font.find(w+'rFonts').get(w+'cs'), print_font.find(w+'szCs').get(w+'val')])
print(json.dumps({
 'examples':[''.join(cell.itertext()) for cell in cells],
 'rows':[len(row.findall(w+'tc')) for row in rows],
 'fonts':fonts,
 'noSplit':all(row.find(w+'trPr/'+w+'cantSplit') is not None for row in rows)
}))
`;
  const result = JSON.parse(execFileSync('python3', ['-c', script], {encoding:'utf8'}));
  assert.deepEqual(result.examples.map(normalized), lesson.examples.map(normalized));
  assert.deepEqual(result.rows, [2,2,1]);
  assert.deepEqual(result.fonts, Array(5).fill(['Frank Ruhl Libre','40']));
  assert.ok(result.noSplit);
});
