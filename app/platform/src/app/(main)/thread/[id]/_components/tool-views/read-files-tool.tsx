import { Response } from "@/components/ai-elements/response";
import type { ToolBlock } from "@/hooks/use-chat";
import { FileText, Loader2 } from "lucide-react";
import { parse } from "partial-json";
import React, { useMemo } from "react";
import { ToolContainer } from "./tool-container";

interface ResourceContent {
  type: "resource";
  resource: {
    uri: string;
    mimeType?: string;
    text: string;
  };
}

interface ReadFilesToolProps {
  data: ToolBlock;
}

const ReadFilesTool = React.memo<ReadFilesToolProps>(({ data }) => {
  // Parse the input parameters using partial-json for streaming support
  const inputParams = useMemo((): {
    paths: string[];
  } | null => {
    if (!data.input) return null;

    try {
      const input = parse(data.input) as any;
      if (!input || typeof input !== "object") return null;

      return {
        paths: Array.isArray(input.paths) ? input.paths : [],
      };
    } catch (e) {
      // Silently fail - partial-json will handle incomplete JSON gracefully
      return null;
    }
  }, [data.input]);

  // Parse the output to get the file contents
  const outputContent = useMemo((): ResourceContent[] => {
    if (!data.output) return [];

    try {
      // Try parsing with partial-json first to handle streaming/incomplete JSON
      const output = parse(data.output) as any;
      if (!output || typeof output !== "object") return [];

      // Handle both array format and object with content property
      if (Array.isArray(output)) {
        return output;
      }
      if (output.content && Array.isArray(output.content)) {
        return output.content;
      }
      return [];
    } catch (e) {
      console.error("Failed to parse read-files output:", e);
      return [];
    }
  }, [data.output]);

  // Extract filename from URI
  const getFilename = (uri: string) => {
    try {
      // Remove file:// protocol if present
      const cleanUri = uri.replace(/^file:\/\//, "");
      // Get the last part of the path
      return cleanUri.split("/").pop() || cleanUri;
    } catch {
      return uri;
    }
  };

  return (
    <ToolContainer data={data}>
      {data.status === "loading" && outputContent.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 gap-4">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          {inputParams && inputParams.paths.length > 0 && (
            <div className="text-center space-y-1">
              <p className="text-sm font-medium">Reading files...</p>
              <p className="text-xs text-muted-foreground">
                {inputParams.paths.length} file
                {inputParams.paths.length !== 1 ? "s" : ""}
              </p>
            </div>
          )}
        </div>
      ) : outputContent.length > 0 ? (
        <div className="space-y-4 p-3">
          {/* Show input paths at the top if available */}
          {inputParams && inputParams.paths.length > 0 && (
            <div className="pb-3 border-b">
              <p className="text-sm font-medium mb-2">Files to read:</p>
              <div className="flex flex-wrap gap-2">
                {inputParams.paths.map((path, index) => (
                  <code
                    key={index}
                    className="text-xs bg-muted/50 px-2 py-1 rounded"
                  >
                    {path}
                  </code>
                ))}
              </div>
            </div>
          )}

          {/* Display each file */}
          <div className="space-y-3">
            {outputContent.map((item, index) => {
              if (item.type !== "resource" || !item.resource) return null;

              const { uri, text, mimeType } = item.resource;
              const filename = getFilename(uri);

              return (
                <div key={index} className="border rounded-lg overflow-hidden">
                  {/* File header */}
                  <div className="px-4 py-3 bg-muted/20 border-b">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <code className="text-sm font-mono break-all">
                          {filename}
                        </code>
                        {mimeType && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {mimeType}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* File content */}
                  <div className="p-4 overflow-x-auto">
                    <Response>{text}</Response>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center py-8">
          <p className="text-sm text-muted-foreground">No files to display.</p>
        </div>
      )}
    </ToolContainer>
  );
});
ReadFilesTool.displayName = "ReadFilesTool";

export default ReadFilesTool;
