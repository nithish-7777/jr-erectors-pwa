
"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Calendar as CalendarIcon, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { useCollection, useFirestore, addDocumentNonBlocking, updateDocumentNonBlocking, useUser, useMemoFirebase } from "@/firebase";
import { collection, query, where, getDocs, doc, increment } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import type { Worker } from '@/lib/types';

interface Location {
    id: string;
    name: string;
}

export function WorkerAttendanceTab() {
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>('');
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [checkInTime, setCheckInTime] = useState('09:00');
  const [checkInAmPm, setCheckInAmPm] = useState('AM');
  const [checkOutTime, setCheckOutTime] = useState('05:00');
  const [checkOutAmPm, setCheckOutAmPm] = useState('PM');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const firestore = useFirestore();
  const { user: adminUser } = useUser();
  const { toast } = useToast();
  
  const workersCollectionRef = useMemoFirebase(() => collection(firestore, 'workers'), [firestore]);
  const { data: workers, isLoading: isLoadingWorkers } = useCollection<Worker>(workersCollectionRef);

  const locationsCollectionRef = useMemoFirebase(() => collection(firestore, 'locations'), [firestore]);
  const { data: locations, isLoading: isLoadingLocations } = useCollection<Location>(locationsCollectionRef);

  const handleMarkAbsent = async () => {
    if (!selectedWorkerId || !date || !adminUser) {
        toast({ variant: "destructive", title: "Missing Information", description: "Please select a worker and date." });
        return;
    }
    setIsSubmitting(true);
    
    const worker = workers?.find(w => w.id === selectedWorkerId);
    if (!worker) {
        toast({ variant: "destructive", title: "Data Error", description: "Could not find selected worker."});
        setIsSubmitting(false);
        return;
    }

    const attendanceDate = format(date, "yyyy-MM-dd");

    try {
        const attendanceColRef = collection(firestore, 'attendance');
        const q = query(attendanceColRef, where('workerId', '==', selectedWorkerId), where('attendanceDate', '==', attendanceDate));
        const querySnapshot = await getDocs(q);
        const existingAttendanceDoc = querySnapshot.docs[0];
        
        const personRef = doc(firestore, 'workers', selectedWorkerId);

        if (existingAttendanceDoc) { // Update existing record to absent
            const existingData = existingAttendanceDoc.data();
            let hoursToSubtract = 0;
            // Only subtract hours if they were previously marked present
            if (existingData.status !== 'absent' && existingData.checkInTime && existingData.checkOutTime) {
                const oldCheckIn = new Date(existingData.checkInTime);
                const oldCheckOut = new Date(existingData.checkOutTime);
                const diff = (oldCheckOut.getTime() - oldCheckIn.getTime()) / (1000 * 60 * 60);
                if (diff > 0) hoursToSubtract = diff;
            }
            
            updateDocumentNonBlocking(existingAttendanceDoc.ref, {
                status: 'absent',
                checkInTime: null,
                checkOutTime: null,
            });

            if (hoursToSubtract > 0) {
              updateDocumentNonBlocking(personRef, { totalHours: increment(-hoursToSubtract) });
            }
             toast({ title: "Worker Marked Absent", description: `${worker.name} has been marked as absent for ${attendanceDate}.` });

        } else { // Create new absent record
            const location = locations?.find(l => l.id === selectedLocationId);
             if (!location) {
                toast({ variant: "destructive", title: "Missing Information", description: "Please select a location to mark absent." });
                setIsSubmitting(false);
                return;
            }
            addDocumentNonBlocking(attendanceColRef, {
                workerId: selectedWorkerId,
                workerName: worker.name,
                workerTeamId: worker.teamId,
                workerTeamLeaderIds: worker.teamLeaderIds || {},
                attendanceDate: attendanceDate,
                checkInTime: null,
                checkOutTime: null,
                status: 'absent',
                locationId: selectedLocationId,
                locationName: location.name,
                markedByUserId: adminUser.uid,
            });
            toast({ title: "Worker Marked Absent", description: `${worker.name} has been marked as absent for ${attendanceDate}.` });
        }
    } catch(e) {
        console.error(e);
    } finally {
        setIsSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedWorkerId || !date || !adminUser || !selectedLocationId) {
        toast({ variant: "destructive", title: "Missing Information", description: "Please select a worker, location, and date." });
        return;
    }
    if (!checkInTime) {
        toast({ variant: "destructive", title: "Missing Check-in Time", description: "Please provide a check-in time." });
        return;
    }
    setIsSubmitting(true);

    const worker = workers?.find(w => w.id === selectedWorkerId);
    const location = locations?.find(l => l.id === selectedLocationId);

    if (!worker || !location) {
        toast({ variant: "destructive", title: "Data Error", description: "Could not find selected worker or location."});
        setIsSubmitting(false);
        return;
    }

    const parseTime = (time: string, ampm: string) => {
        let [hours, minutes] = time.split(':').map(Number);
        if (ampm === 'PM' && hours < 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0; // Midnight case
        const baseDate = new Date(date); // Use selected date
        baseDate.setHours(hours, minutes, 0, 0);
        return baseDate;
    };

    const attendanceDate = format(date, "yyyy-MM-dd");
    const checkInDateTime = parseTime(checkInTime, checkInAmPm);
    const checkOutDateTime = checkOutTime ? parseTime(checkOutTime, checkOutAmPm) : null;
    
    if (checkOutDateTime && checkInDateTime.getTime() >= checkOutDateTime.getTime()) {
        toast({ variant: "destructive", title: "Invalid Time", description: "Check-out time must be after check-in time." });
        setIsSubmitting(false);
        return;
    }

    const newHoursWorked = checkOutDateTime ? (checkOutDateTime.getTime() - checkInDateTime.getTime()) / (1000 * 60 * 60) : 0;

    try {
        const attendanceColRef = collection(firestore, 'attendance');
        const q = query(attendanceColRef, where('workerId', '==', selectedWorkerId), where('attendanceDate', '==', attendanceDate));
        const querySnapshot = await getDocs(q);
        const existingAttendanceDoc = querySnapshot.docs[0];
        
        const personRef = doc(firestore, 'workers', selectedWorkerId);

        if (existingAttendanceDoc) { // Update existing attendance
            const existingData = existingAttendanceDoc.data();
            let oldHoursWorked = 0;
            if (existingData.status !== 'absent' && existingData.checkInTime && existingData.checkOutTime) {
                const oldCheckIn = new Date(existingData.checkInTime);
                const oldCheckOut = new Date(existingData.checkOutTime);
                const diff = (oldCheckOut.getTime() - oldCheckIn.getTime()) / (1000 * 60 * 60);
                if (diff > 0) oldHoursWorked = diff;
            }
            const hourDifference = newHoursWorked - oldHoursWorked;
            
            updateDocumentNonBlocking(existingAttendanceDoc.ref, {
                checkInTime: checkInDateTime.toISOString(),
                checkOutTime: checkOutDateTime ? checkOutDateTime.toISOString() : null,
                locationId: selectedLocationId,
                locationName: location.name,
                status: 'present',
            });
            if (hourDifference !== 0) {
              updateDocumentNonBlocking(personRef, { totalHours: increment(hourDifference) });
            }
             toast({ title: "Worker Attendance Updated", description: `Attendance for ${worker.name} has been updated.` });

        } else { // Create new attendance
            addDocumentNonBlocking(attendanceColRef, {
                workerId: selectedWorkerId,
                workerName: worker.name,
                workerTeamId: worker.teamId,
                workerTeamLeaderIds: worker.teamLeaderIds || {},
                attendanceDate: attendanceDate,
                checkInTime: checkInDateTime.toISOString(),
                checkOutTime: checkOutDateTime ? checkOutDateTime.toISOString() : null,
                locationId: selectedLocationId,
                locationName: location.name,
                markedByUserId: adminUser.uid,
                status: 'present',
            });
             if (newHoursWorked > 0) {
                updateDocumentNonBlocking(personRef, { totalHours: increment(newHoursWorked) });
            }
            toast({ title: "Worker Attendance Submitted", description: `Attendance for ${worker.name} has been saved.` });
        }
    } catch(e) {
        // Error is handled globally by non-blocking writers
        console.error(e);
    } finally {
        setIsSubmitting(false);
    }
  };
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>Mark Worker Attendance</CardTitle>
        <CardDescription>Manually log check-in and check-out times for any worker.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
            <div className="space-y-2">
              <Label>Select Worker</Label>
              <Select value={selectedWorkerId} onValueChange={setSelectedWorkerId} disabled={isLoadingWorkers || !workers || workers.length === 0} >
                <SelectTrigger>
                  <SelectValue placeholder={isLoadingWorkers ? "Loading..." : (workers && workers.length > 0 ? "Choose a worker" : "No workers found")} />
                </SelectTrigger>
                <SelectContent>
                  {workers && workers.map(worker => <SelectItem key={worker.id} value={worker.id}>{worker.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Select Location</Label>
              <Select value={selectedLocationId} onValueChange={setSelectedLocationId} disabled={isLoadingLocations || !locations || locations.length === 0} >
                <SelectTrigger>
                  <SelectValue placeholder={isLoadingLocations ? "Loading..." : (locations && locations.length > 0 ? "Choose a location" : "No locations found")} />
                </SelectTrigger>
                <SelectContent>
                  {locations && locations.map(location => <SelectItem key={location.id} value={location.id}>{location.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
                <Label htmlFor="date">Attendance Date</Label>
                <Popover>
                    <PopoverTrigger asChild>
                    <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal", !date && "text-muted-foreground")} >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {date ? format(date, "PPP") : <span>Pick a date</span>}
                    </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                    <Calendar mode="single" selected={date} onSelect={setDate} initialFocus />
                    </PopoverContent>
                </Popover>
            </div>
        </div>
         <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div className="space-y-2">
                <Label htmlFor="check-in">Check-in Time</Label>
                <div className="flex gap-2">
                    <Input id="check-in" type="text" value={checkInTime} onChange={e => setCheckInTime(e.target.value)} placeholder="HH:mm" />
                    <Select value={checkInAmPm} onValueChange={setCheckInAmPm}>
                        <SelectTrigger className="w-[80px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="AM">AM</SelectItem>
                            <SelectItem value="PM">PM</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <div className="space-y-2">
                <Label htmlFor="check-out">Check-out Time</Label>
                 <div className="flex gap-2">
                    <Input id="check-out" type="text" value={checkOutTime} onChange={e => setCheckOutTime(e.target.value)} placeholder="HH:mm" />
                    <Select value={checkOutAmPm} onValueChange={setCheckOutAmPm}>
                        <SelectTrigger className="w-[80px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="AM">AM</SelectItem>
                            <SelectItem value="PM">PM</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={handleSubmit} disabled={isSubmitting || isLoadingWorkers || !workers || workers.length === 0 || isLoadingLocations || !locations || locations.length === 0}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Mark/Update Attendance
          </Button>
          <Button variant="destructive" onClick={handleMarkAbsent} disabled={isSubmitting || isLoadingWorkers || !selectedWorkerId || !date}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Mark Absent
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
