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
   const sleep=ms=>new Promise(r=>setTimeout(r,220));
   const excluded=new Set(["all fonts","popular","fonts","font","font size","text","add text","templates","effects","alignment","options","review","design","save & exit","preview","search","searching","font dokumen","terakhir digunakan","font populer","kit merek","unggah font","bold","italic","delete","duplicate","edit text","help","saved","uploads","zoom out","zoom in","font size","gaya teks","tebal","hapus","duplikat","posisi","alat","aplikasi","media ajaib","template","file","edit","efek"]);
   const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=="hidden"&&s.display!=="none"&&Number(s.opacity)!==0;};
   const rect=e=>e.getBoundingClientRect();
   const leftPanels=[...document.querySelectorAll("*")].filter(e=>{
    if(!visible(e))return false;
    const r=rect(e);
    return e.scrollHeight>e.clientHeight+100&&e.clientHeight>120&&r.left<innerWidth*.32&&r.width>170&&r.width<innerWidth*.34;
   });
   leftPanels.sort((a,b)=>{
    const score=e=>Math.min(e.scrollHeight-e.clientHeight,12000)+Math.min(e.clientHeight,900)*.4;
    return score(b)-score(a);
   });
   const scroller=leftPanels[0]||null;
   if(!scroller)throw new Error("Panel daftar font tidak terdeteksi. Pastikan panel Font/All Fonts terbuka di sisi kiri.");
   const panelRect=rect(scroller);
   const found=new Map();
   const addFromPanel=()=>{
    const nodes=[...scroller.querySelectorAll("*")];
    for(const e of nodes){
     if(!visible(e))continue;
     const r=rect(e);
     if(r.width<25||r.height<10||r.left<panelRect.left-2||r.right>panelRect.right+3)continue;
     if(e.children.length>1)continue;
     let t=(e.innerText||e.textContent||"").replace(/\s+/g," ").trim();
     if(!t||t.length>42||t.length<2||excluded.has(t.toLowerCase()))continue;
     if(/[\n\r]/.test(t)||t.split(" ").length>5)continue;
     if(!/[A-Za-zÀ-ÿ]/.test(t)||/^[-+0-9.,% ]+$/.test(t))continue;
     if(/^(AaBb|aAbBcC|abc|sample|preview)/i.test(t))continue;
     if(/^(\[.*\]|please join|rsvp|venue name|street address)/i.test(t))continue;
     const ancestor=e.closest('button,[role="option"],[role="listitem"],[role="button"]');
     if(!ancestor&&e.children.length!==0)continue;
     const value=t.replace(/\s+(AaBbCc|AaBb|aAbBcC)$/i,"").trim();
     if(value.length<2||excluded.has(value.toLowerCase()))continue;
     found.set(value.toLocaleLowerCase(),value);
    }
   };
   const original=scroller.scrollTop;
   const max=Math.min(scroller.scrollHeight,60000);
   const step=Math.max(100,Math.floor(scroller.clientHeight*.65));
   for(let y=0;y<=max;y+=step){scroller.scrollTop=y;await sleep();addFromPanel();}
   scroller.scrollTop=max;await sleep();addFromPanel();
   scroller.scrollTop=original;await sleep(100);
   const names=[...found.values()].sort((a,b)=>a.localeCompare(b));
   return {schema:"zazzleflow-font-scan-v2",platform:location.hostname.includes("canva")?"canva":"zazzle",url:location.href,title:document.title,count:names.length,names,scrollerFound:true,scannedAt:new Date().toISOString(),note:"DOM candidates from the left font panel; confirm each font can be selected before marking verified."};
  }});
  if(!result||!result.count)throw new Error("Tidak ada nama font yang terbaca. Buka tab All Fonts dan coba lagi.");
  const blob=new Blob([JSON.stringify(result,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=result.platform+"-font-scan-v2.json";a.click();URL.revokeObjectURL(url);
  status.textContent="Selesai: "+result.count+" kandidat font.\nPlatform: "+result.platform+"\nFile: "+result.platform+"-font-scan-v2.json";
 }catch(e){status.textContent="Gagal: "+e.message;}
 finally{button.disabled=false;}
});