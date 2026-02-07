import json

from strands import tool

from utils.db import get_db

# Store project_id in memory for context
current_project_id = None


def set_project_id(project_id: str):
    """Set the current project ID for task operations"""
    global current_project_id
    current_project_id = project_id


@tool
async def view_plan() -> str:
    """View the current plan from the database

    Returns:
        The current plan text or a message if no plan exists
    """
    if not current_project_id:
        return "Error: No project context available"

    try:
        async with get_db() as db:
            project = await db.project.find_unique(where={"id": current_project_id})
            if not project:
                return "Error: Project not found"

            plan = project.plan if project.plan else "No plan has been created yet."
            print(f"Plan retrieved: {plan}")
            return plan

    except Exception as e:
        error_msg = f"Error retrieving plan: {str(e)}"
        print(error_msg)
        return error_msg


@tool
async def update_plan(new_plan: str) -> str:
    """Update/re-write entire plan in the database.
    ! IMPORTANT ! Plan must be in markdown formatting, and you can use styling in markdown format as well.

    Args:
        new_plan: The new plan text

    Returns:
        Success message or error message
    """
    if not current_project_id:
        return "Error: No project context available"

    try:
        async with get_db() as db:
            await db.project.update(
                where={"id": current_project_id}, data={"plan": new_plan}
            )
            print(f"Plan updated: {new_plan}")
            return "Plan has been updated."

    except Exception as e:
        error_msg = f"Error updating plan: {str(e)}"
        print(error_msg)
        return error_msg


@tool
async def view_tasks() -> str:
    """Get all current tasks for the project

    Returns:
        JSON string of all tasks
    """
    if not current_project_id:
        return "Error: No project context available"

    async with get_db() as db:
        tasks = await db.task.find_many(
            where={"projectId": current_project_id}, order={"createdAt": "asc"}
        )

        tasks_data = [
            {
                "id": task.id,
                "name": task.name,
                "description": task.description,
                "agentId": task.agentId,
                "status": task.status,
                "createdAt": task.createdAt.isoformat(),
            }
            for task in tasks
        ]

        print(f"Tasks retrieved: {tasks_data}")
        return json.dumps(tasks_data, indent=2)


@tool
async def create_task(
    task_name: str, task_description: str, agent_id: str, dependencies: list[str] = []
) -> str:
    """Create a new task.

    Args:
        task_name: The name of the task
        task_description: The task description
        agent_id: The ID of the agent that will complete this task
        dependencies: List of task IDs that this task depends on (not persisted to DB yet)

    Returns:
        JSON string of created task
    """
    if not current_project_id:
        return json.dumps({"error": "No project context available"})

    async with get_db() as db:
        task = await db.task.create(
            data={
                "name": task_name,
                "description": task_description,
                "agentId": agent_id,
                "status": "QUEUED",
                "projectId": current_project_id,
            }
        )

        task_data = {
            "id": task.id,
            "name": task.name,
            "description": task.description,
            "agentId": task.agentId,
            "status": task.status,
            "dependencies": dependencies,  # Include in response but not persisted
        }

        print(f"Task created: {task_data}")
        return json.dumps(task_data)


@tool
async def delete_tasks(task_ids: list[str]) -> str:
    """Delete tasks by their IDs.

    Args:
        task_ids: List of task IDs to delete

    Returns:
        Success message with deleted tasks, or error message if tasks not found
    """
    if not current_project_id:
        return "Error: No project context available"

    deleted_tasks = []
    not_found_ids = []

    async with get_db() as db:
        for task_id in task_ids:
            try:
                task = await db.task.find_unique(where={"id": task_id})
                if task and task.projectId == current_project_id:
                    await db.task.delete(where={"id": task_id})
                    deleted_tasks.append({"id": task.id, "name": task.name})
                else:
                    not_found_ids.append(task_id)
            except Exception as e:
                print(f"Error deleting task {task_id}: {e}")
                not_found_ids.append(task_id)

    messages = []
    if deleted_tasks:
        deleted_descriptions = [
            f"'{task['name']}' (ID: {task['id']})" for task in deleted_tasks
        ]
        messages.append(
            f"Successfully deleted tasks: {', '.join(deleted_descriptions)}"
        )

    if not_found_ids:
        messages.append(f"Error: Tasks with IDs {not_found_ids} not found")

    result = ". ".join(messages) if messages else "No tasks specified for deletion."
    print(result)
    return result


@tool
async def update_task(
    task_id: str,
    task_name: str = None,
    task_description: str = None,
    agent_id: str = None,
    status: str = None,
) -> str:
    """Update an existing task's properties.

    Args:
        task_id: The ID of the task to update
        task_name: The new task name (optional)
        task_description: The new task description (optional)
        agent_id: The ID of the agent that will complete this task (optional)
        status: The new status (IDLE, QUEUED, RUNNING, PAUSED, COMPLETED, FAILED) (optional)

    Returns:
        Success message if task was updated, error message if task not found
    """
    if not current_project_id:
        return "Error: No project context available"

    try:
        async with get_db() as db:
            # Check if task exists and belongs to current project
            existing_task = await db.task.find_unique(where={"id": task_id})
            if not existing_task or existing_task.projectId != current_project_id:
                return f"Error: Task with ID '{task_id}' not found."

            # Build update data with only provided fields
            update_data = {}
            if task_name is not None:
                update_data["name"] = task_name
            if task_description is not None:
                update_data["description"] = task_description
            if agent_id is not None:
                update_data["agentId"] = agent_id
            if status is not None:
                update_data["status"] = status

            # Update task
            updated_task = await db.task.update(where={"id": task_id}, data=update_data)

            result = (
                f"Task '{updated_task.name}' (ID: {task_id}) has been updated successfully."
            )
            print(result)
            return result

    except Exception as e:
        error_msg = f"Error updating task: {str(e)}"
        print(error_msg)
        return error_msg
