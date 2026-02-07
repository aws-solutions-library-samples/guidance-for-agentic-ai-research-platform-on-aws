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

interface TeamSelectorProps {
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

export function TeamSelector({
  defaultValue = "",
  onValueChange,
  className = "",
}: TeamSelectorProps) {
  const [open, setOpen] = useState(false);
  const [selectedValue, setSelectedValue] = useState(defaultValue);

  // Fetch public teams
  const { data: publicTeams, isLoading: isLoadingPublic } = useQuery(
    $api.teams.listTeams.queryOptions({
      input: { public: true },
    })
  );

  // Fetch user's own teams
  const { data: userTeams, isLoading: isLoadingUser } = useQuery(
    $api.teams.listTeams.queryOptions({
      input: { public: false },
    })
  );

  const handleValueChange = (value: string) => {
    setSelectedValue(value);
    onValueChange?.(value);
    setOpen(false);
  };

  // Transform teams data to the format needed by the component
  const teamOptions = [
    ...(publicTeams?.map((team) => ({
      value: team.id,
      label: team.name,
    })) || []),
    ...(userTeams?.map((team) => ({
      value: team.id,
      label: team.name,
    })) || []),
  ];

  const getSelectedLabel = () => {
    const selectedOption = teamOptions.find(
      (option) => option.value === selectedValue
    );
    return selectedOption?.label || "Select team";
  };

  const isLoading = isLoadingPublic || isLoadingUser;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-full justify-between", className)}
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
            className="ml-2 text-muted-foreground/80 shrink-0"
            aria-hidden="true"
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="border-input w-full p-0" align="start">
        <Command className="w-[350px]">
          <CommandInput placeholder="Search teams..." />
          <CommandList>
            {isLoading ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                Loading teams...
              </div>
            ) : (
              <>
                <CommandEmpty>No team found.</CommandEmpty>
                <CommandGroup>
                  {teamOptions.map((option) => (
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
