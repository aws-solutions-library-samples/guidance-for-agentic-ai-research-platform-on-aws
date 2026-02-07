import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import Image from "next/image";
import { UseFormReturn } from "react-hook-form";
import type { AgentFormData } from "../page";
import { modelOptions } from "../page";

interface GeneralTabProps {
  form: UseFormReturn<AgentFormData>;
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
                A clear, human-friendly name for your agent.
              </FormDescription>
              <FormControl>
                <Input placeholder="Research Agent" {...field} />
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
                A detailed description about the agent. This will be visible to
                other users on the platform, if the agent is shared.
              </FormDescription>
              <FormControl>
                <Textarea
                  placeholder="Describe your agent's capabilities and purpose..."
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
        <FormField
          control={form.control}
          name="preferredModel"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Model Selection</FormLabel>
              <FormDescription>
                Select a preferred model for this agent.
              </FormDescription>
              <FormControl>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="[&>span_svg]:text-muted-foreground/80 [&>span]:flex [&>span]:items-center [&>span]:gap-2 [&>span_svg]:shrink-0">
                    <SelectValue placeholder="Select Model" />
                  </SelectTrigger>
                  <SelectContent className="[&_*[role=option]>span>svg]:text-muted-foreground/80 [&_*[role=option]]:ps-2 [&_*[role=option]]:pe-8 [&_*[role=option]>span]:start-auto [&_*[role=option]>span]:end-2 [&_*[role=option]>span]:flex [&_*[role=option]>span]:items-center [&_*[role=option]>span]:gap-2 [&_*[role=option]>span>svg]:shrink-0">
                    {modelOptions.map((model) => (
                      <SelectItem key={model.id} value={model.id}>
                        <Image
                          src={model.image}
                          alt={`${model.name} Logo`}
                          width={20}
                          height={20}
                        />
                        <span className="truncate">{model.name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </TabsContent>
  );
}
