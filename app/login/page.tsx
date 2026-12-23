"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Loader2, Sparkles } from "lucide-react";

function LoginContent() {
  const supabase = getSupabaseBrowserClient();
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (params.get("recovery") === "1") setMode("reset");
  }, [params]);

  useEffect(() => {
    if (!supabase || mode !== "login" || params.get("recovery") === "1") return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace(params.get("next") || "/");
    });
  }, [supabase, router, params, mode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    if (mode === "reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + "/login?recovery=1",
      });
      setMessage(error ? error.message : "Email reset password telah dikirim. Periksa inbox kamu.");
    } else if (mode === "register") {
      if (password.length < 6) { setMessage("Password minimal 6 karakter."); setBusy(false); return; }
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) setMessage(error.message);
      else if (data.session) router.replace("/");
      else setMessage("Registrasi berhasil. Cek email untuk konfirmasi akun, lalu login dengan password.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMessage(error.message);
      else router.replace(params.get("next") || "/");
    }
    setBusy(false);
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    if (password.length < 6) { setMessage("Password minimal 6 karakter."); return; }
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.updateUser({ password });
    setMessage(error ? error.message : "Password berhasil diperbarui. Silakan login kembali.");
    if (!error) { await supabase.auth.signOut(); setMode("login"); setPassword(""); }
    setBusy(false);
  }

  if (!supabase) return <main className="p-8 text-center">Supabase belum dikonfigurasi.</main>;

  return <main className="flex min-h-screen items-center justify-center bg-[#f7faf8] px-5 py-10">
    <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-emerald-950/5">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-forest text-white"><Sparkles size={23}/></div>
      <div className="mt-5 text-center"><p className="text-xs font-bold uppercase tracking-[.18em] text-forest">ZazzleFlow workspace</p><h1 className="mt-2 text-2xl font-bold">{mode === "register" ? "Buat akun" : mode === "reset" ? "Reset password" : "Selamat datang kembali"}</h1><p className="mt-2 text-sm text-slate-500">{mode === "register" ? "Daftarkan akun workspace kamu." : mode === "reset" ? "Kami akan mengirim instruksi reset ke email kamu." : "Login menggunakan email dan password."}</p></div>
      <form onSubmit={mode === "reset" && params.get("recovery") ? updatePassword : submit} className="mt-7 space-y-4">
        <div><label className="text-sm font-semibold">Email</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@email.com" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-forest"/></div>
        {mode !== "reset" || params.get("recovery") ? <div><label className="text-sm font-semibold">{params.get("recovery") && mode === "reset" ? "Password baru" : "Password"}</label><input type="password" required minLength={6} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimal 6 karakter" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-forest"/></div> : null}
        <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3.5 text-sm font-semibold text-white disabled:opacity-60">{busy&&<Loader2 size={17} className="animate-spin"/>}{mode === "register" ? "Daftar" : mode === "reset" ? (params.get("recovery") ? "Simpan password baru" : "Kirim instruksi reset") : "Login"}</button>
      </form>
      {message&&<p role="status" className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{message}</p>}
      <div className="mt-6 flex flex-col items-center gap-3 text-sm">
        {mode === "login" ? <><button onClick={()=>{setMode("register");setMessage("");}} className="font-semibold text-forest">Belum punya akun? Daftar</button><button onClick={()=>{setMode("reset");setMessage("");}} className="text-slate-500 hover:text-forest">Lupa password?</button></> : <button onClick={()=>{setMode("login");setMessage("");}} className="font-semibold text-forest">Kembali ke Login</button>}
      </div>
    </section>
  </main>;
}

export default function LoginPage() {
  return <Suspense fallback={<main className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading login...</main>}><LoginContent /></Suspense>;
}
