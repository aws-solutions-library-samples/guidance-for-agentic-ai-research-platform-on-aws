import json

from strands.types.content import Messages

from utils.db import get_db


async def get_agent_team(project_id: str):
    """Get the team associated with a project.

    Args:
        project_id: The project ID

    Returns:
        Team object if found, None otherwise
    """
    async with get_db() as db:
        project = await db.project.find_unique(where={"id": project_id})

        if not project or not project.teamId:
            return None

        team = await db.team.find_unique(
            where={"id": project.teamId}, include={"teamAgents": True}
        )

        return team.teamAgents


def stream_event(event_type, project_id=None, **kwargs):
    """Create a streaming event with the specified type and optional additional fields"""
    event_data = {"type": event_type}
    if project_id:
        event_data["projectId"] = project_id
    event_data.update(kwargs)
    return json.dumps(event_data, ensure_ascii=False) + "\n"


def handle_error_and_stream(error: Exception, project_id=None) -> str:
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

    return stream_event("error", project_id=project_id, message=error_message)


async def get_agent(id: str):
    async with get_db() as db:
        agent = await db.agent.find_unique(where={"id": id})

        if agent:
            return agent

        return "general-agent"


async def save_agent_messages_to_db(messages: Messages, project_id: str):
    """
    Save messages to the database starting from start_index.
    This prevents saving duplicate messages that already exist in the DB.
    """
    async with get_db() as db:
        await db.projectagentmessage.upsert(
            data={
                "create": {"messages": json.dumps(messages), "projectId": project_id},
                "update": {"messages": json.dumps(messages), "projectId": project_id},
            },
            where={"projectId": project_id},
        )


async def get_agent_messagses_from_db(project_id: str) -> Messages:
    try:
        async with get_db() as db:
            result = await db.projectagentmessage.find_first(
                where={"projectId": project_id}
            )
            if result and getattr(result, "messages", None):
                return result.messages
            return []
    except Exception as e:
        # Prisma returns AttributeError when connection is lost or JSON is None
        print(f"Database access error for project_id={project_id}: {e}")
        return []


async def save_messages_to_db(messages: list, project_id: str):
    """
    Save a list of messages to the database.
    Each message should have: role, content, and optionally metadata.
    """
    async with get_db() as db:
        for message in messages:
            await db.projectmessages.create(
                data={
                    "role": message.get("role"),
                    "content": json.dumps(message.get("content")),
                    "metadata": json.dumps(message.get("metadata")),
                    "projectId": project_id,
                }
            )
