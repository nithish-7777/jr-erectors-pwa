
"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCollection, useFirestore, useMemoFirebase } from "@/firebase";
import { collection, query, where, documentId } from "firebase/firestore";
import { format } from "date-fns";
import type { User as AppUser, Worker, Team } from '@/lib/types';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";

interface Location {
  id: string;
  name: string;
}

interface Attendance {
    id: string;
    checkInTime: string | null;
    checkOutTime: string | null;
    workerId?: string;
    leaderId?: string;
    status?: 'present' | 'absent';
}

const calculateHours = (checkIn: string | null, checkOut: string | null): number => {
    if (!checkIn || !checkOut) return 0;
    try {
        const checkInDate = new Date(checkIn);
        const checkOutDate = new Date(checkOut);
        const diff = checkOutDate.getTime() - checkInDate.getTime();
        if (diff < 0) return 0;
        return diff / (1000 * 60 * 60);
    } catch {
        return 0;
    }
}

export function LocationDashboard() {
  const firestore = useFirestore();
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());

  // Data Hooks
  const { data: locations, isLoading: isLoadingLocations } = useCollection<Location>(useMemoFirebase(() => collection(firestore, 'locations'), [firestore]));
  
  const { data: teamsInLocation, isLoading: isLoadingTeams } = useCollection<Team>(useMemoFirebase(() => 
    selectedLocationId ? query(collection(firestore, 'teams'), where('locationId', '==', selectedLocationId)) : null
  , [firestore, selectedLocationId]));

  const teamIdsInLocation = useMemo(() => teamsInLocation?.map(t => t.id) || [], [teamsInLocation]);
  const leaderIdsInLocation = useMemo(() => {
    const ids = new Set<string>();
    (teamsInLocation || []).forEach(team => {
        if(team.leaderIds) {
            Object.keys(team.leaderIds).forEach(id => ids.add(id));
        }
    });
    return Array.from(ids);
  }, [teamsInLocation]);

  const { data: workersInLocation, isLoading: isLoadingWorkers } = useCollection<Worker>(useMemoFirebase(() =>
    selectedLocationId && teamIdsInLocation.length > 0 ? query(collection(firestore, 'workers'), where('teamId', 'in', teamIdsInLocation)) : null
  , [firestore, selectedLocationId, teamIdsInLocation]));

  const { data: leadersInLocation, isLoading: isLoadingLeaders } = useCollection<AppUser>(useMemoFirebase(() =>
    selectedLocationId && leaderIdsInLocation.length > 0 ? query(collection(firestore, 'users'), where(documentId(), 'in', leaderIdsInLocation)) : null
  , [firestore, selectedLocationId, leaderIdsInLocation]));

  const formattedDate = useMemo(() => selectedDate ? format(selectedDate, 'yyyy-MM-dd') : '', [selectedDate]);
  
  const workerIds = useMemo(() => workersInLocation?.map(w => w.id) || [], [workersInLocation]);
  const leaderIds = useMemo(() => leadersInLocation?.map(l => l.id) || [], [leadersInLocation]);

  const { data: dateWorkerAttendance } = useCollection<Attendance>(useMemoFirebase(() => 
    selectedLocationId && workerIds.length > 0 && formattedDate ? query(collection(firestore, 'attendance'), where('attendanceDate', '==', formattedDate), where('workerId', 'in', workerIds)) : null
  , [firestore, formattedDate, selectedLocationId, workerIds]));

  const { data: dateLeaderAttendance } = useCollection<Attendance>(useMemoFirebase(() => 
    selectedLocationId && leaderIds.length > 0 && formattedDate ? query(collection(firestore, 'leaderAttendance'), where('attendanceDate', '==', formattedDate), where('leaderId', 'in', leaderIds)) : null
  , [firestore, formattedDate, selectedLocationId, leaderIds]));

    const dailyRecordMap = useMemo(() => {
        const map = new Map<string, { hours: number, status?: 'present' | 'absent' }>();

        const processAttendance = (attendanceList: Attendance[] | null, isWorker: boolean) => {
            (attendanceList || []).forEach(att => {
                const personId = isWorker ? att.workerId : att.leaderId;
                if (!personId) return;

                if (att.status === 'absent') {
                    map.set(personId, { hours: 0, status: 'absent' });
                } else { // 'present' or undefined
                    map.set(personId, { hours: calculateHours(att.checkInTime, att.checkOutTime), status: 'present' });
                }
            });
        };

        processAttendance(dateWorkerAttendance, true);
        processAttendance(dateLeaderAttendance, false);
        return map;
    }, [dateWorkerAttendance, dateLeaderAttendance]);

  const selectedLocationName = useMemo(() => locations?.find(l => l.id === selectedLocationId)?.name || '', [locations, selectedLocationId]);

  const isLoading = isLoadingLocations || isLoadingTeams;

  const renderEmptyState = (message: string) => (
    <TableRow>
        <TableCell colSpan={3} className="h-24 text-center">
            {message}
        </TableCell>
    </TableRow>
  );

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
            <div>
              <CardTitle>Location Overview</CardTitle>
              <CardDescription>Select a location and date to view hours.</CardDescription>
            </div>
            <div className="flex gap-2">
                <Popover>
                    <PopoverTrigger asChild>
                    <Button variant={"outline"} className={cn("w-[280px] justify-start text-left font-normal", !selectedDate && "text-muted-foreground")} >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
                    </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                    <Calendar mode="single" selected={selectedDate} onSelect={setSelectedDate} initialFocus />
                    </PopoverContent>
                </Popover>
                <Select onValueChange={setSelectedLocationId} value={selectedLocationId} disabled={isLoadingLocations}>
                <SelectTrigger className="w-full md:w-[180px]">
                    <SelectValue placeholder={isLoadingLocations ? "Loading..." : "Select Location"} />
                </SelectTrigger>
                <SelectContent>
                    {locations && locations.length > 0 ? (
                    locations.map(loc => <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>)
                    ) : (
                    <div className="p-4 text-sm text-muted-foreground">No locations created.</div>
                    )}
                </SelectContent>
                </Select>
            </div>
          </div>
        </CardHeader>
      </Card>
      
      {selectedLocationId ? (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Workers Table */}
          <Card>
            <CardHeader>
              <CardTitle>Workers at {selectedLocationName}</CardTitle>
               <CardDescription>Worker hours for {formattedDate}</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Day Hours</TableHead>
                    <TableHead>Total Hours</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoadingWorkers && renderEmptyState("Loading workers...")}
                  {!isLoadingWorkers && workersInLocation?.length === 0 && renderEmptyState("No workers found for this location.")}
                  {!isLoadingWorkers && workersInLocation?.map(worker => {
                      const record = dailyRecordMap.get(worker.id);
                      return (
                        <TableRow key={worker.id}>
                            <TableCell className="font-medium">{worker.name}</TableCell>
                            <TableCell>{record?.status === 'absent' ? <Badge variant="destructive">Absent</Badge> : (record?.hours?.toFixed(1) || '0.0')}</TableCell>
                            <TableCell>{worker.totalHours?.toFixed(1) || '0.0'}</TableCell>
                        </TableRow>
                      )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          
          {/* Leaders Table */}
          <Card>
            <CardHeader>
              <CardTitle>Leaders at {selectedLocationName}</CardTitle>
              <CardDescription>Leader hours for {formattedDate}</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Day Hours</TableHead>
                    <TableHead>Total Hours</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoadingLeaders && renderEmptyState("Loading leaders...")}
                  {!isLoadingLeaders && leadersInLocation?.length === 0 && renderEmptyState("No leaders found for this location.")}
                  {!isLoadingLeaders && leadersInLocation?.map(leader => {
                      const record = dailyRecordMap.get(leader.id);
                      return (
                        <TableRow key={leader.id}>
                            <TableCell className="font-medium">{leader.name}</TableCell>
                             <TableCell>{record?.status === 'absent' ? <Badge variant="destructive">Absent</Badge> : (record?.hours?.toFixed(1) || '0.0')}</TableCell>
                            <TableCell>{leader.totalHours?.toFixed(1) || '0.0'}</TableCell>
                        </TableRow>
                      )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      ) : (
          <div className="text-center text-muted-foreground py-12">Please select a location to see the dashboard.</div>
      )}
    </div>
  );
}
