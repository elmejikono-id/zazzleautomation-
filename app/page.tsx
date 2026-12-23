"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ArrowUpRight, Bell, CheckCircle2, ChevronRight, CircleHelp, Clock3, CloudUpload, FolderOpen, LayoutDashboard, Menu, Package, Palette, Plus, Settings2, Sparkles, Tags, X, LogOut, Search } from "lucide-react";

const navItems = [
  { label: "Overview", icon: LayoutDashboard },\n  { label: "Etsy Research", icon: Search },
  { label: "Design library", icon: Palette },
  { label: "AI Design Studio", icon: Sparkles },
  { label: "Products", icon: Package },
  { label: "Upload queue", icon: CloudUpload },
  { label: "Metadata", icon: Tags },
];
const stats = [
  { label: "Total designs", value: "0", note: "Ready to organize", icon: Palette },
  { label: "Products created", value: "0", note: "No products yet", icon: Package },
  { label: "Queued for upload", value: "0", note: "Queue is clear", icon: CloudUpload },
  { label: "Published", value: "0", note: "Awaiting first upload", icon: CheckCircle2 },
];

export default function Home() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState("Overview");
  return (
    <main className="min-h-screen">
      <aside className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-emerald-950/10 bg-white px-5 py-6 transition-transform lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="mb-10 flex items-center justify-between"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest text-white"><Sparkles size={21}/></div><div><p className="text-sm font-bold">ZazzleFlow</p><p className="text-xs text-slate-500">Automation studio</p></div></div><button className="lg:hidden" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={19}/></button></div>
        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Workspace</p>
        <nav className="space-y-1">{navItems.map(({label,icon:Icon})=><button key={label} onClick={()=>{setMenuOpen(false);if(label==="Etsy Research"){window.location.href="/etsy-research";return;}if(label==="Design library"){window.location.href="/design-library";return;}if(label==="AI Design Studio"){window.location.href="/ai-studio";return;}setActiveNav(label)}} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition ${activeNav===label?"bg-mint text-forest":"text-slate-500 hover:bg-slate-50"}`}><Icon size={18}/>{label}{label==="Upload queue"&&<span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10px]">0</span>}</button>)}</nav>
        <p className="mb-3 mt-9 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">System</p>
        <button onClick={()=>setActiveNav("Settings")} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-500 hover:bg-slate-50"><Settings2 size={18}/>Settings</button>
        <div className="mt-auto rounded-2xl bg-canvas p-4"><div className="mb-2 flex items-center gap-2 text-forest"><CircleHelp size={17}/><span className="text-xs font-semibold">Getting started</span></div><p className="text-xs leading-5 text-slate-500">Your workspace is connected. Open AI Design Studio to start a design from a reference.</p><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full w-1/4 rounded-full bg-forest"/></div><p className="mt-2 text-[10px] text-slate-400">Foundation · 1 of 4</p></div>
      </aside>
      {menuOpen&&<button className="fixed inset-0 z-20 bg-black/20 lg:hidden" onClick={()=>setMenuOpen(false)} aria-label="Close navigation"/>}
      <section className="min-h-screen lg:ml-64">
        <header className="sticky top-0 z-10 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur md:px-9"><div className="flex items-center gap-3"><button className="lg:hidden" onClick={()=>setMenuOpen(true)} aria-label="Open menu"><Menu size={21}/></button><div><p className="text-xs text-slate-400">Workspace / {activeNav}</p><h1 className="text-lg font-bold">{activeNav}</h1></div></div><div className="flex items-center gap-3"><span className="hidden items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-forest sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500"/>System ready</span><button className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Notifications"><Bell size={18}/></button><button onClick={async()=>{const supabase=getSupabaseBrowserClient();if(supabase)await supabase.auth.signOut();router.replace("/login");}} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"><LogOut size={15}/> Logout</button></div></header>
        <div className="mx-auto max-w-[1440px] px-5 py-8 md:px-9">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="mb-2 text-xs font-semibold uppercase tracking-[.16em] text-forest">ZAZZLE WORKSPACE</p><h2 className="text-2xl font-bold tracking-tight md:text-3xl">Your production overview</h2><p className="mt-2 text-sm text-slate-500">A clear view of your designs, products, and publishing workflow.</p></div><button onClick={()=>{window.location.href="/design-library"}} className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white shadow-soft hover:bg-emerald-900"><Plus size={17}/> Add new design</button></div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({label,value,note,icon:Icon})=><div key={label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft"><div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-500">{label}</span><span className="rounded-xl bg-canvas p-2 text-forest"><Icon size={18}/></span></div><p className="mt-5 text-3xl font-bold">{value}</p><p className="mt-1 text-xs text-slate-400">{note}</p></div>)}</div>
          <div className="mt-6 grid gap-6 xl:grid-cols-[1.55fr_1fr]">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft"><div className="flex items-center justify-between"><div><h3 className="font-bold">Production pipeline</h3><p className="mt-1 text-xs text-slate-400">From artwork to published Zazzle product</p></div><span className="flex items-center gap-1 text-xs font-semibold text-forest">Workflow <ArrowUpRight size={14}/></span></div><div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-4">{[["01","AI artwork","Reference → design"],["02","Canva","Add editable text"],["03","Zazzle","Upload product"],["04","Metadata","SEO & personalization"]].map(([num,title,desc])=><div key={num} className="rounded-xl border border-slate-200 p-4"><span className="text-[10px] font-bold tracking-widest text-emerald-700">{num}</span><p className="mt-4 text-sm font-bold">{title}</p><p className="mt-1 text-[11px] text-slate-400">{desc}</p></div>)}</div><div className="mt-6 rounded-xl bg-canvas p-4"><div className="flex items-center gap-2 text-sm font-semibold"><Clock3 size={16} className="text-forest"/>No active jobs</div><p className="mt-1 text-xs text-slate-500">Your production queue will appear here when you add your first design.</p></div></div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft"><div className="flex items-center justify-between"><div><h3 className="font-bold">Workspace setup</h3><p className="mt-1 text-xs text-slate-400">Connect the services to get started</p></div><span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">In progress</span></div><div className="mt-5 space-y-4">{[["Create repository","GitHub source code",true],["Connect database","Supabase project",false],["Configure hosting","Vercel deployment",false],["Add Zazzle account","Upload destination",false]].map(([title,desc,done])=><div key={title as string} className="flex items-center gap-3"><span className={`flex h-8 w-8 items-center justify-center rounded-full ${done?"bg-mint text-forest":"bg-slate-100 text-slate-400"}`}>{done?<CheckCircle2 size={17}/>:<span className="text-xs">·</span>}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{title}</p><p className="text-xs text-slate-400">{desc}</p></div>{done&&<span className="text-[10px] font-semibold text-emerald-700">Done</span>}</div>)}</div><button className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Continue setup <ChevronRight size={14}/></button></div>
          </div>
          <div className="mt-6 rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/60 p-5 md:flex md:items-center md:justify-between"><div className="flex items-start gap-3"><div className="rounded-xl bg-white p-2 text-forest"><Sparkles size={19}/></div><div><p className="text-sm font-bold text-forest">Built for a smoother POD workflow</p><p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600">Start with a reference image and design brief. Next steps: AI artwork, Canva text layout, then Zazzle upload and personalization.</p></div></div><span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-forest md:mt-0">Design Library ready <ArrowUpRight size={14}/></span></div>
          <footer className="py-8 text-center text-[11px] text-slate-400">ZazzleFlow · Private production workspace</footer>
        </div>
      </section>
    </main>
  );
}
