import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { TabsContent } from "@/components/ui/tabs";
import { useId } from "react";
import { Controller, UseFormReturn } from "react-hook-form";
import type { AgentFormData } from "../page";

const AVAILABLE_TOOLS = [
  {
    id: "read_files",
    name: "Read Files",
    description: "Access and read file contents from the sandbox environment",
  },
  {
    id: "create_file",
    name: "Create File",
    description: "Create new files in the sandbox environment",
  },
  {
    id: "execute_command",
    name: "Execute Command",
    description: "Execute shell commands in the sandbox",
  },
  {
    id: "web_search",
    name: "Web Search",
    description: "Search the web for current information and real-time data",
  },
  {
    id: "news_search",
    name: "News Search",
    description: "Search for recent news articles and updates",
  },
  {
    id: "str_replace",
    name: "String Replace",
    description: "Find and replace text content in files",
  },
  {
    id: "append_to_file",
    name: "Append to File",
    description: "Append content to existing files",
  },
] as const;

interface ToolItemProps {
  label: string;
  description: string;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
}

function ToolItem({ label, description, enabled, onToggle }: ToolItemProps) {
  const id = useId();

  return (
    <div className="border-input has-data-[state=checked]:border-primary/50 relative flex w-full items-start gap-2 rounded-md border p-4 shadow-xs outline-none">
      <Switch
        id={id}
        checked={enabled}
        onCheckedChange={onToggle}
        className="order-1 h-4 w-6 after:absolute after:inset-0 [&_span]:size-3 data-[state=checked]:[&_span]:translate-x-2 data-[state=checked]:[&_span]:rtl:-translate-x-2"
        aria-describedby={`${id}-description`}
      />
      <div className="flex grow items-start gap-3">
        <div className="grid grow gap-2">
          <Label htmlFor={id}>{label}</Label>
          <p id={`${id}-description`} className="text-muted-foreground text-xs">
            {description}
          </p>
        </div>
      </div>
    </div>
  );
}

interface ToolsTabProps {
  form: UseFormReturn<AgentFormData>;
}

export default function ToolsTab({ form }: ToolsTabProps) {
  return (
    <TabsContent value="tab-3">
      <div className="space-y-4 px-2">
        <div className="relative flex-1">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <Input placeholder="Search Tools" className="pl-9" />
        </div>

        <Controller
          name="tools"
          control={form.control}
          render={({ field }) => (
            <>
              {AVAILABLE_TOOLS.map((tool) => (
                <ToolItem
                  key={tool.id}
                  label={tool.name}
                  description={tool.description}
                  enabled={field.value.includes(tool.id)}
                  onToggle={(enabled) => {
                    if (enabled) {
                      field.onChange([...field.value, tool.id]);
                    } else {
                      field.onChange(
                        field.value.filter((id) => id !== tool.id)
                      );
                    }
                  }}
                />
              ))}
            </>
          )}
        />
      </div>
    </TabsContent>
  );
}
