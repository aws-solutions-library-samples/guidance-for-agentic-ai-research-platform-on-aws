"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { TabsContent } from "@/components/ui/tabs";
import { $api } from "@/lib/orpc";
import { cn } from "@/lib/utils";
import { CircleNotchIcon } from "@phosphor-icons/react";
import { IconRobot, IconUser, IconX } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ImageIcon, SearchIcon, TerminalIcon } from "lucide-react";
import { useState } from "react";
import { UseFormReturn } from "react-hook-form";
import type { TeamFormData } from "../page";

const AGENT_COLORS = [
  "bg-red-500",
  "bg-blue-500",
  "bg-green-500",
  "bg-purple-500",
  "bg-yellow-500",
  "bg-pink-500",
  "bg-indigo-500",
  "bg-orange-500",
];

interface TeamMembersTabProps {
  form: UseFormReturn<TeamFormData>;
}

export default function TeamMembersTab({ form }: TeamMembersTabProps) {
  const [open, setOpen] = useState(false);

  // Fetch public agents
  const publicAgents = useQuery(
    $api.agents.listAgents.queryOptions({ input: { public: true } })
  );

  // Fetch user's own agents
  const userAgents = useQuery(
    $api.agents.listAgents.queryOptions({ input: { public: false } })
  );

  // Combine both public and user agents
  const allAgents = [...(publicAgents.data || []), ...(userAgents.data || [])];

  const isLoading = publicAgents.isLoading || userAgents.isLoading;

  return (
    <TabsContent value="tab-3">
      <div className="w-full border p-4 rounded-md">
        <FormField
          control={form.control}
          name="agentIds"
          render={({ field }) => {
            const selectedAgentIds = field.value || [];
            const selectedAgents = allAgents.filter((agent) =>
              selectedAgentIds.includes(agent.id)
            );

            const handleAddAgent = (agentId: string) => {
              const currentAgents = field.value || [];
              if (!currentAgents.includes(agentId)) {
                field.onChange([...currentAgents, agentId]);
              }
              setOpen(false);
            };

            const handleRemoveAgent = (agentId: string) => {
              const currentAgents = field.value || [];
              field.onChange(currentAgents.filter((id) => id !== agentId));
            };

            return (
              <FormItem>
                <FormLabel>Team Agents</FormLabel>
                <FormDescription>
                  Select the agents that will be part of this team. Agents work
                  together to accomplish tasks under the orchestrator's
                  guidance.
                </FormDescription>
                <FormControl>
                  <div className="flex flex-col gap-3 mt-2">
                    <Popover open={open} onOpenChange={setOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={open}
                          className="justify-between"
                        >
                          Add Agent to Team
                          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="w-[var(--radix-popover-trigger-width)] p-0"
                        align="start"
                      >
                        <Command>
                          <CommandInput placeholder="Search agents..." />
                          <CommandList>
                            {isLoading ? (
                              <div className="flex items-center justify-center p-4">
                                <CircleNotchIcon className="h-5 w-5 animate-spin text-primary" />
                              </div>
                            ) : (
                              <>
                                <CommandEmpty>No agents found.</CommandEmpty>
                                {publicAgents.data &&
                                  publicAgents.data.length > 0 && (
                                    <CommandGroup heading="Public Agents">
                                      {publicAgents.data
                                        .filter(
                                          (agent) =>
                                            !selectedAgentIds.includes(agent.id)
                                        )
                                        .map((agent) => (
                                          <CommandItem
                                            key={agent.id}
                                            value={agent.name}
                                            onSelect={() =>
                                              handleAddAgent(agent.id)
                                            }
                                          >
                                            <IconRobot
                                              className={cn(
                                                "mr-2 h-4 w-4",
                                                selectedAgentIds.includes(
                                                  agent.id
                                                )
                                                  ? "opacity-100"
                                                  : "opacity-100"
                                              )}
                                            />
                                            <div className="flex flex-col flex-1">
                                              <span>{agent.name}</span>
                                              {agent.description && (
                                                <span className="text-xs text-muted-foreground line-clamp-1">
                                                  {agent.description}
                                                </span>
                                              )}
                                            </div>
                                          </CommandItem>
                                        ))}
                                    </CommandGroup>
                                  )}
                                {userAgents.data &&
                                  userAgents.data.length > 0 && (
                                    <CommandGroup heading="My Agents">
                                      {userAgents.data
                                        .filter(
                                          (agent) =>
                                            !selectedAgentIds.includes(agent.id)
                                        )
                                        .map((agent) => (
                                          <CommandItem
                                            key={agent.id}
                                            value={agent.name}
                                            onSelect={() =>
                                              handleAddAgent(agent.id)
                                            }
                                          >
                                            <IconRobot
                                              className={cn(
                                                "mr-2 h-4 w-4",
                                                selectedAgentIds.includes(
                                                  agent.id
                                                )
                                                  ? "opacity-100"
                                                  : "opacity-100"
                                              )}
                                            />
                                            <div className="flex flex-col flex-1">
                                              <span>{agent.name}</span>
                                              {agent.description && (
                                                <span className="text-xs text-muted-foreground line-clamp-1">
                                                  {agent.description}
                                                </span>
                                              )}
                                            </div>
                                          </CommandItem>
                                        ))}
                                    </CommandGroup>
                                  )}
                              </>
                            )}
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>

                    {selectedAgents && selectedAgents.length > 0 && (
                      <div className="flex flex-col gap-3">
                        {selectedAgents.map((agent, index) => {
                          const config = agent.config as any;
                          const tools = config?.tools || {};
                          const hasWebSearch = tools.webSearch;
                          const hasImageProcessing = tools.imageProcessing;
                          const hasComputeAccess = config?.computeAccess;

                          return (
                            <div
                              key={agent.id}
                              className="border rounded-md bg-white p-4"
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex items-start gap-3 flex-1">
                                  <span
                                    className={cn(
                                      "size-2 rounded-full mt-1.5",
                                      AGENT_COLORS[index % AGENT_COLORS.length]
                                    )}
                                    aria-hidden="true"
                                  />
                                  <div className="flex flex-col gap-2 flex-1">
                                    <div>
                                      <span className="text-sm font-semibold">
                                        {agent.name}
                                      </span>
                                      {agent.description && (
                                        <p className="text-xs text-muted-foreground mt-1">
                                          {agent.description}
                                        </p>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                      <IconUser className="w-3 h-3" />
                                      {agent.user?.email || "Amazon"}
                                    </div>

                                    {(hasWebSearch ||
                                      hasImageProcessing ||
                                      hasComputeAccess) && (
                                      <>
                                        <Separator className="my-1" />
                                        <div className="flex flex-wrap gap-1.5">
                                          {hasWebSearch && (
                                            <Badge
                                              variant="secondary"
                                              className="text-xs font-normal"
                                            >
                                              <SearchIcon className="w-3 h-3 mr-1" />
                                              Web Search
                                            </Badge>
                                          )}
                                          {hasImageProcessing && (
                                            <Badge
                                              variant="secondary"
                                              className="text-xs font-normal"
                                            >
                                              <ImageIcon className="w-3 h-3 mr-1" />
                                              Image Processing
                                            </Badge>
                                          )}
                                          {hasComputeAccess && (
                                            <Badge
                                              variant="secondary"
                                              className="text-xs font-normal"
                                            >
                                              <TerminalIcon className="w-3 h-3 mr-1" />
                                              Compute & File System
                                            </Badge>
                                          )}
                                        </div>
                                      </>
                                    )}
                                  </div>
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRemoveAgent(agent.id)}
                                >
                                  <IconX className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {(!selectedAgents || selectedAgents.length === 0) && (
                      <div className="text-center py-8 text-sm text-muted-foreground border border-dashed rounded-md">
                        No agents added yet. Click "Add Agent to Team" to get
                        started.
                      </div>
                    )}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            );
          }}
        />
      </div>
    </TabsContent>
  );
}
