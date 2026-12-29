const button=document.getElementById("scan");
const status=document.getElementById("status");
button.addEventListener("click",async()=>{
 button.disabled=true;status.textContent="Menganalisis struktur panel font…";
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.id)throw new Error("Tab aktif tidak ditemukan.");
  const host=new URL(tab.url).hostname;
  if(!(host==="canva.com"||host.endsWith(".canva.com")||host==="zazzle.com"||host.endsWith(".zazzle.com")))throw new Error("Buka editor Canva atau Zazzle terlebih dahulu.");
  const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
   const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden"&&Number(s.opacity)!==0;};
   const info=e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,role:e.getAttribute("role"),aria:e.getAttribute("aria-label"),testid:e.getAttribute("data-testid"),className:String(e.className||"").slice(0,180),text:(e.innerText||e.textContent||"").trim().replace(/\\s+/g," ").slice(0,160),rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)},clientHeight:e.clientHeight,scrollHeight:e.scrollHeight,overflowY:getComputedStyle(e).overflowY};};
   const candidates=[...document.querySelectorAll("body *")].filter(e=>visible(e)&&e.children.length<=2&&/^(fonts|all fonts)$/i.test((e.textContent||"").trim())&&e.getBoundingClientRect().left<innerWidth*.5);
   const heading=candidates.sort((a,b)=>a.getBoundingClientRect().width-b.getBoundingClientRect().width)[0]||null;
   const ancestors=[];
   if(heading){let e=heading;for(let i=0;e&&i<9;i++,e=e.parentElement)ancestors.push(info(e));}
   const scrollables=[...document.querySelectorAll("body *")].filter(e=>{
    if(!visible(e))return false;const r=e.getBoundingClientRect();
    return r.left<innerWidth*.5&&r.width>120&&r.height>100&&e.scrollHeight>e.clientHeight+30;
   }).map(info).sort((a,b)=>(b.scrollHeight-b.clientHeight)-(a.scrollHeight-a.clientHeight)).slice(0,18);
   const leftText=[];
   const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
   let n;while(n=walker.nextNode()){
    const t=(n.nodeValue||"").trim().replace(/\\s+/g," ");if(!t||t.length>70)continue;
    const e=n.parentElement;if(!e||!visible(e))continue;const r=e.getBoundingClientRect();
    if(r.left<innerWidth*.5&&r.right>0&&r.top<innerHeight&&r.bottom>0)leftText.push({text:t,tag:e.tagName,role:e.getAttribute("role"),className:String(e.className||"").slice(0,100),x:Math.round(r.x),y:Math.round(r.y)});
   }
   return {schema:"zazzleflow-font-debug-v1",platform:location.hostname.includes("canva")?"canva":"zazzle",url:location.href,viewport:{width:innerWidth,height:innerHeight},headingFound:!!heading,heading:heading?info(heading):null,ancestors,scrollables,leftText:leftText.slice(0,180),capturedAt:new Date().toISOString()};
  }});
  const blob=new Blob([JSON.stringify(result,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=result.platform+"-font-debug.json";a.click();URL.revokeObjectURL(url);
  status.textContent="Diagnostik selesai. File "+result.platform+"-font-debug.json diunduh. Kirim file ini ke ChatGPT.";
 }catch(e){status.textContent="Gagal: "+e.message;}
 finally{button.disabled=false;}
});