import asyncio
import json
import logging
import time

from strands.agent import Agent
from strands.agent.conversation_manager import SlidingWindowConversationManager
from strands.models import BedrockModel

from tools.retrieve import retrieve_kb_data
from tools.tasks import (
    create_task,
    delete_tasks,
    set_project_id,
    update_plan,
    update_task,
    view_plan,
    view_tasks,
)
from tools.web_search import news_search, web_search
from utils.db import get_db
from utils.helpers import (
    get_agent_messagses_from_db,
    get_agent_team,
    handle_error_and_stream,
    save_agent_messages_to_db,
    save_messages_to_db,
    stream_event,
)
from utils.models import StreamingRequest
from utils.prompt import get_system_prompt


async def process_stream_request(request: StreamingRequest):
    heartbeat_queue = asyncio.Queue()
    stream_finished = asyncio.Event()

    async def heartbeat_task():
        try:
            while not stream_finished.is_set():
                await asyncio.sleep(5)
                if not stream_finished.is_set():
                    await heartbeat_queue.put(
                        stream_event("heartbeat", project_id=request.projectId)
                    )
        except asyncio.CancelledError:
            pass

    async def stream_task():
        reasoning_block = False
        text_block = False
        tool_call_tracking = {}
        db_messages = []

        # Accumulators for completed content
        current_text_content = ""
        current_reasoning_content = ""
        current_tool_inputs = {}  # toolCallId -> accumulated input
        reasoning_start_time = None  # Track reasoning duration
        tool_start_times = {}  # toolCallId -> start time for duration tracking

        try:

            claude_sonnet_4_5 = BedrockModel(
                model_id="global.anthropic.claude-sonnet-4-5-20250929-v1:0",
                max_tokens=48000,
                additional_request_fields={
                    "thinking": {"type": "enabled", "budget_tokens": 12000},
                    "anthropic_beta": [
                        "fine-grained-tool-streaming-2025-05-14",
                        "interleaved-thinking-2025-05-14",
                    ],
                },
                cache_prompt="default",
                cache_tools="default",
            )

            messages = await get_agent_messagses_from_db(request.projectId)
            team = await get_agent_team(request.projectId)
            team_prompt = f"### Team of Agents: {team}"

            # Set the project context for task operations
            set_project_id(request.projectId)

            # Tool mapping from string names to actual tool functions
            tool_mapping = {
                "retrieve_kb_data": retrieve_kb_data,
                "web_search": web_search,
                "news_search": news_search,
                "view_plan": view_plan,
                "update_plan": update_plan,
                "view_tasks": view_tasks,
                "create_task": create_task,
                "update_task": update_task,
                "delete_tasks": delete_tasks,
            }

            # Use all tools for orchestrator agent
            selected_tools = list(tool_mapping.values())
            system_prompt = get_system_prompt() + team_prompt

            agent = Agent(
                tools=selected_tools,
                system_prompt=system_prompt,
                model=claude_sonnet_4_5,
                messages=messages,
                conversation_manager=SlidingWindowConversationManager(
                    window_size=80,
                    should_truncate_results=True,
                ),
            )

            # Create user message for this execution
            # This will only be called once per executionId since the TypeScript layer
            # prevents re-invocation of the stream factory on page reload

            async with get_db() as db:
                await db.projectmessages.create(
                    data={
                        "projectId": request.projectId,
                        "content": json.dumps({"text": request.userMessage}),
                        "metadata": json.dumps(
                            {
                                "executionId": request.executionId,
                                "agentName": "Orchestrator Agent",
                                "model": "Claude Sonnet 4.5",
                            }
                        ),
                        "role": "user",
                    }
                )

            async for event in agent.stream_async(request.userMessage):

                # Text output
                if (
                    "event" in event
                    and "contentBlockDelta" in event["event"]
                    and "delta" in event["event"]["contentBlockDelta"]
                    and "text" in event["event"]["contentBlockDelta"]["delta"]
                ):
                    if not text_block:
                        await heartbeat_queue.put(
                            stream_event("text-start", project_id=request.projectId)
                        )
                        text_block = True

                    text_chunk = event["event"]["contentBlockDelta"]["delta"]["text"]
                    current_text_content += text_chunk  # Accumulate text
                    await heartbeat_queue.put(
                        stream_event(
                            "text-delta", project_id=request.projectId, delta=text_chunk
                        )
                    )

                # Reasoning text
                if (
                    "event" in event
                    and "contentBlockDelta" in event["event"]
                    and "delta" in event["event"]["contentBlockDelta"]
                    and "reasoningContent"
                    in event["event"]["contentBlockDelta"]["delta"]
                    and "text"
                    in event["event"]["contentBlockDelta"]["delta"]["reasoningContent"]
                ):
                    if not reasoning_block:
                        await heartbeat_queue.put(
                            stream_event(
                                "reasoning-start", project_id=request.projectId
                            )
                        )
                        reasoning_block = True
                        reasoning_start_time = time.time()  # Start timing

                    reasoning_text = event["event"]["contentBlockDelta"]["delta"][
                        "reasoningContent"
                    ]["text"]
                    current_reasoning_content += reasoning_text  # Accumulate reasoning
                    await heartbeat_queue.put(
                        stream_event(
                            "reasoning-delta",
                            project_id=request.projectId,
                            delta=reasoning_text,
                        )
                    )

                # Content block stop - could be reasoning or text
                if "event" in event and "contentBlockStop" in event["event"]:
                    if reasoning_block:
                        await heartbeat_queue.put(
                            stream_event("reasoning-end", project_id=request.projectId)
                        )
                        # Append completed reasoning to db_messages
                        if current_reasoning_content:
                            # Calculate duration
                            duration = None
                            if reasoning_start_time is not None:
                                duration = round(time.time() - reasoning_start_time, 2)

                            db_messages.append(
                                {
                                    "role": "assistant",
                                    "content": {"reasoning": current_reasoning_content},
                                    "metadata": {"duration": duration},
                                }
                            )
                            current_reasoning_content = ""  # Reset
                            reasoning_start_time = None  # Reset
                        reasoning_block = False
                    elif text_block:
                        await heartbeat_queue.put(
                            stream_event("text-end", project_id=request.projectId)
                        )
                        # Append completed text to db_messages
                        if current_text_content:
                            db_messages.append(
                                {
                                    "role": "assistant",
                                    "content": {"text": current_text_content},
                                }
                            )
                            current_text_content = ""  # Reset
                        text_block = False

                # Start using tool
                if (
                    "event" in event
                    and "contentBlockStart" in event["event"]
                    and "start" in event["event"]["contentBlockStart"]
                    and "toolUse" in event["event"]["contentBlockStart"]["start"]
                    and "name"
                    in event["event"]["contentBlockStart"]["start"]["toolUse"]
                ):
                    tool_use = event["event"]["contentBlockStart"]["start"]["toolUse"]
                    tool_name = tool_use["name"]
                    tool_call_id = tool_use["toolUseId"]
                    tool_call_tracking[tool_call_id] = tool_name
                    current_tool_inputs[tool_call_id] = ""  # Initialize accumulator
                    tool_start_times[tool_call_id] = time.time()  # Start timing
                    await heartbeat_queue.put(
                        stream_event(
                            "tool-input-start",
                            project_id=request.projectId,
                            toolName=tool_name,
                            toolCallId=tool_call_id,
                        )
                    )

                # During tool use - streaming input
                if (
                    "event" in event
                    and "contentBlockDelta" in event["event"]
                    and "delta" in event["event"]["contentBlockDelta"]
                    and "toolUse" in event["event"]["contentBlockDelta"]["delta"]
                    and "input"
                    in event["event"]["contentBlockDelta"]["delta"]["toolUse"]
                ):
                    tool_input_delta = event["event"]["contentBlockDelta"]["delta"][
                        "toolUse"
                    ]["input"]
                    # Get the tool call ID from current_tool_use if available
                    if (
                        "current_tool_use" in event
                        and "toolUseId" in event["current_tool_use"]
                    ):
                        tool_call_id = event["current_tool_use"]["toolUseId"]
                        # Accumulate tool input
                        if tool_call_id in current_tool_inputs:
                            current_tool_inputs[tool_call_id] += tool_input_delta
                        await heartbeat_queue.put(
                            stream_event(
                                "tool-input-delta",
                                project_id=request.projectId,
                                toolCallId=tool_call_id,
                                delta=tool_input_delta,
                            )
                        )
                    else:
                        # Fallback: if we can't get toolUseId, use the last tracked one
                        if tool_call_tracking:
                            tool_call_id = list(tool_call_tracking.keys())[-1]
                            # Accumulate tool input
                            if tool_call_id in current_tool_inputs:
                                current_tool_inputs[tool_call_id] += tool_input_delta
                            await heartbeat_queue.put(
                                stream_event(
                                    "tool-input-delta",
                                    project_id=request.projectId,
                                    toolCallId=tool_call_id,
                                    delta=tool_input_delta,
                                )
                            )

                # Tool result available
                if (
                    "message" in event
                    and "content" in event["message"]
                    and isinstance(event["message"]["content"], list)
                ):
                    for content_item in event["message"]["content"]:
                        if "toolResult" in content_item:
                            tool_result = content_item["toolResult"]
                            tool_call_id = tool_result.get("toolUseId")
                            if tool_call_id:
                                # Extract the output text from the content
                                output_text = ""
                                if "content" in tool_result and isinstance(
                                    tool_result["content"], list
                                ):
                                    for result_content in tool_result["content"]:
                                        if "text" in result_content:
                                            output_text += result_content["text"]

                                await heartbeat_queue.put(
                                    stream_event(
                                        "tool-output-available",
                                        project_id=request.projectId,
                                        toolCallId=tool_call_id,
                                        output=output_text,
                                    )
                                )

                                # Append completed tool use to db_messages
                                tool_name = tool_call_tracking.get(
                                    tool_call_id, "unknown"
                                )
                                tool_input = current_tool_inputs.get(tool_call_id, "")

                                # Calculate duration
                                duration = None
                                if tool_call_id in tool_start_times:
                                    duration = round(
                                        time.time() - tool_start_times[tool_call_id], 2
                                    )

                                db_messages.append(
                                    {
                                        "role": "assistant",
                                        "content": {
                                            "tool_use": {
                                                "name": tool_name,
                                                "input": tool_input,
                                                "output": output_text,
                                            }
                                        },
                                        "metadata": {"duration": duration},
                                    }
                                )

                                # Clean up tracking
                                tool_call_tracking.pop(tool_call_id, None)
                                current_tool_inputs.pop(tool_call_id, None)
                                tool_start_times.pop(tool_call_id, None)

            # Stream metrics to client
            metrics = {
                "accumulated_usage": {
                    "inputTokens": agent.event_loop_metrics.accumulated_usage.get(
                        "inputTokens", 0
                    ),
                    "outputTokens": agent.event_loop_metrics.accumulated_usage.get(
                        "outputTokens", 0
                    ),
                    "totalTokens": agent.event_loop_metrics.accumulated_usage.get(
                        "totalTokens", 0
                    ),
                    "cacheReadInputTokens": agent.event_loop_metrics.accumulated_usage.get(
                        "cacheReadInputTokens", 0
                    ),
                    "cacheWriteInputTokens": agent.event_loop_metrics.accumulated_usage.get(
                        "cacheWriteInputTokens", 0
                    ),
                },
                "total_time": agent.event_loop_metrics.get_summary()["total_duration"],
            }

            await heartbeat_queue.put(
                stream_event("metrics", project_id=request.projectId, data=metrics)
            )

            db_messages.append(
                {
                    "role": "platform",
                    "content": metrics,
                }
            )

            print(db_messages)
            await save_messages_to_db(db_messages, request.projectId)

            await save_agent_messages_to_db(
                agent.messages,
                request.projectId,
            )

        except Exception as e:
            logging.error(f"Streaming error: {str(e)}", exc_info=True)
            await heartbeat_queue.put(
                handle_error_and_stream(e, project_id=request.projectId)
            )
        finally:
            stream_finished.set()

    heartbeat_task_handle = asyncio.create_task(heartbeat_task())
    stream_task_handle = asyncio.create_task(stream_task())

    try:
        while not stream_finished.is_set() or not heartbeat_queue.empty():
            try:
                chunk = await asyncio.wait_for(heartbeat_queue.get(), timeout=1.0)
                yield chunk
            except asyncio.TimeoutError:
                continue
    finally:
        heartbeat_task_handle.cancel()
        stream_task_handle.cancel()
        try:
            await heartbeat_task_handle
        except asyncio.CancelledError:
            pass
        try:
            await stream_task_handle
        except asyncio.CancelledError:
            pass
