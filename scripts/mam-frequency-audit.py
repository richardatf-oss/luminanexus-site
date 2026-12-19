#!/usr/bin/env python3
"""Descriptive within-atom adjacent pair audit of the offline MAM projections."""
import argparse, collections, csv, itertools, json, re, sqlite3, unicodedata
from pathlib import Path
LETTERS="אבגדהוזחטיכלמנסעפצקרשת"
FOLD=str.maketrans("ךםןףץ","כמנפצ")
def atoms(text):
    # All combining marks, including CGJ, are ignored; every non-Hebrew-letter
    # delimiter (including maqaf, paseq, spaces) closes the current atom.
    s="".join(c for c in unicodedata.normalize("NFKD",text).translate(FOLD) if not unicodedata.category(c).startswith("M"))
    return re.findall("["+LETTERS+"]+",s)
def recount(text):
    counts=collections.Counter();previous=None;n=0
    for c in unicodedata.normalize("NFKD",text).translate(FOLD):
        if unicodedata.category(c).startswith("M"):continue
        if c in LETTERS:
            if previous is not None:counts[previous+c]+=1;n+=1
            previous=c
        else:previous=None
    return counts,n
def run(dbpath,output,summary):
    conn=sqlite3.connect(dbpath.resolve().as_uri()+"?mode=ro",uri=True)
    results=[];stats=[]
    for scope in ("Torah","Tanakh"):
      for mode in ("qere","ketiv"):
        where="AND book.book_order<5" if scope=="Torah" else ""
        rows=conn.execute(f"SELECT {mode}_text FROM verse JOIN book ON book.osis=verse.book_osis WHERE verse.status='text' {where}")
        matrix=collections.Counter();direct=collections.Counter();eligible=0;eligible_direct=0;letters=0;words=0;verses=0
        for (text,) in rows:
            verses+=1
            for word in atoms(text):
                words+=1;letters+=len(word);eligible+=max(0,len(word)-1)
                matrix.update(a+b for a,b in zip(word,word[1:]))
            c,n=recount(text);direct.update(c);eligible_direct+=n
        assert matrix==direct and eligible==eligible_direct==sum(matrix.values())==letters-words
        repeats=sum(matrix[x+x] for x in LETTERS)
        distinct=sum(matrix[a+b]+matrix[b+a] for a,b in itertools.combinations(LETTERS,2))
        assert distinct+repeats==eligible
        stats.append(dict(scope=scope,projection=mode,verses=verses,atoms=words,letters=letters,eligible_transitions=eligible,distinct_pair_transitions=distinct,repeated_letter_transitions=repeats,independent_recount="PASS"))
        for a,b in itertools.combinations(LETTERS,2):
            count=matrix[a+b]+matrix[b+a]
            results.append(dict(scope=scope,projection=mode,gate=a+b,forward=matrix[a+b],reverse=matrix[b+a],combined=count,eligible_transitions=eligible,per_million_eligible=round(1000000*count/eligible,6)))
    assert len(results)==4*231
    with output.open("w",encoding="utf-8-sig",newline="") as f:
        w=csv.DictWriter(f,fieldnames=list(results[0]));w.writeheader();w.writerows(results)
    summary.write_text(json.dumps({"policy":"Within each Hebrew atom; never cross spaces, maqaf, punctuation or verse boundaries. Final forms folded. Combining marks ignored. Rates use all eligible transitions including same-letter transitions. Descriptive only, no inferential p-values.","statistics":stats},indent=2)+"\n")
    print("Four matrices × 231 distinct gates; independent recount passed in each scope/projection.")
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("database",type=Path);p.add_argument("output",type=Path);p.add_argument("summary",type=Path);a=p.parse_args();run(a.database,a.output,a.summary)
