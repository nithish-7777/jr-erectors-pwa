"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { collection, doc, query, limit, getDocs } from "firebase/firestore";
import { useAuth, useFirestore, setDocumentNonBlocking } from "@/firebase";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { ShieldAlert } from "lucide-react";

const formSchema = z.object({
  name: z.string().min(2, { message: "Name must be at least 2 characters." }),
  email: z.string().email({ message: "Invalid email address." }),
  password: z.string().min(6, { message: "Password must be at least 6 characters." }),
});

export function SignupForm() {
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const auth = useAuth();
  const firestore = useFirestore();

  const [adminExists, setAdminExists] = useState<boolean | undefined>(undefined);
  const isLoadingUsers = adminExists === undefined;

  useEffect(() => {
    const checkAdmin = async () => {
        if (!firestore) return;
        try {
            // Attempt to fetch one document. If this fails due to permissions,
            // we'll catch the error and assume an admin exists.
            const usersQuery = query(collection(firestore, 'users'), limit(1));
            const querySnapshot = await getDocs(usersQuery);
            setAdminExists(!querySnapshot.empty);
        } catch (error) {
            // This permission error is expected if rules are locked down (i.e., after an admin exists).
            // We can safely assume an admin exists.
            setAdminExists(true);
        }
    };
    checkAdmin();
  }, [firestore]);


  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (adminExists) {
      toast({
        variant: "destructive",
        title: "Signup Blocked",
        description: "A master admin account already exists.",
      });
      return;
    }
    setIsLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, values.email, values.password);
      const user = userCredential.user;

      const userProfile = {
        id: user.uid,
        name: values.name,
        email: values.email,
        role: 'admin',
      };

      const userDocRef = doc(firestore, "users", user.uid);
      setDocumentNonBlocking(userDocRef, userProfile, { merge: true });

      toast({
        title: "Account Created",
        description: "Your master admin account has been created. Redirecting to login...",
      });
      router.push('/login');

    } catch (error: any) {
      console.error("Signup Error:", error);
      let description = "An unexpected error occurred. Please try again.";
      if (error.code === 'auth/email-already-in-use') {
        description = "This email is already registered. Please login instead.";
      }
      toast({
        variant: "destructive",
        title: "Signup Failed",
        description,
      });
    } finally {
      setIsLoading(false);
    }
  }

  if (isLoadingUsers) {
      return (
        <div className="flex justify-center items-center p-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary"/>
        </div>
      )
  }

  if (adminExists) {
    return (
        <div className="space-y-4">
            <Alert variant="destructive">
                <ShieldAlert className="h-4 w-4" />
                <AlertTitle>Admin Account Exists</AlertTitle>
                <AlertDescription>
                A master admin account has already been created. Please log in to manage the application.
                </AlertDescription>
            </Alert>
             <Button variant="secondary" className="w-full" asChild>
                <Link href="/login">Go to Login</Link>
            </Button>
        </div>
    )
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Full Name</FormLabel>
              <FormControl>
                <Input placeholder="Master Admin" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input placeholder="admin@jr.com" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <Input type="password" placeholder="••••••••" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex flex-col gap-4">
          <Button type="submit" disabled={isLoading || isLoadingUsers} className="w-full">
            {(isLoading || isLoadingUsers) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Account
          </Button>
          <div className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="text-primary hover:underline">
              Login
            </Link>
          </div>
        </div>
      </form>
    </Form>
  );
}
