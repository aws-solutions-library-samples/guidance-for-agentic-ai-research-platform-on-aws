import type { ToolBlock } from "@/hooks/use-chat";
import { $orpc } from "@/lib/orpc";
import {
  Database,
  Download,
  ExternalLink,
  FileText,
  Loader2,
} from "lucide-react";
import { parse } from "partial-json";
import React, { useMemo, useState } from "react";
import { ToolContainer } from "./tool-container";

interface RetrievalContent {
  type: "TEXT" | "IMAGE" | "ROW";
  text?: string;
  byteContent?: string;
  row?: Array<{
    columnName: string;
    columnValue: string;
    type: "BLOB" | "BOOLEAN" | "DOUBLE" | "NULL" | "LONG" | "STRING";
  }>;
}

interface RetrievalLocation {
  type:
    | "S3"
    | "WEB"
    | "CONFLUENCE"
    | "SALESFORCE"
    | "SHAREPOINT"
    | "CUSTOM"
    | "KENDRA"
    | "SQL";
  s3Location?: { uri: string };
  webLocation?: { url: string };
  confluenceLocation?: { url: string };
  salesforceLocation?: { url: string };
  sharePointLocation?: { url: string };
  customDocumentLocation?: { id: string };
  kendraDocumentLocation?: { uri: string };
  sqlLocation?: { query: string };
}

interface RetrievalResult {
  content: RetrievalContent;
  location: RetrievalLocation;
  score: number;
  metadata?: Record<string, any>;
}

interface RetrieveDataOutput {
  retrievalResults: RetrievalResult[];
  guardrailAction?: "INTERVENED" | "NONE";
  nextToken?: string;
}

interface RetrieveDataToolProps {
  data: ToolBlock;
}

// Format location for display
const formatLocation = (
  location: RetrievalLocation
): { display: string; url?: string } => {
  switch (location.type) {
    case "S3":
      const s3Uri = location.s3Location?.uri || "";
      const fileName = s3Uri.split("/").pop() || s3Uri;
      return { display: fileName, url: s3Uri };
    case "WEB":
      return { display: "Web", url: location.webLocation?.url };
    case "CONFLUENCE":
      return { display: "Confluence", url: location.confluenceLocation?.url };
    case "SALESFORCE":
      return { display: "Salesforce", url: location.salesforceLocation?.url };
    case "SHAREPOINT":
      return { display: "SharePoint", url: location.sharePointLocation?.url };
    case "KENDRA":
      return { display: "Kendra", url: location.kendraDocumentLocation?.uri };
    case "SQL":
      return { display: "SQL Query", url: undefined };
    case "CUSTOM":
      return { display: "Custom Document", url: undefined };
    default:
      return { display: "Unknown Source", url: undefined };
  }
};

// Get icon based on location type
const getLocationIcon = (type: string) => {
  switch (type) {
    case "S3":
      return <Database className="w-4 h-4" />;
    case "SQL":
      return <Database className="w-4 h-4" />;
    default:
      return <FileText className="w-4 h-4" />;
  }
};

// Format score as percentage
const formatScore = (score: number): string => {
  return `${(score * 100).toFixed(1)}%`;
};

