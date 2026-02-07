"use client";

import { AgentSelector } from "@/components/agent-selector";
import {
  PromptInput,
  PromptInputActionMenu,
  PromptInputBody,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { ModelSelector } from "@/components/model-selector";
import { memo, useState } from "react";

interface PromptInputWrapperProps {
  isStreaming: boolean;
  onSendMessage: (message: string, agentId?: string) => void;
}

export const PromptInputWrapper = memo(function PromptInputWrapper({
  isStreaming,
  onSendMessage,
}: PromptInputWrapperProps) {
  const [input, setInput] = useState("");
  const [selectedAgentId, setSelectedAgentId] =
    useState<string>("general-agent");

  const handleSubmit = () => {
    if (input.trim() && !isStreaming) {
      onSendMessage(input, selectedAgentId);
      setInput("");
    }
  };

  return (
    <PromptInput
      onSubmit={(message) => {
        if (message.text?.trim() && !isStreaming) {
          handleSubmit();
        }
      }}
      className="relative shadow-none"
    >
      <PromptInputBody>
        {/* <PromptInputAttachments>
          {(attachment) => <PromptInputAttachment data={attachment} />}
        </PromptInputAttachments> */}
        <PromptInputTextarea
          onChange={(e) => setInput(e.target.value)}
          value={input}
          placeholder="What would you like to research?"
          disabled={isStreaming}
        />
      </PromptInputBody>
      <PromptInputToolbar>
        <PromptInputTools>
          <PromptInputActionMenu>
            {/* <PromptInputActionMenuTrigger />
            <PromptInputActionMenuContent>
              <PromptInputActionAddAttachments />
            </PromptInputActionMenuContent> */}
          </PromptInputActionMenu>
        </PromptInputTools>
        <div className="flex items-center gap-2">
          <AgentSelector
            viewTeams={false}
            defaultValue={selectedAgentId}
            onValueChange={setSelectedAgentId}
          />
          <ModelSelector />
          <PromptInputSubmit
            disabled={isStreaming}
            status={isStreaming ? "streaming" : "ready"}
          />
        </div>
      </PromptInputToolbar>
    </PromptInput>
  );
});
