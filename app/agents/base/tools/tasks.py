import uuid

from strands import tool

from utils.db import get_db

task_id = ""


@tool
async def finish_task() -> str:
    """You are running as a part of a greater task. You must use this tool to acknowledge you've completed the task, once everything has been completed!"""
    async with get_db() as db:
        await db.task.update(where={"id": task_id}, data={"status": "COMPLETED"})

    return "Task status has been updated to completed!"


task_prompt_addon = """
# IMPORTATANT
You are running as a part of a greater project, and have been currently been given this task.
You MUST at the end of your work, use the finish_task tool to complete the task, and signal to the orchestrator and note in the database that you've completed your work.

This is extremely important, not doing this will fail.
"""
