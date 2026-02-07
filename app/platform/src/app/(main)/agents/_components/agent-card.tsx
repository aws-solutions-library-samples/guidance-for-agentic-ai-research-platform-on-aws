import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { IconUser } from "@tabler/icons-react";
import Image from "next/image";
import { useRouter } from "next/navigation";

interface AgentCardProps {
  agent: {
    id: string;
    name: string;
    description: string | null;
    public: boolean;
    user: {
      email: string;
    } | null;
  };
}

export function AgentCard({ agent }: AgentCardProps) {
  const isAmazonAgent =
    agent.id === "general-agent" || agent.id === "dempster-shafer-agent";
  const { user } = useAuth();
  const router = useRouter();

  const handleViewAgent = async () => {
    if (user?.email === agent.user?.email) {
      router.push(`/agents/view/${agent.id}`);
    }
  };

  return (
    <div
      className={cn([
        "rounded-lg border bg-white p-4 shadow-xs min-h-[182px] flex flex-col",
        user?.email === agent.user?.email &&
          "cursor-pointer hover:border-zinc-300",
      ])}
      onClick={() => {
        handleViewAgent();
      }}
    >
      <h3 className="font-semibold">{agent.name}</h3>
      <div className="text-xs text-muted-foreground flex -ml-1 mt-1">
        {isAmazonAgent ? (
          <>
            <Image
              src={"/amazon.png"}
              alt="Amazon Logo"
              width={20}
              height={20}
              className="mr-1"
            />
            Amazon
          </>
        ) : (
          <>
            <IconUser className="w-4 h-4 mr-1" />
            {agent.user?.email}
          </>
        )}
      </div>
      <p className="text-xs text-muted-foreground mt-4 flex-grow">
        {agent.description || "No description provided"}
      </p>
      <div className="mt-4">
        <Separator />
        <div className="font-mono text-zinc-400 text-xs mt-2">
          ID: {agent.id}
        </div>
      </div>
    </div>
  );
}
