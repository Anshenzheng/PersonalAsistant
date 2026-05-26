from openai import OpenAI
from typing import Generator
from models.schemas import ModelConfig


def _get_client(model_config: ModelConfig) -> OpenAI:
    return OpenAI(
        api_key=model_config.api_key,
        base_url=f"{model_config.base_url}/v1" if not model_config.base_url.endswith("/v1") else model_config.base_url,
    )


def chat_completion(
    messages: list[dict],
    model_config: ModelConfig,
) -> str:
    client = _get_client(model_config)
    response = client.chat.completions.create(
        model=model_config.model,
        messages=messages,
        temperature=model_config.temperature,
        max_tokens=model_config.max_tokens,
    )
    return response.choices[0].message.content or ""


def chat_completion_stream(
    messages: list[dict],
    model_config: ModelConfig,
) -> Generator[str, None, None]:
    client = _get_client(model_config)
    stream = client.chat.completions.create(
        model=model_config.model,
        messages=messages,
        temperature=model_config.temperature,
        max_tokens=model_config.max_tokens,
        stream=True,
    )
    for chunk in stream:
        if chunk.choices and chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content
