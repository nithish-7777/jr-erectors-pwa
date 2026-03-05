"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Undo, Trash2, Loader2, Printer } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useState, useMemo } from "react";
import { useCollection, useFirestore, useUser, useMemoFirebase, addDocumentNonBlocking } from "@/firebase";
import { collection } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import type { Worker } from "@/lib/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";

export function ToolsTab() {
  const firestore = useFirestore();
  const { user: adminUser } = useUser();
  const { toast } = useToast();
  
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>('');
  const [rate, setRate] = useState<number>(0);
  const [otHours, setOtHours] = useState<number>(0);
  const [isSaving, setIsSaving] = useState(false);

  const workersCollectionRef = useMemoFirebase(() => collection(firestore, 'workers'), [firestore]);
  const { data: workers, isLoading: isLoadingWorkers } = useCollection<Worker>(workersCollectionRef);

  const selectedWorker = useMemo(() => {
    return workers?.find(w => w.id === selectedWorkerId);
  }, [workers, selectedWorkerId]);

  const salaryDetails = useMemo(() => {
    const baseHours = selectedWorker?.totalHours || 0;
    const basePay = baseHours * rate;
    const otPay = otHours * rate * 1.5;
    const totalPay = basePay + otPay;
    return { basePay, otPay, totalPay };
  }, [selectedWorker, rate, otHours]);

  const handleSavePayment = async () => {
    if (!selectedWorker || !adminUser || rate <= 0) {
      toast({ variant: "destructive", title: "Error", description: "Please select a worker and set a valid rate." });
      return;
    }
    setIsSaving(true);
    try {
      await addDocumentNonBlocking(collection(firestore, 'payments'), {
        workerId: selectedWorker.id,
        workerName: selectedWorker.name,
        paymentDate: format(new Date(), "yyyy-MM-dd"),
        amount: salaryDetails.totalPay,
        baseHours: selectedWorker.totalHours || 0,
        otHours: otHours,
        rate: rate,
        processedByUserId: adminUser.uid,
      });
      toast({ title: "Payment Saved", description: `Payment of ₹${salaryDetails.totalPay.toFixed(2)} for ${selectedWorker.name} has been recorded.` });
    } catch (e) {
        console.error(e)
        // Global error handler will catch permission issues
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrintSlip = () => {
      toast({ title: "Coming Soon", description: "Printing functionality is not yet implemented."});
  }

  return (
    <div className="grid w-full max-w-4xl grid-cols-1 gap-6 mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>Manual Salary Calculator</CardTitle>
          <CardDescription>Calculate salary for a worker based on their total hours.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 col-span-2">
              <Label>Select Worker</Label>
              <Select value={selectedWorkerId} onValueChange={setSelectedWorkerId} disabled={isLoadingWorkers}>
                  <SelectTrigger>
                      <SelectValue placeholder={isLoadingWorkers ? "Loading..." : "Select a worker"} />
                  </SelectTrigger>
                  <SelectContent>
                      {workers?.map(w => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
                  </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="hourly-rate">Hourly Rate (₹)</Label>
              <Input id="hourly-rate" type="number" placeholder="e.g., 250" value={rate || ''} onChange={e => setRate(Number(e.target.value))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="total-hours">Total Hours Worked</Label>
              <Input id="total-hours" type="number" value={selectedWorker?.totalHours?.toFixed(1) || '0.0'} readOnly disabled className="bg-muted/50" />
            </div>
             <div className="space-y-2">
              <Label htmlFor="ot-hours">Overtime Hours</Label>
              <Input id="ot-hours" type="number" placeholder="e.g., 5" value={otHours || ''} onChange={e => setOtHours(Number(e.target.value))} />
            </div>
            <div className="space-y-2">
              <Label>OT Rate</Label>
              <Input value="1.5x" readOnly disabled className="bg-muted/50" />
            </div>
          </div>
           <div className="space-y-2 rounded-lg border bg-muted/30 p-4 text-center">
             <p className="text-sm text-muted-foreground">Basic: <span className="font-semibold text-foreground">₹{salaryDetails.basePay.toFixed(2)}</span> | OT: <span className="font-semibold text-foreground">₹{salaryDetails.otPay.toFixed(2)}</span></p>
             <p className="text-muted-foreground">Calculated Net Salary</p>
             <p className="text-3xl font-bold text-primary">₹{salaryDetails.totalPay.toFixed(2)}</p>
           </div>
           <div className="flex gap-2">
             <Button onClick={handleSavePayment} disabled={isSaving || !selectedWorker} className="w-full">
                {isSaving && <Loader2 className="mr-2"/>}
                Save Payment
            </Button>
             <Button onClick={handlePrintSlip} variant="outline" className="w-full">
                <Printer className="mr-2"/>
                Print Slip
            </Button>
           </div>
        </CardContent>
      </Card>
      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
          <CardDescription>These actions are irreversible. Proceed with caution.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col md:flex-row gap-4">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Reset Monthly Data
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete all attendance and payroll data for the current month.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction>Continue</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

           <Button variant="outline">
            <Undo className="mr-2 h-4 w-4" />
            Undo Last Reset
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
