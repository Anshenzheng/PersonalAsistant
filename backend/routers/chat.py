import json
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from models.schemas import ChatRequest, ChatMessage
from services import config_service, llm_service

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.get("/messages", response_model=list[ChatMessage])
def get_messages(limit: int = 100):
    return config_service.get_messages(limit)


@router.post("/send")
def send_message(req: ChatRequest):
    user_msg = ChatMessage(role="user", content=req.message)
    config_service.save_message(user_msg)

    model = None
    if req.model_id:
        model = config_service.get_model(req.model_id)
    if not model:
        model = config_service.get_default_model()
    if not model or not model.api_key:
        raise HTTPException(400, "请先在配置中心设置模型 API Key")

    recent = config_service.get_messages(20)
    messages = [{"role": "system", "content": "你是一个专业的个人智能助理，帮助用户解答问题、整理信息。请用 Markdown 格式回复。"}]
    for m in recent:
        if m.role in ("user", "assistant"):
            messages.append({"role": m.role, "content": m.content})

    def generate():
        full_content = []
        try:
            for chunk in llm_service.chat_completion_stream(messages, model):
                full_content.append(chunk)
                yield f"data: {json.dumps({'content': chunk}, ensure_ascii=False)}\n\n"
            assistant_msg = ChatMessage(role="assistant", content="".join(full_content))
            config_service.save_message(assistant_msg)
            yield f"data: {json.dumps({'done': True, 'id': assistant_msg.id})}\n\n"
        except Exception as e:
            error_text = f"调用模型出错: {str(e)}"
            error_msg = ChatMessage(role="assistant", content=error_text)
            config_service.save_message(error_msg)
            yield f"data: {json.dumps({'content': error_text, 'done': True, 'error': True})}\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")


@router.delete("/messages")
def clear_messages():
    from services.config_service import _write_json
    _write_json("messages.json", {"messages": []})
    return {"ok": True}
