
"use client"

import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useCollection, useFirestore, useUser, useMemoFirebase, addDocumentNonBlocking, updateDocumentNonBlocking } from "@/firebase";
import { collection, query, where, doc, getDocs, increment } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { Calendar as CalendarIcon, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import type { Attendance, Worker } from "@/lib/types";

interface Location {
    id: string;
    name: string;
}

const defaultWorkerAttendance = { 
  checkInTime: '09:00', 
  checkInAmPm: 'AM', 
  checkOutTime: '05:00', 
  checkOutAmPm: 'PM', 
  status: 'Not Marked' as 'Not Marked' | 'Marked' | 'Saving' | 'Absent'
};

interface WorkerAttendanceState {
  [workerId: string]: {
    checkInTime: string;
    checkInAmPm: string;
    checkOutTime: string;
    checkOutAmPm: string;
    status: 'Not Marked' | 'Marked' | 'Saving' | 'Absent';
  }
}

export function TeamLeaderAttendance() {
  const { user: authUser } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [attendanceState, setAttendanceState] = useState<WorkerAttendanceState>({});
  const [date, setDate] = useState<Date | undefined>(new Date());

  const locationsCollectionRef = useMemoFirebase(() => collection(firestore, 'locations'), [firestore]);
  const { data: locations, isLoading: isLoadingLocations } = useCollection<Location>(locationsCollectionRef);

  const workersQuery = useMemoFirebase(() => {
    if (!authUser) return null;
    return query(collection(firestore, 'workers'), where(`teamLeaderIds.${authUser.uid}`, '==', true));
  }, [firestore, authUser]);
  
  const { data: teamWorkers, isLoading: isLoadingWorkers } = useCollection<Worker>(workersQuery);

  const formattedDate = useMemo(() => date ? format(date, 'yyyy-MM-dd') : null, [date]);
  
  const dailyAttendanceQuery = useMemoFirebase(() => {
    if (!formattedDate || !authUser) return null;
    return query(
        collection(firestore, 'attendance'),
        where('attendanceDate', '==', formattedDate),
        where(`workerTeamLeaderIds.${authUser.uid}`, '==', true)
    );
  }, [firestore, formattedDate, authUser]);

  const { data: dailyAttendance } = useCollection<Attendance>(dailyAttendanceQuery);

  useEffect(() => {
      const newAttendanceState: WorkerAttendanceState = {};
      if (!teamWorkers) {
        setAttendanceState({}); // Clear state if workers disappear
        return;
      }
      // Initialize with existing state to preserve input values
      const initialState = { ...attendanceState };

      teamWorkers.forEach(worker => {
          // Ensure every worker has a default entry if not present
          if (!initialState[worker.id]) {
            initialState[worker.id] = defaultWorkerAttendance;
          }

          const record = dailyAttendance?.find(att => att.workerId === worker.id);
          if (record) {
              if (record.status === 'absent') {
                  initialState[worker.id] = { ...initialState[worker.id], status: 'Absent'};
              } else {
                  initialState[worker.id] = { ...initialState[worker.id], status: 'Marked' };
              }
          } else {
              initialState[worker.id] = { ...initialState[worker.id], status: 'Not Marked'};
          }
      });
      setAttendanceState(initialState);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dailyAttendance, teamWorkers]);


  const handleTimeChange = (workerId: string, type: 'checkInTime' | 'checkInAmPm' | 'checkOutTime' | 'checkOutAmPm', value: string) => {
    setAttendanceState(prev => ({
      ...prev,
      [workerId]: {
        ...(prev[workerId] || defaultWorkerAttendance),
        [type]: value,
      }
    }));
  };

   const handleMarkAbsent = async (workerId: string) => {
    if (!selectedLocationId || !date) {
      toast({
        variant: 'destructive',
        title: 'Missing Information',
        description: 'Please select a location and date before saving.',
      });
      return;
    }
    setAttendanceState(prev => ({...prev, [workerId]: {...(prev[workerId] || defaultWorkerAttendance), status: 'Saving'}}));

    const worker = teamWorkers?.find(w => w.id === workerId);
    const location = locations?.find(l => l.id === selectedLocationId);

    if (!worker || !location || !authUser) {
        toast({ variant: 'destructive', title: 'Data Error', description: 'Could not find worker, location, or user.'});
        setAttendanceState(prev => ({...prev, [workerId]: {...(prev[workerId] || defaultWorkerAttendance), status: 'Not Marked'}}));
        return;
    }

    const attendanceDate = format(date, "yyyy-MM-dd");

    try {
        const existingAttendanceRecord = dailyAttendance?.find(att => att.workerId === workerId);
        const personRef = doc(firestore, 'workers', workerId);

        if (existingAttendanceRecord) { // Update
            const existingAttendanceDocRef = doc(firestore, 'attendance', existingAttendanceRecord.id);
            const existingData = existingAttendanceRecord;
            let hoursToSubtract = 0;
            if (existingData.status !== 'absent' && existingData.checkInTime && existingData.checkOutTime) {
                const oldCheckIn = new Date(existingData.checkInTime);
                const oldCheckOut = new Date(existingData.checkOutTime);
                const diff = (oldCheckOut.getTime() - oldCheckIn.getTime()) / (1000 * 60 * 60);
                if (diff > 0) hoursToSubtract = diff;
            }
            
            updateDocumentNonBlocking(existingAttendanceDocRef, {
                status: 'absent',
                checkInTime: null,
                checkOutTime: null,
            });

            if (hoursToSubtract > 0) {
              updateDocumentNonBlocking(personRef, { totalHours: increment(-hoursToSubtract) });
            }
            toast({ title: "Worker Marked Absent" });

        } else { // Create
            const attendanceColRef = collection(firestore, 'attendance');
            addDocumentNonBlocking(attendanceColRef, {
                workerId: workerId,
                workerName: worker.name,
                workerTeamId: worker.teamId,
                workerTeamLeaderIds: worker.teamLeaderIds || {},
                attendanceDate: attendanceDate,
                checkInTime: null,
                checkOutTime: null,
                status: 'absent',
                locationId: selectedLocationId,
                locationName: location.name,
                markedByUserId: authUser.uid,
            });
            toast({ title: "Worker Marked Absent" });
        }
    } catch (e) {
      console.error("Error marking absent:", e);
      setAttendanceState(prev => ({...prev, [workerId]: {...(prev[workerId] || defaultWorkerAttendance), status: 'Not Marked'}}));
    }
  };


  const handleSave = async (workerId: string) => {
     if (!selectedLocationId || !date) {
      toast({
        variant: 'destructive',
        title: 'Missing Information',
        description: 'Please select a location and date before saving.',
      });
      return;
    }

    const workerState = attendanceState[workerId] || defaultWorkerAttendance;
    setAttendanceState(prev => ({...prev, [workerId]: {...workerState, status: 'Saving'}}));

    const worker = teamWorkers?.find(w => w.id === workerId);
    const location = locations?.find(l => l.id === selectedLocationId);

    if (!worker || !location || !authUser) {
        toast({ variant: 'destructive', title: 'Data Error', description: 'Could not find worker, location, or user.'});
        setAttendanceState(prev => ({...prev, [workerId]: {...workerState, status: 'Not Marked'}}));
        return;
    }

    const parseTime = (time: string, ampm: string) => {
        let [hours, minutes] = time.split(':').map(Number);
        if (ampm === 'PM' && hours < 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0;
        const baseDate = new Date(date);
        baseDate.setHours(hours, minutes, 0, 0);
        return baseDate;
    };
    
    const attendanceDate = format(date, "yyyy-MM-dd");
    const checkInDateTime = parseTime(workerState.checkInTime, workerState.checkInAmPm);
    const checkOutDateTime = parseTime(workerState.checkOutTime, workerState.checkOutAmPm);

    if (checkOutDateTime && checkInDateTime.getTime() >= checkOutDateTime.getTime()) {
        toast({ variant: "destructive", title: "Invalid Time", description: "Check-out time must be after check-in time." });
        setAttendanceState(prev => ({...prev, [workerId]: {...workerState, status: 'Not Marked'}}));
        return;
    }

    const newHoursWorked = (checkOutDateTime.getTime() - checkInDateTime.getTime()) / (1000 * 60 * 60);

    try {
        const existingAttendanceRecord = dailyAttendance?.find(att => att.workerId === workerId);
        const personRef = doc(firestore, 'workers', workerId);

        if (existingAttendanceRecord) { // Update
            const existingAttendanceDocRef = doc(firestore, 'attendance', existingAttendanceRecord.id);
            const existingData = existingAttendanceRecord;
            let oldHoursWorked = 0;
            if (existingData.status !== 'absent' && existingData.checkInTime && existingData.checkOutTime) {
                const oldCheckIn = new Date(existingData.checkInTime);
                const oldCheckOut = new Date(existingData.checkOutTime);
                const diff = (oldCheckOut.getTime() - oldCheckIn.getTime()) / (1000 * 60 * 60);
                if(diff > 0) oldHoursWorked = diff;
            }
            const hourDifference = newHoursWorked - oldHoursWorked;

            updateDocumentNonBlocking(existingAttendanceDocRef, {
                checkInTime: checkInDateTime.toISOString(),
                checkOutTime: checkOutDateTime.toISOString(),
                status: 'present',
                locationId: selectedLocationId,
                locationName: location.name,
            });
            if (hourDifference !== 0) {
              updateDocumentNonBlocking(personRef, { totalHours: increment(hourDifference) });
            }
            toast({ title: "Attendance Updated" });
        } else { // Create
            const attendanceColRef = collection(firestore, 'attendance');
            addDocumentNonBlocking(attendanceColRef, {
                workerId: workerId,
                workerName: worker.name,
                workerTeamId: worker.teamId,
                workerTeamLeaderIds: worker.teamLeaderIds || {},
                attendanceDate: attendanceDate,
                checkInTime: checkInDateTime.toISOString(),
                checkOutTime: checkOutDateTime.toISOString(),
                locationId: selectedLocationId,
                locationName: location.name,
                markedByUserId: authUser.uid,
                status: 'present'
            });
            if (newHoursWorked > 0) {
                updateDocumentNonBlocking(personRef, { totalHours: increment(newHoursWorked) });
            }
            toast({ title: "Attendance Saved" });
        }
    } catch (e) {
      console.error("Error saving attendance:", e);
      setAttendanceState(prev => ({...prev, [workerId]: {...workerState, status: 'Not Marked'}}));
    }
  }

  const hasWorkers = teamWorkers && teamWorkers.length > 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col md:flex-row justify-between gap-4">
            <div>
                <CardTitle>My Team's Attendance</CardTitle>
                <CardDescription>Mark check-in and check-out for your team members.</CardDescription>
            </div>
            <div className="flex gap-2">
                 <Popover>
                    <PopoverTrigger asChild>
                    <Button variant={"outline"} className={cn("w-full md:w-[240px] justify-start text-left font-normal", !date && "text-muted-foreground")} >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {date ? format(date, "PPP") : <span>Pick a date</span>}
                    </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                    <Calendar mode="single" selected={date} onSelect={setDate} initialFocus />
                    </PopoverContent>
                </Popover>
                <div className="w-full md:w-auto md:min-w-48">
                    <Select 
                    value={selectedLocationId}
                    onValueChange={setSelectedLocationId}
                    disabled={isLoadingLocations || !locations || locations.length === 0}
                    >
                        <SelectTrigger>
                            <SelectValue placeholder={isLoadingLocations ? "Loading..." : (locations && locations.length > 0 ? "Select location" : "No locations found")} />
                        </SelectTrigger>
                        <SelectContent>
                        {locations && locations.length > 0 ? (
                                locations.map(loc => <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>)
                        ) : (
                            <div className="p-4 text-sm text-muted-foreground">Admin needs to add locations.</div>
                        )}
                        </SelectContent>
                    </Select>
                </div>
            </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Worker</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[220px]">Check-in</TableHead>
                <TableHead className="w-[220px]">Check-out</TableHead>
                <TableHead className="text-right w-[200px]">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingWorkers && (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                  </TableCell>
                </TableRow>
              )}
              {!isLoadingWorkers && hasWorkers ? teamWorkers.map(worker => {
                const state = attendanceState[worker.id] || defaultWorkerAttendance;
                const isActionDisabled = state.status === 'Saving' || state.status === 'Marked' || state.status === 'Absent';
                return (
                  <TableRow key={worker.id}>
                    <TableCell className="font-medium">{worker.name}</TableCell>
                    <TableCell>
                      <Badge variant={state.status === 'Marked' ? 'default' : state.status === 'Absent' ? 'destructive' : 'outline'}>{state.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Input type="text" value={state.checkInTime} onChange={e => handleTimeChange(worker.id, 'checkInTime', e.target.value)} disabled={isActionDisabled} />
                        <Select value={state.checkInAmPm} onValueChange={val => handleTimeChange(worker.id, 'checkInAmPm', val)} disabled={isActionDisabled}>
                            <SelectTrigger className="w-[80px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="AM">AM</SelectItem>
                                <SelectItem value="PM">PM</SelectItem>
                            </SelectContent>
                        </Select>
                      </div>
                    </TableCell>
                    <TableCell>
                        <div className="flex gap-2">
                            <Input type="text" value={state.checkOutTime} onChange={e => handleTimeChange(worker.id, 'checkOutTime', e.target.value)} disabled={isActionDisabled} />
                            <Select value={state.checkOutAmPm} onValueChange={val => handleTimeChange(worker.id, 'checkOutAmPm', val)} disabled={isActionDisabled}>
                                <SelectTrigger className="w-[80px]"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="AM">AM</SelectItem>
                                    <SelectItem value="PM">PM</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button size="sm" onClick={() => handleSave(worker.id)} disabled={isActionDisabled}>
                          {state.status === 'Saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => handleMarkAbsent(worker.id)} disabled={state.status === 'Saving' || state.status === 'Absent'}>
                           {state.status === 'Saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Absent'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              }) : !isLoadingWorkers && (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    No workers assigned to your team yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
