import { startDuel, chooseItem, nextDuel } from "./price-duel-rules.js?v=2.0";

const strings = {
  title:["Which costs more?","أيّهما أغلى؟"],intro:["Pick the pricier item. Your pick stays to face a new challenger.","اختر القطعة الأغلى. تبقى القطعة التي اخترتها لتواجه منافسًا جديدًا."],
  begin:["Price Guessing","تخمين الأسعار"],sources:["Compare real items using published prices in USD. Building cards show estimated construction costs.","قارن أشياء حقيقية باستخدام أسعار منشورة بالدولار الأمريكي. تعرض بطاقات المباني تكاليف البناء التقديرية."],
  start:["Start game","ابدأ اللعبة"],next:["Next comparison","المقارنة التالية"],restart:["Start over","ابدأ من جديد"],back:["Back to JALSA games","العودة إلى ألعاب جلسة"],
  correct:["Correct. Your pick was more expensive.","صحيح. اختيارك كان الأغلى."],wrong:["The other item was more expensive.","القطعة الأخرى كانت الأغلى."],
  asking:["Listed price","السعر المعروض"],construction:["Estimated construction cost","تكلفة البناء التقديرية"],sold:["Recorded sale price","سعر البيع المسجّل"],
  watch:["Watches","ساعات"],instrument:["Instruments","آلات موسيقية"],camera:["Cameras","كاميرات"],audio:["Audio","أجهزة صوتية"],yacht:["Yachts","يخوت"],building:["Buildings","مبانٍ"],vehicle:["Vehicles","مركبات"],other:["Other","أخرى"],
  tech:["Technology","تقنية"],game:["Games","ألعاب"],island:["Private islands","جزر خاصة"],home:["Home","المنزل"],travel:["Travel gear","مستلزمات السفر"],tools:["Tools","أدوات"],
  source:["Price source","مصدر السعر"],credit:["Photo credit","مصدر الصورة"],pick:["Pick this item","اختر هذه القطعة"],higher:["More expensive","الأغلى"],
  network:["Could not load the catalog. Try again.","تعذّر تحميل قائمة العناصر. حاول مجددًا."],few:["There aren’t enough items with different prices.","لا توجد عناصر كافية بأسعار مختلفة."],
  unavailable:["This game is temporarily unavailable. Please check back later.","هذه اللعبة غير متاحة مؤقتًا. يرجى العودة لاحقًا."],
  signIn:["Sign in from the JALSA homepage to play.","سجّل الدخول من صفحة جلسة الرئيسية للعب."],
  access:["Open Price Guessing from the JALSA homepage to activate your game access.","افتح تخمين الأسعار من صفحة جلسة الرئيسية لتفعيل الدخول إلى اللعبة."],
  photoError:["This photo is temporarily unavailable. Try a new pair.","هذه الصورة غير متاحة مؤقتًا. جرّب زوجًا جديدًا."],
  snapshot:["Price snapshot","تاريخ توثيق الأسعار"],
  comparison:["Comparison","المقارنة"],correctCount:["Correct","صحيحة"],streak:["Streak","التتالي"],best:["Best","الأفضل"]
};
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
let lang=params.get("lang")==="ar"?"ar":"en";
let catalog=[],game=null,date="",busy=false;
const t=key=>strings[key]?.[lang==="ar"?1:0]||key;
const price=value=>new Intl.NumberFormat(lang==="ar"?"ar-AE":"en-US",{style:"currency",currency:"USD",maximumFractionDigits:Number.isInteger(value)?0:2,minimumFractionDigits:0}).format(value);
function node(tag,content,cls){
  const el=document.createElement(tag);
  if(content!=null)el.textContent=content;
  if(cls)el.className=cls;
  return el;
}

