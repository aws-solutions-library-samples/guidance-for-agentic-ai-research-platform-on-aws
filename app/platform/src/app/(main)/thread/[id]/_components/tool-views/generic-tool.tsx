import type { ToolBlock } from "@/hooks/use-chat";
import { Loader2 } from "lucide-react";
import React, { useMemo } from "react";
import { ToolContainer } from "./tool-container";

interface GenericToolProps {
  data: ToolBlock;
}

// Format input/output to handle both strings and objects
const formatContent = (content: any): string => {
  if (typeof content === "string") {
    return content;
  }
  if (typeof content === "object" && content !== null) {
    return JSON.stringify(content, null, 2);
  }
  return String(content);
};

// Memoized content display component
const ContentDisplay = React.memo(({ content }: { content: string }) => {
  return (
    <pre className="text-xs whitespace-pre-wrap font-mono break-words">
      {content}
    </pre>
  );
});
ContentDisplay.displayName = "ContentDisplay";

export const GenericTool = React.memo(({ data }: GenericToolProps) => {
  // Memoize formatted content to avoid re-computation
  const formattedInput = useMemo(
    () => (data.input ? formatContent(data.input) : null),
    [data.input]
  );

  const formattedOutput = useMemo(
    () => (data.output ? formatContent(data.output) : null),
    [data.output]
  );

  return (
    <ToolContainer data={data}>
      <div className="space-y-4 px-4 py-3">
        {/* Tool Input Section */}
        {formattedInput && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-muted-foreground">
              Tool Input
            </h3>
            <div
              className="rounded-lg border bg-muted/30 p-3"
              style={{ contain: "layout style paint" }}
            >
              <ContentDisplay content={formattedInput} />
            </div>
          </div>
        )}

        {/* Tool Output Section */}
        {formattedOutput && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-muted-foreground">
              Tool Output
            </h3>
            <div
              className="rounded-lg border bg-muted/30 p-3"
              style={{ contain: "layout style paint" }}
            >
              <ContentDisplay content={formattedOutput} />
            </div>
          </div>
        )}

        {/* Loading state when no input/output yet */}
        {!formattedInput && !formattedOutput && (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        )}
      </div>
    </ToolContainer>
  );
});
GenericTool.displayName = "GenericTool";
