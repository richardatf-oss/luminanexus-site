"""Canonical child-first vowel recall and approved mnemonic names. Idempotent source migration."""
import json,re,unicodedata
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]; C=ROOT/'docs/curriculum'
# Current author instruction supersedes old PDF's erroneous two-eggs EH.
ROWS=[('patach','מַ','ahh vowel (the stick)','AH','Patach','Doctor’s tongue-depressor stick: open your mouth and say AH.'),('qamatz','מָ','ahh vowel (the stick has a handle)','AH','Qamatz','A stick with a little handle. AH here; some whole words use O.'),('hiriq','מִ','eee vowel (the pea)','EEE','Hiriq (Chirik)','Princess and the pea: one tiny pea underneath. EEE as in pea.'),('segol','מֶ','eh vowel (the eggs)','EH','Segol','Three eggs in a triangle. EH as in egg.'),('tsere','מֵ','ay vowel (the brake)','AY','Tsere','Two side-by-side dots. AY as in brake, our class cue.'),('holam','מֹ','oh vowel (the dot)','OH','Holam (Cholam)','OH! The dot is over the letter.'),('vav-holam','מוֹ','oh vowel (Vav carries the dot)','OH','Vav with Holam','OH! Vav carries the dot over it.'),('qubutz','מֻ','ooo vowel (the staircase)','OOO','Qubutz (Kubutz)','OOO! Look at the three-dot staircase.'),('shuruk','מוּ','ooo vowel (the ball)','OOO','Shuruk','OOO! The ball is in Vav’s belly.'),('sheva','מְ','tiny lights vowel (short or silent)','word cue','Sheva','Two tiny lights stacked vertically. Very short or silent in a word.'),('hataf-patach','אֲ','quick ahh vowel (stick and tiny lights)','quick AH','Hataf Patach','Stick and tiny lights: reduced AH; model in the whole word.'),('hataf-segol','אֱ','quick eh vowel (eggs and tiny lights)','quick EH','Hataf Segol','Eggs and tiny lights: reduced EH; model in the whole word.'),('hataf-qamatz','אֳ','quick oh vowel (handled stick and tiny lights)','quick O','Hataf Qamatz','Handled stick and lights: reduced O in this class; traditions differ.')]
BY={r[0]:r for r in ROWS}; MARKS={'ַ':'patach','ָ':'qamatz','ִ':'hiriq','ֶ':'segol','ֵ':'tsere','ֹ':'holam','ֺ':'holam','ֻ':'qubutz','ְ':'sheva','ֲ':'hataf-patach','ֱ':'hataf-segol','ֳ':'hataf-qamatz'}
# Match characters with their own combining marks; never confuse a dagesh with Shuruk unless its base is Vav.
def ids_of(s):
 found=set()
 for base,marks in re.findall(r'([\u05d0-\u05ea])([\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]*)',unicodedata.normalize('NFD',s)):
  for mark in marks:
   if mark in MARKS:found.add('vav-holam' if base=='ו' and MARKS[mark]=='holam' else MARKS[mark])
  if base=='ו' and 'ּ' in marks and not any(m in MARKS for m in marks):found.add('shuruk')
 return [r[0] for r in ROWS if r[0] in found]
ALIASES={'Vav-Cholam':'Vav oh vowel (the dot)','Vav-Shuruk':'Vav ooo vowel (the ball)','Vav with Cholam':'Vav oh vowel (the dot)','Vav with Holam':'Vav oh vowel (the dot)','Hataf Patach':'quick ahh vowel (stick and tiny lights)','Hataf Segol':'quick eh vowel (eggs and tiny lights)','Hataf Qamatz':'quick oh vowel (handled stick and tiny lights)','Patach':'ahh vowel (the stick)','Qamatz':'ahh vowel (the stick has a handle)','Hiriq':'eee vowel (the pea)','Chirik':'eee vowel (the pea)','Segol':'eh vowel (the eggs)','Tsere':'ay vowel (the brake)','Cholam':'oh vowel (the dot)','Holam':'oh vowel (the dot)','Shuruk':'ooo vowel (the ball)','Qubutz':'ooo vowel (the staircase)','Kubutz':'ooo vowel (the staircase)','Sheva':'tiny lights vowel (short or silent)'}
def rewrite(x):
 if isinstance(x,str):
  # Protect the formal names in teacher notes separately. Replace full words in student-facing prose.
  for old,val in sorted(ALIASES.items(),key=lambda pair:-len(pair[0])):x=re.sub(r'\b'+re.escape(old)+r'\b',val,x,flags=re.I)
  return x
 if isinstance(x,list):return [rewrite(q) for q in x]
 if isinstance(x,dict):return {k:(v if k in ('teacher_note','vowel_recall') else rewrite(v)) for k,v in x.items()}
 return x
