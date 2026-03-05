import { SignupForm } from "@/components/auth/signup-form";
import { Logo } from "@/components/logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SignupPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card className="bg-card/80 backdrop-blur-sm border-primary/20 box-glow-primary">
          <CardHeader className="items-center text-center">
            <Logo />
            <CardTitle className="pt-4 text-2xl font-bold">Admin Account Creation</CardTitle>
            <CardDescription>Setup for the main administrator account.</CardDescription>
          </CardHeader>
          <CardContent>
            <SignupForm />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
