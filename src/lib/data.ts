import type { DailyAttendanceSummaryNotificationInput } from "@/ai/flows/daily-attendance-summary-notification-flow";
import type { User } from "./types";

export const locations: string[] = [];

export const workers: { id: string; name: string; teamId: string; mobile: string; }[] = [];

export const teamLeaders: { id: string; name: string; email: string; teamId: string; }[] = [];

export const teams: { id: string; name: string; leaderId: string | null; }[] = [];

export const users: User[] = [];

export const attendanceRecords: { workerId: string; date: string; checkIn: string | null; checkOut: string | null; status: string; }[] = [];

export const mockAttendanceForAI: DailyAttendanceSummaryNotificationInput = {
  teamName: '',
  date: new Date().toISOString().split('T')[0],
  attendanceRecords: []
};
