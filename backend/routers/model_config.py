from fastapi import APIRouter, HTTPException
from models.schemas import ModelConfig, ModelConfigUpdate
from services import config_service

router = APIRouter(prefix="/api/models", tags=["models"])


@router.get("", response_model=list[ModelConfig])
def list_models():
    return config_service.get_all_models()


@router.get("/{model_id}", response_model=ModelConfig)
def get_model(model_id: str):
    model = config_service.get_model(model_id)
    if not model:
        raise HTTPException(404, "Model not found")
    return model


@router.post("", response_model=ModelConfig)
def create_model(model: ModelConfig):
    return config_service.save_model(model)


@router.put("/{model_id}", response_model=ModelConfig)
def update_model(model_id: str, update: ModelConfigUpdate):
    model = config_service.get_model(model_id)
    if not model:
        raise HTTPException(404, "Model not found")
    update_data = update.model_dump(exclude_none=True)
    for key, value in update_data.items():
        setattr(model, key, value)
    return config_service.save_model(model)


@router.delete("/{model_id}")
def delete_model(model_id: str):
    if not config_service.delete_model(model_id):
        raise HTTPException(404, "Model not found")
    return {"ok": True}
