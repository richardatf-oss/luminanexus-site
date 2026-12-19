#!/usr/bin/env python3
"""Offline MAM-simple index. The pinned source files are data, not a live Sefaria API response."""
import argparse, collections, csv, hashlib, json, sqlite3, unicodedata
from pathlib import Path

PIN="efa475deae6ed8992e4487298448e7954c0f2c4c"
SOURCE="https://github.com/bdenckla/MAM-basics/blob/"+PIN+"/MAM-simple/"
ATTRIBUTION="Hebrew Wikisource — Miqra according to the Masorah; extracted by MAM-basics"
LICENSE="CC BY-SA 4.0"
POLICY="projection-v1; qere or ketiv separately; cant-combined (not either individual strain); scroll target only; omit repeated good-ending; insert layout separators; preserve source Hebrew mark order; no normalization in display text"
BOOK_MAP=[
("Gen","Genesis","Genesis",50),("Exod","Exodus","Exodus",40),("Lev","Leviticus","Leviticus",27),("Num","Numbers","Numbers",36),("Deut","Deuteronomy","Deuteronomy",34),
("Josh","Joshua","Joshua",24),("Judg","Judges","Judges",21),("1Sam","I Samuel","Samuel",31),("2Sam","II Samuel","Samuel",24),("1Kgs","I Kings","Kings",22),("2Kgs","II Kings","Kings",25),("Isa","Isaiah","Isaiah",66),("Jer","Jeremiah","Jeremiah",52),("Ezek","Ezekiel","Ezekiel",48),
("Hos","Hosea","The Twelve",14),("Joel","Joel","The Twelve",4),("Amos","Amos","The Twelve",9),("Obad","Obadiah","The Twelve",1),("Jonah","Jonah","The Twelve",4),("Mic","Micah","The Twelve",7),("Nah","Nahum","The Twelve",3),("Hab","Habakkuk","The Twelve",3),("Zeph","Zephaniah","The Twelve",3),("Hag","Haggai","The Twelve",2),("Zech","Zechariah","The Twelve",14),("Mal","Malachi","The Twelve",3),
("Ps","Psalms","Psalms",150),("Prov","Proverbs","Proverbs",31),("Job","Job","Job",42),("Song","Song of Songs","Song of Songs",8),("Ruth","Ruth","Ruth",4),("Lam","Lamentations","Lamentations",5),("Eccl","Ecclesiastes","Ecclesiastes",12),("Esth","Esther","Esther",10),("Dan","Daniel","Daniel",12),("Ezra","Ezra","Ezra–Nehemiah",10),("Neh","Nehemiah","Ezra–Nehemiah",13),("1Chr","I Chronicles","Chronicles",29),("2Chr","II Chronicles","Chronicles",36)]
PARASHIAH={"spi-pe2","spi-pe3","spi-samekh2","spi-samekh3"}
VALUE=dict(zip("אבגדהוזחטיכלמנסעפצקרשת",[1,2,3,4,5,6,7,8,9,10,20,30,40,50,60,70,80,90,100,200,300,400]))
FOLD=str.maketrans("ךםןףץ","כמנפצ")
VALID_ROLES={"verse","text","letter-small","letter-large","letter-hung","kq-trivial","kq-k","kq-q","kq-k-velo-q","kq-q-velo-k","kq-k-velo-q-maq","kq","slh-word","silluq-before-meteg","lp-legarmeih","lp-paseq","implicit-maqaf","shirah-space","good-ending","scrdfftar","sdt-target","sdt-note","cant-all-three","cant-combined","cant-alef","cant-bet","spi-invnun",*PARASHIAH}

def check(condition,msg):
    if not condition: raise ValueError(msg)

def canonical(data):
    return json.dumps(data,ensure_ascii=False,sort_keys=True,separators=(",",":"))
