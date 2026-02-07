"use client";

import {
  IconDots,
  IconFolder,
  IconMessageCircle,
  IconTrash,
} from "@tabler/icons-react";
import * as React from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { $api } from "@/lib/orpc";
import { EmptyIcon } from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function NavTasks() {
  const { isMobile } = useSidebar();
  const router = useRouter();
  const [deletingThreadId, setDeletingThreadId] = React.useState<string | null>(
    null
  );
  const [deletingProjectId, setDeletingProjectId] = React.useState<
    string | null
  >(null);

  // Fetch threads using useQuery
  const threads = useQuery($api.threads.getThreads.queryOptions({ input: {} }));

  // Fetch projects using useQuery
  const projects = useQuery(
    $api.projects.listProjects.queryOptions({ input: {} })
  );

  // Delete thread mutation
  const deleteThread = useMutation(
    $api.threads.deleteThread.mutationOptions({
      onSuccess: () => {
        toast.success("Thread deleted successfully");
        // Refetch threads to update the cache
        threads.refetch();
      },
      onError: (error) => {
        toast.error(
          error instanceof Error ? error.message : "Failed to delete thread"
        );
      },
      onSettled: () => {
        setDeletingThreadId(null);
      },
    })
  );

  // Delete project mutation
  const deleteProject = useMutation(
    $api.projects.deleteProject.mutationOptions({
      onSuccess: () => {
        toast.success("Project deleted successfully");
        // Refetch projects to update the cache
        projects.refetch();
      },
      onError: (error) => {
        toast.error(
          error instanceof Error ? error.message : "Failed to delete project"
        );
      },
      onSettled: () => {
        setDeletingProjectId(null);
      },
    })
  );

  // Combine and sort threads and projects
  const allItems = React.useMemo(() => {
    const threadItems = (threads.data || []).map((thread) => ({
      id: thread.id,
      name: thread.name,
      url: `/thread/${thread.id}`,
      icon: IconMessageCircle,
      type: "thread" as const,
      createdAt: new Date(thread.createdAt),
    }));

    const projectItems = (projects.data || []).map((project) => ({
      id: project.id,
      name: project.name,
      url: `/project/${project.id}`,
      icon: IconFolder,
      type: "project" as const,
      createdAt: new Date(project.updatedAt || project.createdAt),
    }));

    // Combine and sort by date (newest first)
    return [...threadItems, ...projectItems].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }, [threads.data, projects.data]);

  const handleDeleteThread = async (threadId: string, threadUrl: string) => {
    setDeletingThreadId(threadId);

    // Check if we're currently viewing the thread being deleted
    const isCurrentThread = window.location.pathname === threadUrl;

    await deleteThread.mutateAsync({ id: threadId });

    // If we deleted the current thread, redirect to home
    if (isCurrentThread) {
      router.push("/");
    }
  };

  const handleDeleteProject = async (projectId: string, projectUrl: string) => {
    setDeletingProjectId(projectId);

    // Check if we're currently viewing the project being deleted
    const isCurrentProject = window.location.pathname === projectUrl;

    await deleteProject.mutateAsync({ id: projectId });

    // If we deleted the current project, redirect to home
    if (isCurrentProject) {
      router.push("/");
    }
  };

  const handleDelete = async (item: (typeof allItems)[number]) => {
    if (item.type === "thread") {
      await handleDeleteThread(item.id, item.url);
    } else {
      await handleDeleteProject(item.id, item.url);
    }
  };

  const getDeletingId = (item: (typeof allItems)[number]) => {
    return item.type === "thread" ? deletingThreadId : deletingProjectId;
  };

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>Tasks</SidebarGroupLabel>
      <SidebarMenu>
        {threads.isLoading || projects.isLoading ? (
          // Show skeleton loaders while loading
          <>
            {[...Array(3)].map((_, index) => (
              <SidebarMenuItem key={`skeleton-${index}`}>
                <SidebarMenuButton>
                  <Skeleton className="h-4 w-4 rounded" />
                  <Skeleton className="h-4 flex-1" />
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </>
        ) : allItems.length === 0 ? (
          <div className="flex text-center bg-zinc-100 rounded-md p-2 items-center justify-center gap-1">
            <EmptyIcon size={14} />
            <p className="text-xs">No Tasks</p>
          </div>
        ) : (
          allItems.map((item) => (
            <SidebarMenuItem key={item.id}>
              <SidebarMenuButton asChild>
                <Link href={item.url}>
                  <item.icon />
                  <span>{item.name}</span>
                </Link>
              </SidebarMenuButton>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuAction
                    showOnHover
                    className="data-[state=open]:bg-accent rounded-sm"
                  >
                    <IconDots />
                    <span className="sr-only">More</span>
                  </SidebarMenuAction>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  className="w-24 rounded-lg"
                  side={isMobile ? "bottom" : "right"}
                  align={isMobile ? "end" : "start"}
                >
                  <DropdownMenuItem
                    onClick={() => {
                      router.push(item.url);
                    }}
                  >
                    <IconFolder />
                    <span>Open</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={(e) => {
                      e.preventDefault();
                      handleDelete(item);
                    }}
                    disabled={getDeletingId(item) === item.id}
                  >
                    <IconTrash />
                    <span>
                      {getDeletingId(item) === item.id
                        ? "Deleting..."
                        : "Delete"}
                    </span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          ))
        )}
      </SidebarMenu>
    </SidebarGroup>
  );
}
