"use client";
import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ImagePlus, Loader2, Sparkles, UploadCloud } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type RequestRow={id:string;title:string;brief:string;reference_path:string|null;status:string;created_at:string};

export default function AIStudioPage(){
 const supabase=getSupabaseBrowserClient();
 const [userId,setUserId]=useState<string|null>(null);
 const [title,setTitle]=useState("");
 const [brief,setBrief]=useState("");
 const [reference,setReference]=useState<File|null>(null);
 const [rows,setRows]=useState<RequestRow[]>([]);
 const [previews,setPreviews]=useState<Record<string,string>>({});
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [message,setMessage]=useState("");

 const load=useCallback(async(id:string)=>{
  if(!supabase)return;
  const {data,error}=await supabase.from("design_requests").select("id,title,brief,reference_path,status,created_at").eq("user_id",id).order("created_at",{ascending:false});
  if(error){setMessage(error.message);return;}
  const items=(data??[]) as RequestRow[];setRows(items);
  const urls=await Promise.all(items.map(async item=>{
   if(!item.reference_path)return [item.id,""] as const;
   const {data:result}=await supabase.storage.from("design-references").createSignedUrl(item.reference_path,3600);
   return [item.id,result?.signedUrl??""] as const;
  }));
  setPreviews(Object.fromEntries(urls));
 },[supabase]);

 useEffect(()=>{
  if(!supabase){setLoading(false);return;}
  let active=true;
  supabase.auth.getSession().then(({data})=>{if(!active)return;const id=data.session?.user.id??null;setUserId(id);if(id)void load(id);setLoading(false);});
  const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>{const id=session?.user.id??null;setUserId(id);if(id)void load(id);else setRows([]);});
  return()=>{active=false;listener.subscription.unsubscribe();};
 },[supabase,load]);

 async function saveRequest(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!supabase||!userId||!title.trim())return;
  setSaving(true);setMessage("");
  let referencePath:string|null=null;
  if(reference){
   if(!["image/png","image/jpeg","image/webp"].includes(reference.type)){setMessage("Referensi harus PNG, JPG, atau WebP.");setSaving(false);return;}
   if(reference.size>50*1024*1024){setMessage("Ukuran referensi maksimal 50 MB.");setSaving(false);return;}
   const safe=reference.name.replace(/[^a-zA-Z0-9._-]/g,"-");
   referencePath=userId+"/"+crypto.randomUUID()+"-"+safe;
   const {error}=await supabase.storage.from("design-references").upload(referencePath,reference,{contentType:reference.type,upsert:false});
   if(error){setMessage(error.message);setSaving(false);return;}
  }
  const {error}=await supabase.from("design_requests").insert({user_id:userId,title:title.trim(),brief:brief.trim(),reference_path:referencePath,reference_file_name:reference?.name??null,status:"draft"});
  if(error){if(referencePath)await supabase.storage.from("design-references").remove([referencePath]);setMessage(error.message);}
  else{setMessage("Brief desain tersimpan. Tahap berikutnya adalah menghubungkan proses generate AI.");setTitle("");setBrief("");setReference(null);await load(userId);}
  setSaving(false);
 }

 if(loading)return <main className="flex min-h-screen items-center justify-center text-forest"><Loader2 className="animate-spin"/> <span className="ml-2">Memuat AI Studio...</span></main>;
 if(!supabase)return <main className="p-8">Supabase belum dikonfigurasi.</main>;
 if(!userId)return <main className="min-h-screen p-8"><Link href="/" className="text-sm font-semibold text-forest">← Dashboard</Link><section className="mx-auto mt-16 max-w-lg rounded-2xl border bg-white p-7 text-center"><h1 className="text-xl font-bold">Login diperlukan</h1><p className="mt-2 text-sm text-slate-500">Login melalui Design Library terlebih dahulu.</p><Link href="/design-library" className="mt-5 inline-flex rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white">Buka Design Library</Link></section></main>;

 return <main className="min-h-screen px-5 py-8 md:px-10"><div className="mx-auto max-w-5xl">
  <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-forest"><ArrowLeft size={16}/> Dashboard</Link>
  <header className="mt-8"><p className="text-xs font-bold uppercase tracking-[.16em] text-forest">Step 01 · AI artwork</p><h1 className="mt-2 text-3xl font-bold">AI Design Studio</h1><p className="mt-2 text-sm text-slate-500">Siapkan referensi dan brief untuk artwork yang akan dibuat AI.</p></header>
  <form onSubmit={saveRequest} className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
   <label className="block text-sm font-semibold">Nama project</label><input required value={title} onChange={e=>setTitle(e.target.value)} placeholder="Contoh: Christmas invitation 2026" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-forest"/>
   <label className="mt-5 block text-sm font-semibold">Upload gambar reference</label><label className="mt-2 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 p-7 text-center"><UploadCloud className="text-forest" size={24}/><span className="mt-2 text-sm font-semibold">{reference?reference.name:"Pilih gambar referensi"}</span><span className="mt-1 text-xs text-slate-500">PNG, JPG, WebP · Maksimal 50 MB</span><input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e:ChangeEvent<HTMLInputElement>)=>setReference(e.target.files?.[0]??null)}/></label>
   <label className="mt-5 block text-sm font-semibold">Instruksi desain</label><textarea value={brief} onChange={e=>setBrief(e.target.value)} rows={5} placeholder="Jelaskan teks yang harus ada, tema, warna, style, ukuran, elemen yang dipertahankan atau diubah..." className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-forest"/>
   <button disabled={saving} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{saving?<Loader2 className="animate-spin" size={17}/>:<Sparkles size={17}/ >}{saving?"Menyimpan...":"Simpan brief desain"}</button>
  </form>
  {message&&<p role="status" className="mt-4 rounded-xl bg-white p-3 text-sm text-slate-600">{message}</p>}
  <div className="mt-8 flex items-center justify-between"><h2 className="text-lg font-bold">Project desain</h2><span className="text-sm text-slate-500">{rows.length} project</span></div>
  {rows.length===0?<div className="mt-4 rounded-2xl border border-slate-200 bg-white p-10 text-center"><ImagePlus className="mx-auto text-slate-300" size={30}/><p className="mt-3 text-sm font-semibold">Belum ada project desain</p></div>:<div className="mt-4 grid gap-4 sm:grid-cols-2">{rows.map(row=><article key={row.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{previews[row.id]&&<img src={previews[row.id]} alt={row.title} className="aspect-video w-full object-contain bg-slate-50"/>}<div className="p-4"><div className="flex items-center justify-between gap-3"><h3 className="truncate text-sm font-bold">{row.title}</h3><span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700">{row.status}</span></div><p className="mt-2 line-clamp-3 whitespace-pre-wrap text-xs text-slate-500">{row.brief||"Belum ada instruksi tambahan."}</p></div></article>)}</div>}
  <p className="mt-8 text-xs text-slate-400">Tahap awal ini menyimpan brief dan referensi. Generate artwork AI, pengisian Canva, dan upload Zazzle akan dihubungkan pada tahap berikutnya.</p>
 </div></main>;
}
