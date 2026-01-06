"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/app/lib/auth-context";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function PublicLanding() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) router.replace("/app");
  }, [loading, user, router]);

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center space-y-4 max-w-md">
        <h1 className="text-4xl font-bold">Unify</h1>
        <p className="text-muted-foreground">
          Connect people, plans, and intent.
        </p>
        <Button asChild>
          <Link href="/login">Get started</Link>
        </Button>
      </div>
    </main>
  );
}
