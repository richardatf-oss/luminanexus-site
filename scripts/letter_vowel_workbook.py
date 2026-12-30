"""Shared print workbook prerequisite: all letters, final forms, and common vowels."""
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
FOUNDATION = json.loads((ROOT / "docs/curriculum/letter-vowel-foundations.json").read_text())

def _docx_run(paragraph, text, size=9, bold=False, explicit_cs=False):
    from docx.shared import Pt
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    parts = re.split(r"([\u0590-\u05ff]+(?:[ \t]+[\u0590-\u05ff]+)*)", text)
    for part in parts:
        if not part:
            continue
        run = paragraph.add_run(part)
        hebrew = bool(re.search(r"[\u0590-\u05ff]", part))
        run.font.name = "Frank Ruhl Libre" if hebrew else "Aptos"
        run.font.size = Pt(size)
        run.bold = bold
        if hebrew:
            props = run._element.get_or_add_rPr()
            fonts = props.find(qn("w:rFonts"))
            if fonts is not None:
                fonts.set(qn("w:cs"), "Frank Ruhl Libre")
                fonts.set(qn("w:eastAsia"), "Frank Ruhl Libre")
            if explicit_cs:
                complex_size = OxmlElement("w:szCs"); complex_size.set(qn("w:val"), str(int(size * 2))); props.append(complex_size)
            rtl = OxmlElement("w:rtl"); rtl.set(qn("w:val"), "1"); props.append(rtl)
    return paragraph

def add_to_docx(doc):
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Pt
    doc.add_page_break()
    doc.add_heading("Start here: the Hebrew letter and vowel set", 0)
    doc.add_paragraph("Complete this shared foundation before Lesson 1: all 22 letters, five ending forms, and all 13 common vowel signs, including the tiny lights and the three quick vowels. Pronunciation cues are introductory; communities differ. Follow your teacher's model, especially for Aleph, Ayin, Chet, Qof, and Tav.")
    doc.add_paragraph("Read each alphabet row from right to left, then continue to the next row below.")
    table = doc.add_table(rows=11, cols=2)
    table.style = "Table Grid"
    for i, item in enumerate(FOUNDATION["letters"]):
        # Place the first letter in the right-hand cell and continue left.
        cell = table.cell(i // 2, 1 - (i % 2))
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        _docx_run(p, item[0] + "  ", 15, True)
        p2 = cell.add_paragraph()
        p2.paragraph_format.space_after = Pt(0)
        _docx_run(p2, item[1] + " · " + item[2], 8)
    doc.add_paragraph()
    forms = doc.add_table(rows=1, cols=3)
    forms.style = "Table Grid"
    for cell, label in zip(forms.rows[0].cells, ["Ending forms", "Regular letter", "At word end"]):
        _docx_run(cell.paragraphs[0], label, 8, True)
    for name, regular, final in FOUNDATION["final_forms"]:
        cells = forms.add_row().cells
        _docx_run(cells[0].paragraphs[0], name, 8, True)
        _docx_run(cells[1].paragraphs[0], regular, 13, True)
        _docx_run(cells[2].paragraphs[0], final, 13, True)
    doc.add_paragraph("Only use the special form at the end of a word. Bet/Vet, Kaf/Khaf, and Peh/Feh can change sound with dagesh; dagesh is not a vowel. In Shin/Sin, the dot's position distinguishes שׁ and שׂ.")
    doc.add_page_break()
    doc.add_heading("Common vowel signs", 0)
    doc.add_paragraph("Say the nickname, recall the story, then blend the classroom sound. These are memory cues, not rules for every word or tradition.")
    table = doc.add_table(rows=1, cols=3)
    table.style = "Table Grid"
    headers = ["Example", "Our nickname", "Sound and story"]
    for cell, label in zip(table.rows[0].cells, headers):
        _docx_run(cell.paragraphs[0], label, 9, True)
    for example, name, cue in FOUNDATION["vowels"]:
        row = table.add_row().cells
        for cell in row: cell.paragraphs[0].paragraph_format.space_after = Pt(2)
        _docx_run(row[0].paragraphs[0], example, 16, True, explicit_cs=True)
        _docx_run(row[1].paragraphs[0], name, 9, True)
        _docx_run(row[2].paragraphs[0], cue, 8.5)
    doc.add_paragraph("Qamatz qatan uses the same written sign as qamatz but sounds like o in particular words, such as כָּל (kol, “all”). Check the word rather than guessing from the sign alone.")
    doc.add_paragraph("Quick vowels are reduced sounds, especially common with guttural letters. Their sound and use vary by word and tradition; practice them with your teacher.")
    doc.add_heading("Practice before reading", 2)
    for item in FOUNDATION["practice"][:3]:
        p = doc.add_paragraph(style="List Number")
        _docx_run(p, item, 9)
    doc.add_page_break()

def add_to_reportlab(c, begin, end, tx, glyph, para):
    letters = FOUNDATION["letters"]
    begin("Start here: Hebrew letters", "Required prerequisite · study before Lesson 1")
    tx(47, 124, "The 22 letters · Read each row right to left, then continue below.", 9)
    for i, item in enumerate(letters):
        row, col = divmod(i, 2)
        col = 1 - col
        x, y = 54 + col * 265, 146 + row * 42
        glyph(item[0], y + 10, 21, x=x + 16, maxw=48)
        tx(x + 45, y + 2, item[1], 9, True)
        tx(x + 45, y + 16, item[2], 7.4)
    tx(47, 620, "Five ending forms (use only at a word's end):", 9, True)
    tx(47, 640, "Name", 8, True); tx(196, 640, "Regular", 8, True); tx(270, 640, "At word end", 8, True)
    for i, (name, regular, final) in enumerate(FOUNDATION["final_forms"]):
        y = 656 + i * 17
        tx(47, y, name, 7.5)
        glyph(regular, y + 2, 12, x=205, maxw=28)
        glyph(final, y + 2, 12, x=285, maxw=28)
    end()

    begin("Common vowel signs", "Required prerequisite · study before Lesson 1")
    tx(47, 124, "Read each mark with its consonant. Cues vary by word and pronunciation tradition.", 9)
    for i, (example, name, cue) in enumerate(FOUNDATION["vowels"]):
        y = 151 + i * 30
        glyph(example, y + 12, 24, x=75, maxw=48)
        para(name, y + 4, 9, width=130, x=115)
        para(cue, y + 4, 9, width=290, x=262)
        if i < len(FOUNDATION["vowels"]) - 1:
            c.setStrokeColorRGB(.82, .85, .89)
            c.line(47, 792 - (y + 24), 565, 792 - (y + 24))
    tx(47, 574, "The handled stick sounds like O in some complete words, for example:", 8.2)
    glyph("כָּל", 592, 16, x=75, maxw=50)
    tx(105, 592, "(kol, all). Quick vowels are reduced; their use varies by word and tradition.", 8.2)
    tx(47, 626, "Practice: say the sound first, then the nickname. Explain why dagesh is not a vowel.", 8.6, True)
    end()
