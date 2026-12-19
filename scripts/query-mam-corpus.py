#!/usr/bin/env python3
"""Read-only query tool for the offline corpus. Outputs tab-delimited UTF-8 text."""
import argparse, sqlite3, unicodedata
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("database",type=Path)
group=p.add_mutually_exclusive_group(required=True)
group.add_argument("--reference",help="Exact Sefaria-style reference, e.g. Genesis 1:1")
group.add_argument("--letters",help="Hebrew letter sequence (within individual verses)")
group.add_argument("--gematria",type=int,help="Standard whole-verse gematria; final forms folded")
p.add_argument("--mode",choices=["qere","ketiv"],default="qere")
p.add_argument("--limit",type=int,default=25)
a=p.parse_args()
if not 1<=a.limit<=500:p.error("limit must be 1–500")
db=sqlite3.connect(a.database.resolve().as_uri()+"?mode=ro",uri=True)
mode=a.mode
if a.reference:
    pred="reference=?";params=[a.reference]
elif a.letters:
    needle="".join(c for c in unicodedata.normalize("NFKD",a.letters).translate(str.maketrans("ךםןףץ","כמנפצ")) if c in "אבגדהוזחטיכלמנסעפצקרשת")
    if not needle:p.error("Provide Hebrew letters")
    pred=f"status='text' AND instr({mode}_letters,?)>0";params=[needle]
else:
    if a.gematria<=0:p.error("gematria must be positive")
    pred=f"status='text' AND {mode}_gematria=?";params=[a.gematria]
sql=f"SELECT reference,{mode}_text,{mode}_gematria,status,source_path FROM verse JOIN book ON book.osis=verse.book_osis WHERE {pred} ORDER BY book.book_order,chapter,verse LIMIT ?"
# source_path exists on both tables; qualify the selected verse field.
sql=sql.replace(",source_path FROM",",verse.source_path FROM")
print("reference\t"+mode+"_text\tgematria\tstatus\tsource_path")
for row in db.execute(sql,[*params,a.limit]):print("\t".join("" if v is None else str(v).replace("\t"," ").replace("\n"," ") for v in row))