def text_of(x):
 if isinstance(x,str):return x
 if isinstance(x,list):return ' '.join(text_of(i) for i in x)
 if isinstance(x,dict):return ' '.join(text_of(v) for k,v in x.items() if k not in ('teacher_note','feedback','answers','why','vowel_recall'))
 return ''
# Shared foundation rows and optional formal-name teacher glossary.
f=C/'letter-vowel-foundations.json'; data=json.loads(f.read_text());data['vowels']=[[r[1],r[2],r[3]+' · '+r[5]] for r in ROWS];data['mnemonics']=[dict(zip(('id','example','name','sound','formal','story'),r)) for r in ROWS];data['practice'][2]='Say each sound and its shape cue before reading the example.';f.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
coverage=[]
for track in ('aleph','bet','gimel'):
 path=C/f'{track}-track.json';data=json.loads(path.read_text());
 for i,old in enumerate(data['lessons']):
  # Retain actual Hebrew sequences/answers; only mnemonic terminology changes.
  l=rewrite(old); n=l['id'];ids=ids_of(text_of(old));l['vowel_recall']=ids
  if track=='aleph' and n==4:
   l['teach'][1]='The ahh vowel (the stick) and ahh vowel (the stick has a handle) both say AH here. Imagine the doctor’s tongue depressor; say AH as you point to each mark.'
   l['teacher_note']='Teacher reference: Patach and Qamatz. Qamatz can sound O in particular words. The shapes are memory cues, not formal definitions.'
  if track=='aleph' and n==7:
   l['teach'][1]='The eee vowel (the pea) is one tiny pea under the letter, like the Princess and the Pea. Say EEE as in pea. Bet’s consonant dot is not a vowel.'
  if track=='aleph' and n==13:
   l['title']='oh vowel (the dot): the dot over the letter';l['goal']='Read the oh vowel (the dot) and the Vav-carried OH pattern.';l['teach']=['Say OH! The dot over the letter is the oh vowel (the dot).','Vav may carry the oh vowel (the dot) too. Look at both patterns before reading.'];l['question']='What sound does the oh vowel (the dot) cue here?';l['feedback']='Correct. Both OH patterns cue OH.'
  if track=='aleph' and n==17:
   l['title']='Name-building review and the eh vowel (the eggs)';l['goal']='Recognize Yod, Vav, and Hey; introduce the eh vowel (the eggs) (EH).';l['teach'][1]='The eh vowel (the eggs) has three dots like three eggs. Say EH as in egg, then blend the letter and vowel.'
  if track=='aleph' and n==25:
   l['title']='The OOO pair: staircase and ball';l['goal']='Read the ooo vowel (the staircase) and ooo vowel (the ball).';l['teach']=['OOO, look at the three-dot staircase! The ooo vowel (the staircase) says OOO.','OOO, a ball in Vav’s belly! The ooo vowel (the ball) also says OOO.'];l['options']=['OOO (staircase and ball)','AHH (stick and handled stick)','EEE (pea) and EH (eggs)'];l['feedback']='Correct. The ooo vowel (the staircase) and ooo vowel (the ball) both cue OOO.'
  if track=='aleph' and n==37:
   l['teach'][0]='Review the stick vowels. ay vowel (the brake): two side-by-side dots (AY, as in brake); eh vowel (the eggs): three dots (EH, as in egg).';l['feedback']='Correct. בֵּן means son. The two dots are the ay vowel (the brake).'
  if track=='bet' and n==1:l['teach'][0]='The ahh vowel (the stick) and ahh vowel (the stick has a handle) say AH here. The eee vowel (the pea) says EEE as in pea.'
  if track=='bet' and n==4:l['title']='Read OOO: staircase and ball';l['teach'][0]='OOO, look at the three-dot staircase; OOO, a ball in Vav’s belly. Both vowel patterns cue OOO.'
  if track=='bet' and n==5:l['title']='Compare the eggs and brake vowels';l['teach'][0]='eh vowel (the eggs) has three dots: EH as in egg. ay vowel (the brake) has two side-by-side dots: AY as in brake in our class.'
  data['lessons'][i]=l; coverage.append({'track':track,'lesson':n,'marks':ids})
 path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print('Lesson coverage',len(coverage),'pointed',sum(bool(x['marks']) for x in coverage));print(json.dumps(coverage,ensure_ascii=False,indent=2))
