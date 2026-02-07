"use client";

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { UseFormReturn } from "react-hook-form";
import type { TeamFormData } from "../page";

interface InstructionsTabProps {
  form: UseFormReturn<TeamFormData>;
}

export default function InstructionsTab({ form }: InstructionsTabProps) {
  return (
    <TabsContent value="tab-2">
      <div className="w-full border p-4 rounded-md">
        <FormField
          control={form.control}
          name="orchestratorPrompt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Orchestrator Prompt</FormLabel>
              <FormDescription>
                Define the orchestrator prompt that will guide how tasks are
                created, distributed among agents, and handled when agents
                complete tasks or encounter errors. This prompt controls the
                team's coordination and workflow strategy.
              </FormDescription>
              <FormControl>
                <Textarea
                  placeholder="Enter the orchestrator prompt that will guide the team's task management and coordination..."
                  rows={8}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
        <div className="text-blue-800 text-xs">
          <strong>Tip:</strong> A good orchestrator prompt should define how to
          break down complex tasks, which agents to assign specific types of
          work, how to handle dependencies between tasks, and what to do when
          errors occur or tasks need revision.
        </div>
      </div>
    </TabsContent>
  );
}
