(() => {
  const $=id=>document.getElementById(id);
  const panel=$("adminTabPrice"),form=$("priceDuelForm"),list=$("priceDuelList");
  const api="/admin/price-duel/catalog",pageSize=24;
  const words={
    "Price Guessing catalog":"قائمة تخمين الأسعار","Manage real photos and published USD values.":"أدر الصور الحقيقية والقيم المنشورة بالدولار الأمريكي.",
    "Add item":"أضف عنصرًا","Edit item":"عدّل العنصر","Name (English)":"الاسم بالإنجليزية","Name (Arabic)":"الاسم بالعربية",
    "Price (USD)":"السعر بالدولار","Category":"الفئة","Price type":"نوع السعر","Real photo URL":"رابط الصورة الحقيقية",
    "Or upload a real photo":"أو ارفع صورة حقيقية","Price source":"مصدر السعر","Photo credit":"مصدر الصورة",
    "Save item":"احفظ العنصر","Clear":"مسح","Search items":"ابحث عن العناصر","All categories":"جميع الفئات",
    "Watches":"ساعات","Instruments":"آلات موسيقية","Cameras":"كاميرات","Audio":"أجهزة صوتية","Yachts":"يخوت","Buildings":"مبانٍ","Vehicles":"مركبات","Other":"أخرى",
    "Technology":"تقنية","Games":"ألعاب","Private islands":"جزر خاصة","Home":"المنزل","Travel gear":"مستلزمات السفر","Tools":"أدوات",
    "Listed price":"السعر المعروض","Estimated construction cost":"تكلفة البناء التقديرية","Recorded sale price":"سعر البيع المسجّل",
    "Edit":"تعديل","Remove":"إزالة","Remove this item from Price Guessing?":"هل تريد إزالة هذا العنصر من تخمين الأسعار؟",
    "Item saved.":"تم حفظ العنصر.","Item removed.":"تمت إزالة العنصر.","No matching items.":"لا توجد عناصر مطابقة.",
    "Loading catalog…":"جارٍ تحميل القائمة…","Previous":"السابق","Next":"التالي","Choose a real photo or enter its HTTPS URL.":"اختر صورة حقيقية أو أدخل رابط HTTPS إليها.",
    "This item changed. Reload it before editing.":"تغيّر هذا العنصر. أعد تحميله قبل التعديل.",
    "Enter an item name, a positive USD price, a category, a price type, and a real image.":"أدخل اسمًا وسعرًا موجبًا بالدولار وفئة ونوع السعر وصورة حقيقية.",
    "Use an HTTPS source or photo credit link.":"استخدم رابط HTTPS للمصدر أو الصورة.",
    "items":"عنصرًا","of":"من","Page":"الصفحة"
  };
  const t=key=>document.documentElement.lang==="ar"?words[key]||key:key;
  const categories={watch:"Watches",instrument:"Instruments",camera:"Cameras",audio:"Audio",yacht:"Yachts",building:"Buildings",vehicle:"Vehicles",tech:"Technology",game:"Games",island:"Private islands",home:"Home",travel:"Travel gear",tools:"Tools",other:"Other"};
  const kinds={asking:"Listed price",construction:"Estimated construction cost",sold:"Recorded sale price"};
  const money=n=>new Intl.NumberFormat(document.documentElement.lang==="ar"?"ar-AE":"en-US",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(n);
  let catalog=[],page=0,editing=null,busy=false,ready=false;
  function el(tag,text,cls){
    const item=document.createElement(tag);
    if(text)item.textContent=text;
    if(cls)item.className=cls;
    return item;
  }
  function btn(text,action,cls="v17-small-button"){
    const button=el("button",t(text),cls);
    button.type="button";button.addEventListener("click",action);
    return button;
  }
  function info(text="",error=false){
    $("priceDuelStatus").textContent=t(text);
    $("priceDuelStatus").hidden=!text;
    $("priceDuelStatus").classList.toggle("error",error);
  }
  function reset(){
    editing=null;form.reset();$("priceDuelFormTitle").textContent=t("Add item");
    $("priceDuelPhotoPreview").replaceChildren();
  }
  function edit(item){
    editing=item;
    for(const [field,key] of [["Title","title"],["TitleAr","titleAr"],["Amount","price"],["Category","category"],["Kind","kind"],["Image","image"],["Source","source"],["Credit","photoCredit"]]){
      $("priceDuel"+field).value=item[key]??"";
    }
    $("priceDuelFile").value="";
    $("priceDuelFormTitle").textContent=t("Edit item");
    const img=el("img");img.src=item.image;img.alt="";img.referrerPolicy="no-referrer";
    $("priceDuelPhotoPreview").replaceChildren(img);
    $("priceDuelTitle").focus();
  }
  function render(){
    if(!ready)return;
    const term=$("priceDuelSearch").value.trim().toLowerCase(),filter=$("priceDuelFilter").value;
    const matching=catalog.filter(item=>(!filter||item.category===filter)&&
      [item.title,item.titleAr,item.kind, item.price].some(value=>String(value??"").toLowerCase().includes(term)));
    const last=Math.max(0,Math.ceil(matching.length/pageSize)-1);
    if(page>last)page=last;
    $("priceDuelCount").textContent=matching.length+" "+t("of")+" "+catalog.length+" "+t("items");
    list.replaceChildren();
    if(!matching.length)list.textContent=t("No matching items.");
    for(const item of matching.slice(page*pageSize,(page+1)*pageSize)){
      const row=el("div",null,"price-duel-admin-item");
      const thumb=el("img");thumb.src=item.image;thumb.alt="";thumb.loading="lazy";thumb.referrerPolicy="no-referrer";
      const info=el("div");
      const name=el("strong",document.documentElement.lang==="ar"&&item.titleAr?item.titleAr:item.title);name.dir="auto";
      info.append(name,el("p",money(item.price)+" · "+t(categories[item.category])+" · "+t(kinds[item.kind]),"v17-muted"));
      if(item.source){
        const source=el("a",t("Price source"));source.href=item.source;source.target="_blank";source.rel="noopener noreferrer";info.append(source);
      }
      const actions=el("div",null,"v17-action-row");
      actions.append(btn("Edit",()=>edit(item)),btn("Remove",()=>{if(window.confirm(t("Remove this item from Price Guessing?")))save("DELETE",item);},"v17-small-button danger"));
      row.append(thumb,info,actions);
      list.append(row);
    }
    const nav=$("priceDuelPages");nav.replaceChildren();
    if(last>0){
      const prev=btn("Previous",()=>{page--;render()}),next=btn("Next",()=>{page++;render()});
      prev.disabled=page===0;next.disabled=page===last;
      nav.append(prev,el("span",t("Page")+" "+(page+1)+" / "+(last+1)),next);
    }
  }
  async function load(){
    info("Loading catalog…");
    try{catalog=(await v17Request(api,"GET")).items;ready=true;info();render()}
    catch(error){info(error.message,true);}
  }
  async function save(method,item){
    if(busy)return;
    busy=true;
    const submit=form.querySelector("button[type=submit]");
    submit.disabled=true;
    try{
      const data=await v17Request(api,method,item);
      const index=catalog.findIndex(existing=>existing.id===data.id);
      if(method==="DELETE"){if(index>=0)catalog.splice(index,1);if(editing?.id===data.id)reset();}
      else {if(index>=0)catalog[index]=data.item;else {catalog.unshift(data.item);page=0;}reset();}
      info(method==="DELETE"?"Item removed.":"Item saved.");render();
    }catch(error){info(error.message,true);}
    finally{busy=false;submit.disabled=false;}
  }
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(busy)return;
    const file=$("priceDuelFile").files[0];
    let image=$("priceDuelImage").value.trim();
    if(file){
      busy=true;
      try{image=await v17UploadMedia(file,"image");$("priceDuelImage").value=image;$("priceDuelFile").value="";}
      catch(error){info(error.message,true);return}
      finally{busy=false;}
    }
    if(!image){info("Choose a real photo or enter its HTTPS URL.",true);return;}
    save(editing?"PATCH":"POST",{id:editing?.id,revision:editing?.revision,title:$("priceDuelTitle").value,titleAr:$("priceDuelTitleAr").value,price:$("priceDuelAmount").valueAsNumber,
      category:$("priceDuelCategory").value,kind:$("priceDuelKind").value,image,source:$("priceDuelSource").value,photoCredit:$("priceDuelCredit").value});
  });
  $("priceDuelClear").addEventListener("click",reset);
  for(const [id,event] of [["priceDuelSearch","input"],["priceDuelFilter","change"]])$(id).addEventListener(event,()=>{page=0;render()});
  function translate(){
    document.querySelectorAll("[data-price-admin]").forEach(node=>node.textContent=t(node.dataset.priceAdmin));
    $("priceDuelFormTitle").textContent=t(editing?"Edit item":"Add item");
    $("priceDuelSearch").placeholder=t("Search items");
    $("priceDuelSearch").setAttribute("aria-label",t("Search items"));
    render();
  }
  new MutationObserver(()=>{if(!panel.hidden)load()}).observe(panel,{attributes:true,attributeFilter:["hidden"]});
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  translate();
  if(!panel.hidden)load();
})();

async function openPriceDuel(){
  if(!(await v17IsGameEnabled("price")))return;
  if(!authReady)await refreshSession();
  if(!requireLogin()||!(await v17CheckSubscriptionAccess("price")))return;
  location.href="/price-duel?lang="+(isArabic?"ar":"en");
}

async function openWhiteLiePreview(){
  if(!(await v17IsGameEnabled("white-lie")))return;
  location.href="/white-lie?lang="+(isArabic?"ar":"en");
}
