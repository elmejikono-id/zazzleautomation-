"use client";
import { ChangeEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ImagePlus, Loader2, Trash2, UploadCloud } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Template = { id:string; name:string; file_path:string; file_name:string; file_size:number; created_at:string };

export default function MockupsPage() {
  const supabase=getSupabaseBrowserClient();
  const [userId,setUserId]=useState<string|null>(null);
  const [templates,setTemplates]=useState<Template[]>([]);
  const [previews,setPreviews]=useState<Record<string,string>>({});
  const [loading,setLoading]=useState(true);
  const [uploading,setUploading]=useState(false);
  const [message,setMessage]=useState("");

  const loadTemplates=useCallback(async(id:string)=>{
    if(!supabase)return;
    const {data,error}=await supabase.from("mockup_templates").select("id,name,file_path,file_name,file_size,created_at").eq("user_id",id).order("created_at",{ascending:false});
    if(error){setMessage(error.message);return;}
    const rows=(data??[]) as Template[];
    setTemplates(rows);
    const signed=await Promise.all(rows.map(async item=>{
      const {data:result}=await supabase.storage.from("mockup-templates").createSignedUrl(item.file_path,3600);
      return [item.id,result?.signedUrl??""] as const;
    }));
    setPreviews(Object.fromEntries(signed));
  },[supabase]);

  useEffect(()=>{
    if(!supabase){setLoading(false);return;}
    let active=true;
    supabase.auth.getSession().then(({data})=>{
      if(!active)return;
      const id=data.session?.user.id??null; setUserId(id);
      if(id)void loadTemplates(id);
      setLoading(false);
    });
    const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>{
      const id=session?.user.id??null;setUserId(id);
      if(id)void loadTemplates(id);else{setTemplates([]);setPreviews({});}
    });
    return()=>{active=false;listener.subscription.unsubscribe();};
  },[supabase,loadTemplates]);

  async function uploadTemplate(event:ChangeEvent<HTMLInputElement>){
    const file=event.target.files?.[0];if(!file||!supabase||!userId)return;
    if(!["image/png","image/jpeg","image/webp"].includes(file.type)){setMessage("Format file harus PNG, JPG, atau WebP.");event.target.value="";return;}
    if(file.size>50*1024*1024){setMessage("Ukuran file maksimal 50 MB.");event.target.value="";return;}
    setUploading(true);setMessage("");
    const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
    const path=userId+"/"+crypto.randomUUID()+"-"+safe;
    const {error:storageError}=await supabase.storage.from("mockup-templates").upload(path,file,{contentType:file.type,upsert:false});
    if(storageError){setMessage(storageError.message);setUploading(false);event.target.value="";return;}
    const {error:rowError}=await supabase.from("mockup_templates").insert({user_id:userId,name:file.name.replace(/\.[^.]+$/,""),file_path:path,file_name:file.name,mime_type:file.type,file_size:file.size});
    if(rowError){await supabase.storage.from("mockup-templates").remove([path]);setMessage(rowError.message);}
    else{setMessage("Mockup template berhasil disimpan.");await loadTemplates(userId);}
    setUploading(false);event.target.value="";
  }

  async function deleteTemplate(item:Template){
    if(!supabase||!userId||!window.confirm(`Hapus template "${item.name}"?`))return;
    const {error}=await supabase.from("mockup_templates").delete().eq("id",item.id);
    if(error){setMessage(error.message);return;}
    await supabase.storage.from("mockup-templates").remove([item.file_path]);
    setTemplates(current=>current.filter(entry=>entry.id!==item.id));
    setMessage("Template dihapus.");
  }

  if(loading)return <main className="flex min-h-screen items-center justify-center text-forest"><Loader2 className="animate-spin"/> <span className="ml-2">Memuat template...</span></main>;
  if(!supabase)return <main className="p-8">Supabase belum dikonfigurasi.</main>;
  if(!userId)return <main className="min-h-screen p-8"><Link href="/" className="text-sm font-semibold text-forest">← Dashboard</Link><section className="mx-auto mt-16 max-w-lg rounded-2xl border bg-white p-7 text-center"><h1 className="text-xl font-bold">Login diperlukan</h1><p className="mt-2 text-sm text-slate-500">Login sekali melalui Design Library terlebih dahulu.</p><Link href="/design-library" className="mt-5 inline-flex rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white">Buka Design Library</Link></section></main>;

  return <main className="min-h-screen px-5 py-8 md:px-10"><div className="mx-auto max-w-6xl">
    <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-forest"><ArrowLeft size={16}/> Dashboard</Link>
    <header className="mt-8"><p className="text-xs font-bold uppercase tracking-[.16em] text-forest">Production tools</p><h1 className="mt-2 text-3xl font-bold">Mockup Template Library</h1><p className="mt-2 text-sm text-slate-500">Simpan template mockup produk yang akan digunakan untuk menempatkan desain.</p></header>
    <section className="mt-8 rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/60 p-8 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-forest"><UploadCloud size={23}/></div><h2 className="mt-4 text-lg font-bold">Tambah template mockup</h2><p className="mt-1 text-sm text-slate-500">PNG, JPG, atau WebP · Maksimal 50 MB</p><label className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white">{uploading?<Loader2 className="animate-spin" size={17}/>:<ImagePlus size={17}/ >}{uploading?"Mengunggah...":"Pilih template"}<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploading} onChange={uploadTemplate}/></label></section>
    {message&&<p role="status" className="mt-4 rounded-xl bg-white p-3 text-sm text-slate-600">{message}</p>}
    <div className="mt-8 flex items-center justify-between"><h2 className="text-lg font-bold">Template tersimpan</h2><span className="text-sm text-slate-500">{templates.length} template</span></div>
    {templates.length===0?<div className="mt-4 rounded-2xl border border-slate-200 bg-white p-12 text-center"><ImagePlus className="mx-auto text-slate-300" size={32}/><p className="mt-3 text-sm font-semibold">Belum ada template mockup</p><p className="mt-1 text-xs text-slate-400">Upload gambar mockup pertama untuk memulai library.</p></div>:<div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{templates.map(item=><article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft"><div className="flex aspect-square items-center justify-center bg-slate-50">{previews[item.id]?<img src={previews[item.id]} alt={item.name} className="h-full w-full object-contain"/>:<ImagePlus className="text-slate-300" size={32}/>}</div><div className="flex items-center justify-between gap-3 p-4"><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.name}</p><p className="mt-1 text-xs text-slate-400">{(item.file_size/1024/1024).toFixed(2)} MB</p></div><button onClick={()=>void deleteTemplate(item)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Hapus ${item.name}`}><Trash2 size={17}/></button></div></article>)}</div>}
    <p className="mt-8 text-xs text-slate-400">Tahap ini menyimpan dan mengelola template. Proses menempatkan desain otomatis ke area mockup dibuat pada tahap berikutnya.</p>
  </div></main>;
}
