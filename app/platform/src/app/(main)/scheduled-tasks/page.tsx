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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { IconPlus, IconReload } from "@tabler/icons-react";
import { SearchIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CreateScheduledTaskDialog } from "./_components/create-scheduled-task-dialog";
import { EmptyScheduledTasksState } from "./_components/empty-scheduled-tasks-state";
import { ScheduledTasksLoading } from "./_components/scheduled-tasks-loading";

const ITEMS_PER_PAGE = 10;

// Mock data type
type ScheduledTask = {
  id: string;
  name: string;
  type: "prompt" | "thread";
  content: string; // prompt text or thread name
  frequency: string;
  nextRun: string;
  status: "active" | "paused";
};

export default function Page() {
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefetching, setIsRefetching] = useState(false);

  // Mock data - empty for now
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>([]);

  const filteredTasks = useMemo(() => {
    if (!searchQuery.trim()) {
      return scheduledTasks;
    }

    return scheduledTasks.filter((task) => {
      const name = task.name?.toLowerCase() || "";
      return name.includes(searchQuery.toLowerCase());
    });
  }, [scheduledTasks, searchQuery]);

  // Reset to page 1 when search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Calculate pagination
  const totalPages = Math.ceil(filteredTasks.length / ITEMS_PER_PAGE);
  const paginatedTasks = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return filteredTasks.slice(startIndex, endIndex);
  }, [filteredTasks, currentPage]);

  const handlePreviousPage = () => {
    setCurrentPage((prev) => Math.max(prev - 1, 1));
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(prev + 1, totalPages));
  };

  const handleRefresh = async () => {
    setIsRefetching(true);
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 500));
    setIsRefetching(false);
    toast.info("Reloaded all scheduled tasks.", {
      dismissible: true,
      closeButton: true,
    });
  };

  const handleCreateTask = (
    task: Omit<ScheduledTask, "id" | "status" | "nextRun">
  ) => {
    // Mock creating a task
    const newTask: ScheduledTask = {
      ...task,
      id: Math.random().toString(36).substring(7),
      status: "active",
      nextRun: new Date(Date.now() + 3600000).toISOString(), // 1 hour from now
    };
    setScheduledTasks((prev) => [...prev, newTask]);
    setIsDialogOpen(false);
    toast.success("Scheduled task created successfully!", {
      dismissible: true,
      closeButton: true,
    });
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
            <h1 className="text-base font-medium">Scheduled Tasks</h1>
          </div>
        </header>
        <div className="flex flex-1 flex-col">
          <div className="p-2 flex gap-2 pb-1">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search Scheduled Tasks"
                className="pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Button
              size={"icon"}
              variant={"outline"}
              onClick={handleRefresh}
              disabled={isRefetching}
            >
              <IconReload className={isRefetching ? "animate-spin" : ""} />
            </Button>
            <Button onClick={() => setIsDialogOpen(true)}>
              <IconPlus />
              Create Scheduled Task
            </Button>
          </div>

          {isLoading ? (
            <ScheduledTasksLoading />
          ) : filteredTasks.length === 0 ? (
            <EmptyScheduledTasksState searchQuery={searchQuery} />
          ) : (
            <>
              <div className="p-2">
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Content</TableHead>
                        <TableHead>Frequency</TableHead>
                        <TableHead>Next Run</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedTasks.map((task) => (
                        <TableRow key={task.id}>
                          <TableCell className="font-medium">
                            {task.name}
                          </TableCell>
                          <TableCell className="capitalize">
                            {task.type}
                          </TableCell>
                          <TableCell className="max-w-xs truncate">
                            {task.content}
                          </TableCell>
                          <TableCell className="capitalize">
                            {task.frequency}
                          </TableCell>
                          <TableCell>
                            {new Date(task.nextRun).toLocaleString()}
                          </TableCell>
                          <TableCell>
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                                task.status === "active"
                                  ? "bg-green-50 text-green-700 ring-1 ring-inset ring-green-600/20"
                                  : "bg-gray-50 text-gray-700 ring-1 ring-inset ring-gray-600/20"
                              }`}
                            >
                              {task.status}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm">
                              Edit
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {totalPages > 1 && (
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
                            of {totalPages}{" "}
                            {totalPages === 1 ? "page" : "pages"}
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
              )}
            </>
          )}
        </div>
      </SidebarInset>

      <CreateScheduledTaskDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onCreateTask={handleCreateTask}
      />
    </SidebarProvider>
  );
}
