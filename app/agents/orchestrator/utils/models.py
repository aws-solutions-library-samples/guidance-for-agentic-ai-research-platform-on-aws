from pydantic import BaseModel


class StreamingRequest(BaseModel):
    modelId: str
    projectId: str
    modelRegion: str
    userMessage: str
    executionId: str
