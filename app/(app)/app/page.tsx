"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/app/lib/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function DashboardPage() {
  const { user } = useAuth();
  const [me, setMe] = useState<any>(null);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    const run = async () => {
      setError("");
      const base = process.env.NEXT_PUBLIC_API_BASE_URL;
      if (!base) {
        setError("NEXT_PUBLIC_API_BASE_URL is not set.");
        return;
      }
      if (!user) return;

      const token = await user.getIdToken();
      const res = await fetch(`${base}/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const text = await res.text();
      if (!res.ok) {
        setError(`HTTP ${res.status}: ${text}`);
        return;
      }
      setMe(JSON.parse(text));
    };

    run().catch((e) => setError(String(e)));
  }, [user]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <Card>
        <CardHeader>
          <CardTitle>Backend identity</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          {error && <div className="text-red-600">{error}</div>}
          {!error && !me && <div>Loading…</div>}
          {me && (
            <pre className="whitespace-pre-wrap">
              {JSON.stringify(me, null, 2)}
            </pre>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
