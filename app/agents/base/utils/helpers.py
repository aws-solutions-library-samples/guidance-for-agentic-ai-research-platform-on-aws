import json

from strands.types.content import Messages

from utils.db import get_db


def stream_event(event_type, thread_id=None, **kwargs):
    """Create a streaming event with the specified type and optional additional fields"""
    event_data = {"type": event_type}
    if thread_id:
        event_data["threadId"] = thread_id
    event_data.update(kwargs)
    return json.dumps(event_data, ensure_ascii=False) + "\n"


def handle_error_and_stream(error: Exception, thread_id=None) -> str:
    """Convert error to appropriate message and return in stream_event format"""
    error_message = ""

    # Bedrock related errors
    if (
        "ServiceUnavailableException" in str(error)
        or "throttling" in str(error).lower()
    ):
        error_message = "Sorry, the AI service is currently experiencing high traffic. Please try again in a few moments."
    elif "ValidationException" in str(error):
        error_message = (
            "There's an issue with the request format. Please check your input."
        )
    elif "AccessDeniedException" in str(error):
        error_message = "Access denied. Please contact your administrator."
    elif "ResourceNotFoundException" in str(error):
        error_message = "The specified resource was not found."
    # Network related errors
    elif "ConnectionError" in str(error) or "TimeoutError" in str(error):
        error_message = (
            "Network connection issue occurred. Please try again in a few moments."
        )
    # General errors
    else:
        error_message = f"An unexpected error occurred: {str(error)}"

    return stream_event("error", thread_id=thread_id, message=error_message)


async def get_agent(id: str):
    async with get_db() as db:
        agent = await db.agent.find_unique(where={"id": id})

        if agent:
            return agent

        return "general-agent"


async def save_agent_messages_to_db(messages: Messages, thread_id: str):
    """
    Save messages to the database starting from start_index.
    This prevents saving duplicate messages that already exist in the DB.
    """
    async with get_db() as db:
        await db.agentmessage.upsert(
            data={
                "create": {"messages": json.dumps(messages), "threadId": thread_id},
                "update": {"messages": json.dumps(messages), "threadId": thread_id},
            },
            where={"threadId": thread_id},
        )


async def get_agent_messagses_from_db(thread_id: str) -> Messages:
    try:
        async with get_db() as db:
            result = await db.agentmessage.find_first(where={"threadId": thread_id})
            if result and getattr(result, "messages", None):
                return result.messages
            return []
    except Exception as e:
        # Prisma returns AttributeError when connection is lost or JSON is None
        print(f"Database access error for thread_id={thread_id}: {e}")
        return []


async def save_messages_to_db(messages: list, thread_id: str):
    """
    Save a list of messages to the database.
    Each message should have: role, content, and optionally metadata.
    """
    async with get_db() as db:
        for message in messages:
            await db.message.create(
                data={
                    "role": message.get("role"),
                    "content": json.dumps(message.get("content")),
                    "metadata": json.dumps(message.get("metadata")),
                    "threadId": thread_id,
                }
            )


async def get_sandbox_session_id(thread_id: str):
    async with get_db() as db:
        thread = await db.thread.find_unique(where={"id": thread_id})

        return thread.sandboxId
