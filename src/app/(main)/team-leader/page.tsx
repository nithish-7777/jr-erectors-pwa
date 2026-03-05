import { TeamLeaderOverview } from "@/components/dashboard/team-leader/team-leader-overview";
import { DashboardPage } from "@/components/dashboard/dashboard-page";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default function TeamLeaderPage() {
  return (
    <DashboardPage
      title="Team Leader Dashboard"
      description="An overview of your team's status."
       actions={
        <>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Leave Request
          </Button>
        </>
      }
    >
      <TeamLeaderOverview />
    </DashboardPage>
  );
}
