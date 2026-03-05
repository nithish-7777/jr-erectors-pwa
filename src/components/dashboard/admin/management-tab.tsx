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
import { useCollection, useFirestore, addDocumentNonBlocking, useMemoFirebase, setDocumentNonBlocking, updateDocumentNonBlocking } from "@/firebase";
import { collection, doc, getDoc } from "firebase/firestore";
import { PlusCircle, Loader2, RefreshCw, Copy, ShieldCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";
import { initializeApp, deleteApp } from "firebase/app";
import { firebaseConfig } from "@/firebase/config";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import type { Team, Worker, User } from '@/lib/types';

interface Location {
  id: string;
  name: string;
}

const generateRandomPassword = (length = 8) => {
  const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()";
  let password = "";
  for (let i = 0; i < length; i++) {
    password += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  return password;
};

export function ManagementTab() {
  // Component States
  const [newTeamName, setNewTeamName] = useState('');
  const [selectedTeamLocationId, setSelectedTeamLocationId] = useState('');
  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerMobile, setNewWorkerMobile] = useState('');
  const [selectedWorkerTeamId, setSelectedWorkerTeamId] = useState('');
  
  // Team Leader Creation States
  const [leaderName, setLeaderName] = useState('');
  const [leaderEmail, setLeaderEmail] = useState('');
  const [leaderPassword, setLeaderPassword] = useState('');
  const [selectedLeaderTeamId, setSelectedLeaderTeamId] = useState('');
  const [createdCredentials, setCreatedCredentials] = useState({email: '', password: ''});
  const [showCredentialsDialog, setShowCredentialsDialog] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(''); // 'team', 'worker', 'leader'

  // Firebase and UI Hooks
  const firestore = useFirestore();
  const { toast } = useToast();

  // Data Collections
  const teamsCollectionRef = useMemoFirebase(() => collection(firestore, 'teams'), [firestore]);
  const { data: teams, isLoading: isLoadingTeams } = useCollection<Team>(teamsCollectionRef);

  const locationsCollectionRef = useMemoFirebase(() => collection(firestore, 'locations'), [firestore]);
  const { data: locations, isLoading: isLoadingLocations } = useCollection<Location>(locationsCollectionRef);


  // Handlers
  const handleCreateTeam = () => {
    if (!newTeamName || !selectedTeamLocationId) return;
    setIsSubmitting('team');
    const location = locations?.find(l => l.id === selectedTeamLocationId);
    if (!location) {
        toast({ variant: 'destructive', title: 'Error', description: 'Selected location not found.' });
        setIsSubmitting('');
        return;
    }

    addDocumentNonBlocking(collection(firestore, 'teams'), { 
        name: newTeamName, 
        leaderIds: {},
        locationId: selectedTeamLocationId,
        locationName: location.name,
    })
      .then(() => {
        toast({ title: "Team Created", description: `Team "${newTeamName}" has been added.` });
        setNewTeamName('');
        setSelectedTeamLocationId('');
      })
      .finally(() => setIsSubmitting(''));
  };

  const handleAddWorker = async () => {
    if (!newWorkerName || !newWorkerMobile || !selectedWorkerTeamId) return;
    setIsSubmitting('worker');
    
    try {
      const teamRef = doc(firestore, 'teams', selectedWorkerTeamId);
      const teamSnap = await getDoc(teamRef);

      if (!teamSnap.exists()) {
          toast({ variant: 'destructive', title: 'Error', description: 'Selected team not found.' });
          setIsSubmitting('');
          return;
      }
      
      const team = teamSnap.data() as Team;
      const teamLeaderIds = team.leaderIds || {};

      await addDocumentNonBlocking(collection(firestore, 'workers'), {
        name: newWorkerName,
        mobileNumber: newWorkerMobile,
        teamId: selectedWorkerTeamId,
        teamLeaderIds: teamLeaderIds,
        locationId: team.locationId,
        locationName: team.locationName,
        totalHours: 0,
      });

      toast({ title: "Worker Added", description: `${newWorkerName} has been added to team ${team.name}.` });
      setNewWorkerName('');
      setNewWorkerMobile('');
      setSelectedWorkerTeamId('');

    } catch (error) {
      console.error("Error adding worker:", error);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not add worker.' });
    } finally {
      setIsSubmitting('');
    }
  };
  
  const handleCreateLeader = async () => {
      if (!leaderName || !leaderEmail || !leaderPassword || !selectedLeaderTeamId) {
          toast({ variant: "destructive", title: "Missing fields", description: "Please fill out all fields for the team leader." });
          return;
      }
      setIsSubmitting('leader');

      const secondaryAppName = 'secondary-auth-app';
      const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
      const secondaryAuth = getAuth(secondaryApp);

      try {
        const userCredential = await createUserWithEmailAndPassword(secondaryAuth, leaderEmail, leaderPassword);
        const user = userCredential.user;

        const userProfile = {
            id: user.uid,
            name: leaderName,
            email: leaderEmail,
            role: 'teamLeader',
            managedTeamIds: [selectedLeaderTeamId],
            totalHours: 0,
        };
        await setDocumentNonBlocking(doc(firestore, "users", user.uid), userProfile, { merge: true });

        const teamRef = doc(firestore, "teams", selectedLeaderTeamId);
        await updateDocumentNonBlocking(teamRef, {
            [`leaderIds.${user.uid}`]: true
        });

        setCreatedCredentials({email: leaderEmail, password: leaderPassword});
        setShowCredentialsDialog(true);
        toast({ title: "Team Leader Created", description: "Credentials are ready to be shared." });
        
        // Reset form
        setLeaderName('');
        setLeaderEmail('');
        setLeaderPassword('');
        setSelectedLeaderTeamId('');

      } catch (error: any) {
        console.error("Error creating team leader:", error);
        
        let description = "Could not create team leader. An unexpected error occurred.";
        if (error.code === 'auth/email-already-in-use') {
          description = "This email is already registered to another leader. Please use a different email.";
        } else if (error.code === 'auth/invalid-email') {
          description = "The email address is not valid. Please check and try again.";
        } else if (error.code === 'auth/weak-password') {
          description = "The password is too weak. It must be at least 6 characters long.";
        }
        
        toast({
            variant: "destructive",
            title: "Creation Failed",
            description: description,
        });
      } finally {
        await deleteApp(secondaryApp);
        setIsSubmitting('');
      }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
        toast({ title: "Copied!", description: "Credentials copied to clipboard." });
    });
  }

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Team Leader Credentials Dialog */}
        <AlertDialog open={showCredentialsDialog} onOpenChange={setShowCredentialsDialog}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center gap-2"><ShieldCheck className="text-primary"/>Team Leader Credentials</AlertDialogTitle>
                    <AlertDialogDescription>
                        These credentials have been created successfully. Copy them and share them securely with the team leader. This is the only time the password will be shown.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <div className="my-4 space-y-2 rounded-md border bg-muted p-4">
                    <p><strong>Email:</strong> {createdCredentials.email}</p>
                    <p><strong>Password:</strong> {createdCredentials.password}</p>
                </div>
                <AlertDialogFooter>
                    <Button variant="outline" onClick={() => setShowCredentialsDialog(false)}>Close</Button>
                    <Button onClick={() => copyToClipboard(`Email: ${createdCredentials.email}\nPassword: ${createdCredentials.password}`)}>
                        <Copy className="mr-2 h-4 w-4" />
                        Copy Credentials
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle>Create Team</CardTitle>
          <CardDescription>Add new teams and assign them to a location.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="team-name">Team Name</Label>
            <Input id="team-name" placeholder="E.g., Alpha Squad" value={newTeamName} onChange={e => setNewTeamName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Location</Label>
            <Select value={selectedTeamLocationId} onValueChange={setSelectedTeamLocationId} disabled={isLoadingLocations || !locations || locations.length === 0}>
                <SelectTrigger><SelectValue placeholder={isLoadingLocations ? "Loading..." : "Select a location"} /></SelectTrigger>
                <SelectContent>
                    {locations && locations.map(loc => <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>)}
                </SelectContent>
            </Select>
          </div>
          <Button className="w-full" onClick={handleCreateTeam} disabled={isSubmitting === 'team' || !newTeamName || !selectedTeamLocationId}>
            {isSubmitting === 'team' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4"/>}
            Create Team
          </Button>
        </CardContent>
      </Card>
      
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Create Team Leader</CardTitle>
          <CardDescription>Manually create login credentials for team leaders.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>Assign Team</Label>
                    <Select value={selectedLeaderTeamId} onValueChange={setSelectedLeaderTeamId} disabled={isLoadingTeams || !teams || teams.length === 0}>
                        <SelectTrigger><SelectValue placeholder={isLoadingTeams ? "Loading..." : "Select a team"} /></SelectTrigger>
                        <SelectContent>
                            {teams && teams.map(team => <SelectItem key={team.id} value={team.id}>{team.name} ({team.locationName})</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label>Leader Name</Label>
                    <Input placeholder="Leader's full name" value={leaderName} onChange={e => setLeaderName(e.target.value)} />
                </div>
                <div className="space-y-2">
                    <Label>Leader Email</Label>
                    <Input type="email" placeholder="leader@jr.in" value={leaderEmail} onChange={e => setLeaderEmail(e.target.value)} />
                </div>
                <div className="space-y-2">
                    <Label>Password</Label>
                    <div className="flex gap-2">
                        <Input type="text" placeholder="Min. 6 characters" value={leaderPassword} onChange={e => setLeaderPassword(e.target.value)} />
                        <Button variant="outline" size="icon" onClick={() => setLeaderPassword(generateRandomPassword())}><RefreshCw className="h-4 w-4"/></Button>
                    </div>
                </div>
            </div>
             <Button className="w-full" onClick={handleCreateLeader} disabled={isSubmitting === 'leader' || !leaderName || !leaderEmail || !leaderPassword || !selectedLeaderTeamId}>
                {isSubmitting === 'leader' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4"/>}
                Create Leader
            </Button>
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Add Worker to Team</CardTitle>
          <CardDescription>Enroll new workers and assign them to a team.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
                <Label>Worker Name</Label>
                <Input placeholder="Worker's full name" value={newWorkerName} onChange={e => setNewWorkerName(e.target.value)} />
            </div>
            <div className="space-y-2">
                <Label>Mobile Number</Label>
                <Input placeholder="9876543210" value={newWorkerMobile} onChange={e => setNewWorkerMobile(e.target.value)} />
            </div>
            <div className="space-y-2">
                <Label>Assign Team</Label>
                <Select value={selectedWorkerTeamId} onValueChange={setSelectedWorkerTeamId} disabled={isLoadingTeams || !teams || teams.length === 0}>
                    <SelectTrigger>
                        <SelectValue placeholder={isLoadingTeams ? "Loading..." : (teams && teams.length > 0 ? "Select a team" : "No teams created")} />
                    </SelectTrigger>
                    <SelectContent>
                        {teams && teams.length > 0 ? (
                           teams.map(team => <SelectItem key={team.id} value={team.id}>{team.name} ({team.locationName})</SelectItem>)
                        ) : (
                           <div className="p-4 text-sm text-muted-foreground">Please create a team first.</div>
                        )}
                    </SelectContent>
                </Select>
            </div>
          </div>
          <Button className="w-full md:w-auto" onClick={handleAddWorker} disabled={isSubmitting === 'worker' || isLoadingTeams || !teams || teams.length === 0 || !newWorkerName || !newWorkerMobile || !selectedWorkerTeamId}>
             {isSubmitting === 'worker' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4"/>}
             Add Worker
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

    