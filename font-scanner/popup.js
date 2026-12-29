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
   const sleep=ms=>new Promise(r=>setTimeout(r,ms));
   const stop=new Set(["all fonts","popular","fonts","font","font size","text","add text","templates","effects","alignment","options","review","design","save & exit","preview","search","searching","font dokumen","terakhir digunakan","font populer","kit merek","unggah font"]);
   const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=="hidden"&&s.display!=="none";};
   const collect=()=>{
    const found=[];
    for(const e of document.querySelectorAll("button,[role=option],[role=listitem],li,[data-testid],span,div")){
     if(!visible(e))continue;
     if(e.children.length>3)continue;
     const t=(e.innerText||e.textContent||"").trim().replace(/\\s+/g," ");
     if(!t||t.length>58||t.length<2||stop.has(t.toLowerCase()))continue;
     if(t.split(" ").length>5||/[\\n\\r]/.test(t))continue;
     if(!/[a-zA-ZÀ-ÿ]/.test(t)||/^[-+0-9.,% ]+$/.test(t))continue;
     const rect=e.getBoundingClientRect();
     if(rect.left>innerWidth*.65)continue;
     const parentText=(e.parentElement?.innerText||"").trim();
     if(parentText.length>220&&e.children.length===0&&t.length>45)continue;
     found.push(t);
    }
    return found;
   };
   const candidates=[...document.querySelectorAll("*")].filter(e=>{if(!visible(e))return false;const r=e.getBoundingClientRect();return e.scrollHeight>e.clientHeight+80&&e.clientHeight>100&&r.left<innerWidth*.65&&r.width>130&&r.width<innerWidth*.65;});
   candidates.sort((a,b)=>(b.scrollHeight-b.clientHeight)-(a.scrollHeight-a.clientHeight));
   const scroller=candidates[0]||null;
   const original=scroller?.scrollTop||0;
   const all=new Set(collect());
   if(scroller){
    const max=Math.min(scroller.scrollHeight,30000),step=Math.max(120,Math.floor(scroller.clientHeight*.7));
    for(let y=0;y<=max;y+=step){scroller.scrollTop=y;await sleep(180);collect().forEach(x=>all.add(x));}
    scroller.scrollTop=original;await sleep(100);
   }
   const names=[...all].filter(x=>!stop.has(x.toLowerCase())).sort((a,b)=>a.localeCompare(b));
   return {url:location.href,title:document.title,platform:location.hostname.includes("canva")?"canva":"zazzle",count:names.length,names,scrollerFound:!!scroller,scannedAt:new Date().toISOString()};
  }});
  if(!result||!result.count)throw new Error("Belum menemukan kandidat font. Pastikan panel All Fonts terbuka dan terlihat.");
  const blob=new Blob([JSON.stringify({schema:"zazzleflow-font-scan-v1",...result},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=result.platform+"-font-scan.json";a.click();URL.revokeObjectURL(url);
  status.textContent="Selesai: "+result.count+" kandidat terbaca. File JSON diunduh.\nPlatform: "+result.platform+"\nScrollable panel: "+(result.scrollerFound?"terdeteksi":"tidak terdeteksi");
 }catch(e){status.textContent="Gagal: "+e.message;}
 finally{button.disabled=false;}
});