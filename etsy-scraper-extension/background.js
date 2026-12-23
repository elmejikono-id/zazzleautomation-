const DEFAULTS={keyword:"",mode:"popular",pages:10};
let running=false;
let state={running:false,progress:0,message:"Siap",count:0,logs:[]};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function notify(){chrome.runtime.sendMessage({type:"STATE",state}).catch(()=>{});}
function log(message){state.logs.push({time:new Date().toLocaleTimeString(),message});state.logs=state.logs.slice(-100);notify();}
chrome.action.onClicked.addListener(async()=>{const url=chrome.runtime.getURL("dashboard.html");const tabs=await chrome.tabs.query({url});if(tabs.length)chrome.tabs.update(tabs[0].id,{active:true});else chrome.tabs.create({url});});
chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
 if(msg.type==="GET_STATE"){sendResponse(state);return true;}
 if(msg.type==="GET_CONFIG"){chrome.storage.local.get("config").then(x=>sendResponse(x.config||DEFAULTS));return true;}
 if(msg.type==="SAVE_CONFIG"){chrome.storage.local.set({config:msg.config}).then(()=>sendResponse({ok:true}));return true;}
 if(msg.type==="START"){runScrape().then(listings=>sendResponse({ok:true,listings})).catch(e=>sendResponse({ok:false,error:e.message}));return true;}
 if(msg.type==="START_FROM_APP"){runScrape(msg.config).then(listings=>sendResponse({ok:true,listings})).catch(e=>sendResponse({ok:false,error:e.message}));return true;}
 if(msg.type==="EXPORT"){chrome.storage.local.get("listings").then(x=>sendResponse(x.listings||[]));return true;}
 if(msg.type==="CLEAR"){chrome.storage.local.set({listings:[]}).then(()=>sendResponse({ok:true}));return true;}
});
async function waitTab(id){
 const tab=await chrome.tabs.get(id).catch(()=>null);
 if(tab?.status==="complete"){await sleep(2200);return;}
 await new Promise((resolve,reject)=>{
  let done=false;
  const cleanup=()=>{chrome.tabs.onUpdated.removeListener(listener);clearTimeout(timer);};
  const finish=()=>{if(done)return;done=true;cleanup();resolve();};
  const listener=(tabId,info,updatedTab)=>{
   if(tabId!==id)return;
   if(info.status==="complete"||updatedTab?.status==="complete"){setTimeout(finish,2200);}
   if(info.status==="error"){if(done)return;done=true;cleanup();reject(new Error("Halaman Etsy gagal dimuat."));}
  };
  const timer=setTimeout(()=>{if(done)return;done=true;cleanup();reject(new Error("Timeout menunggu halaman Etsy. Periksa koneksi atau halaman verifikasi Etsy."));},45000);
  chrome.tabs.onUpdated.addListener(listener);
  chrome.tabs.get(id).then(current=>{if(current?.status==="complete")setTimeout(finish,2200);}).catch(()=>{});
 });
}
function extractListings(){
 const out=new Map();
 const cards=document.querySelectorAll('[data-listing-id], li.wt-list-unstyled, .v2-listing-card, [data-search-results] li');
 for(const card of cards){
  const a=card.querySelector('a[href*="/listing/"]');if(!a)continue;
  const match=a.href.match(/\/listing\/(\d+)/);if(!match)continue;
  const title=(card.querySelector('[data-listing-title], h3, h2, .v2-listing-card__title')?.textContent||a.getAttribute("aria-label")||a.title||"").trim();
  const img=card.querySelector('img');const price=(card.querySelector('[data-buy-box-region] .currency-value, .currency-value, [class*="price"]')?.textContent||"").trim();
  const shop=(card.querySelector('[data-shop-name], .shop-name')?.textContent||"").trim();
  out.set(match[1],{listing_id:match[1],title:title.replace(/\s+/g," ").slice(0,500),listing_url:"https://www.etsy.com/listing/"+match[1],shop_name:shop,image_url:img?.currentSrc||img?.src||"",price,currency:"",scraped_at:new Date().toISOString()});
 }
 if(!out.size)document.querySelectorAll('a[href*="/listing/"]').forEach(a=>{const m=a.href.match(/\/listing\/(\d+)/);if(m&&!out.has(m[1]))out.set(m[1],{listing_id:m[1],title:(a.textContent||a.getAttribute("aria-label")||"").trim().replace(/\s+/g," ").slice(0,500),listing_url:"https://www.etsy.com/listing/"+m[1],shop_name:"",image_url:a.querySelector("img")?.src||"",price:"",currency:"",scraped_at:new Date().toISOString()});});
 return [...out.values()];
}
async function runScrape(configOverride){
 if(running)throw new Error("Scraping sedang berjalan. Tunggu proses sebelumnya selesai.");running=true;state={running:true,progress:0,message:"Memulai scraping...",count:0,logs:[]};notify();
 let tabId=null;try{
  const cfg=configOverride||((await chrome.storage.local.get("config")).config)||DEFAULTS;
  const keyword=String(cfg.keyword||"").trim();const pages=Math.max(1,Math.min(50,Number(cfg.pages)||10));if(!keyword)throw new Error("Isi keyword terlebih dahulu.");
  const order=cfg.mode==="newest"?"date_desc":"highest_reviews";const all=new Map();
  for(let p=1;p<=pages;p++){
   const url=new URL("https://www.etsy.com/search/");url.searchParams.set("q",keyword);url.searchParams.set("order",order);url.searchParams.set("page",String(p));
   state.message="Mengambil halaman "+p+" dari "+pages;state.progress=Math.round((p-1)/pages*100);notify();log("Membuka "+url.toString());
   const tab=await chrome.tabs.create({url:url.toString(),active:false});tabId=tab.id;await waitTab(tabId);
   const res=await chrome.scripting.executeScript({target:{tabId},func:extractListings});const rows=res?.[0]?.result||[];
   for(const row of rows)if(row.listing_id)all.set(row.listing_id,{...row,source_mode:cfg.mode,source_keyword:keyword});
   log("Halaman "+p+": "+rows.length+" listing terbaca; total unik "+all.size);
   await chrome.tabs.remove(tabId).catch(()=>{});tabId=null;
   state.count=all.size;state.progress=Math.round(p/pages*100);notify();if(p<pages)await sleep(900);
  }
  const existing=(await chrome.storage.local.get("listings")).listings||[];const merged=new Map(existing.map(x=>[String(x.listing_id),x]));for(const x of all.values())merged.set(String(x.listing_id),x);
  const listings=[...merged.values()];await chrome.storage.local.set({listings,lastRun:new Date().toISOString()});
  state.message="Selesai. "+all.size+" listing baru/terbaca.";state.progress=100;state.count=all.size;log(state.message);return [...all.values()];
 }catch(e){state.message="Gagal: "+e.message;log(state.message);throw e;}finally{if(tabId!=null)await chrome.tabs.remove(tabId).catch(()=>{});running=false;state.running=false;notify();}
}
