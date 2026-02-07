"use client";

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { UseFormReturn } from "react-hook-form";
import type { AgentFormData } from "../page";

interface InstructionsTabProps {
  form: UseFormReturn<AgentFormData>;
}

export default function InstructionsTab({ form }: InstructionsTabProps) {
  const [schemaError, setSchemaError] = useState<string | null>(null);

  const handleSchemaChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>,
    onChange: (value: string) => void
  ) => {
    const value = e.target.value;
    onChange(value);
    if (!value.trim()) {
      setSchemaError(null);
      return;
    }
    try {
      JSON.parse(value);
      setSchemaError(null);
    } catch (err) {
      setSchemaError("Invalid JSON. Please provide a valid JSON object.");
    }
  };

  return (
    <TabsContent value="tab-2">
      <div className="w-full border p-4 rounded-md">
        <FormField
          control={form.control}
          name="systemPrompt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>System Prompt</FormLabel>
              <FormDescription>
                Define the system prompt that will guide your agent's behavior
                and responses. This prompt sets the context and instructions for
                how the agent should act.
              </FormDescription>
              <FormControl>
                <Textarea
                  placeholder="Enter the system prompt that will guide your agent's behavior..."
                  rows={4}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <div className="w-full border p-4 rounded-md mt-4">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-sm font-medium">Structured Output</span>
            <span className="text-xs text-muted-foreground">
              Configure the agent to output the final end step in a structured
              format based on a predefined schema.
            </span>
          </div>
          <FormField
            control={form.control}
            name="structuredOutput.enabled"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    aria-label="Enable structured output"
                  />
                </FormControl>
              </FormItem>
            )}
          />
        </div>
        {form.watch("structuredOutput.enabled") && (
          <div className="mt-4">
            <FormField
              control={form.control}
              name="structuredOutput.schema"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>JSON Schema</FormLabel>
                  <FormControl>
                    <Textarea
                      className="font-mono"
                      placeholder={`{
  "type": "object",
  "properties": {
    "title": { "type": "string" },
    "score": { "type": "number" }
  },
  "required": ["title"]
}`}
                      rows={12}
                      {...field}
                      onChange={(e) => handleSchemaChange(e, field.onChange)}
                      aria-invalid={schemaError ? true : undefined}
                    />
                  </FormControl>
                  <FormDescription>
                    Paste a valid JSON schema describing the agent's final
                    output.
                  </FormDescription>
                  {schemaError && (
                    <p className="text-destructive text-sm">{schemaError}</p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}
      </div>
    </TabsContent>
  );
}
