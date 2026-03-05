"use client"

import {
  Sidebar as SidebarPrimitive,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarMenuSkeleton,
} from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { Logo } from "@/components/logo"
import { adminNavItems, teamLeaderNavItems } from "@/components/dashboard/nav-items"
import Link from "next/link"
import { usePathname } from "next/navigation"
import type { User } from "@/lib/types"

type SidebarProps = {
  user: User | null;
}

export function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname()

  if (!user) {
     return (
        <SidebarPrimitive collapsible="icon">
        <SidebarHeader>
            <Logo />
        </SidebarHeader>
        <Separator />
        <SidebarContent>
            <SidebarMenu>
                <SidebarMenuSkeleton showIcon />
                <SidebarMenuSkeleton showIcon />
                <SidebarMenuSkeleton showIcon />
                <SidebarMenuSkeleton showIcon />
                <SidebarMenuSkeleton showIcon />
                <SidebarMenuSkeleton showIcon />
            </SidebarMenu>
        </SidebarContent>
        <Separator />
        <SidebarFooter className="p-4 text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} JR Erectors
        </SidebarFooter>
        </SidebarPrimitive>
    );
  }
  
  const navItems = user.role === "admin" ? adminNavItems : teamLeaderNavItems

  return (
    <SidebarPrimitive collapsible="icon">
      <SidebarHeader>
        <Logo />
      </SidebarHeader>
      <Separator />
      <SidebarContent>
        <SidebarMenu>
          {navItems.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={pathname === item.href}
                tooltip={{ children: item.label }}
              >
                <Link href={item.href}>
                  <item.icon />
                  <span>{item.label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <Separator />
      <SidebarFooter className="p-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} JR Erectors
      </SidebarFooter>
    </SidebarPrimitive>
  )
}
