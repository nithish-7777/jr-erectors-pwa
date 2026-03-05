
export type User = {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'teamLeader';
  managedTeamIds?: string[];
  totalHours?: number;
};

export type Team = {
  id: string;
  name: string;
  leaderIds?: { [key: string]: boolean };
  locationId: string;
  locationName: string;
}

export type Worker = {
  id: string;
  name: string;
  mobileNumber: string;
  teamId: string;
  teamLeaderIds?: { [key: string]: boolean };
  totalHours?: number;
  locationId: string;
  locationName: string;
}

export type Location = {
    id: string;
    name:string;
}

export type Attendance = {
    id: string;
    checkInTime: string | null;
    checkOutTime: string | null;
    status?: 'present' | 'absent';
    workerId?: string; // This will exist for worker attendance
    leaderId?: string; // This will exist for leader attendance
    workerName?: string;
    leaderName?: string;
    attendanceDate: string;
    workerTeamId?: string;
    workerTeamLeaderIds?: { [key: string]: boolean };
    locationName?: string;
    locationId?: string;
    markedByUserId?: string;
}

export type Payment = {
  id: string;
  workerId: string;
  workerName: string;
  paymentDate: string;
  amount: number;
  baseHours: number;
  otHours: number;
  rate: number;
  processedByUserId: string;
};
