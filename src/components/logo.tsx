import { HardHat } from 'lucide-react';
import Link from 'next/link';

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-2 group ${className}`}>
      <div className="p-2 bg-primary/20 rounded-lg border border-primary/50 group-hover:bg-primary/30 transition-colors">
        <HardHat className="h-6 w-6 text-primary text-glow-primary" />
      </div>
      <h1 className="text-xl font-bold text-glow-primary tracking-wider">JR ERECTORS</h1>
    </Link>
  );
}
