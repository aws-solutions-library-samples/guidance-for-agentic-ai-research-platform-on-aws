"use client";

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
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Textarea } from "@/components/ui/textarea";
import { CheckIcon, ClockIcon, LayoutListIcon, Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CSSProperties, JSX, useEffect, useRef, useState } from "react";

export default function Page(): JSX.Element {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<{
    title: string;
    prompt: string;
  } | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const handleTaskClick = (title: string, prompt: string) => {
    setSelectedTask({ title, prompt });
    setIsModalOpen(true);
  };
  const sidebarStyles = {
    "--sidebar-width": "calc(var(--spacing) * 72)",
    "--header-height": "calc(var(--spacing) * 12)",
  } as CSSProperties;

  // Auto-scroll to bottom on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector(
          "[data-radix-scroll-area-viewport]"
        );
        if (viewport) {
          // @ts-ignore - viewport will be the internal scrollable element
          viewport.scrollTop = viewport.scrollHeight;
        }
      }
    }, 100);

    return () => clearTimeout(timer);
  }, []);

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
          <div className="flex-1 overflow-hidden">
            <ScrollArea className="h-full" ref={scrollAreaRef}>
              <div className="flex flex-col justify-end min-h-full py-4">
                <div className="flex px-5 w-full justify-end">
                  <div className="justify-end">
                    <div className="border p-2 font-medium rounded-md bg-zinc-50 text-sm">
                      Research me the top 10 edge-based AI workloads from a data
                      creation and data storage perspective, do a competitive
                      analysis, forecast the market and generate a workload
                      comparison matrix and data diagrams.
                    </div>
                    <div className="flex justify-end">
                      <div className="border rounded-sm w-[232px] mt-1 text-xs p-1 flex">
                        Orchestrator{" "}
                        <Separator orientation="vertical" className="mx-2" />
                        <Image
                          src={"/claude.png"}
                          alt="Claude"
                          width={15}
                          height={15}
                          className="mr-1.5"
                        />
                        Claude Sonnet 4.5
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex px-5 w-full justify-start mt-8">
                  <div className="text-sm bg-zinc-50 border px-3 p-1 rounded-md flex items-center gap-5">
                    Creating tasks{" "}
                    <div>
                      <CheckIcon className="w-4 h-4 text-green-600" />
                    </div>
                  </div>
                </div>
                <div className="flex px-5 w-full justify-start mt-4">
                  <div className="text-sm bg-zinc-50 border px-3 p-1 rounded-md flex items-center gap-5">
                    Analyzing tasks{" "}
                    <div>
                      <CheckIcon className="w-4 h-4 text-green-600" />
                    </div>
                  </div>
                </div>
                <div className="flex px-5 w-full justify-start mt-4">
                  <div className="justify-start text-sm max-w-[80%]">
                    I've created a comprehensive plan with 10 specialized tasks
                    distributed across your research team. Each task is designed
                    to address specific aspects of edge-based AI workloads from
                    data creation and storage perspectives. Would you like me to
                    proceed with this plan?
                  </div>
                </div>
                <div className="flex px-5 w-full justify-end mt-8">
                  <div className="justify-end">
                    <div className="border p-2 font-medium rounded-md bg-zinc-50 text-sm">
                      Yes confirmed.
                    </div>
                  </div>
                </div>
                <div className="flex px-5 w-full justify-start mt-8">
                  <div className="justify-start text-sm max-w-[80%]">
                    Submitting task execution to agent team.
                  </div>
                </div>
                <div className="flex px-5 w-full justify-start mt-4">
                  <div className="text-sm bg-zinc-50 border px-3 p-1 rounded-md flex items-center gap-5">
                    Beginning Task Execution{" "}
                    <div>
                      <CheckIcon className="w-4 h-4 text-green-600" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex px-5 w-full justify-end mt-8">
                <div className="text-sm bg-zinc-50 border px-3 p-1 rounded-md flex gap-2 flex-col">
                  <div className="font-medium flex gap-2 items-center">
                    T1: Market Analysis Completed{" "}
                    <CheckIcon className="w-4 h-4 text-green-600" />
                  </div>
                  <div>
                    Comprehensive analysis of the top 10 Edge-based AI workloads
                    from data creation and storage perspectives has been
                    completed.
                  </div>
                </div>
              </div>
              <div className="flex px-5 w-full justify-start mt-8">
                <div className="justify-start text-sm max-w-[80%]">
                  I'll analyze the completed work by Deep Research Agent from
                  Task 1.
                </div>
              </div>
              <div className="flex px-5 w-full justify-start mt-4">
                <div className="text-sm bg-zinc-50 border px-3 p-1 rounded-md flex items-center gap-5">
                  Review Work{" "}
                  <div>
                    <CheckIcon className="w-4 h-4 text-green-600" />
                  </div>
                </div>
              </div>
              <div className="flex px-5 w-full justify-start mt-4">
                <div className="justify-start text-sm max-w-[80%]">
                  Report is correct, I'll start tasks T2 and T3.
                </div>
              </div>
              <div className="flex px-5 w-full justify-start mt-4 mb-8">
                <div className="text-sm bg-zinc-50 border px-3 p-1 rounded-md flex items-center gap-5">
                  Starting tasks T2 and T3{" "}
                  <div>
                    <CheckIcon className="w-4 h-4 text-green-600" />
                  </div>
                </div>
              </div>
              <ScrollBar orientation="vertical" />
            </ScrollArea>
          </div>
          <div className="relative bg-background/95 px-4 pb-2 pt-0 backdrop-blur supports-[backdrop-filter]:bg-background/75">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 left-0 right-0 h-6 z-10 bg-gradient-to-t from-background/95 to-transparent supports-[backdrop-filter]:from-background/75"
            />
            <div className="p-1 bg-zinc-50 border rounded-2xl">
              <PromptInput onSubmit={() => {}} className="relative shadow-none">
                <PromptInputBody>
                  <PromptInputAttachments>
                    {(attachment) => (
                      <PromptInputAttachment data={attachment} />
                    )}
                  </PromptInputAttachments>
                  <PromptInputTextarea
                    onChange={(e) => {}}
                    value={""}
                    placeholder="Coordinate your team..."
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
                    <PromptInputSubmit disabled={false} status={"ready"} />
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
            <h1 className="text-base font-medium">Research Team</h1>
          </div>
        </header>
        <div className="flex-1 overflow-auto p-2">
          <ScrollArea className="w-full">
            <div className="flex gap-4 items-start pb-4">
              <div className="bg-zinc-50/50 flex flex-col p-2 rounded-lg border min-w-[280px] max-w-[320px] flex-shrink-0">
                <div className="flex items-center gap-1.5 font-medium text-md mt-2 ml-1">
                  <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                  Deep Research Agent
                </div>
                <Link href={"/thread-alt"}>
                  <div className="border rounded-md mt-4 bg-white shadow-xs">
                    <div className="p-2">
                      <div className="mb-3 flex justify-between">
                        <div className="flex items-center gap-1">
                          <LayoutListIcon
                            className="w-3.5 h-3.5"
                            strokeWidth={1.5}
                          />
                          <div className="font-light text-xs">SCO-001</div>
                        </div>
                        <div className="text-muted-foreground text-xs font-light">
                          Oct 1, 5:42 PM
                        </div>
                      </div>
                      <div className="font-semibold">T1: Market Analysis</div>
                      <div className="font-semibold text-xs mt-2">
                        Objective
                      </div>
                      <div className="text-xs font-light mt-1">
                        Conduct comprehensive research on current edge computing
                        market trends, identifying the fastest-growing AI
                        workload categories and their data requirements across
                        industries like manufacturing, healthcare, and
                        autonomous vehicles.
                      </div>
                    </div>
                    <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                      <div className="flex items-center gap-1 text-sm font-medium py-1">
                        <CheckIcon className="w-4 h-4 text-green-500" />
                        Completed
                        <div className="text-sm text-muted-foreground">
                          (12m 19s)
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
                <div className="border rounded-md mt-4 bg-white shadow-xs">
                  <div className="p-2">
                    <div className="mb-3 flex justify-between">
                      <div className="flex items-center gap-1">
                        <LayoutListIcon
                          className="w-3.5 h-3.5"
                          strokeWidth={1.5}
                        />
                        <div className="font-light text-xs">SCO-002</div>
                      </div>
                      <div className="text-muted-foreground text-xs font-light">
                        Oct 1, 5:43 PM
                      </div>
                    </div>
                    <div className="font-semibold">
                      T2: Technical Literature Review
                    </div>
                    <div className="font-semibold text-xs mt-2">Objective</div>
                    <div className="text-xs font-light mt-1">
                      Analyze recent academic papers and industry whitepapers on
                      edge AI architectures, focusing on data pipeline
                      optimization and storage solutions for latency-sensitive
                      applications.
                    </div>
                  </div>
                  <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                    <div className="flex items-center gap-1 text-sm font-medium py-1">
                      <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                      In Progress
                    </div>
                  </div>
                </div>
                <div className="border rounded-md mt-4 bg-white shadow-xs">
                  <div className="p-2">
                    <div className="mb-3 flex justify-between">
                      <div className="flex items-center gap-1">
                        <LayoutListIcon
                          className="w-3.5 h-3.5"
                          strokeWidth={1.5}
                        />
                        <div className="font-light text-xs">SCO-003</div>
                      </div>
                      <div className="text-muted-foreground text-xs font-light">
                        Oct 1, 5:44 PM
                      </div>
                    </div>
                    <div className="font-semibold">
                      T3: Competitive Landscape
                    </div>
                    <div className="font-semibold text-xs mt-2">Objective</div>
                    <div className="text-xs font-light mt-1">
                      Research major edge AI platform providers (NVIDIA, Intel,
                      AWS Wavelength) and their flagship workload
                      implementations, documenting data handling strategies and
                      storage architectures.
                    </div>
                  </div>
                  <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                    <div className="flex items-center gap-1 text-sm font-medium py-1">
                      <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                      In Progress
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-zinc-50/50 flex flex-col p-2 rounded-lg border min-w-[280px] max-w-[320px] flex-shrink-0">
                <div className="flex items-center gap-1.5 font-medium text-md mt-2 ml-1">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  Document Agent
                </div>
                <div
                  className="border rounded-md mt-4 bg-white shadow-xs cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() =>
                    handleTaskClick(
                      "T4: Executive Summary Creation",
                      "Objective: Synthesize research findings into a structured executive brief highlighting the top 10 edge AI workloads, their data characteristics, and storage implications for C-level stakeholders."
                    )
                  }
                >
                  <div className="p-2">
                    <div className="mb-3 flex justify-between">
                      <div className="flex items-center gap-1">
                        <LayoutListIcon
                          className="w-3.5 h-3.5"
                          strokeWidth={1.5}
                        />
                        <div className="font-light text-xs">SCO-004</div>
                      </div>
                      <div className="text-muted-foreground text-xs font-light">
                        Oct 1, 5:45 PM
                      </div>
                    </div>
                    <div className="font-semibold">
                      T4: Executive Summary Creation
                    </div>
                    <div className="font-semibold text-xs mt-2">Objective</div>
                    <div className="text-xs font-light mt-1">
                      Synthesize research findings into a structured executive
                      brief highlighting the top 10 edge AI workloads, their
                      data characteristics, and storage implications for C-level
                      stakeholders.
                    </div>
                  </div>
                  <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                    <div className="flex items-center gap-1 text-sm font-medium py-1">
                      <ClockIcon className="w-4 h-4 text-gray-400" />
                      Queued
                    </div>
                  </div>
                </div>
                <div
                  className="border rounded-md mt-4 bg-white shadow-xs cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() =>
                    handleTaskClick(
                      "T5: Technical Specifications Document",
                      "Objective: Create detailed documentation of data flow patterns, storage requirements, and performance metrics for each identified workload category."
                    )
                  }
                >
                  <div className="p-2">
                    <div className="mb-3 flex justify-between">
                      <div className="flex items-center gap-1">
                        <LayoutListIcon
                          className="w-3.5 h-3.5"
                          strokeWidth={1.5}
                        />
                        <div className="font-light text-xs">SCO-005</div>
                      </div>
                      <div className="text-muted-foreground text-xs font-light">
                        Oct 1, 5:46 PM
                      </div>
                    </div>
                    <div className="font-semibold">
                      T5: Technical Specifications Document
                    </div>
                    <div className="font-semibold text-xs mt-2">Objective</div>
                    <div className="text-xs font-light mt-1">
                      Create detailed documentation of data flow patterns,
                      storage requirements, and performance metrics for each
                      identified workload category.
                    </div>
                  </div>
                  <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                    <div className="flex items-center gap-1 text-sm font-medium py-1">
                      <ClockIcon className="w-4 h-4 text-gray-400" />
                      Queued
                    </div>
                  </div>
                </div>
                <div
                  className="border rounded-md mt-4 bg-white shadow-xs cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() =>
                    handleTaskClick(
                      "T6: Regulatory Compliance Report",
                      "Objective: Document data governance, privacy, and compliance considerations for edge AI workloads across different industries and geographic regions."
                    )
                  }
                >
                  <div className="p-2">
                    <div className="mb-3 flex justify-between">
                      <div className="flex items-center gap-1">
                        <LayoutListIcon
                          className="w-3.5 h-3.5"
                          strokeWidth={1.5}
                        />
                        <div className="font-light text-xs">SCO-006</div>
                      </div>
                      <div className="text-muted-foreground text-xs font-light">
                        Oct 1, 5:47 PM
                      </div>
                    </div>
                    <div className="font-semibold">
                      T6: Regulatory Compliance Report
                    </div>
                    <div className="font-semibold text-xs mt-2">Objective</div>
                    <div className="text-xs font-light mt-1">
                      Document data governance, privacy, and compliance
                      considerations for edge AI workloads across different
                      industries and geographic regions.
                    </div>
                  </div>
                  <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                    <div className="flex items-center gap-1 text-sm font-medium py-1">
                      <ClockIcon className="w-4 h-4 text-gray-400" />
                      Queued
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-zinc-50/50 flex flex-col p-2 rounded-lg border min-w-[280px] max-w-[320px] flex-shrink-0">
                <div className="flex items-center gap-1.5 font-medium text-md mt-2 ml-1">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  PowerPoint Agent
                </div>
                <div
                  className="border rounded-md mt-4 bg-white shadow-xs cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() =>
                    handleTaskClick(
                      "T7: Workload Comparison Matrix",
                      "Objective: Design visual slides comparing the top 10 workloads across dimensions like data velocity, storage needs, processing requirements, and real-time constraints."
                    )
                  }
                >
                  <div className="p-2">
                    <div className="mb-3 flex justify-between">
                      <div className="flex items-center gap-1">
                        <LayoutListIcon
                          className="w-3.5 h-3.5"
                          strokeWidth={1.5}
                        />
                        <div className="font-light text-xs">SCO-007</div>
                      </div>
                      <div className="text-muted-foreground text-xs font-light">
                        Oct 1, 5:48 PM
                      </div>
                    </div>
                    <div className="font-semibold">
                      T7: Workload Comparison Matrix
                    </div>
                    <div className="font-semibold text-xs mt-2">Objective</div>
                    <div className="text-xs font-light mt-1">
                      Design visual slides comparing the top 10 workloads across
                      dimensions like data velocity, storage needs, processing
                      requirements, and real-time constraints.
                    </div>
                  </div>
                  <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                    <div className="flex items-center gap-1 text-sm font-medium py-1">
                      <ClockIcon className="w-4 h-4 text-gray-400" />
                      Queued
                    </div>
                  </div>
                </div>
                <div
                  className="border rounded-md mt-4 bg-white shadow-xs cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() =>
                    handleTaskClick(
                      "T8: Data Architecture Diagrams",
                      "Objective: Create presentation slides with technical diagrams showing data creation, processing, and storage flows for each major edge AI workload category."
                    )
                  }
                >
                  <div className="p-2">
                    <div className="mb-3 flex justify-between">
                      <div className="flex items-center gap-1">
                        <LayoutListIcon
                          className="w-3.5 h-3.5"
                          strokeWidth={1.5}
                        />
                        <div className="font-light text-xs">SCO-008</div>
                      </div>
                      <div className="text-muted-foreground text-xs font-light">
                        Oct 1, 5:49 PM
                      </div>
                    </div>
                    <div className="font-semibold">
                      T8: Data Architecture Diagrams
                    </div>
                    <div className="font-semibold text-xs mt-2">Objective</div>
                    <div className="text-xs font-light mt-1">
                      Create presentation slides with technical diagrams showing
                      data creation, processing, and storage flows for each
                      major edge AI workload category.
                    </div>
                  </div>
                  <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                    <div className="flex items-center gap-1 text-sm font-medium py-1">
                      <ClockIcon className="w-4 h-4 text-gray-400" />
                      Queued
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-zinc-50/50 flex flex-col p-2 rounded-lg border min-w-[280px] max-w-[320px] flex-shrink-0">
                <div className="flex items-center gap-1.5 font-medium text-md mt-2 ml-1">
                  <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                  Developer Agent
                </div>
                <div
                  className="border rounded-md mt-4 bg-white shadow-xs cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() =>
                    handleTaskClick(
                      "T9: Data Pipeline Prototypes",
                      "Objective: Develop code samples demonstrating data ingestion, processing, and storage patterns for 3-4 representative edge AI workloads (e.g., computer vision, predictive maintenance)."
                    )
                  }
                >
                  <div className="p-2">
                    <div className="mb-3 flex justify-between">
                      <div className="flex items-center gap-1">
                        <LayoutListIcon
                          className="w-3.5 h-3.5"
                          strokeWidth={1.5}
                        />
                        <div className="font-light text-xs">SCO-009</div>
                      </div>
                      <div className="text-muted-foreground text-xs font-light">
                        Oct 1, 5:50 PM
                      </div>
                    </div>
                    <div className="font-semibold">
                      T9: Data Pipeline Prototypes
                    </div>
                    <div className="font-semibold text-xs mt-2">Objective</div>
                    <div className="text-xs font-light mt-1">
                      Develop code samples demonstrating data ingestion,
                      processing, and storage patterns for 3-4 representative
                      edge AI workloads (e.g., computer vision, predictive
                      maintenance).
                    </div>
                  </div>
                  <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                    <div className="flex items-center gap-1 text-sm font-medium py-1">
                      <ClockIcon className="w-4 h-4 text-gray-400" />
                      Queued
                    </div>
                  </div>
                </div>
                <div
                  className="border rounded-md mt-4 bg-white shadow-xs cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() =>
                    handleTaskClick(
                      "T10: Storage Optimization Scripts",
                      "Objective: Create utility scripts and configuration templates for optimizing data storage strategies across different edge deployment scenarios, including code for data compression, caching, and synchronization."
                    )
                  }
                >
                  <div className="p-2">
                    <div className="mb-3 flex justify-between">
                      <div className="flex items-center gap-1">
                        <LayoutListIcon
                          className="w-3.5 h-3.5"
                          strokeWidth={1.5}
                        />
                        <div className="font-light text-xs">SCO-010</div>
                      </div>
                      <div className="text-muted-foreground text-xs font-light">
                        Oct 1, 5:51 PM
                      </div>
                    </div>
                    <div className="font-semibold">
                      T10: Storage Optimization Scripts
                    </div>
                    <div className="font-semibold text-xs mt-2">Objective</div>
                    <div className="text-xs font-light mt-1">
                      Create utility scripts and configuration templates for
                      optimizing data storage strategies across different edge
                      deployment scenarios, including code for data compression,
                      caching, and synchronization.
                    </div>
                  </div>
                  <div className="bg-zinc-50 mt-2 rounded-b-lg p-2 border-t">
                    <div className="flex items-center gap-1 text-sm font-medium py-1">
                      <ClockIcon className="w-4 h-4 text-gray-400" />
                      Queued
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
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