function localize(){
  document.documentElement.lang=lang;
  document.documentElement.dir=lang==="ar"?"rtl":"ltr";
  document.title=t("begin")+" · JALSA";
  $("language").textContent=lang==="ar"?"English":"العربية";
  document.querySelectorAll("[data-key]").forEach(el=>el.textContent=t(el.dataset.key));
  if(game)render();
}
function notice(key){
  $("error").hidden=!key;
  $("error").textContent=key?t(key):"";
}
function sourceAnchor(href,text){
  const link=node("a",t(text));
  link.href=href;
  link.target="_blank";
  link.rel="noopener noreferrer";
  return link;
}
function card(item,index){
  const reveal=game.selected!==null,higher=item.price>game.pair[1-index].price;
  const showPrice=reveal||game.anchorId===item.id;
  const frame=node("article",null,"choice"+(game.selected===index?" picked":"")+(reveal&&higher?" higher":""));
  const control=node("button",null,"choice-content");
  control.type="button";
  control.disabled=reveal;
  control.addEventListener("click",()=>{
    if(!game||game.selected!==null)return;
    game=chooseItem(game,index);render();$("next").focus();
  });
  const img=node("img",null,"photo");
  img.alt="";
  img.referrerPolicy="no-referrer";
  img.src=item.image;
  img.addEventListener("error",()=>{
    if(!img.isConnected||game?.selected!==null)return;
    catalog=catalog.filter(candidate=>candidate.id!==item.id);
    game.bag=game.bag.filter(candidate=>candidate.id!==item.id);
    $("pair").querySelectorAll("button").forEach(choice=>choice.disabled=true);
    notice("photoError");
    $("result").hidden=false;
    $("outcome").textContent="";
    $("next").hidden=true;
  },{once:true});
  const label=node("div",null,"label-panel");
  const name=node("strong",lang==="ar"&&item.titleAr?item.titleAr:item.title,"item-title");
  name.dir="auto";
  label.append(node("span",t(item.category),"item-category"),name);
  if(showPrice) {
    label.append(node("strong",price(item.price),"money"),node("span",t(item.kind)+(reveal&&higher?" · "+t("higher"):""),"price-kind"));
  }
  if(!reveal)label.append(node("span",t("pick"),"pick"));
  control.append(img,label);
  frame.append(control);
  if(showPrice&&(item.source||item.photoCredit)){
    const links=node("div",null,"source-links");
    if(item.source)links.append(sourceAnchor(item.source,"source"));
    if(item.photoCredit)links.append(sourceAnchor(item.photoCredit,"credit"));
    frame.append(links);
  }
  return frame;
}
function render(){
  $("welcome").hidden=Boolean(game);
  $("play").hidden=!game;
  $("catalog-date").hidden=!game||!date;
  $("catalog-date").textContent=t("snapshot")+" · "+date;
  if(!game)return;
  $("round").textContent=t("comparison")+" "+game.round;
  $("score").textContent=t("correctCount")+" "+game.points+"/"+(game.round-(game.selected===null?1:0));
  $("streak").textContent=t("streak")+" "+game.streak+" · "+t("best")+" "+game.best;
  $("pair").replaceChildren(...game.pair.map(card));
  $("result").hidden=game.selected===null;
  $("next").hidden=false;
  $("outcome").textContent=game.selected!==null?t(game.correct?"correct":"wrong"):"";
}
async function load(){
  if(busy)return;
  busy=true;
  $("start").disabled=true;
  notice("");
  try{
    let access;
    try{access=JSON.parse(localStorage.getItem("jalsa_free_game_session_v1")||"null")}catch{}
    const response=await fetch("/api/price-duel/catalog",{credentials:"same-origin",
      headers:access?.gameId==="price"&&access.sessionId?{"X-JALSA-Free-Game-Session":access.sessionId}:{},
      signal:AbortSignal.timeout(12000)});
    const body=await response.json();
    if(!response.ok){
      notice(response.status===423?"unavailable":response.status===401?"signIn":[402,403].includes(response.status)?"access":"network");
      return;
    }
    catalog=body.items;
    date=body.date;
    const started=startDuel(catalog);
    if(!started){notice("few");return}
    game=started;
    render();
  }catch{notice("network")}finally{busy=false;$("start").disabled=false;}
}
$("start").addEventListener("click",load);
$("next").addEventListener("click",()=>{
  const next=nextDuel(game,catalog);
  if(!next){notice("few");return}
  notice("");
  game=next;render();$("pair").querySelector("button")?.focus();
});
$("restart").addEventListener("click",()=>{game=startDuel(catalog);notice(game?"":"few");render();});
$("language").addEventListener("click",()=>{
  lang=lang==="ar"?"en":"ar";
  const url=new URL(location.href);
  url.searchParams.set("lang",lang);
  history.replaceState(null,"",url);
  localize();
});
localize();
