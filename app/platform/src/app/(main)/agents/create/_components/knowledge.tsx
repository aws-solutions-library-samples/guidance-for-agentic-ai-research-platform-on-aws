import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { TabsContent } from "@/components/ui/tabs";
import { useId } from "react";
import { Controller, UseFormReturn } from "react-hook-form";
import type { AgentFormData } from "../page";

interface DataSourceItemProps {
  label: string;
  description: string;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
}

function DataSourceItem({
  label,
  description,
  enabled,
  onToggle,
}: DataSourceItemProps) {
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

interface KnowledgeTabProps {
  form: UseFormReturn<AgentFormData>;
}

export default function KnowledgeTab({ form }: KnowledgeTabProps) {
  return (
    <TabsContent value="tab-4">
      <div className="space-y-4 px-2">
        <Controller
          name="tools"
          control={form.control}
          render={({ field }) => (
            <DataSourceItem
              label="Customer S3 Bucket"
              description="Search and retrieve customer-specific data and documentation from S3"
              enabled={field.value.includes("retrieve_kb_data")}
              onToggle={(enabled) => {
                if (enabled) {
                  field.onChange([...field.value, "retrieve_kb_data"]);
                } else {
                  field.onChange(
                    field.value.filter((id) => id !== "retrieve_kb_data")
                  );
                }
              }}
            />
          )}
        />
      </div>
    </TabsContent>
  );
}
