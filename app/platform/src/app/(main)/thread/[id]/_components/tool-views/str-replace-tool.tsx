import { Response } from "@/components/ai-elements/response";
import type { ToolBlock } from "@/hooks/use-chat";
import { FileText, Loader2 } from "lucide-react";
import { parse } from "partial-json";
import React, { useEffect, useMemo, useState } from "react";
import { StickToBottom } from "use-stick-to-bottom";
import { ToolContainer } from "./tool-container";

interface StrReplaceToolProps {
  data: ToolBlock;
}

const StrReplaceTool = React.memo<StrReplaceToolProps>(({ data }) => {
  const [activeTab, setActiveTab] = useState<"diff" | "file">("diff");

  // Parse the input parameters using partial-json for streaming support
  const inputParams = useMemo((): {
    file_path: string;
    old_str: string;
    new_str: string;
  } | null => {
    if (!data.input) return null;

    try {
      const input = parse(data.input) as any;
      if (!input || typeof input !== "object") return null;

      return {
        file_path: input.file_path || "",
        old_str: input.old_str || "",
        new_str: input.new_str || "",
      };
    } catch (e) {
      // Silently fail - partial-json will handle incomplete JSON gracefully
      return null;
    }
  }, [data.input]);

  // Parse the output to get the updated file content
  const outputContent = useMemo((): string | null => {
    if (!data.output) return null;

    // Check if the output is an error string (not JSON)
    if (typeof data.output === "string" && data.output.startsWith("Error:")) {
      return null;
    }

    try {
      const output = parse(data.output) as any;
      if (!output || typeof output !== "object") return null;

      return output.updated_file || null;
    } catch (e) {
      console.error("Failed to parse str-replace output:", e);
      return null;
    }
  }, [data.output]);

  // Auto-switch to File tab when output starts streaming or when complete
  useEffect(() => {
    if (outputContent) {
      setActiveTab("file");
    }
  }, [outputContent]);

  return (
    <ToolContainer data={data}>
      {data.status === "loading" && !inputParams ? (
        <div className="flex flex-col items-center justify-center py-8 gap-4">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Replacing text in file...
          </p>
        </div>
      ) : inputParams ? (
        <div className="flex flex-col h-full">
          {/* File path header */}
          {inputParams.file_path && (
            <div className="px-4 py-3 border-b bg-muted/20">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <code className="text-sm font-mono break-all">
                  {inputParams.file_path}
                </code>
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="border-b">
            <div className="flex">
              <button
                type="button"
                onClick={() => setActiveTab("diff")}
                className={`px-4 py-2 text-sm font-medium transition-colors relative ${
                  activeTab === "diff"
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Diff
                {activeTab === "diff" && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("file")}
                className={`px-4 py-2 text-sm font-medium transition-colors relative ${
                  activeTab === "file"
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                File
                {activeTab === "file" && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
                )}
              </button>
            </div>
          </div>

          {/* Tab Content */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {activeTab === "diff" ? (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Old Text Section */}
                {inputParams.old_str && (
                  <div className="border-b flex-1 flex flex-col overflow-hidden">
                    <div className="px-4 py-2 bg-red-50 dark:bg-red-950/20 border-b">
                      <p className="text-sm font-semibold text-red-700 dark:text-red-400">
                        Old Text
                      </p>
                    </div>
                    <StickToBottom
                      className="flex-1 overflow-y-auto custom-scrollbar"
                      initial="smooth"
                      resize="smooth"
                    >
                      <StickToBottom.Content className="p-4">
                        <Response>{inputParams.old_str}</Response>
                      </StickToBottom.Content>
                    </StickToBottom>
                  </div>
                )}

                {/* New Text Section */}
                {inputParams.new_str && (
                  <div className="border-b flex-1 flex flex-col overflow-hidden">
                    <div className="px-4 py-2 bg-green-50 dark:bg-green-950/20 border-b">
                      <p className="text-sm font-semibold text-green-700 dark:text-green-400">
                        New Text
                      </p>
                    </div>
                    <StickToBottom
                      className="flex-1 overflow-y-auto custom-scrollbar"
                      initial="smooth"
                      resize="smooth"
                    >
                      <StickToBottom.Content className="p-4">
                        <Response>{inputParams.new_str}</Response>
                      </StickToBottom.Content>
                    </StickToBottom>
                  </div>
                )}

                {/* Show loading state in diff tab if still processing */}
                {inputParams.old_str &&
                  inputParams.new_str &&
                  !outputContent &&
                  data.status === "loading" && (
                    <div className="flex items-center justify-center py-8">
                      <div className="flex flex-col items-center gap-3">
                        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                          Processing replacement...
                        </p>
                      </div>
                    </div>
                  )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* File Tab Content - Updated File */}
                {outputContent ? (
                  <StickToBottom
                    className="flex-1 overflow-y-auto custom-scrollbar"
                    initial="smooth"
                    resize="smooth"
                  >
                    <StickToBottom.Content className="p-4">
                      <Response>{outputContent}</Response>
                    </StickToBottom.Content>
                  </StickToBottom>
                ) : (
                  <div className="flex items-center justify-center py-8">
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        Waiting for updated file...
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center py-8">
          <p className="text-sm text-muted-foreground">
            No replacement data available.
          </p>
        </div>
      )}
    </ToolContainer>
  );
});
StrReplaceTool.displayName = "StrReplaceTool";

export default StrReplaceTool;
