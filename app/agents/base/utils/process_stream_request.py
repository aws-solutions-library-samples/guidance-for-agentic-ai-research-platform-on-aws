import asyncio
import json
import logging
import time

from strands.agent import Agent
from strands.agent.conversation_manager import SlidingWindowConversationManager
from strands.models import BedrockModel

import tools.tasks
from tools.retrieve import retrieve_kb_data
from tools.sandbox.agentcore_code_interpreter import (
    append_to_file,
    create_file,
    execute_command,
    read_files,
    set_sandbox_session_id,
    str_replace,
)
from tools.tasks import finish_task, task_prompt_addon
from tools.web_search import news_search, web_search
from utils.db import get_db
from utils.helpers import (
    get_agent,
    get_agent_messagses_from_db,
    get_sandbox_session_id,
    handle_error_and_stream,
    save_agent_messages_to_db,
    save_messages_to_db,
    stream_event,
)
from utils.models import StreamingRequest
from utils.prompt import get_system_prompt
from utils.prompts.dempster_shafer import SHAFER_SYSTEM_PROMPT


async def process_stream_request(request: StreamingRequest):
    heartbeat_queue = asyncio.Queue()
    stream_finished = asyncio.Event()

    async def heartbeat_task():
        try:
            while not stream_finished.is_set():
                await asyncio.sleep(5)
                if not stream_finished.is_set():
                    await heartbeat_queue.put(
                        stream_event("heartbeat", thread_id=request.threadId)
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

            messages = await get_agent_messagses_from_db(request.threadId)
            sandbox_id = await get_sandbox_session_id(request.threadId)

            # Set the sandbox session ID for the code interpreter tools
            set_sandbox_session_id(sandbox_id)

            # Set the task_id if provided (for finish_task tool)
            if request.taskId:
                tools.tasks.task_id = request.taskId

            # Tool mapping from string names to actual tool functions
            tool_mapping = {
                "read_files": read_files,
                "create_file": create_file,
                "execute_command": execute_command,
                "retrieve_kb_data": retrieve_kb_data,
                "web_search": web_search,
                "news_search": news_search,
                "str_replace": str_replace,
                "append_to_file": append_to_file,
            }

            # Add finish_task tool if taskId is provided
            if request.taskId:
                tool_mapping["finish_task"] = finish_task

            # Initialize agent_config
            agent_config = None

            # Determine tools and system prompt based on agentId
            if request.agentId == "general-agent":
                # Use all tools for general agent
                selected_tools = list(tool_mapping.values())
                system_prompt = get_system_prompt()
            elif request.agentId == "dempster-shafer-agent":
                # Use all tools for dempster-shafer agent with custom prompt
                selected_tools = list(tool_mapping.values())
                system_prompt = SHAFER_SYSTEM_PROMPT
            else:
                # Fetch agent config and use specified tools
                agent_config = await get_agent(request.agentId)

                # Extract tools from config
                if (
                    agent_config
                    and hasattr(agent_config, "config")
                    and isinstance(agent_config.config, dict)
                ):
                    config_tools = agent_config.config.get("tools", [])
                    # Map tool names to actual tool functions
                    selected_tools = [
                        tool_mapping[tool_name]
                        for tool_name in config_tools
                        if tool_name in tool_mapping
                    ]

                    # Use custom system prompt if available, otherwise use default
                    system_prompt = agent_config.config.get(
                        "systemPrompt", get_system_prompt()
                    )
                else:
                    # Fallback to all tools if config is not available
                    selected_tools = list(tool_mapping.values())
                    system_prompt = get_system_prompt()

            # Append task prompt addon if taskId is provided
            if request.taskId:
                system_prompt += "\n\n" + task_prompt_addon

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

            # Determine agent name
            if request.agentId == "general-agent":
                agent_name = "General Agent"
            elif request.agentId == "dempster-shafer-agent":
                agent_name = "Dempster Shafer Agent"
            else:
                agent_name = agent_config.name if agent_config else "Unknown Agent"

            async with get_db() as db:
                await db.message.create(
                    data={
                        "threadId": request.threadId,
                        "content": json.dumps({"text": request.userMessage}),
                        "metadata": json.dumps(
                            {
                                "executionId": request.executionId,
                                "agentName": agent_name,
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
                            stream_event("text-start", thread_id=request.threadId)
                        )
                        text_block = True

                    text_chunk = event["event"]["contentBlockDelta"]["delta"]["text"]
                    current_text_content += text_chunk  # Accumulate text
                    await heartbeat_queue.put(
                        stream_event(
                            "text-delta", thread_id=request.threadId, delta=text_chunk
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
                            stream_event("reasoning-start", thread_id=request.threadId)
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
                            thread_id=request.threadId,
                            delta=reasoning_text,
                        )
                    )

                # Content block stop - could be reasoning or text
                if "event" in event and "contentBlockStop" in event["event"]:
                    if reasoning_block:
                        await heartbeat_queue.put(
                            stream_event("reasoning-end", thread_id=request.threadId)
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
                            stream_event("text-end", thread_id=request.threadId)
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
                            thread_id=request.threadId,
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
                                thread_id=request.threadId,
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
                                    thread_id=request.threadId,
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
                                        thread_id=request.threadId,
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
                stream_event("metrics", thread_id=request.threadId, data=metrics)
            )

            db_messages.append(
                {
                    "role": "platform",
                    "content": metrics,
                }
            )

            print(db_messages)
            await save_messages_to_db(db_messages, request.threadId)

            await save_agent_messages_to_db(
                agent.messages,
                request.threadId,
            )

        except Exception as e:
            logging.error(f"Streaming error: {str(e)}", exc_info=True)
            await heartbeat_queue.put(
                handle_error_and_stream(e, thread_id=request.threadId)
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
