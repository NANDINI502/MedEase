import io
import re

from pypdf import PdfReader

PAGE_BREAK = "\f"
HEADING = re.compile(r"^[A-Z][A-Za-z0-9 ,/()&-]{0,40}:")


# Scanner apps stamp this text on pages that are otherwise only an image.
STAMP = re.compile(
    r"(?:scanned (?:with|by|using|from)\b.*|camscanner|(?:page )?\d+(?: ?(?:of|/) ?\d+)?)", re.IGNORECASE
)


class ExtractError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def to_lines(text: str) -> list[str]:
    lines = []
    for raw in re.split(r"\r\n|[\r\n\f]", text):
        line = re.sub(r"[ \t\u00a0]{3,}|\t", "   ", raw.replace("\x00", "")).strip()
        if line:
            lines.append(line)
    return lines


def from_text(data: bytes) -> str:
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return data.decode("utf-16", errors="replace")
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return data.decode("cp1252", errors="replace")


def from_pdf(data: bytes) -> tuple[str, int]:
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted and not reader.decrypt(""):
            raise ExtractError("locked_pdf")
        pages = [
            "\n".join(to_lines(page.extract_text(extraction_mode="layout") or ""))
            for page in reader.pages
        ]
    except ExtractError:
        raise
    except Exception as error:  # Damaged files fail inside pypdf in many different ways.
        raise ExtractError("unreadable_file") from error
    return PAGE_BREAK.join(page for page in pages if page), len(pages)


def only_stamps(lines: list[str]) -> bool:
    return all(STAMP.fullmatch(line) for line in lines)


def split_parts(text: str, limit: int) -> list[str]:
    """Split at page breaks first, then section headings, then lines. Nothing is dropped."""
    blocks: list[list[str]] = []
    for page in text.split(PAGE_BREAK):
        lines = to_lines(page)
        if _size(lines) <= limit:
            blocks.append(lines)
            continue
        section: list[str] = []
        for line in lines:
            if section and HEADING.match(line):
                blocks.append(section)
                section = []
            section.append(line)
        blocks.append(section)

    parts: list[list[str]] = [[]]
    for block in blocks:
        if _size(parts[-1] + block) <= limit:
            parts[-1] += block
            continue
        if parts[-1]:
            parts.append([])
        for line in _wrap(block, limit):
            if parts[-1] and _size(parts[-1] + [line]) > limit:
                parts.append([])
            parts[-1].append(line)
    return ["\n".join(part) for part in parts if part]


def _size(lines: list[str]) -> int:
    return len("\n".join(lines))


def _wrap(lines: list[str], limit: int) -> list[str]:
    wrapped = []
    for line in lines:
        while len(line) > limit:
            cut = line.rfind(" ", 0, limit)
            cut = cut if cut > 0 else limit
            wrapped.append(line[:cut].strip())
            line = line[cut:].strip()
        wrapped.append(line)
    return wrapped
