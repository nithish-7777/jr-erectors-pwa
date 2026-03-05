
"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useUser, useFirestore, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query, where } from "firebase/firestore";
import { Users, CheckCircle, Loader2 } from "lucide-react";
import type { Worker } from '@/lib/types';
import { format } from "date-fns";

interface Attendance {
  id: string;
  status?: 'present' | 'absent';
}

export function TeamLeaderOverview() {
  const { user: authUser } = useUser();
  const firestore = useFirestore();

  const workersQuery = useMemoFirebase(() => {
    if (!authUser) return null;
    return query(collection(firestore, 'workers'), where(`teamLeaderIds.${authUser.uid}`, '==', true));
  }, [firestore, authUser]);

  const { data: teamWorkers, isLoading: isLoadingWorkers } = useCollection<Worker>(workersQuery);
  
  const today = format(new Date(), 'yyyy-MM-dd');
  
  const todaysAttendanceQuery = useMemoFirebase(() => {
      if (!authUser) return null;
      return query(
        collection(firestore, 'attendance'), 
        where('attendanceDate', '==', today),
        where(`workerTeamLeaderIds.${authUser.uid}`, '==', true)
      );
  }, [firestore, authUser, today]);

  const { data: todaysAttendance, isLoading: isLoadingAttendance } = useCollection<Attendance>(todaysAttendanceQuery);

  const totalWorkers = teamWorkers?.length ?? 0;
  const presentWorkers = todaysAttendance?.filter(att => att.status !== 'absent').length ?? 0;
  const isLoading = isLoadingWorkers || isLoadingAttendance;

  const StatCard = ({ title, value, icon, description }: { title: string, value: string | number, icon: React.ReactNode, description: string }) => (
     <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">{title}</CardTitle>
          {icon}
        </CardHeader>
        <CardContent>
           {isLoading ? <Loader2 className="h-6 w-6 animate-spin"/> : <div className="text-2xl font-bold">{value}</div>}
          <p className="text-xs text-muted-foreground">{description}</p>
        </CardContent>
      </Card>
  )

  return (
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <StatCard title="My Team Members" value={totalWorkers} icon={<Users className="h-4 w-4 text-muted-foreground" />} description="Total workers in your team" />
        <StatCard title="Today's Attendance" value={`${presentWorkers} / ${totalWorkers}`} icon={<CheckCircle className="h-4 w-4 text-muted-foreground" />} description="Team members present today" />
    </div>
  )
}
