import { AttendancePage } from "@/components/dashboard/admin/attendance-page";
import { DashboardPage } from "@/components/dashboard/dashboard-page";

export default function AdminAttendance() {
  return (
    <DashboardPage
      title="Mark Attendance"
      description="Manually log check-in and check-out times for workers and team leaders for any date."
    >
      <AttendancePage />
    </DashboardPage>
  );
}
