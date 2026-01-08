import { auth } from "@/app/lib/firebase";

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL;

async function getBearer(): Promise<string> {
  const u = auth.currentUser;
  if (!u) throw new Error("Not authenticated");
  const token = await u.getIdToken();
  return `Bearer ${token}`;
}

export async function apiJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!BASE) throw new Error("NEXT_PUBLIC_BACKEND_URL is not set");

  const headers = new Headers(init.headers);
  headers.set("Authorization", await getBearer());
  
  const res = await fetch(`${BASE}${path}`, { ...init, headers });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }

  return (await res.json()) as T;
}

export async function apiPatchJson<T>(
  path: string,
  body: unknown,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  return apiJson<T>(path, { ...init, method: "PATCH", headers, body: JSON.stringify(body) });
}


export async function apiPostJson<T>(
  path: string,
  body: unknown,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  return apiJson<T>(path, { ...init, method: "POST", headers, body: JSON.stringify(body) });
}
