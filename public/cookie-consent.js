(()=> {
 "use strict";
 const CONSENT_KEY="jalsa_cookie_consent_v1";
 const POLICY_VERSION="jalsa-cookie-v1-2026-12-02";
 const SYNC_PREFIX="jalsa_cookie_consent_synced_";
 let banner=null,lastUserId=null;
 const COPY={
  en:{
   title:"Your privacy matters",
   body:"JALSA uses an essential sign-in cookie and functional browser storage for settings and game progress. We do not currently use advertising or analytics cookies. Accept or decline optional cookies; essential storage remains active so the website can work.",
   policy:"Read our Cookie & Privacy Policy",
   accept:"Accept",
   decline:"Decline",
   footer:"Cookie settings"
  },
  ar:{
   title:"خصوصيتك تهمنا",
   body:"تستخدم جلسة ملف ارتباط ضرورياً لتسجيل الدخول وتخزيناً وظيفياً في المتصفح للإعدادات وتقدم الألعاب. لا نستخدم حالياً ملفات تعريف ارتباط للإعلانات أو التحليلات. يمكنك القبول أو الرفض؛ وسيظل التخزين الضروري مفعلاً حتى يعمل الموقع.",
   policy:"اقرأ سياسة ملفات تعريف الارتباط والخصوصية",
   accept:"موافقة",
   decline:"رفض",
   footer:"إعدادات ملفات الارتباط"
  }
 };
 function isArabic(){return document.documentElement.lang==="ar"||document.documentElement.dir==="rtl"||location.pathname.startsWith("/ar/")}
 function getCopy(){return COPY[isArabic()?"ar":"en"]}
 function readConsent(){try{const v=JSON.parse(localStorage.getItem(CONSENT_KEY)||"null");return v&&v.policyVersion===POLICY_VERSION&&["accepted","declined"].includes(v.choice)?v:null}catch{return null}}
 function saveConsent(choice){const value={choice,policyVersion:POLICY_VERSION,savedAt:new Date().toISOString()};try{localStorage.setItem(CONSENT_KEY,JSON.stringify(value))}catch{}return value}
 async function syncConsent(userId){
  const consent=readConsent();if(!consent||!userId)return;
  const marker=SYNC_PREFIX+userId,signature=[consent.choice,consent.savedAt,consent.policyVersion].join("|");
  try{if(localStorage.getItem(marker)===signature)return}catch{}
  try{
   const response=await fetch("/api/cookie-consent",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({choice:consent.choice,policyVersion:consent.policyVersion})});
   if(response.ok){try{localStorage.setItem(marker,signature)}catch{}}
  }catch(error){console.warn("JALSA cookie consent could not be synced:",error?.message||"network error")}
 }
 function applyCopy(){
  if(!banner)return;
  const t=getCopy(),link=banner.querySelector(".jalsa-cookie-policy");
  banner.querySelector(".jalsa-cookie-heading").textContent=t.title;
  banner.querySelector(".jalsa-cookie-description").textContent=t.body;
  link.textContent=t.policy;link.href=isArabic()?"/ar/cookies/":"/cookies/";
  banner.querySelector(".jalsa-cookie-accept").textContent=t.accept;
  banner.querySelector(".jalsa-cookie-decline").textContent=t.decline;
  const settings=document.getElementById("jalsa-cookie-settings");if(settings)settings.textContent=t.footer;
 }
 function decide(choice){
  const consent=saveConsent(choice);
  if(banner)banner.hidden=true;
  if(lastUserId)syncConsent(lastUserId);
  window.dispatchEvent(new CustomEvent("jalsa-cookie-consent-changed",{detail:consent}));
 }
 function openSettings(){if(!banner)return;banner.hidden=false;applyCopy();banner.querySelector(".jalsa-cookie-accept").focus()}
 function mount(){
  if(document.getElementById("jalsa-cookie-banner"))return;
  banner=document.createElement("section");
  banner.id="jalsa-cookie-banner";banner.hidden=!!readConsent();banner.setAttribute("aria-label","Cookie consent");banner.setAttribute("role","region");
  banner.innerHTML='<div class="jalsa-cookie-copy"><strong class="jalsa-cookie-heading"></strong><p class="jalsa-cookie-description"></p><a class="jalsa-cookie-policy" href="/cookies/"></a></div><div class="jalsa-cookie-actions"><button class="jalsa-cookie-accept" type="button"></button><button class="jalsa-cookie-decline" type="button"></button></div>';
  banner.querySelector(".jalsa-cookie-accept").addEventListener("click",()=>decide("accepted"));
  banner.querySelector(".jalsa-cookie-decline").addEventListener("click",()=>decide("declined"));
  document.body.appendChild(banner);applyCopy();
  const footer=document.querySelector(".site-footer");
  if(footer&&!document.getElementById("jalsa-cookie-settings")){
   const settings=document.createElement("button");settings.id="jalsa-cookie-settings";settings.type="button";settings.textContent=getCopy().footer;settings.addEventListener("click",openSettings);footer.appendChild(settings);
  }
  const pageButton=document.getElementById("jalsaManageCookieConsent");if(pageButton)pageButton.addEventListener("click",openSettings);
 }
 window.jalsaOpenCookieSettings=openSettings;
 window.addEventListener("jalsa-authenticated",event=>{
  const userId=event.detail?.userId;if(!userId)return;lastUserId=String(userId);syncConsent(lastUserId);
 });
 window.addEventListener("jalsa-cookie-consent-changed",()=>{if(lastUserId)syncConsent(lastUserId)});
 const observer=new MutationObserver(applyCopy);
 observer.observe(document.documentElement,{attributes:true,attributeFilter:["lang","dir"]});
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();
