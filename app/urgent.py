"""Questions that describe an emergency. The page uses the same pattern to warn at once."""

import re

from app.text import normalise

SYMPTOMS = re.compile(
    "|".join(
        [
            # English
            r"chest (?:is )?(?:pain|hurt|pressure|tight)",
            r"(?:pain|pressure|tightness) in (?:my |the )?chest",
            r"(?:trouble|difficulty|hard to|unable to|cannot|can't|cant) (?:in )?breath",
            r"short(?:ness)? of breath",
            r"\bfaint(?:ed|ing)?\b",
            r"passed? out",
            r"(?:heavy|severe|a lot of) bleeding",
            r"bleeding (?:a lot|heavily)",
            r"(?:kill|hurt|harm)(?:ing)? myself",
            r"suicid",
            r"end(?:ing)? my life",
            r"want to die",
            # Hinglish
            r"(?:seene|sine|chhati|chati|chest) (?:mein|me) (?:(?:bahut|tez|tej) )*(?:dard|jalan)",
            r"saans (?:lene )?(?:mein |me )?(?:takleef|dikkat|problem|nahi|nahin|phool)",
            r"\bbehosh",
            r"(?:bahut|zyada|jyada) (?:khoon|bleeding)",
            r"khud ?ko (?:nuksaan|hurt|chot|maar)",
            r"(?:mar|marr) (?:jaana|jana) (?:chahta|chahti|chah)",
            r"aatmahatya|atmahatya|khudkushi",
            # Hindi
            r"(?:सीने|छाती) में (?:बहुत |तेज़ |तेज )*(?:दर्द|जलन)",
            r"(?:सांस|साँस) (?:लेने )?(?:में )?(?:तकलीफ|तकलीफ़|दिक्कत|नहीं|फूल)",
            r"बेहोश",
            r"(?:बहुत|ज़्यादा|ज्यादा) (?:खून|ख़ून)",
            r"(?:खुद|ख़ुद) को (?:नुकसान|नुक़सान|चोट|मार)",
            r"मर(?:ना| जाना) चाह",
            r"आत्महत्या|खुदकुशी|ख़ुदकुशी",
            # Marathi
            r"छातीत (?:खूप |तीव्र )*(?:दुख|वेदना|जळजळ|कळ)",
            r"श्वास (?:घ्यायला |घेण्यास |घेताना |घेता )?(?:त्रास|येत नाही|लाग)",
            r"बेशुद्ध",
            r"(?:खूप|जास्त) रक्तस्(?:त्र)?राव",
            r"स्वतःला (?:इजा|मार|संपव)",
            r"मरायचं|मरायचे|जीव द्याय",
            # Tamil
            r"(?:நெஞ்சு|நெஞ்சில்|மார்பு|மார்பில்) ?(?:கடுமையான )?வலி",
            r"மூச்சு(?:த் திணற| விட (?:முடிய|சிரம|கஷ்ட))",
            r"மயக்கம்|மயங்கி",
            r"(?:அதிக|கடுமையான) ?(?:இரத்த|ரத்த)(?:ப்)?போக்கு",
            r"தற்கொலை|சாக வேண்டும்|என்னை (?:நானே )?காயப்படுத்த",
            # Bengali
            r"বুকে (?:খুব |তীব্র |প্রচণ্ড )*(?:ব্যথা|ব্যাথা|চাপ|জ্বালা)",
            r"শ্বাস(?: নিতে)? ?(?:কষ্ট|পারছি না|সমস্যা)",
            r"অজ্ঞান",
            r"(?:খুব|অনেক|প্রচুর) (?:রক্তপাত|রক্তক্ষরণ|রক্ত পড়)",
            r"আত্মহত্যা|মরে যেতে চাই|মরতে চাই|নিজেকে (?:আঘাত|শেষ)",
        ]
    ),
    re.IGNORECASE,
)


def urgent_symptoms(question: str) -> bool:
    return SYMPTOMS.search(normalise(question)) is not None
