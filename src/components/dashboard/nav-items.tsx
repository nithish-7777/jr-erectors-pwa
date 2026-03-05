import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Users,
  MapPin,
  ClipboardList,
  Wrench,
  PenSquare,
} from 'lucide-react';

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const adminNavItems: NavItem[] = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/management', label: 'Management', icon: Users },
  { href: '/admin/attendance', label: 'Mark Attendance', icon: PenSquare },
  { href: '/admin/performance', label: 'Locations', icon: MapPin },
  { href: '/admin/tools', label: 'Utilities', icon: Wrench },
];

export const teamLeaderNavItems: NavItem[] = [
  { href: '/team-leader', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/team-leader/attendance', label: 'My Team Attendance', icon: ClipboardList },
];
