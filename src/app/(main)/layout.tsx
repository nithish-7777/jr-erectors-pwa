'use client';

import { Header } from "@/components/dashboard/header";
import { Sidebar } from "@/components/dashboard/sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { useUser, useDoc, useFirestore, useMemoFirebase } from "@/firebase";
import { doc } from "firebase/firestore";
import { useRouter, usePathname } from "next/navigation";
import type { User as AppUser } from "@/lib/types";
import { useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";

function FullPageSkeleton() {
  return (
      <div className="space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-8 w-1/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              <Skeleton className="h-28 rounded-lg" />
              <Skeleton className="h-28 rounded-lg" />
              <Skeleton className="h-28 rounded-lg" />
              <Skeleton className="h-28 rounded-lg" />
          </div>
            <Skeleton className="h-96 rounded-lg" />
      </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const router = useRouter();
  const pathname = usePathname();

  const userDocRef = useMemoFirebase(() => {
    if (!user) return null;
    return doc(firestore, "users", user.uid);
  }, [firestore, user]);

  const { data: userProfile, isLoading: isProfileLoading } = useDoc<AppUser>(userDocRef);

  const isLoading = isUserLoading || (user && isProfileLoading);

  useEffect(() => {
    if (isLoading) return; // Wait until all loading is done

    if (!user) {
      router.replace('/login');
      return;
    }
    
    if (userProfile) {
      const isAdminRoute = pathname.startsWith('/admin');
      const isTeamLeaderRoute = pathname.startsWith('/team-leader');

      if (userProfile.role === 'admin' && !isAdminRoute) {
        router.replace('/admin');
      } else if (userProfile.role === 'teamLeader' && !isTeamLeaderRoute) {
        router.replace('/team-leader');
      }
    } else if (user) {
      // User is authenticated but no profile found, redirect to login
      router.replace('/login');
    }

  }, [isLoading, user, userProfile, pathname, router]);


  const isAuthorized = () => {
    if (!userProfile) return false;
    const isAdminRoute = pathname.startsWith('/admin');
    const isTeamLeaderRoute = pathname.startsWith('/team-leader');
    if (userProfile.role === 'admin' && isAdminRoute) return true;
    if (userProfile.role === 'teamLeader' && isTeamLeaderRoute) return true;
    // If roles and routes don't match (e.g. admin on leader route), this will be false
    // and the redirection useEffect will handle it.
    return false;
  };

  // Render a full-page skeleton while loading or if not authorized yet
  // This prevents child components from mounting and making premature data requests
  if (isLoading || !userProfile || !isAuthorized()) {
    return (
      <SidebarProvider>
        <div className="flex min-h-screen">
          <Sidebar user={userProfile} />
          <div className="flex-1 flex-col">
            <Header user={userProfile} />
            <main className="flex-1 p-4 md:p-6">
              <FullPageSkeleton />
            </main>
          </div>
        </div>
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen">
        <Sidebar user={userProfile} />
        <div className="flex-1 flex-col">
          <Header user={userProfile} />
          <main className="flex-1 p-4 md:p-6">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
