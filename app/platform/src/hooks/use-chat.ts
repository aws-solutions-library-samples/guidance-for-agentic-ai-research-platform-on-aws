import type { StreamEvent } from "@/types/stream-events";
import { create } from "zustand";

// Content block types
export type TextBlock = {
  type: "text";
  text: string;
};

export type ReasoningBlock = {
  type: "reasoning";
  text: string;
  startTime?: number;
  endTime?: number;
  duration?: number;
};

export type ToolBlock = {
  type: "tool";
  toolName: string;
  toolCallId: string;
  input?: any;
  output?: any;
  status: "loading" | "completed";
};

export type PlatformBlock = {
  type: "platform";
  metrics: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    cacheReadInputTokens: number;
    cacheWriteInputTokens: number;
    totalTime: number;
  };
};

export type ContentBlock =
  | TextBlock
  | ReasoningBlock
  | ToolBlock
  | PlatformBlock;

// Message structure
export type Message = {
  id: string;
  role: "user" | "assistant" | "platform";
  content: ContentBlock[];
  metadata?: {
    executionId?: string;
    agentName?: string;
    model?: string;
    [key: string]: any;
  };
};

// Store type
type ChatStore = {
  messages: Message[];
  currentThreadId: string | null;
  addMessage: (message: Message, threadId: string) => void;
  updateLastAssistantMessage: (
    content: ContentBlock[],
    threadId: string
  ) => void;
  updateLastMessage: (updates: Partial<Message>, threadId: string) => void;
  getMessages: () => Message[];
  getLastMessage: () => Message | null;
  setMessages: (messages: Message[], threadId: string) => void;
};

// Create Zustand store
export const useChatStore = create<ChatStore>((set, get) => ({
  messages: [],
  currentThreadId: null,

  addMessage: (message, threadId) => {
    // Only add message if it's for the current thread
    const currentThreadId = get().currentThreadId;
    if (currentThreadId !== threadId) {
      console.warn(
        `Ignoring addMessage for thread ${threadId}, current thread is ${currentThreadId}`
      );
      return;
    }

    set((state) => ({
      messages: [...state.messages, message],
    }));
  },

  updateLastAssistantMessage: (content, threadId) => {
    // Only update if it's for the current thread
    const currentThreadId = get().currentThreadId;
    if (currentThreadId !== threadId) {
      console.warn(
        `Ignoring updateLastAssistantMessage for thread ${threadId}, current thread is ${currentThreadId}`
      );
      return;
    }

    set((state) => {
      const messages = [...state.messages];
      const lastMessage = messages[messages.length - 1];

      if (lastMessage && lastMessage.role === "assistant") {
        messages[messages.length - 1] = {
          ...lastMessage,
          content,
        };
      }

      return { messages };
    });
  },

  updateLastMessage: (updates, threadId) => {
    // Only update if it's for the current thread
    const currentThreadId = get().currentThreadId;
    if (currentThreadId !== threadId) {
      console.warn(
        `Ignoring updateLastMessage for thread ${threadId}, current thread is ${currentThreadId}`
      );
      return;
    }

    set((state) => {
      const messages = [...state.messages];
      const lastMessage = messages[messages.length - 1];

      if (lastMessage) {
        messages[messages.length - 1] = {
          ...lastMessage,
          ...updates,
        };
      }

      return { messages };
    });
  },

  getMessages: () => get().messages,

  getLastMessage: () => {
    const messages = get().messages;
    return messages.length > 0 ? messages[messages.length - 1] : null;
  },

  setMessages: (messages, threadId) =>
    set({ messages, currentThreadId: threadId }),
}));

