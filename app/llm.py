import logging
import math
from typing import TypeVar

import openai
from pydantic import BaseModel, ValidationError

from app import config

log = logging.getLogger("medease")
log.setLevel(logging.INFO)
if not log.handlers:
    log.addHandler(logging.StreamHandler())

Model = TypeVar("Model", bound=BaseModel)

# Replies that were cut short or malformed, or a model that is down or withdrawn.
RETRY_ON_FALLBACK = (
    ValidationError,
    openai.BadRequestError,
    openai.NotFoundError,
    openai.InternalServerError,
)


class LLMError(Exception):
    def __init__(self, code: str, retry_after: int | None = None):
        super().__init__(code)
        self.code = code
        self.retry_after = retry_after


def client() -> openai.OpenAI:
    if not config.LLM_API_KEY:
        log.warning("LLM_API_KEY is not set")
        raise LLMError("failed")
    return openai.OpenAI(
        base_url=config.LLM_BASE_URL, api_key=config.LLM_API_KEY, timeout=45, max_retries=0
    )


def call(system: str, user: str, schema: type[Model], max_tokens: int) -> Model:
    """Ask the model for one object of `schema`, trying the fallback model when the first cannot reply."""
    api = client()
    limited: list[openai.RateLimitError] = []
    failure: Exception | None = None
    for model in dict.fromkeys(filter(None, [config.LLM_MODEL, config.LLM_FALLBACK_MODEL])):
        try:
            return _request(api, model, system, user, schema, max_tokens)
        except openai.RateLimitError as error:
            limited.append(error)
        except (openai.OpenAIError, ValidationError) as error:
            log.warning("llm failure: %s %s", type(error).__name__, getattr(error, "code", ""))
            failure = error
            # A slow or unreachable service, or a bad key, will not be better on a second try.
            if not isinstance(error, RETRY_ON_FALLBACK):
                break
    if failure:
        raise LLMError("failed") from failure
    raise _limit_error(limited)


def _request(api, model, system, user, schema, max_tokens):
    response = api.chat.completions.create(
        model=model,
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        temperature=0.2,
        reasoning_effort="low",
        max_completion_tokens=max_tokens,
        response_format={
            "type": "json_schema",
            "json_schema": {
                "name": schema.__name__,
                "strict": True,
                "schema": schema.model_json_schema(),
            },
        },
        extra_body={"include_reasoning": False},
    )
    if usage := response.usage:
        log.info(
            "tokens model=%s input=%s output=%s",
            model,
            usage.prompt_tokens,
            usage.completion_tokens,
        )
    return schema.model_validate_json(response.choices[0].message.content or "")


def _limit_error(errors: list[openai.RateLimitError]) -> LLMError:
    if all("per day" in str(error).lower() for error in errors):
        return LLMError("daily_limit")
    waits = []
    for error in errors:
        try:
            waits.append(math.ceil(float(error.response.headers.get("retry-after", ""))))
        except ValueError:
            waits.append(60)
    return LLMError("rate_limit", max(1, min(waits)))
