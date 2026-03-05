import { TeamLeaderAttendance } from "@/components/dashboard/team-leader/team-leader-attendance";
import { DashboardPage } from "@/components/dashboard/dashboard-page";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default function TeamLeaderAttendancePage() {
  return (
    <DashboardPage
      title="Mark Team Attendance"
      description="Mark check-in and check-out for your team members for today."
      actions={
        <>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Leave Request
          </Button>
        </>
      }
    >
      <TeamLeaderAttendance />
    </DashboardPage>
  );
}
