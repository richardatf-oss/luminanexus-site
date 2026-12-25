"""Regression against the actual shipped Aleph PDF, not just source structure."""
from pathlib import Path
import json
import re
import sys
from pypdf import PdfReader

root = Path(__file__).resolve().parents[1]
lessons = json.loads((root / 'docs/curriculum/aleph-track.json').read_text())['lessons']
pdf = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'public/downloads/Aleph_Track_Printable.pdf'
texts = [page.extract_text() for page in PdfReader(pdf).pages]
key_index = next(i for i, text in enumerate(texts) if 'Teacher answer key' in text)
lesson_pages = []
for i, text in enumerate(texts[:key_index]):
    # The title is on the first content line after the workbook footer.
    match = re.search(r'^Lesson (\d+): ', text, flags=re.M)
    if match:
        lesson_pages.append((int(match.group(1)), i))
assert [n for n, _ in lesson_pages] == [l['id'] for l in lessons], lesson_pages
for n, i in lesson_pages:
    for heading in ('Focus', 'Goal', 'Examples', 'Practice', 'Try it yourself', 'Check your learning'):
        assert heading in texts[i], f'Lesson {n} page {i+1} lacks {heading}; check for a detached continuation.'
    assert all(label in texts[i] for label in ('Not yet', 'With help', 'By myself')), f'Lesson {n}: confidence check separated'
assert [i for _, i in lesson_pages] == list(range(lesson_pages[0][1], key_index)), 'Student pages contain a detached continuation or gap before teacher key'
assert len(texts) == 56, f'Expected current reviewed 56-page edition; found {len(texts)}. Re-review any intentional pagination change.'
print(f'{len(lesson_pages)} complete one-page student lessons, teacher key begins at page {key_index+1}, {len(texts)} pages total.')
