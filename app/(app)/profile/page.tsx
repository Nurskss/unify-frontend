"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";

import { useAuth } from "@/app/lib/auth-context";
import { auth } from "@/app/lib/firebase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ProfilePage() {
  const { user } = useAuth();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const logout = async () => {
    if (loggingOut) return;

    const ok = window.confirm("Log out of this account?");
    if (!ok) return;

    setLoggingOut(true);
    try {
      await signOut(auth);

      // Optional: push to login immediately for UX.
      // AppLayout will also redirect automatically when user becomes null.
      router.replace("/login");
    } catch (e) {
      console.error(e);
      window.alert("Logout failed. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Profile</h1>

      <Card>
        <CardHeader>
          <CardTitle>Firebase</CardTitle>
        </CardHeader>

        <CardContent className="text-sm space-y-2">
          <div>
            <span className="font-medium">Email:</span> {user?.email ?? "-"}
          </div>
          <div>
            <span className="font-medium">Name:</span> {user?.displayName ?? "-"}
          </div>
          <div>
            <span className="font-medium">UID:</span> {user?.uid ?? "-"}
          </div>

          <div className="pt-4">
            <Button
              type="button"
              variant="destructive"
              className="w-full"
              onClick={logout}
              disabled={loggingOut}
            >
              {loggingOut ? "Logging out…" : "Log out"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
