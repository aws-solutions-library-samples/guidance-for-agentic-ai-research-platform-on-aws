"use client";

import { IconCalendar } from "@tabler/icons-react";

type EmptyScheduledTasksStateProps = {
  searchQuery: string;
};

export function EmptyScheduledTasksState({
  searchQuery,
}: EmptyScheduledTasksStateProps) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="rounded-full bg-muted p-4">
          <IconCalendar className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold">
          {searchQuery ? "No scheduled tasks found" : "No scheduled tasks yet"}
        </h3>
        <p className="text-muted-foreground text-sm max-w-md">
          {searchQuery
            ? `No scheduled tasks match "${searchQuery}". Try a different search term.`
            : "Get started by creating your first scheduled task. Automate your workflows by scheduling prompts or threads to run at regular intervals."}
        </p>
      </div>
    </div>
  );
}
