"use client";

import { AgentSelector } from "@/components/agent-selector";
import {
  PromptInput,
  PromptInputActionMenu,
  PromptInputBody,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { ModelSelector } from "@/components/model-selector";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { TeamSelector } from "@/components/team-selector";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Textarea } from "@/components/ui/textarea";
import { $api } from "@/lib/orpc";
import { useMutation } from "@tanstack/react-query";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function Page() {
  const [input, setInput] = useState("");
  const [selectedAgent, setSelectedAgent] = useState("general-agent");
  const [isLoading, setIsLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [threadName, setThreadName] = useState("");
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [selectedTeam, setSelectedTeam] = useState("");
  const router = useRouter();
  const createThreadAndExecuteMutation = useMutation(
    $api.threads.createThreadAndExecute.mutationOptions({})
  );
  const createThreadMutation = useMutation(
    $api.threads.createThread.mutationOptions({})
  );
  const createProjectMutation = useMutation(
    $api.projects.createProject.mutationOptions({})
  );

  const handleSubmit = async (message: { text?: string }) => {
    const query = message.text?.trim();
    if (!query || createThreadAndExecuteMutation.isPending) return;

    // If Research Team is selected, redirect to project page
    if (selectedAgent === "research") {
      const projectId = "cmgjfspv00000nom7voj8hh66";
      router.push(
        `/project/${projectId}?query=${encodeURIComponent(query)}&autorun=true`
      );
      return;
    }

    // Otherwise, create a thread for general agent
    try {
      setIsLoading(true);
      const thread = await createThreadAndExecuteMutation.mutateAsync({
        query,
        agentId: selectedAgent,
      });

      // Wait 2 seconds
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Navigate to thread page
      if (thread?.id) {
        router.push(`/thread/${thread.id}`);
      }

      setIsLoading(false);
    } catch (error) {
      console.error("Failed to create thread:", error);
    }
  };

  const handleCreateThread = async () => {
    const name = threadName.trim();
    if (!name || createThreadMutation.isPending) return;

    try {
      const thread = await createThreadMutation.mutateAsync({
        query: name,
      });

      // Close dialog and reset name
      setIsDialogOpen(false);
      setThreadName("");

      // Navigate to thread page
      if (thread?.id) {
        router.push(`/thread/${thread.id}`);
      }
    } catch (error) {
      console.error("Failed to create thread:", error);
    }
  };

  const handleCreateProject = async () => {
    const name = projectName.trim();
    const description = projectDescription.trim();
    if (
      !name ||
      !description ||
      !selectedTeam ||
      createProjectMutation.isPending
    )
      return;

    try {
      const project = await createProjectMutation.mutateAsync({
        name,
        description,
        teamId: selectedTeam,
      });

      // Close dialog and reset form
      setIsProjectDialogOpen(false);
      setProjectName("");
      setProjectDescription("");
      setSelectedTeam("");

      // Navigate to project page
      if (project?.id) {
        router.push(`/project/${project.id}`);
      }
    } catch (error) {
      console.error("Failed to create project:", error);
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
        <div className="flex flex-1 flex-col justify-center items-center">
          <Image
            src={"/amazon.png"}
            width={100}
            height={100}
            alt="Amazon Logo"
            className="mb-4"
          />
          <div className="p-3 w-[700px]">
            <div className="relative bg-background/95 px-2 pb-2 pt-0 backdrop-blur supports-[backdrop-filter]:bg-background/75">
              <div className="p-1 bg-zinc-50 border rounded-2xl">
                <PromptInput onSubmit={handleSubmit} className="relative">
                  <PromptInputBody>
                    {/* <PromptInputAttachments>
                      {(attachment) => (
                        <PromptInputAttachment data={attachment} />
                      )}
                    </PromptInputAttachments> */}
                    <PromptInputTextarea
                      onChange={(e) => setInput(e.target.value)}
                      value={input}
                      placeholder="What would you like to research?"
                      disabled={isLoading}
                    />
                  </PromptInputBody>
                  <PromptInputToolbar>
                    <PromptInputTools>
                      <PromptInputActionMenu>
                        {/* <PromptInputActionMenuTrigger />
                        <PromptInputActionMenuContent>
                          <PromptInputActionAddAttachments />
                        </PromptInputActionMenuContent> */}
                      </PromptInputActionMenu>
                    </PromptInputTools>
                    <div className="flex items-center gap-2">
                      <AgentSelector
                        defaultValue={selectedAgent}
                        onValueChange={setSelectedAgent}
                      />
                      <ModelSelector />
                      <PromptInputSubmit
                        status={isLoading ? "submitted" : "ready"}
                        disabled={isLoading}
                      />
                    </div>
                  </PromptInputToolbar>
                </PromptInput>
              </div>
            </div>
            <div className="flex px-3 mt-2">
              <Button
                className="w-full border hover:bg-zinc-200 hover:cursor-pointer"
                variant={"secondary"}
                onClick={() => setIsDialogOpen(true)}
              >
                Create Thread
              </Button>
              {/* <Button
                className="flex flex-1 border hover:bg-zinc-200 hover:cursor-pointer"
                variant={"secondary"}
                onClick={() => setIsProjectDialogOpen(true)}
                disabled={true} // temporarily disable "Create Project"
              >
                Create Project
              </Button> */}
            </div>
          </div>
        </div>
      </SidebarInset>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Thread</DialogTitle>
            <DialogDescription>
              Enter a name for your new thread. You can start chatting once it's
              created.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Thread Name</Label>
              <Input
                id="name"
                placeholder="Enter thread name..."
                value={threadName}
                onChange={(e) => setThreadName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleCreateThread();
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDialogOpen(false);
                setThreadName("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateThread}
              disabled={!threadName.trim() || createThreadMutation.isPending}
            >
              {createThreadMutation.isPending ? "Creating..." : "Create Thread"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isProjectDialogOpen} onOpenChange={setIsProjectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Project</DialogTitle>
            <DialogDescription>
              Enter details for your new project. Select a team to work on this
              project.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="project-name">Project Name</Label>
              <Input
                id="project-name"
                placeholder="Enter project name..."
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="project-description">Description</Label>
              <Textarea
                id="project-description"
                placeholder="Enter project description..."
                value={projectDescription}
                onChange={(e) => setProjectDescription(e.target.value)}
                rows={4}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="project-team">Team</Label>
              <TeamSelector
                defaultValue={selectedTeam}
                onValueChange={setSelectedTeam}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsProjectDialogOpen(false);
                setProjectName("");
                setProjectDescription("");
                setSelectedTeam("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateProject}
              disabled={
                !projectName.trim() ||
                !projectDescription.trim() ||
                !selectedTeam ||
                createProjectMutation.isPending
              }
            >
              {createProjectMutation.isPending
                ? "Creating..."
                : "Create Project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}
