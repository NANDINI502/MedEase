import re

from app import checks, config, llm, prompts
from app.extract import split_parts, to_lines
from app.schemas import Answer, AnalyzeRequest, AskRequest, ReportAnalysis

ANALYSIS_TOKENS = 4000
ANSWER_TOKENS = 900

# Words in a "what does X mean?" question that are not the X.
FILLER = set(
    "what does mean means meaning word term this that report the are was about "
    "matlab kya hai hota hoti yeh woh say says".split()
)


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
    return llm.call(system, user, ReportAnalysis, ANALYSIS_TOKENS)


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

    answer = llm.call(system, user, Answer, ANSWER_TOKENS)
    if problems := answer_problems(answer, lines):
        retry = f"{user}\n\nYour last answer was rejected. {problems} Answer again."
        answer = llm.call(system, retry, Answer, ANSWER_TOKENS)
    return answer, settle_answer(answer, lines, request)


def answer_problems(answer: Answer, lines: list[str]) -> str:
    if answer.status == "not_in_report":
        return ""
    cited = checks.valid_lines(answer.lines, lines)
    problems = []
    if missing := sorted(set(answer.lines) - set(cited)):
        problems.append(f"Lines {missing} do not exist.")
    sources = [lines[number - 1] for number in cited]
    if numbers := checks.unsupported_numbers(answer.text, sources):
        problems.append(f"The numbers {', '.join(numbers)} are not in the lines you cited.")
    return " ".join(problems)


def settle_answer(answer: Answer, lines: list[str], request: AskRequest) -> dict:
    cited = checks.valid_lines(answer.lines, lines)
    status, text = answer.status, answer.text
    if answer_problems(answer, lines):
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
        if any(checks.appears(term, line) for term in terms)
    ]
    return bool(matches), cited or matches[:3]
