import { Slider } from "@/components/ui/slider";
import type { ToolBlock } from "@/hooks/use-chat";
import { cn } from "@/lib/utils";
import React, { type CSSProperties, useMemo } from "react";
import CreateFileTool from "./tool-views/create-file-tool";
import { GenericTool } from "./tool-views/generic-tool";
import NewsSearchTool from "./tool-views/news-search-tool";
import ReadFilesTool from "./tool-views/read-files-tool";
import RetrieveDataTool from "./tool-views/retrieve-kb-data-tool";
import StrReplaceTool from "./tool-views/str-replace-tool";
import WebSearchTool from "./tool-views/web-search-tool";

export type StageConfig = {
  id: string;
  stageMeta: string;
  elapsed: string;
  ctaLabel: string;
  stepIndex: number;
  totalSteps: number;
  toolData?: ToolBlock;
  render: () => React.ReactElement;
};

function renderToolView(toolData: ToolBlock) {
  switch (toolData.toolName) {
    case "web-search":
      return <WebSearchTool key={toolData.toolCallId} data={toolData} />;
    case "news-search":
      return <NewsSearchTool key={toolData.toolCallId} data={toolData} />;
    case "retrieve-kb-data":
      return (
        <RetrieveDataTool key={toolData.toolCallId} data={toolData} />
      );
    case "create-file":
      return <CreateFileTool key={toolData.toolCallId} data={toolData} />;
    case "read-files":
      return <ReadFilesTool key={toolData.toolCallId} data={toolData} />;
    case "str-replace":
      return <StrReplaceTool key={toolData.toolCallId} data={toolData} />;
    default:
      return <GenericTool key={toolData.toolCallId} data={toolData} />;
  }
}

interface ToolViewerProps {
  currentStage?: StageConfig;
  allStageConfigs: StageConfig[];
  activeStageIndex: number;
  onStageIndexChange: (index: number) => void;
  onManualSelectionChange: (value: boolean) => void;
  isCollapsed: boolean;
  className?: string;
  style?: CSSProperties;
}

export const ToolViewer = React.memo(function ToolViewer({
  currentStage,
  allStageConfigs,
  activeStageIndex,
  onStageIndexChange,
  onManualSelectionChange,
  isCollapsed,
  className,
  style,
}: ToolViewerProps) {
  // Memoize the rendered tool view to avoid unnecessary re-renders
  const renderedToolView = useMemo(() => {
    if (!currentStage) return null;
    if (currentStage.toolData) {
      return renderToolView(currentStage.toolData);
    }
    return currentStage.render();
  }, [currentStage]);

  return (
    <div
      className={cn(
        "fixed top-0 bottom-0 right-0 md:top-2 md:bottom-2 z-10 flex w-[var(--agent-width)] max-w-[var(--agent-width)] flex-col overflow-hidden md:rounded-xl border bg-background transition-transform duration-200 ease-linear",
        isCollapsed
          ? "translate-x-[calc(100%+0.5rem)] pointer-events-none"
          : "translate-x-0 md:mr-2",
        className
      )}
      style={style}
    >
      <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
        <div className="flex w-full items-center justify-between gap-1 px-3 lg:gap-2 lg:px-5">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold">Agent's Computer</h1>
          </div>
        </div>
      </header>
      <div className="flex flex-1 flex-col overflow-hidden">
        {renderedToolView || (
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
            No tool activity yet
          </div>
        )}
        {currentStage && allStageConfigs.length > 0 && (
          <div className="border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/75">
            <div className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center">
              <div className="flex w-full flex-1 items-center gap-3 ">
                <Slider
                  value={[activeStageIndex]}
                  min={0}
                  max={allStageConfigs.length - 1}
                  step={1}
                  onValueChange={(value) => {
                    const newIndex = value[0];
                    onStageIndexChange(newIndex);

                    // Check if user selected the latest stage
                    const isLatestStage =
                      newIndex === allStageConfigs.length - 1;
                    onManualSelectionChange(!isLatestStage);
                  }}
                  showTooltip
                  tooltipContent={(value) => `Stage ${value + 1}`}
                  aria-label="Stage navigation"
                  className="flex-1"
                />
              </div>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs font-semibold text-primary transition hover:bg-primary/20"
              >
                {currentStage.stepIndex}/{currentStage.totalSteps}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
