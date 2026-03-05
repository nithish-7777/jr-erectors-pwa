import { ToolsTab } from "@/components/dashboard/admin/tools-tab";
import { DashboardPage } from "@/components/dashboard/dashboard-page";

export default function ToolsPage() {
  return (
    <DashboardPage
      title="Utilities"
      description="Utilize the salary calculator and other tools."
    >
      <ToolsTab />
    </DashboardPage>
  );
}
