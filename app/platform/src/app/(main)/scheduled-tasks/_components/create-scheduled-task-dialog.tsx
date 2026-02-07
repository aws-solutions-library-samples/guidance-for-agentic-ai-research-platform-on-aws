"use client";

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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { $api } from "@/lib/orpc";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

type CreateScheduledTaskDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateTask: (task: {
    name: string;
    type: "prompt" | "thread";
    content: string;
    frequency: string;
  }) => void;
};

export function CreateScheduledTaskDialog({
  open,
  onOpenChange,
  onCreateTask,
}: CreateScheduledTaskDialogProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<"prompt" | "thread">("prompt");
  const [prompt, setPrompt] = useState("");
  const [selectedThread, setSelectedThread] = useState("");
  const [frequency, setFrequency] = useState("");

  // Fetch threads for selection (mocked usage)
  const threads = useQuery(
    $api.threads.getThreads.queryOptions({
      input: undefined,
    })
  );

  const handleSave = () => {
    if (!name || !frequency) {
      return;
    }

    if (type === "prompt" && !prompt) {
      return;
    }

    if (type === "thread" && !selectedThread) {
      return;
    }

    const content =
      type === "prompt"
        ? prompt
        : threads.data?.find((t) => t.id === selectedThread)?.name ||
          selectedThread;

    onCreateTask({
      name,
      type,
      content,
      frequency,
    });

    // Reset form
    setName("");
    setType("prompt");
    setPrompt("");
    setSelectedThread("");
    setFrequency("");
  };

  const isValid =
    name && frequency && (type === "prompt" ? prompt : selectedThread);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create Scheduled Task</DialogTitle>
          <DialogDescription>
            Create a new scheduled task that will run automatically at the
            specified interval.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          {/* Task Name */}
          <div className="grid gap-2">
            <Label htmlFor="name">Task Name</Label>
            <Input
              id="name"
              placeholder="Enter task name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {/* Type Selection */}
          <div className="grid gap-2">
            <Label>Task Type</Label>
            <RadioGroup
              value={type}
              onValueChange={(value) => setType(value as "prompt" | "thread")}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="prompt" id="prompt" />
                <Label htmlFor="prompt" className="font-normal cursor-pointer">
                  Enter a prompt
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="thread" id="thread" />
                <Label htmlFor="thread" className="font-normal cursor-pointer">
                  Select an existing thread
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Conditional Content */}
          {type === "prompt" ? (
            <div className="grid gap-2">
              <Label htmlFor="prompt-text">Prompt</Label>
              <Textarea
                id="prompt-text"
                placeholder="Enter the prompt to execute"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
              />
            </div>
          ) : (
            <div className="grid gap-2">
              <Label htmlFor="thread-select">Select Thread</Label>
              <Select value={selectedThread} onValueChange={setSelectedThread}>
                <SelectTrigger id="thread-select" className="w-full">
                  <SelectValue placeholder="Choose a thread" />
                </SelectTrigger>
                <SelectContent>
                  {threads.isLoading ? (
                    <SelectItem value="loading" disabled>
                      Loading threads...
                    </SelectItem>
                  ) : threads.data && threads.data.length > 0 ? (
                    threads.data.map((thread) => (
                      <SelectItem key={thread.id} value={thread.id}>
                        {thread.name}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" disabled>
                      No threads available
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Frequency */}
          <div className="grid gap-2">
            <Label htmlFor="frequency">Frequency</Label>
            <Select value={frequency} onValueChange={setFrequency}>
              <SelectTrigger id="frequency" className="w-full">
                <SelectValue placeholder="Select frequency" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hourly">Hourly</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!isValid}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
