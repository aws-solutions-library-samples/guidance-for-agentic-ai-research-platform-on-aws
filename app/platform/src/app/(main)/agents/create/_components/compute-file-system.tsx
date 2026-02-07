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
import type { UseFormReturn } from "react-hook-form";
import type { AgentFormData } from "../page";

interface ComputeFileSystemTabProps {
  form: UseFormReturn<AgentFormData>;
}

export default function ComputeFileSystemTab({
  form,
}: ComputeFileSystemTabProps) {
  return (
    <TabsContent value="tab-5">
      <div className="w-full border p-4 rounded-md">
        <FormField
          control={form.control}
          name="computeAccess"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <FormLabel>Enable Compute Access</FormLabel>
                  <FormDescription>
                    Allow agent to execute commands and access a persistent file
                    system
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="mt-4 p-3 bg-orange-50 border border-orange-200 rounded-md">
          <div className="text-orange-800 text-xs">
            <strong>Note:</strong> Compute access is required when the agent
            needs to create assets such as Excel spreadsheets, PowerPoints,
            dashboards, and other files that require system-level operations.
          </div>
        </div>
      </div>
    </TabsContent>
  );
}
