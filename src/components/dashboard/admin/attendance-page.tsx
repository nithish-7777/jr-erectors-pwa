"use client";

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { WorkerAttendanceTab } from "./worker-attendance-tab";
import { LeaderAttendanceTab } from "./leader-attendance-tab";

export function AttendancePage() {
  return (
    <Tabs defaultValue="worker" className="mt-4">
      <TabsList className="grid w-full grid-cols-2 md:w-[400px]">
        <TabsTrigger value="worker">Worker Attendance</TabsTrigger>
        <TabsTrigger value="leader">Leader Attendance</TabsTrigger>
      </TabsList>
      <TabsContent value="worker">
        <WorkerAttendanceTab />
      </TabsContent>
      <TabsContent value="leader">
        <LeaderAttendanceTab />
      </TabsContent>
    </Tabs>
  );
}
