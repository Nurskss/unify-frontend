"use client";

import { useAuth } from "@/app/lib/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ProfilePage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Profile</h1>

      <Card>
        <CardHeader>
          <CardTitle>Firebase</CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-2">
          <div><span className="font-medium">Email:</span> {user?.email ?? "-"}</div>
          <div><span className="font-medium">Name:</span> {user?.displayName ?? "-"}</div>
          <div><span className="font-medium">UID:</span> {user?.uid ?? "-"}</div>
        </CardContent>
      </Card>
    </div>
  );
}