const RetrieveDataTool = React.memo<RetrieveDataToolProps>(
  ({ data }) => {
    const [downloadingIndex, setDownloadingIndex] = useState<number | null>(
      null
    );

    // Parse the retrieval results from the output
    const retrievalResults = useMemo((): RetrievalResult[] => {
      if (!data.output) return [];

      try {
        const parsed = JSON.parse(data.output);
        // Handle both array format and object format
        if (Array.isArray(parsed)) {
          return parsed;
        }
        if (parsed && typeof parsed === "object" && parsed.retrievalResults) {
          return parsed.retrievalResults;
        }
        return [];
      } catch (e) {
        console.error("Failed to parse retrieve data output:", e);
        return [];
      }
    }, [data.output]);

    // Handle S3 file downloads
    const handleS3Download = async (s3Uri: string, index: number) => {
      try {
        setDownloadingIndex(index);
        const result = await $orpc.s3.getPresignedUrl({ s3Uri });
        // Open the presigned URL in a new window to trigger download
        window.open(result.url, "_blank");
      } catch (error) {
        console.error("Failed to generate download URL:", error);
        alert("Failed to download file. Please try again.");
      } finally {
        setDownloadingIndex(null);
      }
    };

    // Parse the input parameters using partial-json for streaming support
    const inputParams = useMemo((): { query: string } | null => {
      if (!data.input) return null;

      try {
        const input = parse(data.input) as any;
        if (!input || typeof input !== "object") return null;

        return {
          query: input.query || input.retrievalQuery || "",
        };
      } catch (e) {
        // Silently fail - partial-json will handle incomplete JSON gracefully
        return null;
      }
    }, [data.input]);

    return (
      <ToolContainer data={data}>
        {data.status === "loading" ? (
          <div className="flex flex-col items-center justify-center py-8 gap-4">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            {inputParams && (
              <div className="text-center space-y-1">
                <p className="text-sm font-medium">
                  Retrieving:{" "}
                  <span className="text-muted-foreground">
                    {inputParams.query}
                  </span>
                </p>
              </div>
            )}
          </div>
        ) : retrievalResults.length > 0 ? (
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
            <div className="space-y-3">
              {retrievalResults.map((result, index) => {
                const locationInfo = formatLocation(result.location);
                return (
                  <div
                    key={index}
                    className="border rounded-lg p-4 space-y-3 hover:border-purple-500/50 transition-colors"
                  >
                    {/* Header with score and source */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <div className="flex-shrink-0 mt-0.5">
                          {getLocationIcon(result.location.type)}
                        </div>
                        <div className="min-w-0 flex-1">
                          {result.location.type === "S3" && locationInfo.url ? (
                            <button
                              onClick={() =>
                                handleS3Download(locationInfo.url!, index)
                              }
                              disabled={downloadingIndex === index}
                              className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-start gap-1 break-words disabled:opacity-50 disabled:cursor-not-allowed text-left"
                              title={locationInfo.url}
                            >
                              <span className="break-words">
                                {locationInfo.display}
                              </span>
                              {downloadingIndex === index ? (
                                <Loader2 className="w-3 h-3 flex-shrink-0 mt-0.5 animate-spin" />
                              ) : (
                                <Download className="w-3 h-3 flex-shrink-0 mt-0.5" />
                              )}
                            </button>
                          ) : locationInfo.url ? (
                            <a
                              href={locationInfo.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-start gap-1 break-words"
                              title={locationInfo.url}
                            >
                              <span className="break-words">
                                {locationInfo.display}
                              </span>
                              <ExternalLink className="w-3 h-3 flex-shrink-0 mt-0.5" />
                            </a>
                          ) : (
                            <p
                              className="text-sm font-medium break-words"
                              title={locationInfo.display}
                            >
                              {locationInfo.display}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            {result.location.type}
                          </p>
                        </div>
                      </div>
                      <div className="flex-shrink-0">
                        <div className="text-xs font-medium px-2 py-1 rounded-full bg-purple-500/10 text-purple-700 dark:text-purple-300">
                          {formatScore(result.score)}
                        </div>
                      </div>
                    </div>

                    {/* Content */}
                    {result.content.type === "TEXT" && result.content.text && (
                      <div className="rounded-md bg-muted/30 p-3 max-h-[300px] overflow-y-auto">
                        <pre className="text-xs whitespace-pre-wrap font-mono break-words text-muted-foreground">
                          {result.content.text}
                        </pre>
                      </div>
                    )}

                    {result.content.type === "IMAGE" &&
                      result.content.byteContent && (
                        <div className="rounded-md overflow-hidden">
                          <img
                            src={result.content.byteContent}
                            alt="Retrieved content"
                            className="max-w-full h-auto"
                          />
                        </div>
                      )}

                    {result.content.type === "ROW" && result.content.row && (
                      <div className="rounded-md border overflow-hidden max-h-[300px] overflow-y-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-muted/50 sticky top-0">
                            <tr>
                              <th className="px-3 py-2 text-left font-medium">
                                Column
                              </th>
                              <th className="px-3 py-2 text-left font-medium">
                                Value
                              </th>
                              <th className="px-3 py-2 text-left font-medium">
                                Type
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {result.content.row.map((row, rowIndex) => (
                              <tr
                                key={rowIndex}
                                className="border-t hover:bg-muted/20"
                              >
                                <td className="px-3 py-2 font-medium">
                                  {row.columnName}
                                </td>
                                <td className="px-3 py-2 font-mono">
                                  {row.columnValue}
                                </td>
                                <td className="px-3 py-2 text-muted-foreground">
                                  {row.type}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Metadata (if present and not too verbose) */}
                    {result.metadata &&
                      Object.keys(result.metadata).length > 0 && (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                            Metadata ({Object.keys(result.metadata).length}{" "}
                            fields)
                          </summary>
                          <div className="mt-2 rounded-md bg-muted/30 p-2 max-h-[200px] overflow-y-auto">
                            <pre className="text-xs whitespace-pre-wrap font-mono break-words">
                              {JSON.stringify(result.metadata, null, 2)}
                            </pre>
                          </div>
                        </details>
                      )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center py-8">
            <p className="text-sm text-muted-foreground">
              No retrieval results found.
            </p>
          </div>
        )}
      </ToolContainer>
    );
  }
);
RetrieveDataTool.displayName = "RetrieveDataTool";

export default RetrieveDataTool;
