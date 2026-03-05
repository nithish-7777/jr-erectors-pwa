import { LocationTab } from "@/components/dashboard/admin/performance-tab";
import { DashboardPage } from "@/components/dashboard/dashboard-page";

export default function PerformancePage() {
  return (
    <DashboardPage
      title="Locations"
      description="Manage all work sites and locations."
    >
      <LocationTab />
    </DashboardPage>
  );
}
