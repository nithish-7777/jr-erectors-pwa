import { ManagementTab } from "@/components/dashboard/admin/management-tab";
import { DashboardPage } from "@/components/dashboard/dashboard-page";

export default function ManagementPage() {
  return (
    <DashboardPage
      title="Management"
      description="Manage teams, workers, leaders, and locations."
    >
      <ManagementTab />
    </DashboardPage>
  );
}
