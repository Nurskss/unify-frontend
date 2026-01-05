"use client";

import { useState } from "react";
import { auth } from "@/lib/firebase";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function Home() {
  const [status, setStatus] = useState<string>("Not signed in");
  const [response, setResponse] = useState<string>("");

  const handleSignIn = async () => {
    setResponse("");
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const token = await cred.user.getIdToken();
    setStatus(`Signed in as ${cred.user.email ?? "(no email)"} (token OK)`);
    console.log("Firebase ID token:", token);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setStatus("Not signed in");
    setResponse("");
  };

  const callBackend = async () => {
    setResponse("");
    const user = auth.currentUser;
    if (!user) {
      setResponse("Sign in first.");
      return;
    }

    const token = await user.getIdToken();
    const base = process.env.NEXT_PUBLIC_API_BASE_URL;
    if (!base) {
      setResponse("NEXT_PUBLIC_API_BASE_URL is not set.");
      return;
    }

    const res = await fetch(`${base}/plans`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const text = await res.text();
    setResponse(`HTTP ${res.status}\n\n${text}`);
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <Card className="w-full max-w-xl">
        <CardHeader>
          <CardTitle>Unify Frontend Smoke Test</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-sm text-muted-foreground">{status}</div>

          <div className="flex gap-2">
            <Button onClick={handleSignIn}>Sign in with Google</Button>
            <Button variant="secondary" onClick={handleSignOut}>
              Sign out
            </Button>
            <Button variant="outline" onClick={callBackend}>
              Call backend /plans
            </Button>
          </div>

          <pre className="text-xs whitespace-pre-wrap rounded-md border p-3 bg-background">
            {response || "Response will appear here."}
          </pre>
        </CardContent>
      </Card>
    </main>
  );
}
