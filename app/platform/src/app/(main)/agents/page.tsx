"use client";

import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { $api } from "@/lib/orpc";
import {
  IconPlus,
  IconReload,
  IconUser,
  IconUsersGroup,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AgentCard } from "./_components/agent-card";
import { AgentsLoading } from "./_components/agents-loading";
import { EmptyAgentsState } from "./_components/empty-agents-state";

const ITEMS_PER_PAGE = 16;

export default function Page() {
  const [activeTab, setActiveTab] = useState("personal");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const isPublic = activeTab === "shared";
  const onTabChange = (value: string) => {
    setActiveTab(value);
    setCurrentPage(1); // Reset to first page when switching tabs
  };

  const agents = useQuery(
    $api.agents.listAgents.queryOptions({ input: { public: isPublic } })
  );
  const isLoading = agents.isLoading;
  const isRefetching = agents.isFetching && !agents.isLoading;

  const filteredAgents = useMemo(() => {
    // Add pre-defined agents to the list when viewing shared agents
    const allAgents = isPublic ? [...(agents.data || [])] : agents.data;

    if (!allAgents || !searchQuery.trim()) {
      return allAgents;
    }

    return allAgents.filter((agent) => {
      const name = agent.name?.toLowerCase() || "";
      return name.includes(searchQuery.toLowerCase());
    });
  }, [agents.data, searchQuery, isPublic]);

  // Reset to page 1 when search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Calculate pagination
  const totalPages = Math.ceil((filteredAgents?.length || 0) / ITEMS_PER_PAGE);
  const paginatedAgents = useMemo(() => {
    if (!filteredAgents) return [];
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return filteredAgents.slice(startIndex, endIndex);
  }, [filteredAgents, currentPage]);

  const handlePreviousPage = () => {
    setCurrentPage((prev) => Math.max(prev - 1, 1));
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(prev + 1, totalPages));
  };

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
          <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mx-2 data-[orientation=vertical]:h-4"
            />
            <h1 className="text-base font-medium">Agents</h1>
          </div>
        </header>
        <div className="flex flex-1 flex-col">
          <div className="p-2 flex gap-2 pb-1">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search Agents"
                className="pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Tabs
              value={activeTab}
              onValueChange={onTabChange}
              className="items-center"
            >
              <TabsList>
                <TabsTrigger
                  value="personal"
                  className="flex items-center gap-2"
                >
                  <IconUser className="w-4 h-4" />
                  Personal
                </TabsTrigger>
                <TabsTrigger value="shared" className="flex items-center gap-2">
                  <IconUsersGroup className="w-4 h-4" />
                  Shared
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <Button
              size={"icon"}
              variant={"outline"}
              onClick={async () => {
                await agents.refetch();
                toast.info("Reloaded all available agents.", {
                  dismissible: true,
                  closeButton: true,
                });
              }}
              disabled={isRefetching}
            >
              <IconReload className={isRefetching ? "animate-spin" : ""} />
            </Button>
            <Link href={"/agents/create"}>
              <Button>
                <IconPlus />
                Create Agent
              </Button>
            </Link>
          </div>

          {isLoading ? (
            <AgentsLoading />
          ) : filteredAgents && filteredAgents.length === 0 ? (
            <EmptyAgentsState searchQuery={searchQuery} />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 p-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {paginatedAgents?.map((agent) => (
                  <AgentCard key={agent.id} agent={agent} />
                ))}
              </div>
              <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2">
                <div className="bg-white material-medium px-4 py-2">
                  <Pagination>
                    <PaginationContent className="text-xs">
                      <PaginationItem>
                        <PaginationPrevious
                          onClick={handlePreviousPage}
                          className={`h-6 px-2 text-xs ${
                            currentPage === 1
                              ? "opacity-50 cursor-not-allowed"
                              : "cursor-pointer"
                          }`}
                          aria-disabled={currentPage === 1}
                        />
                      </PaginationItem>
                      <PaginationItem>
                        <PaginationLink
                          isActive
                          className="h-6 w-6 text-xs cursor-default"
                        >
                          {currentPage}
                        </PaginationLink>
                      </PaginationItem>
                      <PaginationItem>
                        <span className="text-xs text-zinc-500 px-2 flex items-center">
                          of {totalPages} {totalPages === 1 ? "page" : "pages"}
                        </span>
                      </PaginationItem>
                      <PaginationItem>
                        <PaginationNext
                          onClick={handleNextPage}
                          className={`h-6 px-2 text-xs ${
                            currentPage === totalPages
                              ? "opacity-50 cursor-not-allowed"
                              : "cursor-pointer"
                          }`}
                          aria-disabled={currentPage === totalPages}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              </div>
            </>
          )}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
