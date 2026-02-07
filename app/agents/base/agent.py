import logging
import uuid
from contextlib import asynccontextmanager
from typing import Any, Dict

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from utils.models import StreamingRequest
from utils.process_stream_request import process_stream_request

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class InvocationRequest(BaseModel):
    input: Dict[str, Any]


class InvocationResponse(BaseModel):
    output: Dict[str, Any]


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing API")

    try:
        logger.info("Agent API starting up...")
        yield
        logger.info("Agent API shutting down...")

    except Exception as e:
        logger.error(f"Error during API startup: {e}")
        raise


app = FastAPI(
    title="Base Agent",
    description="API for Base Agent Schema (Bedrock AgentCore)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/invocations")
async def invoke_agent(request: InvocationRequest):

    try:
        user_message = request.input.get("prompt", "")
        thread_id = request.input.get("threadId")
        execution_id = request.input.get("executionId")
        agent_id = request.input.get("agentId")

        task_id = request.input.get("taskId")

        # Generate executionId if not provided - this allows for stream resumption
        if not execution_id:
            execution_id = str(uuid.uuid4())
            logger.info(f"Generated new executionId: {execution_id}")
        else:
            logger.info(f"Using provided executionId: {execution_id}")

        if not user_message:
            raise HTTPException(
                status_code=400,
                detail="No prompt found in input. Please provide a 'prompt' key in the input.",
            )

        if not thread_id:
            raise HTTPException(
                status_code=400,
                detail="No threadId found in input. Please provide a 'threadId' key in the input.",
            )

        # Set default agentId if not provided
        if not agent_id:
            agent_id = "general-agent"

        async def generate():
            async for chunk in process_stream_request(
                request=StreamingRequest(
                    modelId="",
                    modelRegion="us-east-1",
                    userMessage=user_message,
                    threadId=thread_id,
                    executionId=execution_id,
                    agentId=agent_id,
                    taskId=task_id,
                )
            ):
                yield chunk

        # Return executionId in response headers for client-side tracking
        return StreamingResponse(
            generate(),
            media_type="text/event-stream",
        )

    except Exception as e:
        logger.error(f"Error in invoke_agent endpoint: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/ping")
async def ping():
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8080)
