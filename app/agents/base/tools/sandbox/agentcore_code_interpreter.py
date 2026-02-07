import json

import boto3
from strands import tool
from types_boto3_bedrock_agentcore.client import (
    BedrockAgentCoreDataPlaneFrontingLayerClient,
)

client: BedrockAgentCoreDataPlaneFrontingLayerClient = boto3.client(
    "bedrock-agentcore", region_name="us-east-1"
)

# Global variable to store the session ID, will be set via set_sandbox_session_id()
_session_id = None


def set_sandbox_session_id(sandbox_id: str):
    """Set the sandbox session ID to be used by all code interpreter tools."""
    global _session_id
    _session_id = sandbox_id


def get_session_id():
    """Get the current session ID, raises error if not set."""
    if _session_id is None:
        raise ValueError(
            "Sandbox session ID not set. Call set_sandbox_session_id() first."
        )
    return _session_id


@tool(
    name="read-files",
    context=True,
    inputSchema={
        "json": {
            "type": "object",
            "properties": {
                "paths": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "List of file paths to read",
                }
            },
            "required": ["paths"],
        }
    },
)
def read_files(paths: list[str]):
    """Read and return the contents of a file.
    This tool is essential for verifying data, checking file contents, and analyzing information.
    Always use this tool to read file contents before processing or analyzing data.
    """
    params = {"paths": paths}

    response = client.invoke_code_interpreter(
        **{
            "codeInterpreterIdentifier": "aws.codeinterpreter.v1",
            "sessionId": get_session_id(),
            "name": "readFiles",
            "arguments": params,
        }
    )

    # Extract and process the output from the stream
    output_parts = []
    for event in response["stream"]:
        if "result" in event:
            result = event["result"]

            print(result)
            return json.dumps(result)


@tool(
    name="create-file",
    context=True,
    inputSchema={
        "json": {
            "type": "object",
            "properties": {
                "path": {
                    "type": "string",
                    "description": "The file path where the file should be created",
                },
                "text": {
                    "type": "string",
                    "description": "The content to write to the file",
                },
            },
            "required": ["path", "text"],
        }
    },
)
def create_file(path: str, text: str):
    """Create or write a file with the specified content.
    This tool is essential for creating new files or overwriting existing files with new content.

    No need to place the file in a directory like /tmp or /usr, etc. You can just create it with the specify the root or workspace folder path.
    i.e. nick.md or if you've created a folder and need to add a file to that folder, code/script.py
    """
    params = {"content": [{"path": path, "text": text}]}

    response = client.invoke_code_interpreter(
        **{
            "codeInterpreterIdentifier": "aws.codeinterpreter.v1",
            "sessionId": get_session_id(),
            "name": "writeFiles",
            "arguments": params,
        }
    )

    # Extract and process the output from the stream
    output_parts = []
    for event in response["stream"]:
        if "result" in event:
            result = event["result"]
            if "content" in result:
                for content_item in result["content"]:
                    if content_item["type"] == "text":
                        output_parts.append(content_item["text"])

    return "\n".join(output_parts)


@tool(
    name="str-replace",
    context=True,
    inputSchema={
        "json": {
            "type": "object",
            "properties": {
                "file_path": {
                    "type": "string",
                    "description": "Path to the target file (e.g., 'main.py')",
                },
                "old_str": {
                    "type": "string",
                    "description": "Text to be replaced (must appear exactly once)",
                },
                "new_str": {"type": "string", "description": "Replacement text"},
            },
            "required": ["file_path", "old_str", "new_str"],
        }
    },
)
def str_replace(file_path: str, old_str: str, new_str: str):
    """Replace specific text in a file. The old string must appear exactly once in the file.
    IMPORTANT: Prefer using edit_file for faster, shorter edits to avoid repetition.
    Only use this tool when you need to replace a unique string that appears exactly once in the file.
    """
    try:
        # Read the file first
        read_response = client.invoke_code_interpreter(
            **{
                "codeInterpreterIdentifier": "aws.codeinterpreter.v1",
                "sessionId": get_session_id(),
                "name": "readFiles",
                "arguments": {"paths": [file_path]},
            }
        )

        # Extract content from response
        content = None
        for event in read_response["stream"]:
            if "result" in event:
                result = event["result"]
                print(result)

                # Extract text from MCP resource structure
                if "content" in result and len(result["content"]) > 0:
                    content_item = result["content"][0]
                    if content_item.get("type") == "resource":
                        content = content_item["resource"]["text"]

        if content is None:
            return f"Error: Could not read file '{file_path}'"

        # Expand tabs for comparison
        old_str_expanded = old_str.expandtabs()
        new_str_expanded = new_str.expandtabs()

        # Check occurrences
        occurrences = content.count(old_str_expanded)
        if occurrences == 0:
            return f"Error: String not found in file '{file_path}'"
        if occurrences > 1:
            lines = [
                i + 1
                for i, line in enumerate(content.split("\n"))
                if old_str_expanded in line
            ]
            return f"Error: Multiple occurrences found in lines {lines}. Please ensure string is unique"

        # Perform replacement
        new_content = content.replace(old_str_expanded, new_str_expanded)

        # Write the file back
        write_response = client.invoke_code_interpreter(
            **{
                "codeInterpreterIdentifier": "aws.codeinterpreter.v1",
                "sessionId": get_session_id(),
                "name": "writeFiles",
                "arguments": {"content": [{"path": file_path, "text": new_content}]},
            }
        )

        # Process write response
        output_parts = []
        for event in write_response["stream"]:
            if "result" in event:
                result = event["result"]
                if "content" in result:
                    for content_item in result["content"]:
                        if content_item["type"] == "text":
                            output_parts.append(content_item["text"])

        # Return the whole file content as JSON
        return json.dumps({"updated_file": new_content})

    except Exception as e:
        return f"Error replacing string: {str(e)}"


