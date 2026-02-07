"use client";

import { $api } from "@/lib/orpc";
import { useQuery } from "@tanstack/react-query";
import { CheckIcon, ChevronUpIcon } from "lucide-react";
import { useState } from "react";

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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface AgentSelectorProps {
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
  viewTeams?: boolean;
}

const staticTeams = [{ value: "research", label: "Research Team" }];

export function AgentSelector({
  defaultValue = "general-agent",
  onValueChange,
  className = "",
  viewTeams = true,
}: AgentSelectorProps) {
  const [open, setOpen] = useState(false);
  const [selectedValue, setSelectedValue] = useState(defaultValue);

  // Fetch public agents
  const { data: publicAgents, isLoading: isLoadingPublic } = useQuery(
    $api.agents.listAgents.queryOptions({
      input: { public: true },
    })
  );

  // Fetch user's own agents
  const { data: userAgents, isLoading: isLoadingUser } = useQuery(
    $api.agents.listAgents.queryOptions({
      input: { public: false },
    })
  );

  const handleValueChange = (value: string) => {
    setSelectedValue(value);
    onValueChange?.(value);
    setOpen(false);
  };

  // Transform agents data to the format needed by the component
  const agentOptions = {
    agents: [
      ...(publicAgents?.map((agent) => ({
        value: agent.id,
        label: agent.name,
      })) || []),
      ...(userAgents?.map((agent) => ({
        value: agent.id,
        label: agent.name,
      })) || []),
    ],
    teams: staticTeams,
  };

  const getSelectedLabel = () => {
    const allOptions = [...agentOptions.agents, ...agentOptions.teams];
    const selectedOption = allOptions.find(
      (option) => option.value === selectedValue
    );
    return selectedOption?.label || "Select agent";
  };

  const isLoading = isLoadingPublic || isLoadingUser;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "border-none bg-transparent hover:bg-transparent p-0 h-auto shadow-none text-sm justify-start font-normal",
            className
          )}
        >
          <span
            className={cn(
              "truncate",
              !selectedValue && "text-muted-foreground"
            )}
          >
            {getSelectedLabel()}
          </span>
          <ChevronUpIcon
            size={16}
            className="text-muted-foreground/80 shrink-0"
            aria-hidden="true"
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="border-input w-full min-w-[200px] p-0"
        align="start"
      >
        <Command>
          <CommandInput placeholder="Search agents..." />
          <CommandList>
            {isLoading ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                Loading agents...
              </div>
            ) : (
              <>
                <CommandEmpty>No agent found.</CommandEmpty>
                <CommandGroup heading="Agents">
                  {agentOptions.agents.map((option) => (
                    <CommandItem
                      key={option.value}
                      value={option.value}
                      onSelect={handleValueChange}
                    >
                      {option.label}
                      {selectedValue === option.value && (
                        <CheckIcon size={16} className="ml-auto" />
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
