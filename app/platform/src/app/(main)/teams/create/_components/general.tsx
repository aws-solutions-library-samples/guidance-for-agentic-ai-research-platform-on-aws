import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { UseFormReturn } from "react-hook-form";
import type { TeamFormData } from "../page";

interface GeneralTabProps {
  form: UseFormReturn<TeamFormData>;
}

export default function GeneralTab({ form }: GeneralTabProps) {
  return (
    <TabsContent value="tab-1">
      <div className="w-full border p-4 rounded-md">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormDescription>
                A clear, human-friendly name for your team.
              </FormDescription>
              <FormControl>
                <Input placeholder="Research Team" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <div className="w-full border p-4 rounded-md mt-4">
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormDescription>
                A detailed description about the team. This will be visible to
                other users on the platform, if the team is shared.
              </FormDescription>
              <FormControl>
                <Textarea
                  placeholder="Describe your team's capabilities and purpose..."
                  rows={4}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </TabsContent>
  );
}
