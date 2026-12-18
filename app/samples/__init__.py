import json
from functools import cache
from pathlib import Path

from app.extract import to_lines

FOLDER = Path(__file__).parent
SAVED = FOLDER / "saved"
EARLIER = FOLDER / "earlier"

NAMES = {
    "blood_test": "Blood test",
    "chest_xray": "Chest X-ray",
    "metabolic_panel": "Sugar, cholesterol and thyroid",
    "prescription": "Prescription",
}


def read(path: Path) -> str | None:
    return path.read_text(encoding="utf-8") if path.exists() else None


@cache
def all_samples() -> list[dict]:
    """The sample reports, each with an older report of the same person where there is one."""
    return [
        {
            "id": key,
            "name": name,
            "text": read(FOLDER / f"{key}.txt"),
            "earlier": read(EARLIER / f"{key}.txt"),
        }
        for key, name in NAMES.items()
    ]


def sample_id(text: str) -> str | None:
    lines = to_lines(text)
    return next((s["id"] for s in all_samples() if to_lines(s["text"]) == lines), None)


def saved_path(key: str, language: str) -> Path:
    return SAVED / f"{key}.{language}.json"


def saved(text: str, language: str) -> dict | None:
    key = sample_id(text)
    if key is None or not saved_path(key, language).exists():
        return None
    return json.loads(saved_path(key, language).read_text(encoding="utf-8"))
