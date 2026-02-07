import { $orpc } from "@/lib/orpc";
import type { StreamEvent } from "@/types/stream-events";
import { useState } from "react";

const useChatOrchestratorStream = () => {
  const [isStreaming, setIsStreaming] = useState(false);

  const submitMessage = async function* (
    message: string,
    projectId: string,
    options?: {
      executionId?: string; // For resuming an existing stream
      resumeAt?: number; // Position to resume from
      agentId?: string; // Agent to use for this message
    }
  ): AsyncGenerator<StreamEvent, void, unknown> {
    setIsStreaming(true);

    try {
      // oRPC automatically returns an async iterable when the handler uses yield
      // Only send prompt for new streams, not for resumes
      const stream = await $orpc.execute.executeOrchestrator({
        prompt: options?.executionId ? undefined : message, // Don't send prompt when resuming
        projectId: projectId,
        executionId: options?.executionId,
        resumeAt: options?.resumeAt,
        agentId: options?.agentId,
      });

      // Iterate over the stream chunks
      for await (const chunk of stream) {
        try {
          yield chunk as StreamEvent;
        } catch (error) {
          console.warn("Failed to process chunk:", chunk, error);
        }
      }
    } catch (error) {
      console.error("Stream error:", error);
      throw error;
    } finally {
      setIsStreaming(false);
    }
  };

  return {
    submitMessage,
    isStreaming,
  };
};

export default useChatOrchestratorStream;
