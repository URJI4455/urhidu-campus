const KEY="campus:affiliate:first-referral";

export function captureReferral(search=window.location.search) {
  const code=new URLSearchParams(search).get("ref")?.trim().toUpperCase();
  if(!code || !/^AFF-[A-F0-9]{10}$/.test(code)) return;
  try { if(!localStorage.getItem(KEY)) localStorage.setItem(KEY,code); } catch {}
}
export function pendingReferralCode() {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
}
export function clearPendingReferralCode() {
  try { localStorage.removeItem(KEY); } catch {}
}
export function affiliateReferralLink(code:string,origin=window.location.origin) {
  return `${origin}/?ref=${encodeURIComponent(code)}`;
}

