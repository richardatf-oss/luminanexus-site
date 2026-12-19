import importlib.util, unittest
from pathlib import Path
s=importlib.util.spec_from_file_location("mam_corpus",Path(__file__).resolve().parents[1]/"scripts/build-mam-corpus.py")
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
def n(kind,text):return {"type":kind,"text":text}
class ProjectionTest(unittest.TestCase):
 def test_reversed_kq_order(self):
  row={"type":"kq","contents":[n("kq-q","בֵּן"),n("kq-k","בןם")]}
  self.assertEqual(m.atom(row,"qere"),"בֵּן");self.assertEqual(m.atom(row,"ketiv"),"בןם")
 def test_combined_cantillation_only(self):
  row={"type":"cant-all-three","contents":[n("cant-alef","אַ"),n("cant-combined","אַ֣"),n("cant-bet","אַ֖")]}
  self.assertEqual(m.atom(row,"qere"),"אַ֣")
 def test_scroll_note_excluded(self):
  row={"type":"scrdfftar","contents":[n("sdt-note","הערה"),n("sdt-target","אָב")]}
  self.assertEqual(m.atom(row,"qere"),"אָב")
 def test_ketiv_and_qere_singletons(self):
  self.assertEqual(m.atom(n("kq-k-velo-q","אב"),"qere"),"")
  self.assertEqual(m.atom(n("kq-q-velo-k","אב"),"ketiv"),"")
  self.assertEqual(m.atom({"type":"kq-k-velo-q-maq"},"ketiv"),"־")
 def test_layout_markers(self):
  self.assertEqual(m.atom({"type":"implicit-maqaf"},"qere"),"־")
  self.assertEqual(m.atom({"type":"spi-invnun","class":"including-trailing-space"},"qere"),"׆ ")
  self.assertEqual(m.atom({"type":"spi-pe2"},"qere")," ")
 def test_repeated_ending_excluded(self):
  self.assertEqual(m.atom(n("good-ending","אב"),"qere"),"")
 def test_unknown_rejected(self):
  with self.assertRaises(ValueError):m.atom(n("not_in_schema","אב"),"qere")
 def test_suspended_letters_not_duplicated(self):
  row={"type":"slh-word","slhw-desc-0":"אב","contents":[n("text","א"),n("letter-small","ב")]}
  self.assertEqual(m.atom(row,"qere"),"אב")
 def test_standard_gematria(self):
  self.assertEqual(m.gematria("תּוֹרָה"),611)
  self.assertEqual(m.gematria("שָׁלוֹם"),376)
  self.assertEqual(m.gematria("ך"),20)
if __name__=="__main__":unittest.main()
