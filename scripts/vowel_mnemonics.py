"""Shared mnemonic recall text and teaching-card markup for generated lesson sources."""
import json
from pathlib import Path
from html import escape
ROOT=Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/'docs/curriculum/letter-vowel-foundations.json').read_text())
MNEMONICS={m['id']:m for m in DATA['mnemonics']}
def recall(lesson):
    items=[MNEMONICS[i] for i in lesson.get('vowel_recall',[])]
    return ' · '.join(m['name'] for m in items)
def recall_html(lesson):
    items=[MNEMONICS[i] for i in lesson.get('vowel_recall',[])]
    if not items:return ''
    return '<aside class="vowel-recall" aria-label="Vowel warm-up"><p><strong>Vowel warm-up:</strong> Say the sound first and recall the shape before reading.</p><p>'+ ' <span aria-hidden="true">·</span> '.join('<span><bdi lang="he" dir="rtl">'+escape(m['example'])+'</bdi> '+escape(m['name'])+' <strong>'+escape(m['sound'])+'</strong></span>' for m in items)+'</p><a href="/letter-vowel-foundations.html#vowels-title">Review the vowel stories</a></aside>'
# Original small vector teaching illustrations, not fake Hebrew glyphs.
ICONS={
 'patach':'<rect x="13" y="44" width="62" height="13" rx="7" fill="#c28c45"/><path d="M18 48h50" stroke="#f6ce92" stroke-width="2"/>',
 'qamatz':'<rect x="13" y="37" width="62" height="13" rx="7" fill="#c28c45"/><rect x="38" y="49" width="11" height="25" rx="4" fill="#c28c45"/>',
 'hiriq':'<rect x="10" y="22" width="68" height="16" rx="5" fill="#acd5e5"/><rect x="10" y="40" width="68" height="13" rx="5" fill="#e3cef0"/><circle cx="44" cy="60" r="6" fill="#79ad48"/>',
 'segol':'<ellipse cx="29" cy="34" rx="10" ry="14" fill="#ffe3a7"/><ellipse cx="59" cy="34" rx="10" ry="14" fill="#ffe3a7"/><ellipse cx="44" cy="58" rx="10" ry="14" fill="#ffe3a7"/>',
 'tsere':'<path d="M20 70l15-37m33 37L53 33" stroke="#69778c" stroke-width="7"/><rect x="22" y="15" width="44" height="24" rx="5" fill="#d48367"/><path d="M30 22h28m-28 8h28" stroke="#fff4df" stroke-width="3"/>',
 'holam':'<path d="M15 52Q44 35 73 52" fill="none" stroke="#8caebf" stroke-width="8" stroke-linecap="round"/><circle cx="44" cy="19" r="8" fill="#e5af49"/>',
 'qubutz':'<path d="M12 20h21v18h21v18h21v18" fill="none" stroke="#738b9c" stroke-width="6"/><circle cx="22" cy="13" r="6" fill="#e5af49"/><circle cx="43" cy="31" r="6" fill="#e5af49"/><circle cx="64" cy="49" r="6" fill="#e5af49"/>',
 'shuruk':'<path d="M29 19q18-9 30 3v49" fill="none" stroke="#8caebf" stroke-width="13" stroke-linecap="round"/><circle cx="40" cy="42" r="10" fill="#e5af49"/>',
 'sheva':'<circle cx="44" cy="29" r="9" fill="#d4aa54"/><circle cx="44" cy="58" r="9" fill="#d4aa54"/>',
}
def icon(id):
    i=ICONS.get(id,ICONS['sheva'] if id.startswith('hataf') else ICONS['holam']);return '<svg viewBox="0 0 88 88" width="88" height="88" aria-hidden="true" focusable="false">'+i+'</svg>'
def cards_html():
    return '\n'.join('<article class="mnemonic-card"><div class="mnemonic-picture">'+icon(m['id'])+'<bdi lang="he" dir="rtl">'+escape(m['example'])+'</bdi></div><h3>'+escape(m['name'])+'</h3><p class="mnemonic-sound">'+escape(m['sound'])+'</p><p>'+escape(m['story'])+'</p></article>' for m in DATA['mnemonics'])
