"use client";

import { useAuth } from "@/app/lib/auth-context";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { OrbitalNav } from "@/components/orbital-nav";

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

  return (
    <>
      {children}
      <OrbitalNav />
    </>
  );
}
