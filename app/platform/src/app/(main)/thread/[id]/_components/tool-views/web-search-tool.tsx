import type { ToolBlock } from "@/hooks/use-chat";
import { ExternalLink, Loader2 } from "lucide-react";
import { parse } from "partial-json";
import React, { useMemo } from "react";
import { ToolContainer } from "./tool-container";

interface WebSearchResult {
  title: string;
  href: string;
  body: string;
}

interface WebSearchToolProps {
  data: ToolBlock;
}

const WebSearchTool = React.memo<WebSearchToolProps>(({ data }) => {
  // Parse the web search results from the output
  const searchResults = useMemo((): WebSearchResult[] => {
    if (!data.output) return [];

    try {
      return JSON.parse(data.output);
    } catch (e) {
      console.error("Failed to parse web search results:", e);
      return [];
    }
  }, [data.output]);

  // Parse the input parameters using partial-json for streaming support
  const inputParams = useMemo((): {
    query: string;
    region?: string;
    safesearch?: string;
  } | null => {
    if (!data.input) return null;

    try {
      const input = parse(data.input) as any;
      if (!input || typeof input !== "object") return null;

      return {
        query: input.query || "",
        region: input.region,
        safesearch: input.safesearch,
      };
    } catch (e) {
      // Silently fail - partial-json will handle incomplete JSON gracefully
      return null;
    }
  }, [data.input]);

  // Extract domain for favicon
  const getFaviconUrl = (url: string) => {
    try {
      const domain = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
    } catch {
      return null;
    }
  };

  return (
    <ToolContainer data={data}>
      {data.status === "loading" ? (
        <div className="flex flex-col items-center justify-center py-8 gap-4">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          {inputParams && (
            <div className="text-center space-y-1">
              <p className="text-sm font-medium">
                Searching:{" "}
                <span className="text-muted-foreground">
                  {inputParams.query}
                </span>
              </p>
            </div>
          )}
        </div>
      ) : searchResults.length > 0 ? (
        <div className="space-y-4 p-3">
          {inputParams && (
            <div className="pb-3 border-b">
              <p className="text-sm">
                <span className="font-medium">Query:</span>{" "}
                <span className="text-muted-foreground">
                  {inputParams.query}
                </span>
              </p>
            </div>
          )}
          {searchResults.map((result, index) => (
            <div
              key={index}
              className="border-b last:border-b-0 pb-4 last:pb-0"
            >
              <a
                href={result.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-3 hover:opacity-80 transition-opacity"
              >
                {getFaviconUrl(result.href) && (
                  <img
                    src={getFaviconUrl(result.href) || ""}
                    alt=""
                    className="w-4 h-4 mt-1 flex-shrink-0"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-blue-600 dark:text-blue-400 group-hover:underline">
                      {result.title}
                    </h3>
                    <ExternalLink className="w-3 h-3 flex-shrink-0 opacity-50" />
                  </div>
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-3">
                    {result.body}
                  </p>
                </div>
              </a>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No search results found.
        </p>
      )}
    </ToolContainer>
  );
});
WebSearchTool.displayName = "WebSearchTool";

export default WebSearchTool;
