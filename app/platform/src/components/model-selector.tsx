"use client";

import { CheckIcon, ChevronUpIcon } from "lucide-react";
import Image from "next/image";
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

interface ModelSelectorProps {
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

const modelOptions = [
  {
    value: "claude-sonnet-4.5",
    label: "Claude Sonnet 4.5",
    icon: "/claude.png",
  },
  {
    value: "claude-haiku-4.5",
    label: "Claude Haiku 4.5",
    icon: "/claude.png",
  },
];

export function ModelSelector({
  defaultValue = "claude-sonnet-4.5",
  onValueChange,
  className = "",
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const [selectedValue, setSelectedValue] = useState(defaultValue);

  const handleValueChange = (value: string) => {
    setSelectedValue(value);
    onValueChange?.(value);
    setOpen(false);
  };

  const getSelectedOption = () => {
    return modelOptions.find((option) => option.value === selectedValue);
  };

  const selectedOption = getSelectedOption();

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
          <div className="flex items-center gap-2">
            {selectedOption && (
              <Image
                src={selectedOption.icon}
                alt={selectedOption.label}
                width={16}
                height={16}
                className="shrink-0"
              />
            )}
            <span
              className={cn(
                "truncate",
                !selectedValue && "text-muted-foreground"
              )}
            >
              {selectedOption?.label || "Select model"}
            </span>
          </div>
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
          <CommandInput placeholder="Search models..." />
          <CommandList>
            <CommandEmpty>No model found.</CommandEmpty>
            <CommandGroup>
              {modelOptions.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  onSelect={handleValueChange}
                >
                  <div className="flex items-center gap-2">
                    <Image
                      src={option.icon}
                      alt={option.label}
                      width={16}
                      height={16}
                      className="shrink-0"
                    />
                    <span>{option.label}</span>
                  </div>
                  {selectedValue === option.value && (
                    <CheckIcon size={16} className="ml-auto" />
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
