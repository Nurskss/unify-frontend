"use client";

import { Button } from "@/components/ui/button";
import { Compass, Home, MessageCircle, Search, User } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { usePathname, useRouter } from "next/navigation";
import { useMemo } from "react";

type Tab = "world" | "chat" | "home" | "search" | "profile";

function tabFromPath(pathname: string): Tab {
  // Make these match your actual routes
  if (pathname.startsWith("/world")) return "world";
  if (pathname.startsWith("/home")) return "home";
  if (pathname.startsWith("/search")) return "search";
  if (pathname.startsWith("/profile")) return "profile";
  return "chat"; // default to /app
}

function pathFromTab(tab: Tab): string {
  switch (tab) {
    case "chat":
      return "/app";
    case "world":
      return "/world";
    case "home":
      return "/home";
    case "search":
      return "/search";
    case "profile":
      return "/profile";
  }
}

export function OrbitalNav() {
  const router = useRouter();
  const pathname = usePathname();

  const active = useMemo(() => tabFromPath(pathname), [pathname]);

  const baseItems: Array<{ key: Tab; icon: React.ReactNode; label: string }> = [
    { key: "world", icon: <Compass className="size-5" />, label: "World" },
    { key: "chat", icon: <MessageCircle className="size-5" />, label: "Chat" },
    { key: "home", icon: <Home className="size-5" />, label: "Home" },
    { key: "search", icon: <Search className="size-5" />, label: "Search" },
    { key: "profile", icon: <User className="size-5" />, label: "Profile" },
  ];

  // Rotate array so active is always index 2 (center)
  const items = useMemo(() => {
    const idx = baseItems.findIndex((x) => x.key === active);
    const targetCenter = 2;
    const shift = (idx - targetCenter + baseItems.length) % baseItems.length;
    return [...baseItems.slice(shift), ...baseItems.slice(0, shift)];
  }, [active]);

  return (
    <div className="fixed inset-x-0 bottom-0 pb-6 z-50">
      <div className="mx-auto w-full max-w-[420px] px-6">
        <div className="relative h-[120px]">
          <div className="absolute inset-0 flex items-end justify-between">
            {items.map((it, posIndex) => {
              const isActive = it.key === active;

              // Arc lift: middle is lifted more, but active gets extra lift
              // Positions are always 0..4 left->right; active will always be posIndex 2.
              const baseLift = [0, 16, 28, 16, 0][posIndex];
              const lift = isActive ? baseLift + 8 : baseLift;

              return (
                <div
                  key={it.key}
                  className="flex flex-col items-center"
                  style={{ transform: `translateY(-${lift}px)` }}
                >
                  <Button
                    type="button"
                    variant="outline"
                    size={isActive ? "icon-xl" : "icon-lg"}
                    className={cn(
                      "rounded-full bg-white border-neutral-200 shadow-md transition-transform duration-200",
                      isActive
                        ? "shadow-xl border-neutral-300"
                        : "hover:scale-[1.04]"
                    )}
                    onClick={() => {
                      const dest = pathFromTab(it.key);
                      if (dest !== pathname) router.push(dest);
                    }}
                    aria-label={it.label}
                  >
                    {it.icon}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
