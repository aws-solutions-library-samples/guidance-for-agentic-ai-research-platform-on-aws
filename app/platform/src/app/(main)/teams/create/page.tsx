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
import { BrainIcon, ChevronRight, SettingsIcon, UsersIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import { toast } from "sonner";
import { z } from "zod";
import GeneralTab from "./_components/general";
import InstructionsTab from "./_components/instructions";
import TeamMembersTab from "./_components/team-members";

const teamFormSchema = z.object({
  name: z.string().min(1, "Team name is required"),
  description: z.string().min(1, "Team description is required"),
  orchestratorPrompt: z.string().min(1, "Orchestrator prompt is required"),
  agentIds: z.array(z.string()).min(1, "At least one agent is required"),
});

export type TeamFormData = z.infer<typeof teamFormSchema>;

export default function Page() {
  const createTeam = useMutation($api.teams.createTeam.mutationOptions({}));
  const router = useRouter();

  const form = useForm<TeamFormData>({
    resolver: zodResolver(teamFormSchema),
    defaultValues: {
      name: "",
      description: "",
      orchestratorPrompt: "",
      agentIds: [],
    },
  });

  const onSubmit = async (data: TeamFormData) => {
    console.log("Form submitted:", data);
    await createTeam.mutateAsync({
      name: data.name,
      description: data.description,
      orchestratorPrompt: data.orchestratorPrompt,
      public: false,
      agentIds: data.agentIds,
    });
    toast.success(`Team, ${data.name}, has been successfully created!`);
    router.push("/teams");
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
                router.push("/teams");
              }}
            >
              Teams
            </h1>
            <ChevronRight className="w-4 h-4" />
            <h1 className="text-base font-medium">New Team</h1>
          </div>
        </header>
        <div className="flex flex-1 flex-col">
          <div className="px-4 pt-2 text-sm text-muted-foreground flex w-full justify-between items-center">
            <div className="flex items-center gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <div className="text-black font-medium text-lg">
                    {form.watch("name")?.trim() || "Untitled Team"}
                  </div>
                </div>
                <span>Configure your team's capabilities and behavior.</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size={"icon"} variant={"outline"}>
                <IconDownload />
              </Button>
              <Button onClick={form.handleSubmit(onSubmit)}>Save Team</Button>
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
                      Orchestrator
                    </TabsTrigger>
                    <TabsTrigger
                      value="tab-3"
                      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-full data-[state=active]:shadow-none"
                    >
                      <UsersIcon
                        className="-ms-0.5 me-1.5 opacity-60"
                        size={16}
                        aria-hidden="true"
                      />
                      Team Members
                    </TabsTrigger>
                  </TabsList>
                  <ScrollBar orientation="horizontal" />
                </ScrollArea>
              </div>
              <GeneralTab form={form} />
              <InstructionsTab form={form} />
              <TeamMembersTab form={form} />
            </Tabs>
          </Form>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
