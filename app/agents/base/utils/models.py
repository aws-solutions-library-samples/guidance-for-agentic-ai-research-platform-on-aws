from typing import Optional

from pydantic import BaseModel


class StreamingRequest(BaseModel):
    modelId: str
    threadId: str
    modelRegion: str
    userMessage: str
    executionId: str
    agentId: str
    taskId: Optional[str] = None
