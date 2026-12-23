"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setChecking(false); return; }
    if (pathname === "/login") { setChecking(false); return; }

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (!data.session) router.replace("/login");
      else setChecking(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session && pathname !== "/login") router.replace("/login");
      else if (session) setChecking(false);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [pathname, router]);

  if (pathname === "/login") return <>{children}</>;
  if (checking) return <main className="flex min-h-screen items-center justify-center text-sm text-slate-500">Memeriksa sesi login...</main>;
  return <>{children}</>;
}
