"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCollection, useFirestore, addDocumentNonBlocking, deleteDocumentNonBlocking, useMemoFirebase } from "@/firebase";
import { collection, doc } from "firebase/firestore";
import { PlusCircle, Trash2, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Location {
  id: string;
  name: string;
}

export function LocationTab() {
  const [newLocationName, setNewLocationName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const firestore = useFirestore();
  const { toast } = useToast();

  const locationsCollectionRef = useMemoFirebase(() => collection(firestore, 'locations'), [firestore]);
  const { data: locations, isLoading: isLoadingLocations } = useCollection<Location>(locationsCollectionRef);
  
  const handleAddLocation = () => {
    if (!newLocationName) return;
    setIsSubmitting(true);
    addDocumentNonBlocking(collection(firestore, 'locations'), { name: newLocationName })
      .then(() => {
        toast({ title: "Location Added", description: `Location "${newLocationName}" has been added.` });
        setNewLocationName('');
      })
      .finally(() => setIsSubmitting(false));
  };

  const handleDeleteLocation = (locationId: string) => {
    deleteDocumentNonBlocking(doc(firestore, 'locations', locationId))
      .then(() => {
        toast({ title: "Location Removed" });
      });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Manage Locations</CardTitle>
        <CardDescription>Add or remove work locations.</CardDescription>
      </CardHeader>
      <CardContent>
          <div className="flex gap-4 mb-4">
              <Input placeholder="New location city" className="max-w-xs" value={newLocationName} onChange={e => setNewLocationName(e.target.value)} />
              <Button onClick={handleAddLocation} disabled={isSubmitting || !newLocationName}>
                  {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4"/>}
                  Add Location
              </Button>
          </div>
          <div className="border rounded-md">
              <Table>
                  <TableHeader>
                  <TableRow>
                      <TableHead>Location</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                  </TableHeader>
                  <TableBody>
                  {isLoadingLocations && <TableRow><TableCell colSpan={2} className="h-24 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" /></TableCell></TableRow>}
                  {!isLoadingLocations && locations && locations.length > 0 ? (
                      locations.map((location) => (
                          <TableRow key={location.id}>
                          <TableCell className="font-medium">{location.name}</TableCell>
                          <TableCell className="text-right">
                              <Button variant="ghost" size="icon" onClick={() => handleDeleteLocation(location.id)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                          </TableCell>
                          </TableRow>
                      ))
                  ) : !isLoadingLocations && (
                      <TableRow>
                          <TableCell colSpan={2} className="h-24 text-center">
                              No locations added yet. Add your first location to get started.
                          </TableCell>
                      </TableRow>
                  )}
                  </TableBody>
              </Table>
          </div>
      </CardContent>
    </Card>
  );
}