// Hook for using chat with stream processing
export const useChat = () => {
  const store = useChatStore();

  // Process stream events and accumulate into message content
  const processStreamEvent = (
    currentContent: ContentBlock[],
    event: StreamEvent,
    expectedThreadId: string
  ): ContentBlock[] => {
    // Filter out events from other threads/projects
    // Support both threadId and projectId for backward compatibility
    const eventId = event.threadId || event.projectId;
    if (eventId && eventId !== expectedThreadId) {
      console.warn(
        `Ignoring stream event from ${eventId}, expected ${expectedThreadId}`
      );
      return currentContent;
    }

    const content = [...currentContent];

    switch (event.type) {
      case "text-start":
        // Start a new text block
        content.push({ type: "text", text: "" });
        break;

      case "text-delta": {
        // Get the last block
        const lastBlock = content[content.length - 1];

        // Create new text block if last block is not text OR doesn't exist
        if (!lastBlock || lastBlock.type !== "text") {
          content.push({ type: "text", text: event.delta });
        } else {
          // Append to existing text block
          (lastBlock as TextBlock).text += event.delta;
        }
        break;
      }

      case "reasoning-start":
        // Start a new reasoning block with start time
        content.push({
          type: "reasoning",
          text: "",
          startTime: Date.now(),
        });
        break;

      case "reasoning-delta": {
        // Find the last reasoning block and append delta
        const lastBlock = content[content.length - 1];
        if (lastBlock && lastBlock.type === "reasoning") {
          (lastBlock as ReasoningBlock).text += event.delta;
        }
        break;
      }

      case "reasoning-end": {
        // Finalize the last reasoning block with end time and duration
        const lastBlock = content[content.length - 1];
        if (lastBlock && lastBlock.type === "reasoning") {
          const reasoningBlock = lastBlock as ReasoningBlock;
          reasoningBlock.endTime = Date.now();
          if (reasoningBlock.startTime) {
            // Calculate duration in seconds
            reasoningBlock.duration = Math.ceil(
              (reasoningBlock.endTime - reasoningBlock.startTime) / 1000
            );
          }
        }
        break;
      }

      case "tool-input-start":
        // Create new tool block with loading status
        content.push({
          type: "tool",
          toolName: event.toolName,
          toolCallId: event.toolCallId,
          status: "loading",
        });
        break;

      case "tool-input-delta":
        // Find tool block by ID and update input
        const toolInputIndex = content.findIndex(
          (block) =>
            block.type === "tool" && block.toolCallId === event.toolCallId
        );
        if (toolInputIndex >= 0) {
          const toolBlock = content[toolInputIndex] as ToolBlock;
          const currentInput = toolBlock.input || "";
          content[toolInputIndex] = {
            ...toolBlock,
            input: currentInput + event.delta,
          };
        }
        break;

      case "tool-output-available":
        // Find tool block by ID and update output + status
        const toolOutputIndex = content.findIndex(
          (block) =>
            block.type === "tool" && block.toolCallId === event.toolCallId
        );
        if (toolOutputIndex >= 0) {
          const toolBlock = content[toolOutputIndex] as ToolBlock;
          content[toolOutputIndex] = {
            ...toolBlock,
            output: event.output,
            status: "completed",
          };
        }
        break;

      case "metrics": {
        const usage = event.data.accumulated_usage;
        const lastBlock = content[content.length - 1];
        if (lastBlock && lastBlock.type === "platform") {
          lastBlock.metrics = {
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
            totalTokens: usage.totalTokens,
            cacheReadInputTokens: usage.cacheReadInputTokens,
            cacheWriteInputTokens: usage.cacheWriteInputTokens,
            totalTime: event.data.total_time,
          };
        } else {
          content.push({
            type: "platform",
            metrics: {
              inputTokens: usage.inputTokens,
              outputTokens: usage.outputTokens,
              totalTokens: usage.totalTokens,
              cacheReadInputTokens: usage.cacheReadInputTokens,
              cacheWriteInputTokens: usage.cacheWriteInputTokens,
              totalTime: event.data.total_time,
            },
          });
        }
        break;
      }
    }

    return content;
  };

  return {
    messages: store.messages,
    addMessage: store.addMessage,
    updateLastAssistantMessage: store.updateLastAssistantMessage,
    updateLastMessage: store.updateLastMessage,
    getMessages: store.getMessages,
    getLastMessage: store.getLastMessage,
    setMessages: store.setMessages,
    processStreamEvent,
  };
};
