"""Dependency-free checks for incomplete published workbook files.

These structural checks catch truncated uploads; they do not replace rendering
or a qualified review of Hebrew teaching content.
"""
from pathlib import Path
import re
from zipfile import ZipFile


def validate_pdf(path, minimum_pages=1, expected_pages=None):
    path = Path(path)
    data = path.read_bytes()
    if not data.startswith(b"%PDF-"):
        raise ValueError(f"{path.name}: missing PDF header")
    trailer = re.search(rb"startxref\s+(\d+)\s+%%EOF\s*$", data)
    if not trailer:
        raise ValueError(f"{path.name}: incomplete PDF trailer (possibly truncated upload)")
    offset = int(trailer[1])
    if not 0 < offset < len(data):
        raise ValueError(f"{path.name}: invalid cross-reference offset")
    if not (data[offset:].startswith(b"xref") or re.match(rb"\d+\s+\d+\s+obj", data[offset:])):
        raise ValueError(f"{path.name}: cross-reference target is missing")
    pages = len(re.findall(rb"/Type\s*/Page\b", data))
    if pages < minimum_pages or (expected_pages is not None and pages != expected_pages):
        raise ValueError(f"{path.name}: expected {expected_pages or minimum_pages} pages, found {pages}")
    return pages


def validate_docx(path):
    with ZipFile(path) as archive:
        corrupt = archive.testzip()
        if corrupt:
            raise ValueError(f"{Path(path).name}: corrupt ZIP member {corrupt}")
        for required in ("[Content_Types].xml", "word/document.xml"):
            if required not in archive.namelist():
                raise ValueError(f"{Path(path).name}: missing {required}")
