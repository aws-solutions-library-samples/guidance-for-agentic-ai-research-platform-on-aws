import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { IconUser } from "@tabler/icons-react";
import { useRouter } from "next/navigation";

const AGENT_COLORS = [
  "bg-red-500",
  "bg-blue-500",
  "bg-green-500",
  "bg-purple-500",
  "bg-yellow-500",
  "bg-pink-500",
  "bg-indigo-500",
  "bg-orange-500",
];

interface TeamCardProps {
  team: {
    id: string;
    name: string;
    description: string | null;
    public: boolean;
    user: {
      email: string;
    } | null;
    teamAgents: Array<{
      agent: {
        id: string;
        name: string;
        description: string | null;
      };
    }>;
  };
}

export function TeamCard({ team }: TeamCardProps) {
  const { user } = useAuth();
  const router = useRouter();

  const handleViewTeam = async () => {
    if (user?.email === team.user?.email) {
      router.push(`/teams/view/${team.id}`);
    }
  };

  return (
    <div
      className={cn([
        "rounded-lg border bg-white p-4 shadow-xs min-h-[240px] flex flex-col",
        user?.email === team.user?.email &&
          "cursor-pointer hover:border-zinc-300",
      ])}
      onClick={() => {
        handleViewTeam();
      }}
    >
      <h3 className="font-semibold">{team.name}</h3>
      <div className="text-xs text-muted-foreground flex -ml-1 mt-1">
        <IconUser className="w-4 h-4 mr-1" />
        {team.user?.email}
      </div>
      <p className="text-xs text-muted-foreground mt-4 flex-grow">
        {team.description || "No description provided"}
      </p>
      <div className="mt-4">
        <Separator />
        <div className="text-sm font-medium mt-4">Team</div>
        {team.teamAgents && team.teamAgents.length > 0 ? (
          <div className="flex flex-col gap-2 mt-2">
            {team.teamAgents.map((teamAgent, index) => (
              <Badge
                key={teamAgent.agent.id}
                variant="outline"
                className="gap-1 font-normal"
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    AGENT_COLORS[index % AGENT_COLORS.length]
                  )}
                  aria-hidden="true"
                ></span>
                {teamAgent.agent.name}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground mt-2">No agents added</p>
        )}
      </div>
      <div className="mt-4">
        <Separator />
        <div className="font-mono text-zinc-400 text-xs mt-2">
          ID: {team.id.substring(0, 8)}
        </div>
      </div>
    </div>
  );
}
