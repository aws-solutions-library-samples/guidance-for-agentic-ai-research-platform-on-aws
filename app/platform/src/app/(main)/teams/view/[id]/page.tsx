"use client";

import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { CircleNotchIcon } from "@phosphor-icons/react";
import { IconDownload } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrainIcon, ChevronRight, SettingsIcon, UsersIcon } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
  const { id } = useParams();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const team = useQuery(
    $api.teams.getTeam.queryOptions({ input: { id: id as string } })
  );

  const updateTeam = useMutation($api.teams.updateTeam.mutationOptions({}));
  const deleteTeam = useMutation($api.teams.deleteTeam.mutationOptions({}));
  const addAgentToTeam = useMutation(
    $api.teams.addAgentToTeam.mutationOptions({})
  );
  const removeAgentFromTeam = useMutation(
    $api.teams.removeAgentFromTeam.mutationOptions({})
  );

  const form = useForm<TeamFormData>({
    resolver: zodResolver(teamFormSchema),
    defaultValues: {
      name: "",
      description: "",
      orchestratorPrompt: "",
      agentIds: [],
    },
  });

  // Track initial agent IDs to detect changes
  const [initialAgentIds, setInitialAgentIds] = useState<string[]>([]);

  // Load team data into form when available
  useEffect(() => {
    if (team.data) {
      const agentIds = team.data.teamAgents.map((ta) => ta.agent.id);
      setInitialAgentIds(agentIds);
      form.reset({
        name: team.data.name,
        description: team.data.description || "",
        orchestratorPrompt: team.data.orchestratorPrompt,
        agentIds,
      });
    }
  }, [team.data, form]);

  const onSubmit = async (data: TeamFormData) => {
    console.log("Form submitted:", data);

    // Update team basic info
    await updateTeam.mutateAsync({
      id: id as string,
      name: data.name,
      description: data.description,
      orchestratorPrompt: data.orchestratorPrompt,
      public: false,
    });

    // Handle agent membership changes
    const currentAgentIds = data.agentIds;
    const agentsToAdd = currentAgentIds.filter(
      (agentId) => !initialAgentIds.includes(agentId)
    );
    const agentsToRemove = initialAgentIds.filter(
      (agentId) => !currentAgentIds.includes(agentId)
    );

    // Add new agents
    for (const agentId of agentsToAdd) {
      await addAgentToTeam.mutateAsync({
        teamId: id as string,
        agentId,
      });
    }

    // Remove agents
    for (const agentId of agentsToRemove) {
      await removeAgentFromTeam.mutateAsync({
        teamId: id as string,
        agentId,
      });
    }

    // Update initial agent IDs
    setInitialAgentIds(currentAgentIds);

    // Invalidate queries to refresh the data
    await queryClient.invalidateQueries({
      queryKey: $api.teams.getTeam.queryKey({ input: { id: id as string } }),
    });
    await queryClient.invalidateQueries({
      queryKey: $api.teams.listTeams.queryKey({ input: { public: false } }),
    });

    toast.success(`Team, ${data.name}, has been successfully updated!`);
  };

  const handleDelete = async () => {
    try {
      await deleteTeam.mutateAsync({
        id: id as string,
      });

      // Invalidate the teams list
      await queryClient.invalidateQueries({
        queryKey: $api.teams.listTeams.queryKey({ input: { public: false } }),
      });

      toast.success("Team deleted successfully!");

      // Close dialog and redirect to teams page
      setDeleteDialogOpen(false);
      router.push("/teams");
    } catch (error) {
      toast.error("Failed to delete team");
      console.error("Delete error:", error);
    }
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
            <h1 className="text-base font-medium">
              {team.data?.name || "Loading..."}
            </h1>
          </div>
        </header>
        <div className="flex flex-1 flex-col">
          {team.isLoading ? (
            <div className="flex items-center justify-center p-8 h-full">
              <div className="flex flex-col items-center gap-3">
                <CircleNotchIcon className="h-6 w-6 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Loading team...</p>
              </div>
            </div>
          ) : (
            <>
              <div className="px-4 pt-2 text-sm text-muted-foreground flex w-full justify-between items-center">
                <div className="flex items-center gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="text-black font-medium text-lg">
                        {form.watch("name")?.trim() || "Untitled Team"}
                      </div>
                    </div>
                    <span>
                      Configure your team's capabilities and behavior.
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size={"icon"} variant={"outline"}>
                    <IconDownload />
                  </Button>
                  <Button
                    variant={"destructive"}
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    Delete Team
                  </Button>
                  <Button onClick={form.handleSubmit(onSubmit)}>
                    Update Team
                  </Button>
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
            </>
          )}
        </div>
      </SidebarInset>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Team</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{team.data?.name}"? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deleteTeam.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteTeam.isPending}
            >
              {deleteTeam.isPending ? "Deleting..." : "Delete Team"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}
