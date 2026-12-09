"""Check shipped workbook completeness, including files copied into dist."""
import json
from pathlib import Path
import sys
from workbook_integrity import validate_docx, validate_pdf

ROOT = Path(__file__).resolve().parents[1]


def check(directory):
    report = {}
    for track in ("Aleph", "Bet", "Gimel"):
        curriculum = json.loads((ROOT / f"docs/curriculum/{track.lower()}-track.json").read_text())
        path = directory / f"{track}_Track_Printable.pdf"
        pages = validate_pdf(path, minimum_pages=len(curriculum["lessons"]) + 2)
        report[track] = pages
    for path in directory.glob("*_Track_Printable.docx"):
        validate_docx(path)
    return report


if __name__ == "__main__":
    directory = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public/downloads"
    print(json.dumps(check(directory)))
