import re

from app import checks, claims, config, llm, prompts
from app.extract import split_parts, to_lines
from app.schemas import Answer, AnalyzeRequest, AskRequest, ReportAnalysis
from app.text import STRAY_SCRIPT, appears, unsupported_numbers

ANALYSIS_TOKENS = 4000
ANSWER_TOKENS = 900

SCRIPT = {
    "hi": re.compile(r"[\u0900-\u097f]"),
    "mr": re.compile(r"[\u0900-\u097f]"),
    "ta": re.compile(r"[\u0b80-\u0bff]"),
    "bn": re.compile(r"[\u0980-\u09ff]"),
}

# Words in a "what does X mean?" question that are not the X.
FILLER = set(
    "what does mean means meaning word term this that report the are was about "
    "matlab kya hai hota hoti yeh woh say says".split()
)

# "(line 5)" in an answer repeats its citation, and 5 would be taken for a result.
LINE_REFERENCE = re.compile(r"\s*\((?:see )?(?:lines?|लाइन|ओळ|வரி|লাইন) \d[\d, &-]*(?:and \d+)?\)", re.IGNORECASE)


class ReportError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def report_lines(text: str) -> list[str]:
    lines = to_lines(text)
    if not lines:
        raise ReportError("empty")
    return lines


def parts_needed(text: str) -> list[str] | None:
    if len("\n".join(report_lines(text))) <= config.MAX_REPORT_CHARS:
        return None
    return split_parts(text, config.MAX_REPORT_CHARS)


def run_analysis(request: AnalyzeRequest) -> ReportAnalysis:
    system = prompts.ANALYSIS.format(language_rule=prompts.LANGUAGE_RULES[request.language])
    user = prompts.numbered(report_lines(request.text))
    if request.language != "en":
        user += f"\n\n{prompts.LANGUAGE_REMINDERS[request.language]}"
    analysis = llm.call(system, user, ReportAnalysis, ANALYSIS_TOKENS)
    if in_language(analysis, request.language):
        return analysis
    try:
        retry = f"{user}\n\nYour last reply was in English. Write every sentence in the language asked for."
        return llm.call(system, retry, ReportAnalysis, ANALYSIS_TOKENS)
    except llm.LLMError:
        return analysis  # Correct but untranslated is better than nothing.


def in_language(analysis: ReportAnalysis, language: str) -> bool:
    """Whether most sentences use the script of the language. Hinglish shares its script with English."""
    script = SCRIPT.get(language)
    sentences = [item.text for item in analysis.key_points + analysis.findings + analysis.doctor_questions]
    if script is None or not sentences:
        return True
    return sum(script.search(text) is not None for text in sentences) * 2 > len(sentences)


def analysis_response(analysis: ReportAnalysis, text: str) -> dict:
    if not analysis.is_medical_report:
        raise ReportError("not_medical")
    lines = report_lines(text)
    return {"lines": lines, **checks.check_analysis(analysis, lines)}


def run_answer(request: AskRequest) -> tuple[Answer, dict]:
    """Return the model's reply and the checked version that may be shown."""
    lines = report_lines(request.text)
    system = prompts.QUESTION.format(language_rule=prompts.LANGUAGE_RULES[request.language])
    user = prompts.numbered(lines)
    if request.history:
        earlier = "\n".join(f"Q: {turn.question}\nA: {turn.answer}" for turn in request.history)
        user += f"\n\nEarlier questions, for context only, not a source of facts:\n{earlier}"
    user += f"\n\n<question>\n{request.question}\n</question>"

    answer = ask_model(system, user)
    if problems := answer_problems(answer, lines, request.question):
        retry = f"{user}\n\nYour last answer was rejected. {problems} Answer again."
        answer = ask_model(system, retry)
    return answer, settle_answer(answer, lines, request)


def ask_model(system: str, user: str) -> Answer:
    answer = llm.call(system, user, Answer, ANSWER_TOKENS)
    return answer.model_copy(update={"text": LINE_REFERENCE.sub("", answer.text)})


def answer_problems(answer: Answer, lines: list[str], question: str) -> str:
    if answer.status == "not_in_report":
        return ""
    cited = checks.valid_lines(answer.lines, lines)
    problems = []
    if missing := sorted(set(answer.lines) - set(cited)):
        problems.append(f"Lines {missing} do not exist.")
    sources = [lines[number - 1] for number in cited]
    if numbers := unsupported_numbers(answer.text, sources):
        problems.append(f"The numbers {', '.join(numbers)} are not in the lines you cited.")
    # The general meaning of a word may say "higher than usual" about no result in particular.
    if answer.status != "word_meaning" and claims.unsupported_directions(answer.text, sources):
        problems.append("The lines you cited do not show the high, low or normal that you state.")
    if STRAY_SCRIPT.search(answer.text):
        problems.append("Your answer mixes in another script.")
    if claims.suggests_medicine(answer.text, [*lines, question]):
        problems.append("Do not suggest any medicine, supplement or dose.")
    return " ".join(problems)


def settle_answer(answer: Answer, lines: list[str], request: AskRequest) -> dict:
    cited = checks.valid_lines(answer.lines, lines)
    status, text = answer.status, answer.text
    if status != "not_in_report" and claims.suggests_medicine(text, [*lines, request.question]):
        status, text, cited = "needs_doctor", prompts.NO_MEDICINE[request.language], []
    elif answer_problems(answer, lines, request.question):
        status, text = "unconfirmed", prompts.UNCONFIRMED[request.language]
        if cited:
            text += f" {prompts.THESE_LINES[request.language]}"
    elif status == "word_meaning":
        in_report, cited = word_in_report(request.question, cited, lines)
        status = status if in_report else "not_in_report"
    elif status in ("answered", "partly_answered") and not cited:
        status = "not_in_report"

    if status == "not_in_report":
        fixed = prompts.NOT_IN_PART if request.partial else prompts.NOT_IN_REPORT
        text, cited = fixed[request.language], []
    return {"status": status, "text": text, "lines": cited}


def word_in_report(question: str, cited: list[int], lines: list[str]) -> tuple[bool, list[int]]:
    terms = [
        term
        for term in re.findall(r"[A-Za-z][A-Za-z0-9-]{2,}", question)
        if term.lower() not in FILLER
    ]
    # A question typed wholly in Devanagari has no term to look up, so trust a real citation.
    if not terms:
        return bool(cited), cited
    matches = [
        number
        for number, line in enumerate(lines, 1)
        if any(appears(term, line) for term in terms)
    ]
    return bool(matches), cited or matches[:3]
