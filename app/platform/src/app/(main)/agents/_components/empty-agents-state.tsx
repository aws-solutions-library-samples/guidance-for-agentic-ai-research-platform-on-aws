import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { EmptyIcon } from "@phosphor-icons/react";
import { IconPlus } from "@tabler/icons-react";
import Link from "next/link";

interface EmptyAgentsStateProps {
  searchQuery: string;
}

export function EmptyAgentsState({ searchQuery }: EmptyAgentsStateProps) {
  const hasSearchQuery = searchQuery.trim().length > 0;

  return (
    <div className="flex items-center justify-center p-2 h-full">
      <Empty className=" border-dashed border-[1.5px] h-full">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <EmptyIcon />
          </EmptyMedia>
          {hasSearchQuery ? (
            <>
              <EmptyTitle>No Agents Found</EmptyTitle>
              <EmptyDescription>
                No agents match your search query "{searchQuery}". Try a
                different search term.
              </EmptyDescription>
            </>
          ) : (
            <>
              <EmptyTitle>No Agents Found</EmptyTitle>
              <EmptyDescription>
                Create your first research/task agent by clicking the button
                below.
              </EmptyDescription>
            </>
          )}
        </EmptyHeader>
        {!hasSearchQuery && (
          <EmptyContent>
            <Link href={"/agents/create"}>
              <Button variant="outline" size="sm">
                <IconPlus className="w-4 h-4 mr-2" />
                Create Agent
              </Button>
            </Link>
          </EmptyContent>
        )}
      </Empty>
    </div>
  );
}