def sha(data):return hashlib.sha256(data).hexdigest()
def git_blob(data):return hashlib.sha1(f"blob {len(data)}\0".encode()+data).hexdigest()
def folded(text):return "".join(c for c in unicodedata.normalize("NFKD",text).translate(FOLD) if c in VALUE)
def gematria(text):return sum(VALUE[c] for c in folded(text))
def atom(node,mode):
    check(mode in ("qere","ketiv"),"Invalid projection")
    kind=node.get("type")
    check(kind in VALID_ROLES,"Unknown running-text role: "+str(kind))
    check(not ("text" in node and "contents" in node),"Ambiguous text/contents: "+str(kind))
    def payload():
        if "text" in node:
            check(isinstance(node["text"],str),"Non-string text")
            return node["text"]
        check(isinstance(node.get("contents"),list),"Missing text/children: "+kind)
        return "".join(atom(c,mode) for c in node["contents"])
    def select(types,chosen):
        children=node.get("contents")
        check(isinstance(children,list) and collections.Counter(c.get("type") for c in children)==collections.Counter(types),"Unexpected branches: "+kind)
        return atom(next(c for c in children if c["type"]==chosen),mode)
    if kind=="kq":return select(["kq-k","kq-q"],"kq-q" if mode=="qere" else "kq-k")
    if kind=="cant-all-three":return select(["cant-combined","cant-alef","cant-bet"],"cant-combined")
    if kind=="scrdfftar":return select(["sdt-target","sdt-note"],"sdt-target")
    if kind=="good-ending" or kind=="sdt-note":return ""
    if kind=="kq-k-velo-q":return "" if mode=="qere" else payload()
    if kind=="kq-q-velo-k":return payload() if mode=="qere" else ""
    if kind=="kq-k-velo-q-maq":return "" if mode=="qere" else "־"
    if kind=="lp-legarmeih":return "׀"
    if kind=="lp-paseq":return " ׀ "
    if kind=="implicit-maqaf":return "־"
    if kind in PARASHIAH or kind=="shirah-space":return " "
    if kind=="spi-invnun":
        check(node.get("class") in (None,"including-trailing-space"),"Unknown inverted nun class")
        return "׆"+(" " if node.get("class")=="including-trailing-space" else "")
    if kind=="slh-word":
        result=payload()
        check(result==node.get("slhw-desc-0"),"Suspended-letter description disagrees with children")
        return result
    return payload()

def roles(node):
    kind=node.get("type")
    check(kind in VALID_ROLES,"Unknown source role: "+str(kind))
    yield kind
    for c in node.get("contents",[]):yield from roles(c)

def structural_children(node,kind):
    check(isinstance(node.get("contents"),list),"No structural contents")
    for child in node["contents"]:
        check(child.get("type")==kind or child.get("type") in PARASHIAH,"Unexpected structure: "+str(child.get("type")))
        if child["type"]==kind:yield child

