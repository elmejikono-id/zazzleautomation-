"use client";

import { useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ArrowLeft, FileUp, Info, Link2, ListFilter, Loader2, Save, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";

type Mode = "popular" | "newest";

export default function EtsyResearchPage() {
  const [mode, setMode] = useState<Mode>("popular");
  const [popularUrl, setPopularUrl] = useState("https://www.etsy.com/search?q=invitation&order=highest_reviews");
  const [newestUrl, setNewestUrl] = useState("https://www.etsy.com/search?q=invitation&order=date_desc");
  const [pages, setPages] = useState(10);
  const [keyword, setKeyword] = useState("invitation");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [fileName, setFileName] = useState("");
  const activeUrl = mode === "popular" ? popularUrl : newestUrl;
  const pagePreview = useMemo(() => Array.from({ length: Math.min(pages, 10) }, (_, i) => {
    const url = new URL(activeUrl);
    if (keyword.trim()) url.searchParams.set("q", keyword.trim());
    if (mode === "popular") url.searchParams.set("order", "highest_reviews");
    else url.searchParams.set("order", "date_desc");
    if (i > 0) url.searchParams.set("page", String(i + 1));
    else url.searchParams.delete("page");
    return url.toString();
  }), [activeUrl, keyword, mode, pages]);

  async function saveSettings() {
    setBusy(true); setNotice("");
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sesi login tidak ditemukan.");
      const { error } = await supabase.from("etsy_research_configs").upsert({
        user_id: user.id, mode, keyword: keyword.trim(), popular_url: popularUrl,
        newest_url: newestUrl, page_limit: pages, updated_at: new Date().toISOString()
      }, { onConflict: "user_id" });
      if (error) throw error;
      setNotice("Pengaturan berhasil disimpan.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Gagal menyimpan pengaturan."); }
    finally { setBusy(false); }
  }

  async function importFile(file?: File) {
    if (!file) return;
    setBusy(true); setNotice(""); setFileName(file.name);
    try {
      const raw = await file.text();
      let rows: Record<string, unknown>[];
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(raw);
        rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.listings) ? parsed.listings : [];
      } else {
        const lines = raw.split(/\r?\n/).filter(Boolean);
        const headers = (lines.shift() || "").split(",").map(v => v.trim().replace(/^"|"$/g, ""));
        rows = lines.map(line => {
          const values = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map(v => v.replace(/,$/, "").trim().replace(/^"|"$/g, "").replace(/""/g, '"')) || [];
          return Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ""]));
        });
      }
      if (!rows.length) throw new Error("File tidak berisi data listing yang valid.");
      const supabase = getSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sesi login tidak ditemukan.");
      const payload = rows.map(row => ({
        user_id: user.id,
        listing_id: String(row.listing_id ?? row.listingId ?? row.id ?? ""),
        title: String(row.title ?? row.name ?? "Untitled listing"),
        listing_url: String(row.listing_url ?? row.url ?? ""),
        shop_name: String(row.shop_name ?? row.shop ?? ""),
        image_url: String(row.image_url ?? row.image ?? ""),
        price: row.price == null || row.price === "" ? null : Number(row.price),
        currency: String(row.currency ?? ""),
        source_mode: mode,
        source_keyword: keyword.trim(),
        raw_data: row
      })).filter(row => row.listing_url || row.listing_id);
      if (!payload.length) throw new Error("Tidak ditemukan kolom listing_url/url atau listing_id/id.");
      const { error } = await supabase.from("etsy_listings").upsert(payload, { onConflict: "user_id,listing_id" });
      if (error) throw error;
      setNotice(`${payload.length} listing berhasil diimpor ke Supabase.`);
    } catch (e) { setNotice(e instanceof Error ? e.message : "Gagal mengimpor file."); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-[#f6f8f6] px-4 py-6 md:px-8">
    <div className="mx-auto max-w-6xl">
      <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-emerald-800"><ArrowLeft size={16}/> Dashboard</Link>
      <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div><p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-emerald-800">Research workspace</p><h1 className="text-3xl font-bold tracking-tight text-slate-900">Etsy Research</h1><p className="mt-2 text-sm text-slate-500">Kelola sumber pencarian dan impor data listing untuk analisis produk.</p></div>
        <span className="inline-flex items-center gap-2 self-start rounded-full bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800"><Info size={14}/> Data source: authorized export/import</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <div className="mb-5 flex items-center gap-2"><Search className="text-emerald-800" size={19}/><h2 className="font-bold">Search configuration</h2></div>
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button onClick={()=>setMode("popular")} className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${mode==="popular"?"bg-white text-emerald-900 shadow-sm":"text-slate-500"}`}>Popular</button>
            <button onClick={()=>setMode("newest")} className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${mode==="newest"?"bg-white text-emerald-900 shadow-sm":"text-slate-500"}`}>Newest</button>
          </div>
          <label className="mb-2 block text-xs font-semibold text-slate-600">Search keyword</label>
          <input value={keyword} onChange={e=>setKeyword(e.target.value)} className="mb-4 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-700" placeholder="Contoh: invitation, wall art, mug"/>
          <label className="mb-2 block text-xs font-semibold text-slate-600">{mode==="popular"?"Popular search URL":"Newest search URL"}</label>
          <input value={activeUrl} onChange={e=>mode==="popular"?setPopularUrl(e.target.value):setNewestUrl(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-xs outline-none focus:border-emerald-700" />
          <div className="mt-4 flex items-center justify-between gap-4">
            <div><label className="block text-xs font-semibold text-slate-600">Page limit</label><p className="mt-1 text-[11px] text-slate-400">Default 10 pages, editable</p></div>
            <input type="number" min={1} max={50} value={pages} onChange={e=>setPages(Math.max(1,Math.min(50,Number(e.target.value)||1)))} className="w-24 rounded-xl border border-slate-200 px-3 py-2 text-center text-sm font-semibold"/>
          </div>
          <button disabled={busy} onClick={saveSettings} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"><Save size={16}/>{busy?"Processing...":"Save settings"}</button>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <div className="mb-5 flex items-center gap-2"><ListFilter className="text-emerald-800" size={19}/><h2 className="font-bold">Page preview</h2></div>
          <p className="mb-3 text-xs text-slate-500">Preview URL per halaman berdasarkan konfigurasi. Ini hanya pratinjau, bukan menjalankan crawler.</p>
          <div className="max-h-[330px] space-y-2 overflow-auto">{pagePreview.map((url,i)=><div key={i} className="rounded-lg bg-slate-50 p-3"><p className="mb-1 text-[10px] font-bold uppercase text-slate-400">Page {i+1}</p><p className="break-all text-[11px] leading-5 text-slate-600">{url}</p></div>)}</div>
          <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs leading-5 text-amber-900">Otomatisasi pengambilan listing dari Etsy memerlukan izin yang sesuai. Gunakan impor dari sumber data yang pengguna berhak akses.</div>
        </section>
      </div>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <div className="mb-2 flex items-center gap-2"><FileUp className="text-emerald-800" size={19}/><h2 className="font-bold">Import listing data</h2></div>
        <p className="mb-4 text-sm text-slate-500">Impor CSV atau JSON dari data listing yang diperoleh melalui sumber yang diizinkan. Kategori produk akan dianalisis dari data, bukan ditentukan di awal.</p>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center hover:border-emerald-500"><ShoppingBag size={25} className="mb-2 text-emerald-800"/><span className="text-sm font-semibold text-slate-700">Choose CSV / JSON file</span><span className="mt-1 text-xs text-slate-400">Fields supported: listing_id, title, listing_url, shop_name, image_url, price, currency</span><input type="file" accept=".csv,.json,application/json,text/csv" className="hidden" disabled={busy} onChange={e=>importFile(e.target.files?.[0])}/></label>
        {fileName&&<p className="mt-2 text-xs text-slate-500">Selected: {fileName}</p>}
        {notice&&<p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}
      </section>
      <p className="py-7 text-center text-xs text-slate-400">Zazzle Automation · Etsy Research foundation</p>
    </div>
  </main>;
}
