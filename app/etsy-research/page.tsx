"use client";

import { useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ArrowLeft, FileUp, Info, ListFilter, Loader2, Save, Search, ShoppingBag, Play } from "lucide-react";
import Link from "next/link";

type Mode = "popular" | "newest";
type ScrapedListing = { id?:string; listing_id:string; title:string; listing_url:string; shop_name?:string; image_url?:string; price?:string|number; currency?:string; source_mode?:Mode; source_keyword?:string; is_selected?:boolean; [key:string]:unknown };

export default function EtsyResearchPage() {
  const [mode,setMode]=useState<Mode>("popular");
  const [popularUrl,setPopularUrl]=useState("https://www.etsy.com/search?q=invitation&order=highest_reviews");
  const [newestUrl,setNewestUrl]=useState("https://www.etsy.com/search?q=invitation&order=date_desc");
  const [pages,setPages]=useState(10);
  const [keyword,setKeyword]=useState("invitation");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [fileName,setFileName]=useState("");
  const [scrapedCount,setScrapedCount]=useState(0);
  const [listings,setListings]=useState<ScrapedListing[]>([]);
  const [selectedIds,setSelectedIds]=useState<string[]>([]);
  const [loadingListings,setLoadingListings]=useState(true);
  const [analyzing,setAnalyzing]=useState(false);
  const [analysis,setAnalysis]=useState<Record<string,unknown>|null>(null);
  const [generatedImageUrl,setGeneratedImageUrl]=useState("");
  const [uploadedArtwork,setUploadedArtwork]=useState<{url:string;path:string;name:string}|null>(null);
  const [uploadingArtwork,setUploadingArtwork]=useState(false);
  const [generatingImage,setGeneratingImage]=useState(false);
  const activeUrl=mode==="popular"?popularUrl:newestUrl;

  async function loadListings(){
    const supabase=getSupabaseBrowserClient();if(!supabase){setLoadingListings(false);return;}
    const {data:{user}}=await supabase.auth.getUser();if(!user){setLoadingListings(false);return;}
    const {data,error}=await supabase.from("etsy_listings").select("id,listing_id,title,listing_url,shop_name,image_url,price,currency,source_mode,source_keyword,is_selected,raw_data").eq("user_id",user.id).order("created_at",{ascending:false}).limit(200);
    if(error){setNotice(error.message);}else{const rows=(data||[]) as ScrapedListing[];setListings(rows);setSelectedIds(rows.filter(x=>x.is_selected).map(x=>x.listing_id));}
    setLoadingListings(false);
  }
  useEffect(()=>{void loadListings();},[]);
  async function analyzeSelected(){
    if(!selectedIds.length){setNotice("Pilih minimal satu listing terlebih dahulu.");return;}
    const chosen=listings.filter(row=>selectedIds.includes(row.listing_id));
    setAnalyzing(true);setNotice("AI sedang menganalisis "+chosen.length+" listing...");setAnalysis(null);
    try{
      const response=await fetch("/api/etsy/analyze",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({listings:chosen})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"SEO analysis gagal.");
      setAnalysis(result.analysis);
      const supabase=getSupabaseBrowserClient();const {data:{user}}=await supabase!.auth.getUser();
      if(user){const {error}=await supabase!.from("etsy_listing_analyses").insert({user_id:user.id,listing_ids:selectedIds,model:result.model,analysis:result.analysis});if(error)throw error;}
      setNotice("SEO Analysis selesai dan tersimpan. Prompt desain sudah dibuat.");
    }catch(e){setNotice(e instanceof Error?e.message:"SEO analysis gagal.");}
    finally{setAnalyzing(false);}
  }
  async function generateDesignImage(){
    const prompt=String(analysis?.image_generation_prompt||"").trim();
    if(!prompt){setNotice("Image generation prompt tidak ditemukan.");return;}
    setGeneratingImage(true);setGeneratedImageUrl("");setNotice("Mengirim prompt ke Pollinations AI...");
    try{
      const url=new URL("https://image.pollinations.ai/prompt/"+encodeURIComponent(prompt));
      url.searchParams.set("width","768");url.searchParams.set("height","768");url.searchParams.set("nologo","true");
      setGeneratedImageUrl(url.toString());setNotice("Prompt terkirim. Jika gambar tidak muncul, tunggu lalu coba lagi karena layanan gratis memiliki batas request.");
    }catch(e){setNotice(e instanceof Error?e.message:"Gagal membuat gambar.");}
    finally{setGeneratingImage(false);}
  }

  async function exportFinalDesign(){
    if(!uploadedArtwork){setNotice("Upload artwork background terlebih dahulu.");return;}
    try{
      const blueprint=(analysis?.text_blueprint||{}) as {elements?:Array<{text?:string;font_family?:string;font_size_percent?:number;color?:string;x_percent?:number;y_percent?:number;align?:CanvasTextAlign;max_width_percent?:number}>};
      const elements=blueprint.elements||[];
      if(!elements.length)throw new Error("Text Blueprint belum memiliki elemen teks.");
      const img=new Image();img.crossOrigin="anonymous";img.src=uploadedArtwork.url;
      await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new Error("Gagal membaca artwork. Pastikan bucket zazzle-artworks dapat diakses."));});
      const canvas=document.createElement("canvas");canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
      const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas tidak tersedia.");
      ctx.drawImage(img,0,0);
      for(const item of elements){
        const text=String(item.text||"");if(!text)continue;
        const size=Math.max(12,canvas.width*(Number(item.font_size_percent||4)/100));
        ctx.font=`600 ${size}px "${String(item.font_family||"Georgia")}", Georgia, serif`;
        ctx.fillStyle=String(item.color||"#333333");ctx.textAlign=item.align||"center";ctx.textBaseline="middle";
        ctx.shadowColor="rgba(255,255,255,.18)";ctx.shadowBlur=1;
        const x=canvas.width*(Number(item.x_percent??50)/100),y=canvas.height*(Number(item.y_percent??50)/100);
        const maxWidth=canvas.width*(Number(item.max_width_percent||85)/100);
        const words=text.split(/\\s+/);const lines:string[]=[];let line="";
        for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}
        if(line)lines.push(line);
        const lineHeight=size*1.18;lines.forEach((part,index)=>ctx.fillText(part,x,y+(index-(lines.length-1)/2)*lineHeight,maxWidth));
      }
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("Gagal membuat PNG.")),"image/png"));
      const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download="zazzle-final-design.png";link.click();URL.revokeObjectURL(link.href);
      setNotice("Final PNG berhasil dibuat. Teks sudah menyatu dengan artwork sehingga posisi dan font tidak bergantung pada Zazzle.");
    }catch(e){setNotice(e instanceof Error?e.message:"Export gagal.");}
  }

  async function exportEditableCanvaPptx(){
    if(!uploadedArtwork){setNotice("Upload artwork background terlebih dahulu.");return;}
    const blueprint=(analysis?.text_blueprint||{}) as {elements?:Array<{text?:string;font_family?:string;font_size_percent?:number;color?:string;x_percent?:number;y_percent?:number;align?:"left"|"center"|"right";max_width_percent?:number}>};
    if(!blueprint.elements?.length){setNotice("Text Blueprint belum memiliki elemen teks.");return;}
    setNotice("Membuat file PPTX dengan teks editable...");
    try{
      const response=await fetch("/api/etsy/export-pptx",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({imageUrl:uploadedArtwork.url,blueprint})});
      if(!response.ok){const result=await response.json().catch(()=>({}));throw new Error(result.error||"Gagal membuat PPTX.");}
      const blob=await response.blob();const objectUrl=URL.createObjectURL(blob);
      const link=document.createElement("a");link.href=objectUrl;link.download="zazzle-editable-design.pptx";document.body.appendChild(link);link.click();link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
      setNotice("PPTX berhasil dibuat. Import file ini ke Canva untuk mengedit setiap teks sebagai objek terpisah.");
    }catch(e){setNotice(e instanceof Error?e.message:"Export PPTX gagal.");}
  }

  async function uploadArtwork(file?:File){
    if(!file)return;
    if(!["image/png","image/jpeg","image/webp"].includes(file.type)){setNotice("Format harus PNG, JPG, atau WEBP.");return;}
    if(file.size>15*1024*1024){setNotice("Ukuran maksimal file 15 MB.");return;}
    setUploadingArtwork(true);setNotice("Mengunggah artwork ke Supabase Storage...");
    try{
      const supabase=getSupabaseBrowserClient();if(!supabase)throw new Error("Supabase belum dikonfigurasi.");
      const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Sesi login tidak ditemukan.");
      const ext=file.name.split(".").pop()?.toLowerCase()||"png";
      const path=user.id+"/"+Date.now()+"-"+crypto.randomUUID()+"."+ext;
      const {error}=await supabase.storage.from("zazzle-artworks").upload(path,file,{contentType:file.type,upsert:false});
      if(error)throw error;
      const {data}=supabase.storage.from("zazzle-artworks").getPublicUrl(path);
      setUploadedArtwork({url:data.publicUrl,path,name:file.name});
      setNotice("Artwork berhasil diunggah dan tersimpan.");
    }catch(e){setNotice(e instanceof Error?e.message:"Upload artwork gagal.");}
    finally{setUploadingArtwork(false);}
  }

  async function toggleSelected(row:ScrapedListing){
    const supabase=getSupabaseBrowserClient();if(!supabase)return;
    const {data:{user}}=await supabase.auth.getUser();if(!user)return;
    const next=!selectedIds.includes(row.listing_id);
    const {error}=await supabase.from("etsy_listings").update({is_selected:next}).eq("user_id",user.id).eq("listing_id",row.listing_id);
    if(error){setNotice(error.message);return;}
    setSelectedIds(current=>next?[...current,row.listing_id]:current.filter(id=>id!==row.listing_id));
  }
  const pagePreview=useMemo(()=>Array.from({length:Math.min(pages,10)},(_,i)=>{
    const url=new URL(activeUrl);if(keyword.trim())url.searchParams.set("q",keyword.trim());
    url.searchParams.set("order",mode==="popular"?"highest_reviews":"date_desc");
    if(i>0)url.searchParams.set("page",String(i+1));else url.searchParams.delete("page");
    return url.toString();
  }),[activeUrl,keyword,mode,pages]);

  async function saveSettings(){
    const supabase=getSupabaseBrowserClient();if(!supabase)throw new Error("Supabase belum dikonfigurasi.");
    const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Sesi login tidak ditemukan.");
    const {error}=await supabase.from("etsy_research_configs").upsert({user_id:user.id,mode,keyword:keyword.trim(),popular_url:popularUrl,newest_url:newestUrl,page_limit:pages,updated_at:new Date().toISOString()},{onConflict:"user_id"});
    if(error)throw error;
  }
  async function saveListings(rows:ScrapedListing[]){
    const supabase=getSupabaseBrowserClient();if(!supabase)throw new Error("Supabase belum dikonfigurasi.");
    const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Sesi login tidak ditemukan.");
    const payload=rows.map(row=>({user_id:user.id,listing_id:String(row.listing_id),title:String(row.title||"Untitled listing"),listing_url:String(row.listing_url||""),shop_name:String(row.shop_name||""),image_url:String(row.image_url||""),price:row.price==null||row.price===""?null:(Number(String(row.price).replace(/[^0-9.]/g,""))||null),currency:String(row.currency||""),source_mode:mode,source_keyword:keyword.trim(),raw_data:row}));
    if(!payload.length)return;
    const {error}=await supabase.from("etsy_listings").upsert(payload,{onConflict:"user_id,listing_id"});if(error)throw error;
  }
  async function startScraping(){
    setBusy(true);setNotice("Menghubungkan aplikasi ke Chrome extension...");
    try{
      await saveSettings();
      const requestId=crypto.randomUUID();
      const result=await new Promise<{ok:boolean;listings?:ScrapedListing[];error?:string}>((resolve,reject)=>{
        const timeout=window.setTimeout(()=>{window.removeEventListener("message",listener);reject(new Error("Extension tidak merespons. Pastikan extension terpasang dan halaman aplikasi di-refresh."));},10*60*1000);
        const listener=(event:MessageEvent)=>{
          if(event.source!==window||event.origin!==window.location.origin)return;
          const data=event.data;if(data?.source!=="etsy-extension"||data?.type!=="SCRAPE_RESULT"||data?.requestId!==requestId)return;
          window.clearTimeout(timeout);window.removeEventListener("message",listener);resolve(data);
        };
        window.addEventListener("message",listener);
        window.postMessage({source:"zazzle-app",type:"START_ETSY_SCRAPE",requestId,config:{keyword:keyword.trim(),mode,pages}},window.location.origin);
      });
      if(!result.ok)throw new Error(result.error||"Scraping gagal.");
      const rows=result.listings||[];await saveListings(rows);setScrapedCount(rows.length);
      setNotice(rows.length+" listing berhasil diambil dan disimpan ke Supabase.");
    }catch(e){setNotice(e instanceof Error?e.message:"Scraping gagal.");}
    finally{setBusy(false);}
  }
  async function importFile(file?:File){
    if(!file)return;setBusy(true);setNotice("");setFileName(file.name);
    try{
      const raw=await file.text();let rows:Record<string,unknown>[];
      if(file.name.toLowerCase().endsWith(".json")){const parsed=JSON.parse(raw);rows=Array.isArray(parsed)?parsed:Array.isArray(parsed.listings)?parsed.listings:[];}
      else{const lines=raw.replaceAll(String.fromCharCode(13),"").split(String.fromCharCode(10)).filter(Boolean);const headers=(lines.shift()||"").split(",").map(v=>v.trim().replace(/^"|"$/g,""));rows=lines.map(line=>{const values=line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map(v=>v.replace(/,$/,"").trim().replace(/^"|"$/g,"").replace(/""/g,'"'))||[];return Object.fromEntries(headers.map((h,i)=>[h,values[i]??""]));});}
      if(!rows.length)throw new Error("File tidak berisi listing valid.");
      const normalized=rows.map(row=>({listing_id:String(row.listing_id??row.listingId??row.id??""),title:String(row.title??row.name??"Untitled listing"),listing_url:String(row.listing_url??row.url??""),shop_name:String(row.shop_name??row.shop??""),image_url:String(row.image_url??row.image??""),price:row.price as string|number,currency:String(row.currency??""),...row})).filter(x=>x.listing_id||x.listing_url) as ScrapedListing[];
      await saveListings(normalized);await loadListings();setNotice(normalized.length+" listing berhasil diimpor.");
    }catch(e){setNotice(e instanceof Error?e.message:"Gagal mengimpor.");}finally{setBusy(false);}
  }

  return <main className="min-h-screen bg-[#f6f8f6] px-4 py-6 md:px-8"><div className="mx-auto max-w-6xl">
    <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-emerald-800"><ArrowLeft size={16}/> Dashboard</Link>
    <div className="mb-7"><p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-emerald-800">Research workspace</p><h1 className="text-3xl font-bold tracking-tight text-slate-900">Etsy Research</h1><p className="mt-2 text-sm text-slate-500">Scrape listing Etsy langsung dari workspace ini.</p></div>
    <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <div className="mb-5 flex items-center gap-2"><Search className="text-emerald-800" size={19}/><h2 className="font-bold">Scraping configuration</h2></div>
        <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1"><button onClick={()=>setMode("popular")} className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${mode==="popular"?"bg-white text-emerald-900 shadow-sm":"text-slate-500"}`}>Popular</button><button onClick={()=>setMode("newest")} className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${mode==="newest"?"bg-white text-emerald-900 shadow-sm":"text-slate-500"}`}>Newest</button></div>
        <label className="mb-2 block text-xs font-semibold text-slate-600">Search keyword</label><input value={keyword} onChange={e=>setKeyword(e.target.value)} className="mb-4 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm" placeholder="Contoh: invitation, wall art, mug"/>
        <label className="mb-2 block text-xs font-semibold text-slate-600">{mode==="popular"?"Popular search URL":"Newest search URL"}</label><input value={activeUrl} onChange={e=>mode==="popular"?setPopularUrl(e.target.value):setNewestUrl(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-3 text-xs"/>
        <div className="mt-4 flex items-center justify-between"><div><label className="block text-xs font-semibold text-slate-600">Page limit</label><p className="mt-1 text-[11px] text-slate-400">Default 10 pages</p></div><input type="number" min={1} max={50} value={pages} onChange={e=>setPages(Math.max(1,Math.min(50,Number(e.target.value)||1)))} className="w-24 rounded-xl border border-slate-200 px-3 py-2 text-center text-sm font-semibold"/></div>
        <button disabled={busy} onClick={startScraping} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?<Loader2 size={16} className="animate-spin"/>:<Play size={16}/>} {busy?"Scraping berjalan...":"Start Scraping"}</button>
        <button disabled={busy} onClick={async()=>{setBusy(true);setNotice("");try{await saveSettings();setNotice("Pengaturan berhasil disimpan.");}catch(e){setNotice(e instanceof Error?e.message:"Gagal menyimpan.");}finally{setBusy(false);}}} className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600"><Save size={15}/> Save Settings</button>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"><div className="mb-5 flex items-center gap-2"><ListFilter className="text-emerald-800" size={19}/><h2 className="font-bold">Page preview</h2></div><p className="mb-3 text-xs text-slate-500">Preview URL per halaman.</p><div className="max-h-[330px] space-y-2 overflow-auto">{pagePreview.map((url,i)=><div key={i} className="rounded-lg bg-slate-50 p-3"><p className="mb-1 text-[10px] font-bold uppercase text-slate-400">Page {i+1}</p><p className="break-all text-[11px] leading-5 text-slate-600">{url}</p></div>)}</div><div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-900"><Info size={14} className="mr-1 inline"/>Chrome extension harus terpasang dan aktif. Scraping dimulai dari tombol di aplikasi ini.</div></section>
    </div>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"><div className="mb-2 flex items-center gap-2"><ShoppingBag className="text-emerald-800" size={19}/><h2 className="font-bold">Scraping results</h2></div><p className="text-sm text-slate-500">Scraping terakhir: {scrapedCount} listing · Tersimpan: {listings.length} · Dipilih: {selectedIds.length}</p><button disabled={analyzing||selectedIds.length===0} onClick={analyzeSelected} className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-900 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">{analyzing?<Loader2 size={16} className="animate-spin"/>:<Search size={16}/>} {analyzing?"Analyzing...":"Analyze Selected ("+selectedIds.length+")"}</button>{notice&&<p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}{loadingListings?<p className="mt-5 text-sm text-slate-500">Memuat listing...</p>:listings.length===0?<p className="mt-5 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Belum ada hasil. Jalankan scraping terlebih dahulu.</p>:<div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{listings.map(row=><article key={row.listing_id} className="overflow-hidden rounded-xl border border-slate-200"><div className="aspect-[4/3] bg-slate-50">{row.image_url?<img src={row.image_url} alt={row.title} className="h-full w-full object-contain"/>:<div className="flex h-full items-center justify-center text-xs text-slate-400">No image</div>}</div><div className="p-3"><label className="flex items-start gap-2"><input type="checkbox" checked={selectedIds.includes(row.listing_id)} onChange={()=>void toggleSelected(row)} className="mt-1"/><span className="line-clamp-2 text-sm font-semibold">{row.title}</span></label><p className="mt-2 truncate text-xs text-slate-500">{row.shop_name||"Unknown shop"} · {row.price??""} {row.currency??""}</p><div className="mt-3 flex items-center justify-between gap-2"><span className="text-[10px] uppercase text-slate-400">{row.source_mode} · {row.source_keyword}</span><a href={row.listing_url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-emerald-800">Open Etsy ↗</a></div></div></article>)}</div>}</section>
    {analysis&&<section className="mt-6 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm md:p-6"><div className="mb-4"><p className="text-xs font-bold uppercase tracking-wider text-emerald-800">AI SEO Analyzer</p><h2 className="mt-1 text-xl font-bold">Analysis & Design Opportunity</h2></div><div className="grid gap-4 md:grid-cols-2"><div><p className="text-xs font-semibold text-slate-400">DETECTED CATEGORY</p><p className="mt-1 font-semibold">{String(analysis.detected_category||"—")}</p></div><div><p className="text-xs font-semibold text-slate-400">TARGET AUDIENCE</p><p className="mt-1 text-sm">{String(analysis.audience||"—")}</p></div></div><div className="mt-4"><p className="text-xs font-semibold text-slate-400">MARKET SUMMARY</p><p className="mt-1 text-sm leading-6">{String(analysis.market_summary||"")}</p></div><div className="mt-4"><p className="text-xs font-semibold text-slate-400">SEO TITLE</p><p className="mt-1 text-sm font-semibold">{String(analysis.seo_title||"")}</p></div><div className="mt-3"><p className="text-xs font-semibold text-slate-400">MAIN TAG & TAGS</p><p className="mt-1 text-sm">{String(analysis.main_tag||"")} · {Array.isArray(analysis.tags)?(analysis.tags as string[]).join(", "):""}</p></div><div className="mt-4"><p className="text-xs font-semibold text-slate-400">DESIGN OPPORTUNITY</p><p className="mt-1 text-sm leading-6">{String(analysis.design_opportunity||"")}</p></div><div className="mt-4"><p className="text-xs font-semibold text-slate-400">DESIGN BRIEF</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6">{String(analysis.design_brief||"")}</p></div><div className="mt-4"><div className="mb-2 flex items-center justify-between"><p className="text-xs font-semibold text-slate-400">IMAGE GENERATION PROMPT</p><button onClick={()=>navigator.clipboard.writeText(String(analysis.image_generation_prompt||""))} className="text-xs font-semibold text-emerald-800">Copy prompt</button></div><pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-xs leading-5">{String(analysis.image_generation_prompt||"")}</pre><button disabled={generatingImage} onClick={()=>void generateDesignImage()} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{generatingImage?<Loader2 size={14} className="animate-spin"/>:<Play size={14}/>} Generate Design Image (Free)</button><p className="mt-2 text-[11px] text-amber-700">Preview gratis Pollinations: resolusi maksimal 768px, watermark, dan batas sekitar 1 gambar/45 detik per IP.</p>{generatedImageUrl&&<div className="mt-4"><img src={generatedImageUrl} alt="AI generated design preview" className="max-h-[640px] w-full rounded-xl border border-slate-200 bg-slate-50 object-contain"/><a href={generatedImageUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-emerald-800">Open generated image ↗</a></div>}</div></section>}
    {analysis&&<section className="mt-6 rounded-2xl border border-violet-200 bg-white p-5 shadow-sm md:p-6"><p className="text-xs font-bold uppercase tracking-wider text-violet-800">Editable Text Blueprint</p><h2 className="mt-1 text-lg font-bold">Teks desain — tidak perlu ketik ulang</h2><p className="mt-1 text-sm text-slate-500">AI menyiapkan semua teks, font, warna, dan posisi. Edit JSON jika perlu, lalu salin atau gunakan saat export final.</p><textarea className="mt-3 min-h-64 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-5" value={JSON.stringify(analysis.text_blueprint||{canvas_ratio:"3:4",elements:[]},null,2)} onChange={e=>{try{const parsed=JSON.parse(e.target.value);setAnalysis(current=>current?{...current,text_blueprint:parsed}:current);}catch{/* allow editing while JSON is incomplete */}}}/><button onClick={()=>navigator.clipboard.writeText(JSON.stringify(analysis.text_blueprint||{},null,2))} className="mt-2 rounded-lg border px-3 py-2 text-xs font-semibold">Copy Text Blueprint JSON</button></section>}
    {analysis&&<section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"><div className="mb-3"><p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Manual Artwork Upload</p><h2 className="mt-1 text-lg font-bold">Upload hasil generate ChatGPT</h2><p className="mt-1 text-sm text-slate-500">Pilih gambar yang sudah kamu download. File disimpan di Supabase Storage untuk tahap Canva berikutnya.</p></div><label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center"><FileUp size={25} className="mb-2 text-emerald-800"/><span className="text-sm font-semibold text-slate-700">{uploadingArtwork?"Uploading...":"Pilih PNG / JPG / WEBP"}</span><span className="mt-1 text-xs text-slate-400">Maksimal 15 MB</span><input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploadingArtwork} onChange={e=>void uploadArtwork(e.target.files?.[0])}/></label>{uploadedArtwork&&<div className="mt-4"><img src={uploadedArtwork.url} alt="Uploaded artwork" className="max-h-[500px] w-full rounded-xl border object-contain"/><p className="mt-2 text-xs text-slate-600">{uploadedArtwork.name}</p><p className="text-xs text-emerald-800">Tersimpan di Supabase Storage</p><button onClick={()=>void exportFinalDesign()} className="mt-3 rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-semibold text-white">Export Final PNG (Artwork + Text)</button><button onClick={()=>void exportEditableCanvaPptx()} className="mt-3 ml-2 rounded-xl bg-violet-800 px-4 py-2.5 text-xs font-semibold text-white">Export Editable Canva PPTX</button><p className="mt-2 text-xs text-violet-700">PPTX = background + teks terpisah. Import ke Canva melalui browser desktop agar teks bisa diedit.</p></div>}</section>}
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"><div className="mb-2 flex items-center gap-2"><FileUp className="text-emerald-800" size={19}/><h2 className="font-bold">Import JSON / CSV (opsional)</h2></div><label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center"><span className="text-sm font-semibold text-slate-700">Choose CSV / JSON file</span><span className="mt-1 text-xs text-slate-400">Import hasil dari sumber data lain</span><input type="file" accept=".csv,.json,application/json,text/csv" className="hidden" disabled={busy} onChange={e=>importFile(e.target.files?.[0])}/></label>{fileName&&<p className="mt-2 text-xs text-slate-500">Selected: {fileName}</p>}</section>
    <p className="py-7 text-center text-xs text-slate-400">Zazzle Automation · Etsy Research</p>
  </div></main>;
}
