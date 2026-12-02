(()=> {
 "use strict";
 const CONSENT_KEY="jalsa_cookie_consent_v1";
 const POLICY_VERSION="jalsa-cookie-v2-2026-12-02";
 const SYNC_PREFIX="jalsa_cookie_consent_synced_";
 let banner=null,lastUserId=null;
 const COPY={
  en:{
   title:"Cookies on JALSA",
   body:"JALSA uses an essential sign-in cookie to keep your account logged in, plus browser storage for language and game progress. Your browser saves the cookie and sends it back to JALSA with matching requests. We do not currently use advertising or analytics cookies. Read how cookies work and what is stored.",
   policy:"Read our Cookie & Privacy Policy",
   accept:"Accept",
   decline:"Decline",
   footer:"Cookie settings"
  },
  ar:{
   title:"ملفات تعريف الارتباط في جلسة",
   body:"تستخدم جلسة ملف ارتباط ضرورياً لإبقائك مسجلاً في حسابك، إضافة إلى تخزين اللغة وتقدم الألعاب في المتصفح. يحفظ المتصفح ملف الارتباط ويرسله إلى جلسة مع الطلبات المطابقة. لا نستخدم حالياً ملفات ارتباط للإعلانات أو التحليلات. اقرأ كيف تعمل ملفات الارتباط وما الذي يتم حفظه.",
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
  const consent=readConsent();if(!consent||!userId)return false;
  const marker=SYNC_PREFIX+userId,signature=[consent.choice,consent.savedAt,consent.policyVersion].join("|");
  try{if(localStorage.getItem(marker)===signature)return true}catch{}
  try{
   const response=await fetch("/api/cookie-consent",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({choice:consent.choice,policyVersion:consent.policyVersion})});
   if(response.ok){try{localStorage.setItem(marker,signature)}catch{}return true}
   console.warn("JALSA cookie consent was not saved to the account:",response.status);
  }catch(error){console.warn("JALSA cookie consent could not be synced:",error?.message||"network error")}
  return false;
 }
 async function findSignedInUserId(){
  try{
   const response=await fetch("/api/me",{credentials:"same-origin",headers:{"Accept":"application/json","Cache-Control":"no-store"}});
   if(!response.ok)return null;
   const data=await response.json(),id=data.user?.id||null;
   if(id)lastUserId=String(id);
   return id;
  }catch{return null}
 }
 async function syncCurrentConsent(){
  const consent=readConsent();if(!consent)return false;
  const userId=lastUserId||await findSignedInUserId();
  return userId?syncConsent(userId):false;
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
 async function decide(choice){
  const consent=saveConsent(choice);
  if(banner)banner.hidden=true;
  window.dispatchEvent(new CustomEvent("jalsa-cookie-consent-changed",{detail:consent}));
  await syncCurrentConsent();
 }
 function openSettings(){if(!banner)return;banner.hidden=false;applyCopy();banner.querySelector(".jalsa-cookie-accept").focus()}
 function mount(){
  if(document.getElementById("jalsa-cookie-banner"))return;
  banner=document.createElement("section");
  banner.id="jalsa-cookie-banner";banner.hidden=!!readConsent();banner.setAttribute("aria-label","Cookie consent");banner.setAttribute("role","region");
  banner.innerHTML='<div class="jalsa-cookie-copy"><strong class="jalsa-cookie-heading"></strong><p class="jalsa-cookie-description"></p><a class="jalsa-cookie-policy" href="/cookies/"></a></div><div class="jalsa-cookie-actions"><button class="jalsa-cookie-accept" type="button"></button><button class="jalsa-cookie-decline" type="button"></button></div>';
  banner.querySelector(".jalsa-cookie-accept").addEventListener("click",()=>{decide("accepted")});
  banner.querySelector(".jalsa-cookie-decline").addEventListener("click",()=>{decide("declined")});
  document.body.appendChild(banner);applyCopy();
  if(readConsent())syncCurrentConsent();
  const footer=document.querySelector(".site-footer");
  if(footer&&!document.getElementById("jalsa-cookie-settings")){
   const settings=document.createElement("button");settings.id="jalsa-cookie-settings";settings.type="button";settings.textContent=getCopy().footer;settings.addEventListener("click",openSettings);footer.appendChild(settings);
  }
  const pageButton=document.getElementById("jalsaManageCookieConsent");if(pageButton)pageButton.addEventListener("click",openSettings);
 }
 window.jalsaOpenCookieSettings=openSettings;
 window.addEventListener("jalsa-authenticated",event=>{
  const userId=event.detail?.userId;
  if(userId){lastUserId=String(userId);syncConsent(lastUserId)}
  else syncCurrentConsent();
 });
 window.addEventListener("jalsa-cookie-consent-changed",()=>{syncCurrentConsent()});
 const observer=new MutationObserver(applyCopy);
 observer.observe(document.documentElement,{attributes:true,attributeFilter:["lang","dir"]});
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();
