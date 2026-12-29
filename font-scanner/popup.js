const button=document.getElementById("scan");
const status=document.getElementById("status");
button.addEventListener("click",async()=>{
 button.disabled=true;status.textContent="Memindai daftar font…";
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.id)throw new Error("Tab aktif tidak ditemukan.");
  const host=new URL(tab.url).hostname;
  if(!(host==="canva.com"||host.endsWith(".canva.com")||host==="zazzle.com"||host.endsWith(".zazzle.com")))throw new Error("Buka editor Canva atau Zazzle terlebih dahulu.");
  const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:async()=>{
   const wait=ms=>new Promise(r=>setTimeout(r,ms));
   const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden"&&Number(s.opacity)!==0;};
   const rect=e=>e.getBoundingClientRect();
   const isLeft=e=>rect(e).left<innerWidth*.38;
   const headings=[...document.querySelectorAll("body *")].filter(e=>{
    if(!visible(e)||e.children.length>1||!isLeft(e))return false;
    const t=(e.textContent||"").trim().toLowerCase();
    return ["all fonts","fonts","font","font"].includes(t);
   });
   const heading=headings.sort((a,b)=>rect(a).top-rect(b).top)[0];
   if(!heading)throw new Error("Judul panel font tidak ditemukan. Pastikan panel Font/All Fonts terbuka.");
   let panel=heading;
   for(let i=0;i<7&&panel.parentElement;i++){
    const p=panel.parentElement,r=rect(p);
    if(r.width>170&&r.width<innerWidth*.45&&r.left<innerWidth*.38&&r.height>250){panel=p;break;}
    panel=p;
   }
   const scrollables=[...panel.querySelectorAll("*")].filter(e=>{
    if(!visible(e))return false;
    return e.scrollHeight>e.clientHeight+40&&e.clientHeight>100&&rect(e).left<innerWidth*.45;
   });
   if(panel.scrollHeight>panel.clientHeight+40)scrollables.push(panel);
   scrollables.sort((a,b)=>(a.scrollHeight-a.clientHeight)-(b.scrollHeight-b.clientHeight));
   const scroller=scrollables[0];
   if(!scroller)throw new Error("Area daftar font tidak dapat digulir ditemukan. Klik tab All Fonts lalu coba lagi.");
   const original=scroller.scrollTop;
   const names=new Map();
   const blocked=new Set(["all fonts","popular","fonts","font","font size","text","add text","templates","effects","alignment","options","review","design","save & exit","preview","search","searching","font dokumen","terakhir digunakan","font populer","kit merek","unggah font","bold","italic","delete","duplicate","edit text","help","saved","uploads","zoom out","zoom in","gaya teks","tebal","hapus","duplikat","posisi","alat","aplikasi","media ajaib","template","file","edit","efek","casual handwriting","sci-fi"]);
   const readVisibleText=()=>{
    const walker=document.createTreeWalker(scroller,NodeFilter.SHOW_TEXT);
    let node;
    while(node=walker.nextNode()){
     const value=(node.nodeValue||"").replace(/\s+/g," ").trim();
     if(!value||value.length>44||value.length<2)continue;
     const el=node.parentElement;if(!el||!visible(el))continue;
     const r=rect(el);
     if(r.width<18||r.height<9||r.left<rect(scroller).left-2||r.right>rect(scroller).right+2)continue;
     const low=value.toLowerCase();
     if(blocked.has(low)||/^(aabbcc|aabb|abcc|sample|preview|font size)/i.test(value))continue;
     if(/^\[.*\]$/.test(value)||/please join|rsvp|venue name|street address/i.test(value))continue;
     if(/[\n\r]/.test(value)||value.split(" ").length>5||!/[a-zA-ZÀ-ÿ]/.test(value))continue;
     if(/^[0-9.,% -]+$/.test(value))continue;
     names.set(low,value);
    }
   };
   const max=Math.min(scroller.scrollHeight,90000);
   const step=Math.max(90,Math.floor(scroller.clientHeight*.55));
   for(let y=0;y<=max;y+=step){scroller.scrollTop=y;await wait(250);readVisibleText();}
   scroller.scrollTop=max;await wait(250);readVisibleText();
   scroller.scrollTop=original;await wait(100);
   const list=[...names.values()].sort((a,b)=>a.localeCompare(b));
   return {schema:"zazzleflow-font-scan-v3",platform:location.hostname.includes("canva")?"canva":"zazzle",url:location.href,title:document.title,count:list.length,names:list,scrollerFound:true,scannedAt:new Date().toISOString(),note:"Font candidates extracted from text nodes inside the font panel. Confirm selection in editor before marking verified."};
  }});
  if(!result||!result.count)throw new Error("Tidak ada nama font yang terbaca dari panel. Pastikan daftar font benar-benar terbuka.");
  const blob=new Blob([JSON.stringify(result,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=result.platform+"-font-scan-v3.json";a.click();URL.revokeObjectURL(url);
  status.textContent="Selesai: "+result.count+" kandidat font.\nPlatform: "+result.platform+"\nFile: "+result.platform+"-font-scan-v3.json";
 }catch(e){status.textContent="Gagal: "+e.message;}
 finally{button.disabled=false;}
});