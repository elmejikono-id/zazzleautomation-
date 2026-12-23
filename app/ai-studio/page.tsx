"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, ExternalLink, ImagePlus, Loader2, Sparkles, UploadCloud, Download } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type RequestRow = { id: string; title: string; brief: string; reference_path: string | null; reference_file_name?: string | null; status: string; created_at: string };

function makePrompt(project: RequestRow) {
  return [
    "Create a NEW original artwork using the image I upload in this chat as a visual reference.",
    "",
    "PROJECT: " + project.title,
    "",
    "DESIGN BRIEF:",
    project.brief || "Use your creative judgment while staying faithful to the visual direction of the reference.",
    "",
    "IMPORTANT INSTRUCTIONS:",
    "- Treat the uploaded image as a reference for visual direction, not an image to copy exactly.",
    "- Follow the brief carefully. Preserve only the elements explicitly requested.",
    "- Create a polished, commercially usable design with clean composition and strong visual hierarchy.",
    "- Do not add extra wording, logos, signatures, watermarks, or mockup scenes unless explicitly requested.",
    "- Keep all requested text accurate and spelled exactly as supplied.",
    "- Make the artwork the main subject and use a clean, intentional background.",
    "- Output the finished artwork image, not an explanation."
  ].join("\n");
}

export default function AIStudioPage() {
  const supabase = getSupabaseBrowserClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [brief, setBrief] = useState("");
  const [reference, setReference] = useState<File | null>(null);
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(async (id: string) => {
    if (!supabase) return;
    const { data, error } = await supabase.from("design_requests")
      .select("id,title,brief,reference_path,reference_file_name,status,created_at")
      .eq("user_id", id).order("created_at", { ascending: false });
    if (error) { setMessage(error.message); return; }
    const items = (data ?? []) as RequestRow[];
    setRows(items);
    const urls = await Promise.all(items.map(async item => {
      if (!item.reference_path) return [item.id, ""] as const;
      const { data: result } = await supabase.storage.from("design-references").createSignedUrl(item.reference_path, 3600);
      return [item.id, result?.signedUrl ?? ""] as const;
    }));
    setPreviews(Object.fromEntries(urls));
  }, [supabase]);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const id = data.session?.user.id ?? null;
      setUserId(id);
      if (id) void load(id);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id ?? null;
      setUserId(id);
      if (id) void load(id); else setRows([]);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [supabase, load]);

  async function saveRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !userId || !title.trim()) return;
    setSaving(true); setMessage("");
    let referencePath: string | null = null;
    if (reference) {
      if (!["image/png", "image/jpeg", "image/webp"].includes(reference.type)) { setMessage("Referensi harus PNG, JPG, atau WebP."); setSaving(false); return; }
      if (reference.size > 50 * 1024 * 1024) { setMessage("Ukuran referensi maksimal 50 MB."); setSaving(false); return; }
      const safe = reference.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      referencePath = userId + "/" + crypto.randomUUID() + "-" + safe;
      const { error } = await supabase.storage.from("design-references").upload(referencePath, reference, { contentType: reference.type, upsert: false });
      if (error) { setMessage(error.message); setSaving(false); return; }
    }
    const { error } = await supabase.from("design_requests").insert({
      user_id: userId, title: title.trim(), brief: brief.trim(), reference_path: referencePath,
      reference_file_name: reference?.name ?? null, status: "draft"
    });
    if (error) {
      if (referencePath) await supabase.storage.from("design-references").remove([referencePath]);
      setMessage(error.message);
    } else {
      setMessage("Brief desain tersimpan. Gunakan langkah ChatGPT di bawah untuk membuat artwork.");
      setTitle(""); setBrief(""); setReference(null);
      await load(userId);
    }
    setSaving(false);
  }

  async function copyPrompt(project: RequestRow) {
    try {
      await navigator.clipboard.writeText(makePrompt(project));
      setCopiedId(project.id);
      setMessage("Prompt berhasil disalin. Buka ChatGPT, unggah gambar referensi, lalu tempel prompt.");
    } catch {
      setMessage("Clipboard tidak tersedia. Coba buka halaman melalui HTTPS dan salin prompt secara manual.");
    }
  }

  async function uploadArtwork(project: RequestRow, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !supabase || !userId) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) { setMessage("Artwork harus PNG, JPG, atau WebP."); event.target.value = ""; return; }
    if (file.size > 50 * 1024 * 1024) { setMessage("Ukuran artwork maksimal 50 MB."); event.target.value = ""; return; }
    setUploadingId(project.id); setMessage("");
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = userId + "/" + crypto.randomUUID() + "-" + safe;
    const { error: storageError } = await supabase.storage.from("design-files").upload(path, file, { contentType: file.type, upsert: false });
    if (storageError) {
      setMessage(storageError.message); setUploadingId(null); event.target.value = ""; return;
    }
    const { error: insertError } = await supabase.from("designs").insert({
      user_id: userId, title: project.title + " - AI Artwork", file_path: path, file_name: file.name,
      mime_type: file.type, file_size: file.size, status: "draft"
    });
    if (insertError) {
      await supabase.storage.from("design-files").remove([path]);
      setMessage(insertError.message);
    } else {
      await supabase.from("design_requests").update({ status: "generated" }).eq("id", project.id).eq("user_id", userId);
      setMessage("Artwork berhasil disimpan ke Design Library.");
      await load(userId);
    }
    setUploadingId(null);
    event.target.value = "";
  }

  if (loading) return <main className="flex min-h-screen items-center justify-center text-forest"><Loader2 className="animate-spin" /><span className="ml-2">Memuat AI Studio...</span></main>;
  if (!supabase) return <main className="p-8">Supabase belum dikonfigurasi.</main>;
  if (!userId) return <main className="min-h-screen p-8"><Link href="/" className="text-sm font-semibold text-forest">← Dashboard</Link><section className="mx-auto mt-16 max-w-lg rounded-2xl border bg-white p-7 text-center"><h1 className="text-xl font-bold">Login diperlukan</h1><p className="mt-2 text-sm text-slate-500">Login terlebih dahulu untuk membuka AI Studio.</p><Link href="/login" className="mt-5 inline-flex rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white">Login</Link></section></main>;

  return <main className="min-h-screen px-5 py-8 md:px-10"><div className="mx-auto max-w-5xl">
    <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-forest"><ArrowLeft size={16} /> Dashboard</Link>
    <header className="mt-8"><p className="text-xs font-bold uppercase tracking-[.16em] text-forest">Step 01 · AI artwork</p><h1 className="mt-2 text-3xl font-bold">AI Design Studio</h1><p className="mt-2 text-sm text-slate-500">Siapkan referensi, buat artwork dengan ChatGPT, lalu simpan hasilnya di Design Library.</p></header>
    <form onSubmit={saveRequest} className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
      <label className="block text-sm font-semibold">Nama project</label><input required value={title} onChange={e => setTitle(e.target.value)} placeholder="Contoh: Christmas invitation 2026" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-forest" />
      <label className="mt-5 block text-sm font-semibold">Upload gambar reference</label><label className="mt-2 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 p-7 text-center"><UploadCloud className="text-forest" size={24} /><span className="mt-2 text-sm font-semibold">{reference ? reference.name : "Pilih gambar referensi"}</span><span className="mt-1 text-xs text-slate-500">PNG, JPG, WebP · Maksimal 50 MB</span><input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e: ChangeEvent<HTMLInputElement>) => setReference(e.target.files?.[0] ?? null)} /></label>
      <label className="mt-5 block text-sm font-semibold">Instruksi desain</label><textarea value={brief} onChange={e => setBrief(e.target.value)} rows={5} placeholder="Jelaskan teks yang harus ada, tema, warna, style, ukuran, elemen yang dipertahankan atau diubah..." className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-forest" />
      <button disabled={saving} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{saving ? <Loader2 className="animate-spin" size={17} /> : <Sparkles size={17} />}{saving ? "Menyimpan..." : "Simpan brief desain"}</button>
    </form>
    {message && <p role="status" className="mt-4 rounded-xl bg-white p-3 text-sm text-slate-600">{message}</p>}
    <div className="mt-8 flex items-center justify-between"><h2 className="text-lg font-bold">Project desain</h2><span className="text-sm text-slate-500">{rows.length} project</span></div>
    {rows.length === 0 ? <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-10 text-center"><ImagePlus className="mx-auto text-slate-300" size={30} /><p className="mt-3 text-sm font-semibold">Belum ada project desain</p></div> :
      <div className="mt-4 grid gap-5">{rows.map(project => <article key={project.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid gap-5 p-5 md:grid-cols-[240px_1fr]">
          <div>{previews[project.id] ? <img src={previews[project.id]} alt={project.title} className="aspect-square w-full rounded-xl bg-slate-50 object-contain" /> : <div className="flex aspect-square items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400">No reference image</div>}
            {previews[project.id] && <a href={previews[project.id]} download={project.reference_file_name || "reference-image"} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-forest"><Download size={14} /> Unduh gambar referensi</a>}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-bold">{project.title}</h3><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">{project.status === "generated" ? "Artwork uploaded" : project.status}</span></div>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{project.brief || "Belum ada instruksi tambahan."}</p>
            <div className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
              <p className="text-sm font-bold text-forest">Buat artwork dengan ChatGPT</p>
              <ol className="mt-2 list-inside list-decimal space-y-1 text-xs leading-5 text-slate-600"><li>Unduh gambar referensi di sebelah kiri.</li><li>Salin prompt di bawah.</li><li>Buka ChatGPT, unggah gambar referensi, lalu tempel prompt.</li><li>Simpan hasil gambar dari ChatGPT, kemudian upload kembali di sini.</li></ol>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => void copyPrompt(project)} className="inline-flex items-center gap-2 rounded-lg bg-forest px-3 py-2 text-xs font-semibold text-white">{copiedId === project.id ? <Check size={14} /> : <Copy size={14} />}{copiedId === project.id ? "Prompt tersalin" : "Salin prompt"}</button>
                <a href="https://chatgpt.com/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-forest">Buka ChatGPT <ExternalLink size={13} /></a>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">{uploadingId === project.id ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}{uploadingId === project.id ? "Mengunggah..." : "Upload hasil artwork"}<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploadingId !== null} onChange={e => void uploadArtwork(project, e)} /></label>
              </div>
            </div>
          </div>
        </div>
      </article>)}</div>}
    <p className="mt-8 text-xs text-slate-400">Mode semi-otomatis: ChatGPT digunakan langsung di browser. Hasil artwork yang kamu upload akan tersimpan di Design Library dan siap untuk tahap Canva.</p>
  </div></main>;
}
