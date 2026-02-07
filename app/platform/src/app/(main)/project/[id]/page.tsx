"use client";

import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  PromptInput,
  PromptInputActionAddAttachments,
  PromptInputActionMenu,
  PromptInputActionMenuContent,
  PromptInputActionMenuTrigger,
  PromptInputAttachment,
  PromptInputAttachments,
  PromptInputBody,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/components/ai-elements/reasoning";
import { Response } from "@/components/ai-elements/response";
import { ModelSelector } from "@/components/model-selector";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { MinimalTiptap } from "@/components/ui/shadcn-io/minimal-tiptap";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { ContentBlock } from "@/hooks/use-chat";
import { useChat } from "@/hooks/use-chat";
import useChatOrchestratorStream from "@/hooks/use-chat-orchestrator-stream";
import { $api } from "@/lib/orpc";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  TimerIcon,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckIcon,
  ClockIcon,
  FileText,
  Grid3x3,
  LayoutListIcon,
  Loader2,
  Play,
  Save,
  TableOfContents,
  Trash2,
} from "lucide-react";
import Image from "next/image";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  CSSProperties,
  JSX,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

function ProjectContent(): JSX.Element {
  const searchParams = useSearchParams();
  const params = useParams();
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<{
    title: string;
    prompt: string;
  } | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [deleteConfirmTaskId, setDeleteConfirmTaskId] = useState<string | null>(
    null
  );
  const queryClient = useQueryClient();
  const hasAutoRunRef = useRef(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(true);
  const [planContent, setPlanContent] = useState<string>("");
  const [isSavingPlan, setIsSavingPlan] = useState(false);
  const [planHasChanges, setPlanHasChanges] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "agent">("grid");

  // Get projectId from URL params
  const projectId = params.id as string;

  // Use chat hooks
  const {
    messages,
    addMessage,
    updateLastAssistantMessage,
    processStreamEvent,
    setMessages,
  } = useChat();
  const { submitMessage, isStreaming } = useChatOrchestratorStream();

  // Fetch project data
  const { data: project, isLoading: projectLoading } = useQuery(
    $api.projects.getProject.queryOptions({
      input: { id: projectId },
      refetchInterval: 2000,
    })
  );

  // Delete task mutation
  const deleteTaskMutation = useMutation({
    ...$api.projects.deleteTask.mutationOptions({}),
    onSuccess: () => {
      // Invalidate and refetch the project data
      queryClient.invalidateQueries({
        queryKey: $api.projects.getProject.queryKey({
          input: { id: projectId },
        }),
      });
      setDeleteConfirmTaskId(null);
    },
  });

  // Update project mutation
  const updateProjectMutation = useMutation({
    ...$api.projects.updateProject.mutationOptions({}),
    onSuccess: () => {
      // Invalidate and refetch the project data
      queryClient.invalidateQueries({
        queryKey: $api.projects.getProject.queryKey({
          input: { id: projectId },
        }),
      });
      setPlanHasChanges(false);
    },
  });

  // Create thread and execute project mutation
  const createThreadMutation = useMutation({
    ...$api.threads.createThreadAndExecuteProject.mutationOptions({}),
    onMutate: async (variables) => {
      // Cancel any outgoing refetches to prevent overwriting optimistic update
      await queryClient.cancelQueries({
        queryKey: $api.projects.getProject.queryKey({
          input: { id: projectId },
        }),
      });

      // Snapshot the previous value
      const previousProject = queryClient.getQueryData(
        $api.projects.getProject.queryKey({
          input: { id: projectId },
        })
      );

      // Optimistically update to the new value
      queryClient.setQueryData(
        $api.projects.getProject.queryKey({
          input: { id: projectId },
        }),
        (old: any) => {
          if (!old) return old;
          return {
            ...old,
            tasks: old.tasks.map((task: any) =>
              task.id === variables.taskId
                ? { ...task, status: "RUNNING" }
                : task
            ),
          };
        }
      );

      // Return a context with the snapshotted value
      return { previousProject };
    },
    onSuccess: (thread) => {
      console.log("Hidden thread created and execution started:", thread);
      // Invalidate and refetch the project data to show updated task status with threadId
      queryClient.invalidateQueries({
        queryKey: $api.projects.getProject.queryKey({
          input: { id: projectId },
        }),
      });
    },
    onError: (error, variables, context) => {
      console.error("Error creating hidden thread:", error);
      // If the mutation fails, use the context to roll back
      if (context?.previousProject) {
        queryClient.setQueryData(
          $api.projects.getProject.queryKey({
            input: { id: projectId },
          }),
          context.previousProject
        );
      }
    },
  });

  const handleTaskClick = (
    title: string,
    prompt: string,
    taskStatus: string,
    threadId: string | null
  ) => {
    // If task is running and has a thread, redirect to thread instead of opening modal
    if (taskStatus === "RUNNING" && threadId) {
      router.push(`/thread/${threadId}`);
      return;
    }

    setSelectedTask({ title, prompt });
    setIsModalOpen(true);
  };

  const handleDeleteTask = (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening the modal
    if (deleteConfirmTaskId === taskId) {
      // Confirm delete
      deleteTaskMutation.mutate({ id: taskId });
    } else {
      // Set confirmation state
      setDeleteConfirmTaskId(taskId);
      // Auto-cancel after 3 seconds
      setTimeout(() => {
        setDeleteConfirmTaskId(null);
      }, 3000);
    }
  };

  const handlePlayTask = (
    taskId: string,
    taskName: string,
    taskDescription: string,
    agentId: string,
    threadId: string | null,
    taskStatus: string,
    e: React.MouseEvent
  ) => {
    e.stopPropagation(); // Prevent opening the modal

    // If task is already running and has a thread, redirect to the thread
    if (taskStatus === "RUNNING" && threadId) {
      console.log("Redirecting to thread:", threadId);
      router.push(`/thread/${threadId}`);
      return;
    }

    console.log("Creating hidden thread for task:", {
      taskId,
      projectId,
      taskName,
      taskDescription,
      agentId,
    });

    // Call the new API endpoint to create a hidden thread and execute
    createThreadMutation.mutate({
      title: taskName,
      prompt: taskDescription,
      projectId: projectId,
      taskId: taskId,
      agentId: agentId,
    });
  };

  const handlePlanChange = (content: string) => {
    setPlanContent(content);
    setPlanHasChanges(true);
  };

  const handleSavePlan = async () => {
    if (!planHasChanges || isSavingPlan) return;

    setIsSavingPlan(true);
    try {
      await updateProjectMutation.mutateAsync({
        id: projectId,
        plan: planContent,
      });
    } catch (error) {
      console.error("Error saving plan:", error);
    } finally {
      setIsSavingPlan(false);
    }
  };

  // Handle message submission using hooks
  const handleSendMessage = useCallback(
    async (messageText: string) => {
      if (!messageText.trim() || isStreaming) return;

      const userMessageId = `user-${Date.now()}`;
      const assistantMessageId = `assistant-${Date.now()}`;

      // Add user message
      addMessage(
        {
          id: userMessageId,
          role: "user",
          content: [{ type: "text", text: messageText }],
          metadata: {
            agentName: "Orchestrator",
            model: "Claude Sonnet 4.5",
          },
        },
        projectId
      );

      // Add assistant message placeholder
      addMessage(
        {
          id: assistantMessageId,
          role: "assistant",
          content: [],
        },
        projectId
      );

      // Start streaming with batched updates
      try {
        let currentContent: ContentBlock[] = [];
        let rafId: number | null = null;
        let pendingUpdate = false;

        const flushUpdate = () => {
          if (pendingUpdate) {
            updateLastAssistantMessage(currentContent, projectId);
            pendingUpdate = false;
          }
          rafId = null;
        };

        const scheduleUpdate = () => {
          if (!pendingUpdate) {
            pendingUpdate = true;
          }
          if (rafId === null) {
            rafId = requestAnimationFrame(flushUpdate);
          }
        };

        for await (const event of submitMessage(messageText, projectId)) {
          currentContent = processStreamEvent(currentContent, event, projectId);
          scheduleUpdate();
        }

        // Final flush to ensure last update is applied
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
        }
        updateLastAssistantMessage(currentContent, projectId);
      } catch (error) {
        console.error("Error during streaming:", error);
      }
    },
    [
      isStreaming,
      addMessage,
      submitMessage,
      projectId,
      processStreamEvent,
      updateLastAssistantMessage,
    ]
  );

  const handleSubmit = () => {
    if (inputValue.trim() && !isStreaming) {
      handleSendMessage(inputValue);
      setInputValue("");
    }
  };

  // Helper function to get status display information
  const getTaskStatusInfo = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return {
          icon: CheckIcon,
          text: "Completed",
          color: "text-green-500",
        };
      case "RUNNING":
        return {
          icon: Loader2,
          text: "In Progress",
          color: "text-blue-500",
          animate: true,
        };
      case "QUEUED":
        return {
          icon: ClockIcon,
          text: "Queued",
          color: "text-gray-400",
        };
      case "PAUSED":
        return {
          icon: ClockIcon,
          text: "Paused",
          color: "text-orange-400",
        };
      case "FAILED":
        return {
          icon: ClockIcon,
          text: "Failed",
          color: "text-red-500",
        };
      default: // IDLE
        return {
          icon: ClockIcon,
          text: "Queued",
          color: "text-gray-400",
        };
    }
  };

  // Helper function to group tasks by agent
  const groupTasksByAgent = (tasks: any[]) => {
    const grouped: Record<string, any[]> = {};

    // Create a map of agentId to agent name from the team data
    const agentMap = new Map<string, string>();
    if (project?.Team?.teamAgents) {
      project.Team.teamAgents.forEach((teamAgent: any) => {
        agentMap.set(teamAgent.agent.id, teamAgent.agent.name);
      });
    }

    tasks.forEach((task) => {
      const agentName = agentMap.get(task.agentId) || "Unassigned";
      if (!grouped[agentName]) {
        grouped[agentName] = [];
      }
      grouped[agentName].push(task);
    });

    return grouped;
  };

  // Helper function to get agent color
  const getAgentColor = (agentName: string) => {
    const colors: Record<string, string> = {
      "Deep Research Agent": "bg-red-500",
      "Document Agent": "bg-blue-500",
      "PowerPoint Agent": "bg-green-500",
      "Developer Agent": "bg-purple-500",
      Unassigned: "bg-gray-400",
    };
    return colors[agentName] || "bg-gray-400";
  };

  const sidebarStyles = {
    "--sidebar-width": "calc(var(--spacing) * 72)",
    "--header-height": "calc(var(--spacing) * 12)",
  } as CSSProperties;

  // Fetch messages on mount
  useEffect(() => {
    let isMounted = true;

    const fetchMessages = async () => {
      try {
        setIsLoadingMessages(true);
        const response = await fetch(`/api/project/${projectId}/messages`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          throw new Error("Failed to fetch messages");
        }

        const fetchedMessages = await response.json();

        // Only update messages if component is still mounted
        if (isMounted) {
          setMessages(fetchedMessages, projectId);
        }
      } catch (error) {
        console.error("Error fetching messages:", error);
      } finally {
        if (isMounted) {
          setIsLoadingMessages(false);
        }
      }
    };

    fetchMessages();

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  // Sync plan content when project loads
  useEffect(() => {
    if (project?.plan && !planHasChanges) {
      setPlanContent(project.plan);
    }
  }, [project?.plan, planHasChanges]);

  // Auto-run query from URL parameters
  useEffect(() => {
    // Don't auto-run if messages are still loading
    if (isLoadingMessages) return;

    const query = searchParams.get("query");
    const autorun = searchParams.get("autorun");

    if (autorun === "true" && query && !hasAutoRunRef.current) {
      hasAutoRunRef.current = true;
      // Send message without setting input value
      setTimeout(() => {
        handleSendMessage(query);
      }, 100);
    }
  }, [searchParams, handleSendMessage, isLoadingMessages]);

  return (
    <SidebarProvider className="h-svh overflow-hidden" style={sidebarStyles}>
      <AppSidebar variant="inset" />
      <SidebarInset className="h-svh overflow-hidden max-w-[400px] md:peer-data-[variant=inset]:h-[calc(100svh-1rem)]">
        <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
          <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mx-2 data-[orientation=vertical]:h-4"
            />
            <h1 className="text-base font-medium">Orchestrator</h1>
          </div>
        </header>
        <div className="flex flex-1 flex-col overflow-hidden">
          <Conversation className="flex-1">
            <ConversationContent className="py-4">
              {isLoadingMessages ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                  Start a conversation with the orchestrator...
                </div>
              ) : (
                <>
                  {messages.map((message) => (
                    <div key={message.id} className="mb-3 mt-4">
                      {message.role === "user" && (
                        <div className="flex px-2 w-full justify-end">
                          <div className="justify-end">
                            <div className="border p-2 font-medium rounded-md bg-zinc-50 text-sm">
                              {message.content.find((c) => c.type === "text")
                                ?.text || ""}
                            </div>
                            <div className="flex justify-end">
                              <div className="border rounded-sm mt-1 text-xs p-1 flex items-center gap-1 w-fit">
                                <span className="whitespace-nowrap">
                                  {message.metadata?.agentName ||
                                    "Orchestrator"}
                                </span>
                                <Separator
                                  orientation="vertical"
                                  className="mx-1 h-3"
                                />
                                <Image
                                  src={"/claude.png"}
                                  alt="Claude"
                                  width={15}
                                  height={15}
                                  className="flex-shrink-0"
                                />
                                <span className="whitespace-nowrap">
                                  {message.metadata?.model ||
                                    "Claude Sonnet 4.5"}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {(message.role === "assistant" ||
                        message.role === "platform") && (
                        <div className="flex px-2 w-full justify-start">
                          <div className="flex flex-col text-sm max-w-[80%] gap-4">
                            {message.content.map((block, idx) => {
                              if (block.type === "text") {
                                return (
                                  <Response key={idx} className="w-full">
                                    {block.text}
                                  </Response>
                                );
                              }

                              if (block.type === "reasoning") {
                                return (
                                  <Reasoning
                                    key={idx}
                                    isStreaming={isStreaming && !block.duration}
                                    duration={block.duration}
                                    className="mb-0"
                                  >
                                    <ReasoningTrigger />
                                    <ReasoningContent>
                                      {block.text}
                                    </ReasoningContent>
                                  </Reasoning>
                                );
                              }

                              if (block.type === "tool") {
                                const displayToolName = block.toolName
                                  .replace(/_/g, " ")
                                  .replace(/-/g, " ")
                                  .split(" ")
                                  .map(
                                    (word: string) =>
                                      word.charAt(0).toUpperCase() +
                                      word.slice(1).toLowerCase()
                                  )
                                  .join(" ");

                                return (
                                  <div
                                    key={idx}
                                    className="inline-flex w-fit shrink-0 self-start items-center gap-4 bg-zinc-50 border px-2 py-1 rounded-md text-sm mt-1 mb-1 max-w-[300px] justify-between"
                                  >
                                    {displayToolName}
                                    {block.status === "loading" ? (
                                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                                    ) : (
                                      <CheckIcon className="w-4 h-4 text-green-600" />
                                    )}
                                  </div>
                                );
                              }

                              if (block.type === "platform") {
                                return (
                                  <div
                                    key={idx}
                                    className="flex text-muted-foreground/50 gap-2"
                                  >
                                    <div className="flex items-center gap-1">
                                      <TimerIcon />
                                      <div className="text-xs">
                                        {block.metrics.totalTime.toFixed(2)}s
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <ArrowUpRightIcon />
                                      <div className="text-xs">
                                        {block.metrics.inputTokens}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <ArrowDownRightIcon />
                                      <div className="text-xs">
                                        {block.metrics.outputTokens}
                                      </div>
                                    </div>
                                  </div>
                                );
                              }

                              return null;
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </>
              )}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>
          <div className="relative bg-background/95 px-4 pb-2 pt-0 backdrop-blur supports-[backdrop-filter]:bg-background/75">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 left-0 right-0 h-6 z-10 bg-gradient-to-t from-background/95 to-transparent supports-[backdrop-filter]:from-background/75"
            />
            <div className="p-1 bg-zinc-50 border rounded-2xl">
              <PromptInput
                onSubmit={handleSubmit}
                className="relative shadow-none"
              >
                <PromptInputBody>
                  <PromptInputAttachments>
                    {(attachment) => (
                      <PromptInputAttachment data={attachment} />
                    )}
                  </PromptInputAttachments>
                  <PromptInputTextarea
                    onChange={(e) => setInputValue(e.target.value)}
                    value={inputValue}
                    placeholder="Coordinate your team..."
                    disabled={isStreaming}
                  />
                </PromptInputBody>
                <PromptInputToolbar>
                  <PromptInputTools>
                    <PromptInputActionMenu>
                      <PromptInputActionMenuTrigger />
                      <PromptInputActionMenuContent>
                        <PromptInputActionAddAttachments />
                      </PromptInputActionMenuContent>
                    </PromptInputActionMenu>
                  </PromptInputTools>
                  <div className="flex items-center gap-2">
                    <ModelSelector />
                    <PromptInputSubmit
                      disabled={isStreaming || !inputValue.trim()}
                      status={isStreaming ? "streaming" : "ready"}
                    />
                  </div>
                </PromptInputToolbar>
              </PromptInput>
            </div>
          </div>
        </div>
      </SidebarInset>
      <div className="bg-background border relative flex h-svh w-full flex-1 flex-col overflow-hidden md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ml-0 md:peer-data-[variant=inset]:h-[calc(100svh-1rem)] md:peer-data-[variant=inset]:rounded-xl">
        <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
          <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
            <h1 className="text-base font-medium">
              {projectLoading ? "Loading..." : project?.name || "Research Team"}
            </h1>
          </div>
        </header>
        <div className="flex-1 overflow-auto">
          <Tabs defaultValue="tasks" className="h-full flex flex-col">
            <div className="bg-zinc-50 rounded-md border flex items-center justify-between mx-2 mt-2">
              <ScrollArea>
                <TabsList className="gap-1 bg-transparent p-2">
                  <TabsTrigger
                    value="tasks"
                    className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-full data-[state=active]:shadow-none"
                  >
                    <LayoutListIcon
                      className="-ms-0.5 me-1.5 opacity-60"
                      size={16}
                      aria-hidden="true"
                    />
                    Tasks
                  </TabsTrigger>
                  {project?.plan && (
                    <TabsTrigger
                      value="plan"
                      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-full data-[state=active]:shadow-none"
                    >
                      <FileText
                        className="-ms-0.5 me-1.5 opacity-60"
                        size={16}
                        aria-hidden="true"
                      />
                      Plan
                    </TabsTrigger>
                  )}
                </TabsList>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>
              <div className="flex items-center gap-1 mr-2">
                <Button
                  variant={viewMode === "grid" ? "default" : "ghost"}
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => setViewMode("grid")}
                >
                  <Grid3x3 size={16} />
                </Button>
                <Button
                  variant={viewMode === "agent" ? "default" : "ghost"}
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => setViewMode("agent")}
                >
                  <TableOfContents size={16} />
                </Button>
              </div>
            </div>

            <TabsContent value="plan" className="flex-1 overflow-auto p-2 mt-0">
              {project?.plan !== undefined && (
                <div className="p-4 bg-blue-50/50 border border-blue-200 rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-semibold text-blue-900">
                      Project Plan
                    </h2>
                    <Button
                      size="sm"
                      onClick={handleSavePlan}
                      disabled={!planHasChanges || isSavingPlan}
                      className="gap-2"
                    >
                      {isSavingPlan ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" />
                          Save
                        </>
                      )}
                    </Button>
                  </div>
                  <MinimalTiptap
                    content={planContent}
                    onChange={handlePlanChange}
                    placeholder="Start writing your project plan..."
                    className="bg-white"
                  />
                </div>
              )}
            </TabsContent>

            <TabsContent
              value="tasks"
              className="flex-1 overflow-auto p-2 mt-0"
            >
              {/* Tasks Views */}
              {projectLoading ? (
                <div className="flex items-center justify-center h-64">
                  <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
                </div>
              ) : viewMode === "grid" ? (
                // Grid View
                <>
                  {project?.tasks && project.tasks.length > 0 ? (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,320px))] gap-4 items-start justify-start">
                      {project.tasks.map((task: any, index: number) => {
                        const statusInfo = getTaskStatusInfo(task.status);
                        const StatusIcon = statusInfo.icon;

                        return (
                          <div
                            key={task.id}
                            className="border rounded-md bg-white shadow-xs cursor-pointer hover:shadow-md transition-shadow group relative w-full"
                            onClick={() =>
                              handleTaskClick(
                                task.name,
                                task.description,
                                task.status,
                                task.threadId || null
                              )
                            }
                          >
                            <div className="p-2">
                              <div className="mb-3 flex justify-between items-start">
                                <div className="flex items-center gap-1 flex-1">
                                  <LayoutListIcon
                                    className="w-3.5 h-3.5"
                                    strokeWidth={1.5}
                                  />
                                  <div className="font-light text-xs">
                                    {task.id.slice(0, 8).toUpperCase()}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <div className="text-muted-foreground text-xs font-light">
                                    {new Date(
                                      task.createdAt
                                    ).toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                      hour: "numeric",
                                      minute: "2-digit",
                                    })}
                                  </div>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className={`h-6 w-6 ${
                                      deleteConfirmTaskId === task.id
                                        ? "bg-red-100 text-red-600"
                                        : "hover:bg-red-50 hover:text-red-600"
                                    }`}
                                    onClick={(e) =>
                                      handleDeleteTask(task.id, e)
                                    }
                                    disabled={deleteTaskMutation.isPending}
                                  >
                                    {deleteTaskMutation.isPending &&
                                    deleteConfirmTaskId === task.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Trash2 className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                </div>
                              </div>
                              <div className="font-semibold break-words">
                                {task.name}
                              </div>
                              <div className="font-semibold text-xs mt-2">
                                Objective
                              </div>
                              <div className="text-xs font-light mt-1 line-clamp-3 break-words">
                                {task.description}
                              </div>
                            </div>
                            <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1 text-sm font-medium py-1">
                                  <StatusIcon
                                    className={`w-4 h-4 ${statusInfo.color} ${
                                      statusInfo.animate ? "animate-spin" : ""
                                    }`}
                                  />
                                  {statusInfo.text}
                                </div>
                                {task.status !== "RUNNING" && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 hover:bg-green-50 hover:text-green-600"
                                    onClick={(e) =>
                                      handlePlayTask(
                                        task.id,
                                        task.name,
                                        task.description,
                                        task.agentId,
                                        task.threadId || null,
                                        task.status,
                                        e
                                      )
                                    }
                                  >
                                    <Play className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center py-12 text-gray-500 w-full">
                      No tasks found for this project
                    </div>
                  )}
                </>
              ) : (
                // Agent Column View
                <ScrollArea className="w-full">
                  <div className="flex gap-4 items-start pb-4">
                    {project?.tasks && project.tasks.length > 0 ? (
                      Object.entries(groupTasksByAgent(project.tasks)).map(
                        ([agentName, tasks]) => (
                          <div
                            key={agentName}
                            className="bg-zinc-50/50 flex flex-col p-2 rounded-lg border min-w-[280px] max-w-[320px] flex-shrink-0"
                          >
                            <div className="flex items-center gap-1.5 font-medium text-md mt-2 ml-1">
                              <div
                                className={`w-2 h-2 ${getAgentColor(
                                  agentName
                                )} rounded-full`}
                              ></div>
                              {agentName}
                            </div>
                            {tasks.map((task: any) => {
                              const statusInfo = getTaskStatusInfo(task.status);
                              const StatusIcon = statusInfo.icon;

                              return (
                                <div
                                  key={task.id}
                                  className="border rounded-md mt-4 bg-white shadow-xs cursor-pointer hover:shadow-md transition-shadow"
                                  onClick={() =>
                                    handleTaskClick(
                                      task.name,
                                      task.description,
                                      task.status,
                                      task.threadId || null
                                    )
                                  }
                                >
                                  <div className="p-2">
                                    <div className="mb-3 flex justify-between items-start">
                                      <div className="flex items-center gap-1 flex-1">
                                        <LayoutListIcon
                                          className="w-3.5 h-3.5"
                                          strokeWidth={1.5}
                                        />
                                        <div className="font-light text-xs">
                                          {task.id.slice(0, 8).toUpperCase()}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <div className="text-muted-foreground text-xs font-light">
                                          {new Date(
                                            task.createdAt
                                          ).toLocaleDateString("en-US", {
                                            month: "short",
                                            day: "numeric",
                                            hour: "numeric",
                                            minute: "2-digit",
                                          })}
                                        </div>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className={`h-6 w-6 ${
                                            deleteConfirmTaskId === task.id
                                              ? "bg-red-100 text-red-600"
                                              : "hover:bg-red-50 hover:text-red-600"
                                          }`}
                                          onClick={(e) =>
                                            handleDeleteTask(task.id, e)
                                          }
                                          disabled={
                                            deleteTaskMutation.isPending
                                          }
                                        >
                                          {deleteTaskMutation.isPending &&
                                          deleteConfirmTaskId === task.id ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                          ) : (
                                            <Trash2 className="h-3.5 w-3.5" />
                                          )}
                                        </Button>
                                      </div>
                                    </div>
                                    <div className="font-semibold break-words">
                                      {task.name}
                                    </div>
                                    <div className="font-semibold text-xs mt-2">
                                      Objective
                                    </div>
                                    <div className="text-xs font-light mt-1 line-clamp-3 break-words">
                                      {task.description}
                                    </div>
                                  </div>
                                  <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-1 text-sm font-medium py-1">
                                        <StatusIcon
                                          className={`w-4 h-4 ${
                                            statusInfo.color
                                          } ${
                                            statusInfo.animate
                                              ? "animate-spin"
                                              : ""
                                          }`}
                                        />
                                        {statusInfo.text}
                                      </div>
                                      {task.status !== "RUNNING" && (
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-7 w-7 hover:bg-green-50 hover:text-green-600"
                                          onClick={(e) =>
                                            handlePlayTask(
                                              task.id,
                                              task.name,
                                              task.description,
                                              task.agentId,
                                              task.threadId || null,
                                              task.status,
                                              e
                                            )
                                          }
                                        >
                                          <Play className="h-3.5 w-3.5" />
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )
                      )
                    ) : (
                      <div className="text-center py-12 text-gray-500 w-full">
                        No tasks found for this project
                      </div>
                    )}
                  </div>
                  <ScrollBar orientation="horizontal" />
                </ScrollArea>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="flex flex-col gap-0 p-0 sm:max-h-[min(640px,80vh)] sm:max-w-2xl [&>button:last-child]:hidden">
          <div className="overflow-y-auto">
            <DialogHeader className="contents space-y-0 text-left">
              <DialogTitle className="px-6 pt-6 text-2xl font-semibold">
                Edit Task
              </DialogTitle>
              <div className="p-6 space-y-6">
                <div className="flex flex-col gap-2">
                  <label className="text-base font-semibold">Title</label>
                  <Input defaultValue={selectedTask?.title || ""} />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-base font-semibold">Prompt</label>
                  <Textarea
                    defaultValue={selectedTask?.prompt || ""}
                    className="min-h-[200px]"
                  />
                </div>
              </div>
            </DialogHeader>
          </div>
          <DialogFooter className="border-t px-6 py-4">
            <div className="flex items-center justify-between w-full">
              <div className="text-sm text-muted-foreground">
                ⌘+Enter to save
              </div>
              <div className="flex gap-2">
                <DialogClose asChild>
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button type="button">Save</Button>
                </DialogClose>
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}

export default function Page(): JSX.Element {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ProjectContent />
    </Suspense>
  );
}