def build(root, out, manifest_path, queue_path):
    pinned=json.loads((root/"pinned-git-blobs.json").read_text())
    check(len(pinned)==25 and "LICENSE.md" in pinned,"Require 24 corpus files plus license")
    files={};sources={}; found={}; role_counts=collections.Counter()
    for path,digest in sorted(pinned.items()):
        raw=(root/path).read_bytes()
        check(git_blob(raw)==digest,"Git blob mismatch: "+path)
        sources[path]={"path":path,"git_blob":digest,"sha256":sha(raw),"bytes":len(raw),"url":SOURCE+path}
        if path=="LICENSE.md":continue
        obj=json.loads(raw)
        check("vtsef" in obj.get("versification-tradition","").split(","),"Wrong versification: "+path)
        check("consumer_notice" in obj,"Missing source consumer notice")
        files[path]=obj
        for b in structural_children(obj,"book39"):
            key=b["osisID"];check(key not in found,"Duplicate book: "+key)
            found[key]=(path,b)
    check(set(found)=={r[0] for r in BOOK_MAP},"Provider book inventory mismatch")
    check(len({r[2] for r in BOOK_MAP})==24,"Canon mapping mismatch")
    if out.exists():raise FileExistsError(str(out))
    conn=sqlite3.connect(out)
    conn.executescript("""
      PRAGMA foreign_keys=ON;
      CREATE TABLE metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);
      CREATE TABLE source_file(path TEXT PRIMARY KEY,git_blob TEXT NOT NULL,sha256 TEXT NOT NULL,bytes INTEGER NOT NULL,url TEXT NOT NULL);
      CREATE TABLE book(osis TEXT PRIMARY KEY,book_name TEXT NOT NULL,canon_book TEXT NOT NULL,book_order INTEGER NOT NULL,chapters INTEGER NOT NULL,source_path TEXT NOT NULL REFERENCES source_file(path));
      CREATE TABLE chapter(book_osis TEXT NOT NULL REFERENCES book(osis),chapter INTEGER NOT NULL,verse_count INTEGER NOT NULL,sha256 TEXT NOT NULL,PRIMARY KEY(book_osis,chapter));
      CREATE TABLE verse(osis TEXT PRIMARY KEY,book_osis TEXT NOT NULL,chapter INTEGER NOT NULL,verse INTEGER NOT NULL,reference TEXT NOT NULL,
       qere_text TEXT NOT NULL,ketiv_text TEXT NOT NULL,qere_letters TEXT NOT NULL,ketiv_letters TEXT NOT NULL,qere_gematria INTEGER,ketiv_gematria INTEGER,
       source_node_json TEXT NOT NULL,source_node_sha256 TEXT NOT NULL,source_path TEXT NOT NULL REFERENCES source_file(path),mam_native_osis TEXT,mam_correspondence TEXT,roles TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('text','no_native_verse')),
       FOREIGN KEY(book_osis,chapter) REFERENCES chapter(book_osis,chapter),UNIQUE(book_osis,chapter,verse));
      CREATE INDEX verse_qere_gematria ON verse(qere_gematria);
      CREATE INDEX verse_ketiv_gematria ON verse(ketiv_gematria);
      CREATE INDEX verse_reference ON verse(reference);
      CREATE INDEX verse_chapter ON verse(book_osis,chapter,verse);
    """)
    conn.executemany("INSERT INTO source_file VALUES(:path,:git_blob,:sha256,:bytes,:url)",sources.values())
    metadata={"schema":"te-mam-offline-v1","source_commit":PIN,"source_repository":"https://github.com/bdenckla/MAM-basics","edition":"Miqra according to the Masorah (MAM-simple extract)","versification":"vtsef","attribution":ATTRIBUTION,"license":LICENSE,"license_url":"https://creativecommons.org/licenses/by-sa/4.0/","attribution_url":"https://en.wikisource.org/wiki/User:Dovi/Miqra_according_to_the_Masorah#beginning","projection_policy":POLICY,"limitations":"Not a live Sefaria API delivery; MAM-simple is an extract; projections unreviewed by scholar. Source verse nodes preserve retained alternatives. No inferred roots."}
    manifest={"metadata":metadata,"sources":list(sources.values()),"books":[],"anomalies":[]}
    fingerprint=hashlib.sha256()
    candidates=collections.defaultdict(list)
    for idx,(osis,name,canon,expected_chapters) in enumerate(BOOK_MAP):
        path,b=found[osis];chapters=list(structural_children(b,"chapter"))
        check(len(chapters)==expected_chapters,"Chapter count mismatch: "+osis)
        conn.execute("INSERT INTO book VALUES(?,?,?,?,?,?)",(osis,name,canon,idx,expected_chapters,path))
        book_info={"osis":osis,"name":name,"canon":canon,"source_path":path,"chapter_counts":[],"chapter_hashes":[]}
        for i,c in enumerate(chapters,1):
            check(c["osisID"]==f"{osis}.{i}","Chapter reference not consecutive: "+c["osisID"])
            vs=list(structural_children(c,"verse"));check(vs,"Empty chapter")
            chapter_hash=hashlib.sha256()
            data=[]
            for j,v in enumerate(vs,1):
                vid=f"{osis}.{i}.{j}";check(v["osisID"]==vid,"Verse reference not consecutive: "+vid)
                role_set=set(roles(v));role_counts.update(roles(v))
                q=atom(v,"qere");k=atom(v,"ketiv");ql=folded(q);kl=folded(k)
                correspondence=v.get("contents-corresponds-to")
                absent=correspondence=="no verse in MAM"
                check((ql and kl and not absent) or (absent and q=="—" and k=="—" and not ql and not kl),"Unexpected blank or native-absent verse: "+vid)
                raw=canonical(v);nodehash=sha(raw.encode())
                native=v.get("osisID-of-MAM-src");correspondence=v.get("contents-corresponds-to")
                if correspondence=="no verse in MAM":
                    check(native is None,"Native mapping unexpectedly present")
                    manifest["anomalies"].append({"osis":vid,"reference":f"{name} {i}:{j}","reason":correspondence})
                elif native is None:native=vid
                ref=f"{name} {i}:{j}"
                data.append((vid,osis,i,j,ref,q,k,ql,kl,gematria(q) if not absent else None,gematria(k) if not absent else None,raw,nodehash,path,native,correspondence,",".join(sorted(role_set)),"no_native_verse" if absent else "text"))
                row=canonical([vid,nodehash,q,k,ql,kl,native,correspondence]).encode()+b"\n"
                chapter_hash.update(row);fingerprint.update(row)
                candidates[canon].append((vid,ref,path,",".join(sorted(role_set)),correspondence or "", "Pending review"))
            ch_hash=chapter_hash.hexdigest()
            conn.execute("INSERT INTO chapter VALUES(?,?,?,?)",(osis,i,len(vs),ch_hash))
            conn.executemany("INSERT INTO verse VALUES("+",".join("?"*18)+")",data)
            book_info["chapter_counts"].append(len(vs));book_info["chapter_hashes"].append(ch_hash)
        book_info["verses"]=sum(book_info["chapter_counts"]);manifest["books"].append(book_info)
    counts=conn.execute("SELECT COUNT(*),COUNT(DISTINCT osis),COUNT(DISTINCT reference) FROM verse").fetchone()
    check(counts[0]==counts[1]==counts[2],"Duplicate verse/reference")
    manifest["counts"]={"canonical_books":24,"provider_books":39,"chapters":sum(len(b["chapter_counts"]) for b in manifest["books"]),"verse_slots":counts[0],"torah_chapters":sum(len(b["chapter_counts"]) for b in manifest["books"][:5]),"torah_verse_slots":sum(b["verses"] for b in manifest["books"][:5]),"no_native_mam_verse":len(manifest["anomalies"]),"text_verses":counts[0]-len(manifest["anomalies"])}
    manifest["role_counts"]=dict(sorted(role_counts.items()));manifest["corpus_sha256"]=fingerprint.hexdigest()
    metadata["corpus_sha256"]=manifest["corpus_sha256"]
    conn.executemany("INSERT INTO metadata VALUES(?,?)",metadata.items())
    conn.commit()
    check(conn.execute("PRAGMA integrity_check").fetchone()[0]=="ok","SQLite integrity check failed")
    check(not conn.execute("PRAGMA foreign_key_check").fetchall(),"SQLite foreign key check failed")
    conn.close()
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    # Ten deterministic stratified references in each canonical book, not a scholarly sign-off.
    with queue_path.open("w",encoding="utf-8-sig",newline="") as f:
        w=csv.writer(f);w.writerow(["Canonical book","OSIS","Sefaria-style reference","Source file","Roles","Versification note","Review status"])
        for canon,rows in candidates.items():
            # Prioritize unusual source encoding and verse mapping, then fill by evenly spaced references.
            chosen=[]
            flags=("no verse in MAM","cant-all-three","kq-q-velo-k","kq-k-velo-q","silluq-before-meteg","spi-invnun","slh-word","scrdfftar","kq","implicit-maqaf")
            for flag in flags:
                match=next((r for r in rows if (flag==r[4] or flag in r[3].split(",")) and r not in chosen),None)
                if match is not None and len(chosen)<5:chosen.append(match)
            for j in range(10):
                pos=(j*(len(rows)-1))//9
                if rows[pos] not in chosen and len(chosen)<10:chosen.append(rows[pos])
            for r in rows:
                if len(chosen)==10:break
                if r not in chosen:chosen.append(r)
            for row in chosen:w.writerow([canon,*row])
    print(json.dumps(manifest["counts"],ensure_ascii=False));print("Logical corpus SHA-256:",manifest["corpus_sha256"])

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("source",type=Path);p.add_argument("database",type=Path);p.add_argument("manifest",type=Path);p.add_argument("review_queue",type=Path);a=p.parse_args()
    build(a.source,a.database,a.manifest,a.review_queue)
