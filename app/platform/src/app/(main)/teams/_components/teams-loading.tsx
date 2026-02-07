import { CircleNotchIcon } from "@phosphor-icons/react";

export function TeamsLoading() {
  return (
    <div className="flex items-center justify-center p-8 h-full">
      <div className="flex flex-col items-center gap-3">
        <CircleNotchIcon className="h-6 w-6 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading teams...</p>
      </div>
    </div>
  );
}
