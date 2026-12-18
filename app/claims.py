"""Check what a generated sentence claims: high, low or normal, and anything about medicines."""

import re
from pathlib import Path

from app.ranges import RANGE_IN_LINE
from app.rows import read_row
from app.text import appears, normalise

# A whole word in an Indian script. \b does not work there, as vowel signs are not word characters.
def whole(word: str, block: str) -> str:
    return rf"(?<![{block}])(?:{word})(?![{block}])"


DEVANAGARI, BENGALI = r"\u0900-\u097f", r"\u0980-\u09ff"

DIRECTIONS = {
    "above": re.compile(
        r"\b(?:high|higher|above|raised|elevated|upar|zyada|jyada)\b"
        r"|ऊपर|ज़्यादा|ज्यादा|अधिक|जास्त|உயர்|அதிக|மேல்|বেশি|উচ্চ|উপরে|ওপরে"
    ),
    "below": re.compile(
        r"\b(?:low|lower|below|neeche|niche|kam)\b|नीचे|खाली|குறைவ|குறைந்|கீழ்|নিচে|নীচে|"
        + whole("कम|कमी", DEVANAGARI) + "|" + whole("কম", BENGALI)
    ),
    "in_range": re.compile(
        r"\b(?:normal|within|inside|andar)\b|सामान्य|अंदर|भीतर|मर्यादेत"
        r"|இயல்பா|இயல்பு|சாதாரண|வரம்பிற்குள்|வரம்புக்குள்|স্বাভাবিক|(?:সীমার|রেঞ্জের) মধ্যে"
    ),
}
# Phrases that contain a direction word without saying where a result lies.
NOT_A_DIRECTION = re.compile(
    r"(?:high|low)[- ](?:density|sensitivity)"
    r"|than normal|normal se\b|सामान्य से|सामान्यपेक्षा|இயல்பை விட|স্বাভাবিকের (?:চেয়ে|চেয়ে|তুলনায়)"
    r"|(?<!in )(?<!in the )normal (?:reference )?(?:range|limits?)|सामान्य (?:सीमा|रेंज|मर्यादा)"
    r"|இயல்பான வரம்பு(?!க்குள்)|স্বাভাবিক (?:সীমা|রেঞ্জ|মাত্রা)(?!ে?র মধ্যে)"
    r"|(?:zyada|jyada|अधिक|ज़्यादा|ज्यादा) (?:jaankari|jankari|जानकारी)|अधिक माहिती|அதிக தகவல்|আরও? বেশি জানতে"
    r"|kam se kam|कम से कम|की कमी"
)
NEGATED = re.compile(r"\b(?:no|not|without|nahi|nahin)\b|n't\b|नहीं|नाही|இல்லை|அல்ல|নয়|নয়|নেই|না(?![\u0980-\u09ff])")
SENTENCE_END = re.compile(r"(?<=[.;!?।])\s+")


def medicine_names() -> list[str]:
    lines = (Path(__file__).parent / "medicines.txt").read_text(encoding="utf-8").splitlines()
    return [name for line in lines if not line.startswith("#") for name in line.split()]


MEDICINE = re.compile(
    r"\b(?:tablets?|capsules?|syrups?|injections?|supplements?|antibiotics?|steroids?|painkillers?|goli|goliyan"
    r"|\w{3,}(?:statin|pril|sartan|olol|prazole|cillin|mycin|floxacin|gliptin|gliflozin|azepam|triptan)"
    rf"|{'|'.join(medicine_names())})\b"
    r"|गोली|गोलियाँ|गोलियां|गोळी|गोळ्या|कैप्सूल|कॅप्सूल|सिरप|इंजेक्शन|सप्लीमेंट|इंसुलिन|इन्सुलिन|मेटफॉर्मिन|पैरासिटामोल|पॅरासिटामॉल"
    r"|மாத்திரை|ஊசி|இன்சுலின்|மெட்ஃபார்மின்|பாராசிட்டமால்|ট্যাবলেট|ক্যাপসুল|ইনজেকশন|ইনসুলিন|মেটফর্মিন|প্যারাসিটামল",
    re.IGNORECASE,
)
ADVICE = re.compile(
    r"(?<!whether )(?<!if )\byou (?:should|can|could|may|must|need to) (?:also |not )?"
    r"(?:take|start|stop|increase|reduce|skip)\b"
    r"|\b(?:take|give) \d+(?:\.\d+)? ?(?:mg|mcg|ml|iu|units?|tablets?)\b"
    r"|\d ?(?:mg|mcg|ml|iu|units?) (?:once|twice|thrice|daily|a day|per day|roz|din mein)\b"
    r"|(?<!kya )\b(?:lena|leni|khana|khani) chahiye"
    r"|(?<!क्या )(?:लेना|लेनी|खाना|खानी) चाहिए"
    r"|(?:औषध|औषधे|गोळी|गोळ्या) (?:घ्या|घ्यावी|घ्यावे|सुरू करा|बंद करा)"
    r"|(?:மருந்து|மாத்திரை)\S* (?:எடுத்துக்கொள்ளுங்கள்|சாப்பிடுங்கள்|எடுக்கவும்|சாப்பிட வேண்டும்)"
    r"|(?:ওষুধ|ট্যাবলেট)\S* (?:খান|খেতে হবে|খাওয়া উচিত|খাওয়া উচিত|নিন|বন্ধ করুন|শুরু করুন)",
    re.IGNORECASE,
)


def directions_in(text: str) -> set[str]:
    text = NOT_A_DIRECTION.sub(" ", normalise(text).lower())
    said = {direction for direction, words in DIRECTIONS.items() if words.search(text)}
    # "Above the usual, normal value" means above.
    if said & {"above", "below"}:
        said.discard("in_range")
    return said


def contradicted(text: str, results: list[dict]) -> list[dict]:
    """The results whose printed range disagrees with the one high, low or normal that a sentence states."""
    said = directions_in(text)
    # With both directions we cannot tell which is which.
    return [item for item in results if item["status"] not in said] if len(said) == 1 else []


def contradicts_status(text: str, results: list[dict]) -> bool:
    """True when a sentence calls a result it names high, low or normal, and its range disagrees."""
    return any(appears(re.sub(r"\s*\(.*?\)", "", item["name"]), text) for item in contradicted(text, results))


def unsupported_directions(text: str, cited: list[str]) -> set[str]:
    """High, low or normal, said about cited lines that do not show it."""
    supported: set[str] = set()
    for line in cited:
        row = read_row(line)
        if row is None and RANGE_IN_LINE.search(normalise(line)):
            return set()  # There is a range here that we cannot read, so we cannot judge.
        supported |= directions_in(line)
        if row:
            supported.add(row.status)
    said: set[str] = set()
    for sentence in SENTENCE_END.split(text):
        if not NEGATED.search(normalise(sentence).lower()):
            said |= directions_in(sentence)
    return said - supported


def suggests_medicine(text: str, known: list[str]) -> bool:
    """True for advice to take something, or a medicine that `known` text does not mention."""
    text = normalise(text)
    mentioned = normalise(" ".join(known)).lower()
    return ADVICE.search(text) is not None or any(
        match[0].lower().removesuffix("s") not in mentioned for match in MEDICINE.finditer(text)
    )
