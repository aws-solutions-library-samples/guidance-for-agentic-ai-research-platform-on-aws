/**
 * Stream Event Type Definitions
 *
 * These types correspond to the stream events emitted by the Python backend
 * in app/agents/base/utils/process_stream_request.py
 */

// Base event interface
interface BaseStreamEvent {
  type: string;
  threadId?: string; // Optional for backward compatibility
  projectId?: string; // New field for project-based streams
}

// Heartbeat - keepalive signals sent every 5 seconds
export interface HeartbeatEvent extends BaseStreamEvent {
  type: "heartbeat";
}

// Text block events - for regular text responses
export interface TextStartEvent extends BaseStreamEvent {
  type: "text-start";
}

export interface TextDeltaEvent extends BaseStreamEvent {
  type: "text-delta";
  delta: string;
}

export interface TextEndEvent extends BaseStreamEvent {
  type: "text-end";
}

// Reasoning block events - for Claude's internal reasoning
export interface ReasoningStartEvent extends BaseStreamEvent {
  type: "reasoning-start";
}

export interface ReasoningDeltaEvent extends BaseStreamEvent {
  type: "reasoning-delta";
  delta: string;
}

export interface ReasoningEndEvent extends BaseStreamEvent {
  type: "reasoning-end";
}

// Tool use events - for tool calls and results
export interface ToolInputStartEvent extends BaseStreamEvent {
  type: "tool-input-start";
  toolName: string;
  toolCallId: string;
}

export interface ToolInputDeltaEvent extends BaseStreamEvent {
  type: "tool-input-delta";
  toolCallId: string;
  delta: string;
}

export interface ToolOutputAvailableEvent extends BaseStreamEvent {
  type: "tool-output-available";
  toolCallId: string;
  output: string;
}

export interface MetricsEvent extends BaseStreamEvent {
  type: "metrics";
  data: {
    accumulated_usage: {
      inputTokens: number;
      outputTokens: number;
      totalTokens: number;
      cacheReadInputTokens: number;
      cacheWriteInputTokens: number;
    };
    total_time: number;
  };
}

// Error events
export interface ErrorEvent extends BaseStreamEvent {
  type: "error";
  message: string;
}

// Union type for all stream events - enables discriminated union pattern
export type StreamEvent =
  | HeartbeatEvent
  | TextStartEvent
  | TextDeltaEvent
  | TextEndEvent
  | ReasoningStartEvent
  | ReasoningDeltaEvent
  | ReasoningEndEvent
  | ToolInputStartEvent
  | ToolInputDeltaEvent
  | ToolOutputAvailableEvent
  | MetricsEvent
  | ErrorEvent;

// Type guard helpers for runtime type checking
export function isTextDeltaEvent(event: StreamEvent): event is TextDeltaEvent {
  return event.type === "text-delta";
}

export function isReasoningDeltaEvent(
  event: StreamEvent
): event is ReasoningDeltaEvent {
  return event.type === "reasoning-delta";
}

export function isToolInputStartEvent(
  event: StreamEvent
): event is ToolInputStartEvent {
  return event.type === "tool-input-start";
}

export function isToolInputDeltaEvent(
  event: StreamEvent
): event is ToolInputDeltaEvent {
  return event.type === "tool-input-delta";
}

export function isToolOutputAvailableEvent(
  event: StreamEvent
): event is ToolOutputAvailableEvent {
  return event.type === "tool-output-available";
}

export function isMetricsEvent(event: StreamEvent): event is MetricsEvent {
  return event.type === "metrics";
}

export function isErrorEvent(event: StreamEvent): event is ErrorEvent {
  return event.type === "error";
}

export function isHeartbeatEvent(event: StreamEvent): event is HeartbeatEvent {
  return event.type === "heartbeat";
}
