'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from '@/components/ui/table';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query, where, documentId, orderBy } from 'firebase/firestore';
import { format } from 'date-fns';
import { Loader2, ArrowUpDown } from 'lucide-react';
import type { Location, Worker, Team, User as AppUser } from '@/lib/types';
import { Button } from '@/components/ui/button';

interface AttendanceRecord {
    id: string;
    attendanceDate: string;
    checkInTime: string;
    checkOutTime: string | null;
}

const calculateHours = (checkIn: string, checkOut: string | null): number => {
    if (!checkOut) return 0;
    try {
        const diff = new Date(checkOut).getTime() - new Date(checkIn).getTime();
        return diff > 0 ? diff / (1000 * 60 * 60) : 0;
    } catch { return 0; }
};

const formatTimeRange = (checkIn: string, checkOut: string | null): string => {
    if (!checkOut) return format(new Date(checkIn), 'p');
    return `${format(new Date(checkIn), 'p')} - ${format(new Date(checkOut), 'p')}`;
};

export function AttendanceReport() {
    const [selectedLocationId, setSelectedLocationId] = useState('');
    const [selectedType, setSelectedType] = useState<'workers' | 'leaders'>('workers');
    const [selectedPersonId, setSelectedPersonId] = useState('');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    
    const firestore = useFirestore();

    // Data Fetching
    const { data: locations, isLoading: isLoadingLocations } = useCollection<Location>(useMemoFirebase(() => collection(firestore, 'locations'), [firestore]));

    const { data: teamsInLocation } = useCollection<Team>(useMemoFirebase(() => 
        selectedLocationId ? query(collection(firestore, 'teams'), where('locationId', '==', selectedLocationId)) : null,
    [firestore, selectedLocationId]));

    const { data: workersInLocation, isLoading: isLoadingWorkers } = useCollection<Worker>(useMemoFirebase(() => 
        selectedLocationId ? query(collection(firestore, 'workers'), where('locationId', '==', selectedLocationId)) : null,
    [firestore, selectedLocationId]));
    
    const leaderIdsInLocation = useMemo(() => {
        const ids = new Set<string>();
        teamsInLocation?.forEach(team => team.leaderIds && Object.keys(team.leaderIds).forEach(id => ids.add(id)));
        return Array.from(ids);
    }, [teamsInLocation]);

    const { data: leadersInLocation, isLoading: isLoadingLeaders } = useCollection<AppUser>(useMemoFirebase(() =>
        leaderIdsInLocation.length > 0 ? query(collection(firestore, 'users'), where(documentId(), 'in', leaderIdsInLocation)) : null
    , [firestore, leaderIdsInLocation]));

    const attendanceQuery = useMemoFirebase(() => {
        if (!selectedPersonId) return null;
        const collectionName = selectedType === 'workers' ? 'attendance' : 'leaderAttendance';
        const personIdField = selectedType === 'workers' ? 'workerId' : 'leaderId';
        return query(collection(firestore, collectionName), where(personIdField, '==', selectedPersonId), orderBy('attendanceDate', sortOrder));
    }, [firestore, selectedPersonId, selectedType, sortOrder]);

    const { data: attendanceHistory, isLoading: isLoadingAttendance } = useCollection<AttendanceRecord>(attendanceQuery);
    
    const totalHours = useMemo(() => {
        return attendanceHistory?.reduce((acc, record) => acc + calculateHours(record.checkInTime, record.checkOutTime), 0) || 0;
    }, [attendanceHistory]);

    const peopleList = selectedType === 'workers' ? workersInLocation : leadersInLocation;
    const isLoadingPeople = selectedType === 'workers' ? isLoadingWorkers : isLoadingLeaders;

    const handleTypeChange = (type: 'workers' | 'leaders') => {
        setSelectedType(type);
        setSelectedPersonId('');
    };

    const handleSort = () => {
        setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    }

    const renderEmptyState = (message: string) => (
        <TableRow>
            <TableCell colSpan={3} className="h-24 text-center">
                {message}
            </TableCell>
        </TableRow>
    );

    return (
        <Card className="lg:col-span-2">
            <CardHeader>
                <CardTitle>Individual Attendance Report</CardTitle>
                <CardDescription>
                    Select a location, type, and person to view their complete attendance history.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Select onValueChange={setSelectedLocationId} value={selectedLocationId} disabled={isLoadingLocations}>
                        <SelectTrigger><SelectValue placeholder="Select Location" /></SelectTrigger>
                        <SelectContent>
                            {locations?.map(loc => <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <Select onValueChange={(value) => handleTypeChange(value as 'workers' | 'leaders')} value={selectedType} disabled={!selectedLocationId}>
                        <SelectTrigger><SelectValue placeholder="Select Type" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="workers">Workers</SelectItem>
                            <SelectItem value="leaders">Leaders</SelectItem>
                        </SelectContent>
                    </Select>
                     <Select onValueChange={setSelectedPersonId} value={selectedPersonId} disabled={!selectedLocationId || isLoadingPeople}>
                        <SelectTrigger>
                            <SelectValue placeholder={isLoadingPeople ? 'Loading...' : `Select ${selectedType === 'workers' ? 'Worker' : 'Leader'}`} />
                        </SelectTrigger>
                        <SelectContent>
                            {peopleList && peopleList.length > 0 ? (
                                peopleList.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)
                            ) : (
                                <div className="p-2 text-sm text-muted-foreground">No one found.</div>
                            )}
                        </SelectContent>
                    </Select>
                </div>
                
                {selectedPersonId && (
                    <div className="border rounded-md">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>
                                        <Button variant="ghost" onClick={handleSort}>
                                            Date
                                            <ArrowUpDown className="ml-2 h-4 w-4" />
                                        </Button>
                                    </TableHead>
                                    <TableHead>Time</TableHead>
                                    <TableHead className="text-right">Hours</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoadingAttendance && renderEmptyState("Loading history...")}
                                {!isLoadingAttendance && attendanceHistory?.length === 0 && renderEmptyState("No attendance records found.")}
                                {!isLoadingAttendance && attendanceHistory?.map(record => (
                                    <TableRow key={record.id}>
                                        <TableCell>{format(new Date(record.attendanceDate), 'PP')}</TableCell>
                                        <TableCell>{formatTimeRange(record.checkInTime, record.checkOutTime)}</TableCell>
                                        <TableCell className="text-right">{calculateHours(record.checkInTime, record.checkOutTime).toFixed(1)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                            <TableFooter>
                                <TableRow>
                                    <TableCell colSpan={2} className="font-bold text-lg text-glow-primary">Total Hours</TableCell>
                                    <TableCell className="text-right font-bold text-lg text-glow-primary">{totalHours.toFixed(1)}</TableCell>
                                </TableRow>
                            </TableFooter>
                        </Table>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
