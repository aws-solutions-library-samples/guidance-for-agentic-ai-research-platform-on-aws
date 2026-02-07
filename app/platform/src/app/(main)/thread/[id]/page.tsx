"use client";

import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/components/ai-elements/reasoning";
import { Response } from "@/components/ai-elements/response";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ContentBlock, ToolBlock } from "@/hooks/use-chat";
import { useChat } from "@/hooks/use-chat";
import useChatStream from "@/hooks/use-chat-stream";
import { $api } from "@/lib/orpc";
import { cn } from "@/lib/utils";
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  TimerIcon,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckIcon,
  FilesIcon,
  Loader2,
  Maximize2,
  Minimize2,
  Pencil,
  X,
} from "lucide-react";
import Image from "next/image";
import { useParams } from "next/navigation";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import FileExplorerModal from "./_components/file-explorer-modal";
import { PromptInputWrapper } from "./_components/prompt-input-wrapper";
import { ToolViewer, type StageConfig } from "./_components/tool-viewer";

export default function Page() {
  const params = useParams();
  const threadId = params.id as string;

  // State declarations
  const [isWorkspaceFilesOpen, setIsWorkspaceFilesOpen] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(true);
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [isAgentCollapsed, setIsAgentCollapsed] = useState(false);
  const [isManualStageSelection, setIsManualStageSelection] = useState(false);
  const [toolStages, setToolStages] = useState<ToolBlock[]>([]);

  const {
    messages,
    addMessage,
    updateLastAssistantMessage,
    updateLastMessage,
    getLastMessage,
    processStreamEvent,
    setMessages,
  } = useChat();
  const { submitMessage, isStreaming } = useChatStream();

  // Fetch thread data
  const thread = useQuery(
    $api.threads.getThread.queryOptions({ input: { id: threadId } })
  );

  // State for editing thread title
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState("");

  const queryClient = useQueryClient();

  const updateThread = useMutation(
    $api.threads.updateThread.mutationOptions({})
  );

  const handleStartEdit = useCallback(() => {
    setEditedTitle(thread.data?.name || "");
    setIsEditingTitle(true);
  }, [thread.data?.name]);

  const handleCancelEdit = useCallback(() => {
    setIsEditingTitle(false);
    setEditedTitle("");
  }, []);

  const handleSaveTitle = useCallback(async () => {
    if (editedTitle.trim() && editedTitle !== thread.data?.name) {
      await updateThread.mutateAsync({
        id: threadId,
        name: editedTitle.trim(),
      });

      queryClient.invalidateQueries({
        queryKey: $api.threads.getThread.queryKey({
          input: { id: threadId },
        }),
      });
      queryClient.invalidateQueries({
        queryKey: $api.threads.getThreads.queryKey({ input: {} }),
      });
      setIsEditingTitle(false);
    } else {
      setIsEditingTitle(false);
    }
  }, [editedTitle, thread.data?.name, threadId, updateThread, queryClient]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        handleSaveTitle();
      } else if (e.key === "Escape") {
        handleCancelEdit();
      }
    },
    [handleSaveTitle, handleCancelEdit]
  );

  const sidebarStyles = {
    "--sidebar-width": "calc(var(--spacing) * 72)",
    "--header-height": "calc(var(--spacing) * 12)",
  } as CSSProperties;

  const agentStyles = {
    "--agent-width": "600px",
  } as CSSProperties;

  // Extract all tool blocks from messages using useMemo for efficiency
  const allTools = useMemo(() => {
    const tools: ToolBlock[] = [];
    for (const message of messages) {
      if (message.role === "assistant") {
        const messageTools = message.content.filter(
          (block) => block.type === "tool"
        ) as ToolBlock[];
        tools.push(...messageTools);
      }
    }
    return tools;
  }, [messages]);

  // Create tool stage configs from tool blocks
  const allStageConfigs: StageConfig[] = useMemo(() => {
    return allTools.map((tool, idx) => ({
      id: tool.toolCallId,
      stageMeta: tool.toolName,
      elapsed: tool.status === "loading" ? "In progress" : "Completed",
      ctaLabel: tool.status === "loading" ? "Running" : "Output",
      stepIndex: idx + 1,
      totalSteps: allTools.length,
      toolData: tool,
      render: () => <></>, // Fallback render (toolData is always used)
    }));
  }, [allTools]);

  const currentStage = allStageConfigs[activeStageIndex];

  // Keyboard shortcut for toggling agent panel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key?.toLowerCase();
      const isCmdL =
        e.metaKey && !e.shiftKey && !e.altKey && !e.ctrlKey && key === "l";
      const isCmdShiftL = e.metaKey && e.shiftKey && key === "l";
      if (isCmdL || isCmdShiftL) {
        e.preventDefault();
        setIsAgentCollapsed((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Auto-advance logic for tool stages
  useEffect(() => {
    const previousToolCount = toolStages.length;
    const newToolCount = allTools.length;

    // Update tool stages
    setToolStages(allTools);

    // Auto-advance if latest stage is selected and new tool appears
    if (!isManualStageSelection && newToolCount > previousToolCount) {
      // Move to the new tool stage
      const newStageIndex = newToolCount - 1;
      setActiveStageIndex(newStageIndex);
    }
  }, [allTools, isManualStageSelection, toolStages.length]);

  // Fetch messages on mount
  useEffect(() => {
    let isMounted = true;

    const fetchMessages = async () => {
      try {
        setIsLoadingMessages(true);
        const response = await fetch(`/api/thread/${threadId}/messages`, {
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
          setMessages(fetchedMessages, threadId);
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
  }, [threadId]);

  // Auto-resume stream if last message is a user message (indicates active stream)
  useEffect(() => {
    if (isLoadingMessages || isStreaming) return;

    const lastMessage = getLastMessage();

    // Check if last message is a user message with executionId
    if (
      lastMessage &&
      lastMessage.role === "user" &&
      lastMessage.metadata?.executionId
    ) {
      console.log(
        `Detected incomplete stream for executionId: ${lastMessage.metadata.executionId}`
      );
      console.log("Auto-resuming stream...");

      // Extract the user message text for resumption
      const userText =
        lastMessage.content.find((block) => block.type === "text")?.text || "";

      if (userText) {
        // Resume the stream with the executionId from the user message
        handleSendMessage(userText, undefined, {
          executionId: lastMessage.metadata.executionId,
          resumeAt: 0, // Start from beginning for now
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoadingMessages, messages.length]);

  // Handle message submission
  const handleSendMessage = useCallback(
    async (
      messageText: string,
      agentId?: string,
      resumeOptions?: { executionId: string; resumeAt?: number }
    ) => {
      if (!messageText.trim() || isStreaming) return;

      const userMessageId = `user-${Date.now()}`;
      const assistantMessageId = `assistant-${Date.now()}`;

      // Handle message setup based on whether we're resuming or starting new
      if (!resumeOptions) {
        // Determine agent name for metadata
        const agentName =
          agentId === "general-agent"
            ? "General Agent"
            : agentId === "dempster-shafer-agent"
            ? "Dempster Shafer Agent"
            : agentId || "General Agent";

        // Starting a new stream - add user and assistant messages
        addMessage(
          {
            id: userMessageId,
            role: "user",
            content: [{ type: "text", text: messageText }],
            metadata: {
              agentName: agentName,
              model: "Claude Sonnet 4.5",
            },
          },
          threadId
        );

        addMessage(
          {
            id: assistantMessageId,
            role: "assistant",
            content: [],
          },
          threadId
        );
      } else {
        // Resuming an existing stream
        // Check if there's already an assistant message after the last user message
        const lastMessage = getLastMessage();
        if (!lastMessage || lastMessage.role !== "assistant") {
          // No assistant message exists, add one
          addMessage(
            {
              id: assistantMessageId,
              role: "assistant",
              content: [],
            },
            threadId
          );
        }
      }

      // Start streaming with batched updates
      try {
        let currentContent: ContentBlock[] = [];
        let rafId: number | null = null;
        let pendingUpdate = false;

        const flushUpdate = () => {
          if (pendingUpdate) {
            updateLastAssistantMessage(currentContent, threadId);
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

        for await (const event of submitMessage(messageText, threadId, {
          ...resumeOptions,
          agentId,
        })) {
          currentContent = processStreamEvent(currentContent, event, threadId);
          scheduleUpdate();
        }

        // Final flush to ensure last update is applied
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
        }
        updateLastAssistantMessage(currentContent, threadId);
      } catch (error) {
        console.error("Error during streaming:", error);
      }
    },
    [
      isStreaming,
      addMessage,
      submitMessage,
      threadId,
      processStreamEvent,
      updateLastAssistantMessage,
      getLastMessage,
    ]
  );

  return (
    <SidebarProvider className="h-svh overflow-hidden" style={sidebarStyles}>
      <AppSidebar variant="inset" />
      <SidebarInset
        className={cn(
          "h-svh overflow-hidden md:peer-data-[variant=inset]:h-[calc(100svh-1rem)] transition-[margin,width] duration-300 ease-in-out",
          // Reduce horizontal gap by 50% (mr-1 instead of mr-2)
          "md:peer-data-[variant=inset]:mr-1",
          isAgentCollapsed && "md:peer-data-[variant=inset]:mr-1"
        )}
      >
        <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
          <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mx-2 data-[orientation=vertical]:h-4"
            />
            {isEditingTitle ? (
              <div className="flex items-center gap-2 flex-1">
                <Input
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="h-8 text-base font-medium max-w-md"
                  autoFocus
                  disabled={updateThread.isPending}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleSaveTitle}
                  disabled={updateThread.isPending || !editedTitle.trim()}
                  className="h-8"
                >
                  {updateThread.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckIcon className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleCancelEdit}
                  disabled={updateThread.isPending}
                  className="h-8"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2 group">
                <h1 className="text-base font-medium">
                  {thread.isLoading ? (
                    <span className="text-muted-foreground">Loading...</span>
                  ) : thread.data?.name ? (
                    thread.data.name
                  ) : (
                    "Thread"
                  )}
                </h1>
                {!thread.isLoading && thread.data?.name && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleStartEdit}
                    className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                )}
              </div>
            )}
          </div>
          <Button
            variant={"ghost"}
            size={"sm"}
            className="mr-2"
            onClick={() => setIsWorkspaceFilesOpen(true)}
            aria-label="Open workspace files"
          >
            <FilesIcon />
          </Button>
        </header>
        <div className="flex flex-1 flex-col overflow-hidden">
          <Conversation className="flex-1">
            <ConversationContent className="py-4">
              {isLoadingMessages ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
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
                                    "General Agent"}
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

                                const handleToolClick = () => {
                                  // Find the index of this tool in allStageConfigs
                                  const toolIndex = allStageConfigs.findIndex(
                                    (stage) => stage.id === block.toolCallId
                                  );

                                  if (toolIndex !== -1) {
                                    // Navigate to the tool stage
                                    setActiveStageIndex(toolIndex);
                                    // Enable manual selection to prevent auto-advancing
                                    setIsManualStageSelection(true);
                                    // Expand the agent view if collapsed
                                    setIsAgentCollapsed(false);
                                  }
                                };

                                return (
                                  <div
                                    key={idx}
                                    onClick={handleToolClick}
                                    className="inline-flex w-fit shrink-0 self-start items-center gap-4 bg-zinc-50 border px-2 py-1 rounded-md text-sm mt-1 mb-1 max-w-[300px] justify-between cursor-pointer hover:bg-zinc-100 transition-colors"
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
              <div className="flex justify-end mb-1">
                <TooltipProvider delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        className="hover:bg-zinc-50 cursor-pointer"
                        size="sm"
                        variant="ghost"
                        onClick={() => setIsAgentCollapsed((v) => !v)}
                      >
                        {isAgentCollapsed ? (
                          <Maximize2 className="p-0.5 -mr-1" />
                        ) : (
                          <Minimize2 className="p-0.5 -mr-1" />
                        )}
                        Agent View
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent className="dark px-2 py-1 text-xs">
                      {isAgentCollapsed
                        ? "Open agent's computer and task view (⌘L)"
                        : "Close agent's computer and current task view (⌘L)"}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <PromptInputWrapper
                isStreaming={isStreaming}
                onSendMessage={handleSendMessage}
              />
            </div>
          </div>
        </div>
      </SidebarInset>
      {/** Reserve space like sidebar-gap when expanded */}
      <div
        aria-hidden="true"
        className={cn(
          "hidden md:block transition-[width] duration-200 ease-linear",
          isAgentCollapsed ? "w-0" : "w-[var(--agent-width)] md:mr-3"
        )}
        style={agentStyles}
      />
      <ToolViewer
        currentStage={currentStage}
        allStageConfigs={allStageConfigs}
        activeStageIndex={activeStageIndex}
        onStageIndexChange={setActiveStageIndex}
        onManualSelectionChange={setIsManualStageSelection}
        isCollapsed={isAgentCollapsed}
        style={agentStyles}
      />
      {isWorkspaceFilesOpen && (
        <FileExplorerModal
          open={isWorkspaceFilesOpen}
          onOpenChange={setIsWorkspaceFilesOpen}
        />
      )}
    </SidebarProvider>
  );
}
