"use client";

import { ChangeEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ArrowLeft, ImagePlus, Loader2, LogOut, UploadCloud } from "lucide-react";

type Design = {
  id: string;
  title: string;
  file_path: string | null;
  file_name: string | null;
  status: string;
  created_at: string;
};

export default function DesignLibraryPage() {
  const supabase = getSupabaseBrowserClient();
  const [email, setEmail] = useState("");
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [designs, setDesigns] = useState<Design[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  const loadDesigns = useCallback(async (userId: string) => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("designs")
      .select("id,title,file_path,file_name,status,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) setMessage(error.message);
    else setDesigns((data ?? []) as Design[]);
  }, [supabase]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const currentUser = data.session?.user;
      setUser(currentUser ? { id: currentUser.id, email: currentUser.email } : null);
      if (currentUser) void loadDesigns(currentUser.id);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user;
      setUser(currentUser ? { id: currentUser.id, email: currentUser.email } : null);
      if (currentUser) void loadDesigns(currentUser.id);
      else setDesigns([]);
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [supabase, loadDesigns]);

  async function sendMagicLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setSending(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin + "/design-library" },
    });
    setMessage(error ? error.message : "Magic link sent. Check your email to sign in.");
    setSending(false);
  }

  async function uploadDesign(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !supabase || !user) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setMessage("Only PNG, JPG, and WebP files are supported.");
      event.target.value = "";
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setMessage("File size must be 50 MB or less.");
      event.target.value = "";
      return;
    }

    setUploading(true);
    setMessage("");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const filePath = user.id + "/" + crypto.randomUUID() + "-" + safeName;
    const { error: storageError } = await supabase.storage
      .from("design-files")
      .upload(filePath, file, { contentType: file.type, upsert: false });

    if (storageError) {
      setMessage(storageError.message);
      setUploading(false);
      event.target.value = "";
      return;
    }

    const { error: insertError } = await supabase.from("designs").insert({
      user_id: user.id,
      title: file.name.replace(/\.[^.]+$/, ""),
      file_path: filePath,
      file_name: file.name,
      mime_type: file.type,
      file_size: file.size,
      status: "draft",
    });

    if (insertError) {
      await supabase.storage.from("design-files").remove([filePath]);
      setMessage(insertError.message);
    } else {
      setMessage("Design uploaded successfully.");
      await loadDesigns(user.id);
    }
    setUploading(false);
    event.target.value = "";
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setDesigns([]);
  }

  if (loading) return <main className="flex min-h-screen items-center justify-center text-forest"><Loader2 className="animate-spin" /> <span className="ml-2">Loading workspace...</span></main>;

  if (!supabase) return <main className="mx-auto max-w-xl p-8"><h1 className="text-2xl font-bold">Supabase is not configured</h1><p className="mt-2 text-sm text-slate-600">Check the Vercel environment variables and redeploy.</p></main>;

  return (
    <main className="min-h-screen px-5 py-8 md:px-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-forest"><ArrowLeft size={16}/> Back to dashboard</Link>
        <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><p className="text-xs font-bold uppercase tracking-[.16em] text-forest">Workspace</p><h1 className="mt-2 text-3xl font-bold">Design Library</h1><p className="mt-2 text-sm text-slate-500">Upload and securely store your artwork files.</p></div>
          {user && <button onClick={signOut} className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 px-3 py-2 text-sm"><LogOut size={16}/> Sign out</button>}
        </div>

        {!user ? (
          <form onSubmit={sendMagicLink} className="mt-8 max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
            <h2 className="text-lg font-bold">Sign in to your workspace</h2>
            <p className="mt-1 text-sm text-slate-500">We will email you a secure sign-in link.</p>
            <label className="mt-5 block text-sm font-medium">Email address</label>
            <input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-forest"/>
            <button disabled={sending} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">{sending?<Loader2 className="animate-spin" size={17}/>:null}Send magic link</button>
          </form>
        ) : (
          <>
            <div className="mt-8 rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/60 p-7 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-forest"><UploadCloud size={23}/></div>
              <h2 className="mt-4 text-lg font-bold">Add artwork</h2>
              <p className="mt-1 text-sm text-slate-500">PNG, JPG, or WebP · Maximum 50 MB per file</p>
              <label className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white">
                {uploading?<Loader2 className="animate-spin" size={17}/>:<ImagePlus size={17}/>}
                {uploading?"Uploading...":"Choose design"}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploading} onChange={uploadDesign}/>
              </label>
            </div>
            {message && <p role="status" className="mt-4 rounded-xl bg-white p-3 text-sm text-slate-600">{message}</p>}
            <div className="mt-8 flex items-center justify-between"><h2 className="text-lg font-bold">Your designs</h2><span className="text-sm text-slate-500">{designs.length} files</span></div>
            {designs.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-12 text-center"><ImagePlus className="mx-auto text-slate-300" size={30}/><p className="mt-3 text-sm font-semibold">Your library is empty</p><p className="mt-1 text-xs text-slate-400">Your uploaded artwork will appear here.</p></div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{designs.map((design)=><DesignCard key={design.id} design={design} supabase={supabase}/>)}</div>
            )}
          </>
        )}
        {!user && message && <p role="status" className="mt-4 rounded-xl bg-white p-3 text-sm text-slate-600">{message}</p>}
      </div>
    </main>
  );
}

function DesignCard({ design, supabase }: { design: Design; supabase: NonNullable<ReturnType<typeof getSupabaseBrowserClient>> }) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    if (design.file_path) {
      supabase.storage.from("design-files").createSignedUrl(design.file_path, 3600)
        .then(({ data }) => { if (active) setPreview(data?.signedUrl ?? null); });
    }
    return () => { active = false; };
  }, [design.file_path, supabase]);
  return <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
    <div className="flex aspect-square items-center justify-center bg-slate-50">{preview?<img src={preview} alt={design.title} className="h-full w-full object-contain"/>:<ImagePlus className="text-slate-300" size={32}/>}</div>
    <div className="p-4"><p className="truncate text-sm font-semibold">{design.title}</p><p className="mt-1 text-xs text-slate-400">{design.status} · {new Date(design.created_at).toLocaleDateString()}</p></div>
  </article>;
}
