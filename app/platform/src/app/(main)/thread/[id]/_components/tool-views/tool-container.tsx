import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import type { ToolBlock } from "@/hooks/use-chat";
import { ClipboardList } from "lucide-react";
import React, { useMemo, type ReactNode } from "react";

interface ToolContainerProps {
  data: ToolBlock;
  children: ReactNode;
}

export const ToolContainer = React.memo(
  ({ data, children }: ToolContainerProps) => {
    const displayToolName = useMemo(() => {
      return data.toolName
        .split(/[-_]/)
        .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
    }, [data.toolName]);

    return (
      <>
        <div className="border-b px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-purple-500/10 text-purple-600">
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2 className="text font-semibold">{displayToolName}</h2>
            </div>
            <Badge
              className={
                data.status === "loading"
                  ? "bg-blue-500/10 text-blue-700"
                  : "bg-emerald-500/10 text-emerald-700"
              }
            >
              {data.status === "loading" ? "Running..." : "Completed"}
            </Badge>
          </div>
        </div>
        <div className="flex flex-1 flex-col overflow-hidden">
          <ScrollArea className="h-full">
            {children}
            <ScrollBar orientation="vertical" />
          </ScrollArea>
        </div>
      </>
    );
  }
);
ToolContainer.displayName = "ToolContainer";
