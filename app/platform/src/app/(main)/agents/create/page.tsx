"use client";

import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { $api } from "@/lib/orpc";
import { zodResolver } from "@hookform/resolvers/zod";
import { IconDownload } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import {
  BookIcon,
  BrainIcon,
  ChevronRight,
  FilesIcon,
  SettingsIcon,
  WrenchIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import { toast } from "sonner";
import { z } from "zod";
import ComputeFileSystemTab from "./_components/compute-file-system";
import GeneralTab from "./_components/general";
import InstructionsTab from "./_components/instructions";
import KnowledgeTab from "./_components/knowledge";
import ToolsTab from "./_components/tools";

export const modelOptions = [
  { id: "claude-sonnet-4.5", name: "Claude Sonnet 4.5", image: "/claude.png" },
  { id: "claude-opus-4.1", name: "Claude Haiku 4.5", image: "/claude.png" },
] as const;

const agentFormSchema = z.object({
  name: z.string().min(1, "Agent name is required"),
  description: z.string().min(1, "Agent description is required"),
  preferredModel: z.enum([
    "claude-sonnet-4.5",
    "claude-opus-4.1",
    "amazon-nova-pro-1",
    "amazon-nova-premier-1",
    "gpt-oss-120b",
  ]),
  systemPrompt: z.string().min(1, "Agent system prompt is required"),
  structuredOutput: z.object({
    enabled: z.boolean(),
    schema: z.string(),
  }),
  tools: z.array(z.string()),
  computeAccess: z.boolean(),
});

export type AgentFormData = z.infer<typeof agentFormSchema>;

export default function Page() {
  const createAgent = useMutation($api.agents.createAgent.mutationOptions({}));
  const router = useRouter();

  const form = useForm<AgentFormData>({
    resolver: zodResolver(agentFormSchema),
    defaultValues: {
      name: "",
      description: "",
      preferredModel: "claude-sonnet-4.5",
      systemPrompt: "",
      structuredOutput: {
        enabled: false,
        schema: "",
      },
      tools: [],
      computeAccess: false,
    },
  });

  const onSubmit = async (data: AgentFormData) => {
    console.log("Form submitted:", data);
    await createAgent.mutateAsync({
      name: data.name,
      description: data.description,
      public: false,
      config: {
        preferredModel: data.preferredModel,
        systemPrompt: data.systemPrompt,
        computeAccess: data.computeAccess,
        tools: data.tools,
      },
    });
    toast.success(`Agent, ${data.name}, has been successfully created!`);
    router.push("/agents");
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
            <h1
              className="text-base font-medium text-zinc-400 hover:text-zinc-700 cursor-pointer"
              onClick={() => {
                router.push("/agents");
              }}
            >
              Agents
            </h1>
            <ChevronRight className="w-4 h-4" />
            <h1 className="text-base font-medium">New Agent</h1>
          </div>
        </header>
        <div className="flex flex-1 flex-col">
          <div className="px-4 pt-2 text-sm text-muted-foreground flex w-full justify-between items-center">
            <div className="flex items-center gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <div className="text-black font-medium text-lg">
                    {form.watch("name")?.trim() || "Untitled Agent"}
                  </div>
                </div>
                <span>Configure your agent's capabilities and behavior.</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size={"icon"} variant={"outline"}>
                <IconDownload />
              </Button>
              <Button onClick={form.handleSubmit(onSubmit)}>Save Agent</Button>
            </div>
          </div>
          <Form {...form}>
            <Tabs defaultValue="tab-1" className="px-2 mt-4">
              <div className="bg-zinc-50 rounded-md border flex items-center mb-3">
                <ScrollArea>
                  <TabsList className="gap-1 bg-transparent p-2">
                    <TabsTrigger
                      value="tab-1"
                      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-full data-[state=active]:shadow-none"
                    >
                      <SettingsIcon
                        className="-ms-0.5 me-1.5 opacity-60"
                        size={16}
                        aria-hidden="true"
                      />
                      General
                    </TabsTrigger>
                    <TabsTrigger
                      value="tab-2"
                      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-full data-[state=active]:shadow-none"
                    >
                      <BrainIcon
                        className="-ms-0.5 me-1.5 opacity-60"
                        size={16}
                        aria-hidden="true"
                      />
                      Instructions
                    </TabsTrigger>
                    <TabsTrigger
                      value="tab-3"
                      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-full data-[state=active]:shadow-none"
                    >
                      <WrenchIcon
                        className="-ms-0.5 me-1.5 opacity-60"
                        size={16}
                        aria-hidden="true"
                      />
                      Tools
                    </TabsTrigger>
                    <TabsTrigger
                      value="tab-4"
                      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-full data-[state=active]:shadow-none"
                    >
                      <BookIcon
                        className="-ms-0.5 me-1.5 opacity-60"
                        size={16}
                        aria-hidden="true"
                      />
                      Knowledge
                    </TabsTrigger>
                    <TabsTrigger
                      value="tab-5"
                      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-full data-[state=active]:shadow-none"
                    >
                      <FilesIcon
                        className="-ms-0.5 me-1.5 opacity-60"
                        size={16}
                        aria-hidden="true"
                      />
                      Compute & File System
                    </TabsTrigger>
                  </TabsList>
                  <ScrollBar orientation="horizontal" />
                </ScrollArea>
              </div>
              <GeneralTab form={form} />
              <InstructionsTab form={form} />
              <ToolsTab form={form} />
              <KnowledgeTab form={form} />
              <ComputeFileSystemTab form={form} />
            </Tabs>
          </Form>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
