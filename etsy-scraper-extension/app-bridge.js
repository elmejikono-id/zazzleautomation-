window.addEventListener("message", async (event) => {
  if (event.source !== window || event.origin !== "https://zazzleautomation.vercel.app") return;
  const msg = event.data;
  if (!msg || msg.source !== "zazzle-app" || msg.type !== "START_ETSY_SCRAPE" || !msg.requestId) return;
  try {
    const result = await chrome.runtime.sendMessage({ type: "START_FROM_APP", config: msg.config });
    window.postMessage({ source: "etsy-extension", type: "SCRAPE_RESULT", requestId: msg.requestId, ...result }, event.origin);
  } catch (error) {
    window.postMessage({ source: "etsy-extension", type: "SCRAPE_RESULT", requestId: msg.requestId, ok: false, error: error.message || "Extension gagal merespons." }, event.origin);
  }
});