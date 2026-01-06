"use client";

import { useAuth } from "@/app/lib/auth-context";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { signOut } from "firebase/auth";
import { auth } from "@/app/lib/firebase";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, router, pathname]);

  if (loading) return null;
  if (!user) return null;

  const logout = async () => {
    await signOut(auth);
    router.replace("/");
  };

  return (
    <div className="min-h-screen flex">
      <aside className="w-64 border-r p-4">
        <div className="font-semibold mb-6">Unify</div>
        <nav className="space-y-2">
          <Link className="block" href="/app">Dashboard</Link>
          <Link className="block" href="/profile">Profile</Link>
        </nav>

        <div className="mt-6">
          <Button variant="secondary" onClick={logout} className="w-full">
            Sign out
          </Button>
        </div>
      </aside>

      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