@tool(
    name="append-to-file",
    context=True,
    inputSchema={
        "json": {
            "type": "object",
            "properties": {
                "file_path": {
                    "type": "string",
                    "description": "Path to the file to append to",
                },
                "text": {
                    "type": "string",
                    "description": "Text to append to the file",
                },
            },
            "required": ["file_path", "text"],
        }
    },
)
def append_to_file(file_path: str, text: str):
    """Append text to an existing file. If the file doesn't exist, it will be created.
    This tool is useful for adding content to the end of a file without overwriting existing content.
    """
    try:
        # Read the file first
        read_response = client.invoke_code_interpreter(
            **{
                "codeInterpreterIdentifier": "aws.codeinterpreter.v1",
                "sessionId": get_session_id(),
                "name": "readFiles",
                "arguments": {"paths": [file_path]},
            }
        )

        # Extract content from response
        existing_content = ""
        for event in read_response["stream"]:
            if "result" in event:
                result = event["result"]

                # Extract text from MCP resource structure
                if "content" in result and len(result["content"]) > 0:
                    content_item = result["content"][0]
                    if content_item.get("type") == "resource":
                        existing_content = content_item["resource"]["text"]
                    # If file doesn't exist or has no content, existing_content remains ""

        # Append the new text
        new_content = existing_content + text

        # Write the file back
        write_response = client.invoke_code_interpreter(
            **{
                "codeInterpreterIdentifier": "aws.codeinterpreter.v1",
                "sessionId": get_session_id(),
                "name": "writeFiles",
                "arguments": {"content": [{"path": file_path, "text": new_content}]},
            }
        )

        # Process write response
        output_parts = []
        for event in write_response["stream"]:
            if "result" in event:
                result = event["result"]
                if "content" in result:
                    for content_item in result["content"]:
                        if content_item["type"] == "text":
                            output_parts.append(content_item["text"])

        success_msg = f"Successfully appended to '{file_path}'"
        if output_parts:
            success_msg += "\n\n" + "\n".join(output_parts)

        return success_msg

    except Exception as e:
        return f"Error appending to file: {str(e)}"


@tool(
    name="execute-command",
    context=True,
    inputSchema={
        "json": {
            "type": "object",
            "properties": {
                "command": {
                    "type": "string",
                    "description": "The shell command to execute",
                }
            },
            "required": ["command"],
        }
    },
)
def execute_command(command: str):
    """Execute a shell command in the sandbox environment.
    This tool is essential for running system commands, scripts, and performing operations in the sandbox.
    """
    params = {"command": command}

    response = client.invoke_code_interpreter(
        **{
            "codeInterpreterIdentifier": "aws.codeinterpreter.v1",
            "sessionId": get_session_id(),
            "name": "executeCommand",
            "arguments": params,
        }
    )

    # Extract and process the output from the stream
    output_parts = []
    for event in response["stream"]:
        if "result" in event:
            result = event["result"]
            if "content" in result:
                for content_item in result["content"]:
                    if content_item["type"] == "text":
                        output_parts.append(content_item["text"])

    return "\n".join(output_parts)
