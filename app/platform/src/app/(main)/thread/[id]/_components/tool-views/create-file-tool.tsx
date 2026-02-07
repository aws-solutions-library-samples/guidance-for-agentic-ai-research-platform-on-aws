import { Response } from "@/components/ai-elements/response";
import type { ToolBlock } from "@/hooks/use-chat";
import { FileText, Loader2 } from "lucide-react";
import { parse } from "partial-json";
import React, { useMemo } from "react";
import { StickToBottom } from "use-stick-to-bottom";
import { ToolContainer } from "./tool-container";

interface CreateFileToolProps {
  data: ToolBlock;
}

const CreateFileTool = React.memo<CreateFileToolProps>(({ data }) => {
  // Parse the input parameters using partial-json for streaming support
  const inputParams = useMemo((): {
    path: string;
    text: string;
  } | null => {
    if (!data.input) return null;

    try {
      const input = parse(data.input) as any;
      if (!input || typeof input !== "object") return null;

      return {
        path: input.path || "",
        text: input.text || "",
      };
    } catch (e) {
      // Silently fail - partial-json will handle incomplete JSON gracefully
      return null;
    }
  }, [data.input]);

  return (
    <ToolContainer data={data}>
      {data.status === "loading" && !inputParams ? (
        <div className="flex flex-col items-center justify-center py-8 gap-4">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Creating file...</p>
        </div>
      ) : inputParams ? (
        <div className="flex flex-col h-full">
          {/* File path header */}
          {inputParams.path && (
            <div className="px-4 py-3 border-b bg-muted/20">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <code className="text-sm font-mono break-all">
                  {inputParams.path}
                </code>
              </div>
            </div>
          )}

          {/* Markdown content */}
          {inputParams.text && (
            <StickToBottom
              className="flex-1 overflow-y-auto custom-scrollbar"
              initial="smooth"
              resize="smooth"
            >
              <StickToBottom.Content className="p-4">
                <Response>{inputParams.text}</Response>
              </StickToBottom.Content>
            </StickToBottom>
          )}

          {/* Show loading state if we have path but text is still streaming */}
          {inputParams.path && !inputParams.text && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-center py-8">
          <p className="text-sm text-muted-foreground">
            No file data available.
          </p>
        </div>
      )}
    </ToolContainer>
  );
});
CreateFileTool.displayName = "CreateFileTool";

export default CreateFileTool;
