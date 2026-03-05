import { LocationDashboard } from "@/components/dashboard/admin/location-dashboard";
import { DashboardPage } from "@/components/dashboard/dashboard-page";

export default function AdminDashboardPage() {
  return (
    <DashboardPage
      title="Dashboard Overview"
      description="A real-time overview of today's attendance and hours by location."
    >
      <LocationDashboard />
    </DashboardPage>
  );
}
