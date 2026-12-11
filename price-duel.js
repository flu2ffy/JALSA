import { catalogDate, priceCatalog } from "./price-duel-seed.js";
import { priceExpansion } from "./price-duel-expansion.js";

const initialized = new WeakMap();
const gameCards = priceExpansion.filter(item => item.category === "game").sort((left, right) => left.price - right.price || left.id.localeCompare(right.id));
const retired = new Set(gameCards.slice(0, Math.floor(gameCards.length / 2)).map(item => item.id));
const modelKey = title => title.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const usedModels = new Set();
const usedPhotos = new Set();
const seeded = new Map();
for (const item of [...priceCatalog, ...priceExpansion]) {
  if (retired.has(item.id)) continue;
  const model = modelKey(item.title);
  const photo = new URL(item.image);
  const imageKey = photo.origin + photo.pathname;
  if (usedModels.has(model) || usedPhotos.has(imageKey)) {
    retired.add(item.id);
    continue;
  }
  usedModels.add(model);
  usedPhotos.add(imageKey);
  seeded.set(item.id, item);
}
const categories = new Set(["watch","instrument","audio","camera","yacht","building","vehicle","tech","game","island","home","travel","tools","other"]);
const kinds = new Set(["asking","construction","sold"]);

function json(data,status=200) {
  return Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
}
const error=(message,status=400)=>json({error:message},status);

async function ensureCatalog(db) {
  if(!initialized.has(db)){
    initialized.set(db,db.prepare(`CREATE TABLE IF NOT EXISTS price_duel_overrides (
      id TEXT PRIMARY KEY, revision INTEGER NOT NULL, item_json TEXT, deleted INTEGER NOT NULL DEFAULT 0
    )`).run().catch(error=>{initialized.delete(db);throw error}));
  }
  return initialized.get(db);
}

async function getCatalog(db) {
  await ensureCatalog(db);
  const items=new Map([...seeded].map(([id,item])=>[id,{...item,revision:0}]));
  const rows=await db.prepare("SELECT id,revision,item_json,deleted FROM price_duel_overrides").all();
  for(const row of rows.results){
    if(retired.has(row.id))continue;
    if(row.deleted)items.delete(row.id);
    else items.set(row.id,{...JSON.parse(row.item_json),revision:row.revision});
  }
  return [...items.values()];
}

export async function priceDuelCatalog(env) {
  const items=await getCatalog(env.DB);
  return json({date:catalogDate,items:items.map(({revision,...item})=>item)});
}

function text(value,max) {
  return typeof value==="string"&&value.trim().length<=max?value.trim():"";
}

function url(value, localAllowed=false) {
  if(!value)return "";
  if(typeof value!=="string"||value.length>800)return "";
  if(localAllowed&&/^\/api\/media\/uploads\/[a-zA-Z0-9/_-]+\.(?:jpe?g|png|webp|gif)$/i.test(value))return value;
  try{const parsed=new URL(value);return parsed.protocol==="https:"&&!parsed.username&&!parsed.password?parsed.href:""}catch{return ""}
}

export async function priceDuelAdmin(request,env) {
  const method=request.method;
  if(method==="GET")return json({date:catalogDate,items:await getCatalog(env.DB)});
  if(!["POST","PATCH","DELETE"].includes(method))return error("Method not allowed.",405);
  let body;
  try{const raw=await request.text();if(raw.length>6500)return error("Item data is too large.",413);body=JSON.parse(raw)}catch{return error("Invalid request.")}
  if(!body||typeof body!=="object")return error("Invalid request.");
  const id=method==="POST"?crypto.randomUUID():text(body.id,140);
  if(!id)return error("Item not found.",404);
  await ensureCatalog(env.DB);
  const stored=await env.DB.prepare("SELECT revision, deleted FROM price_duel_overrides WHERE id=?").bind(id).first();
  if(method!=="POST"&&(stored?.deleted||(!stored&&!seeded.has(id))))return error("Item not found.",404);
  const revision=stored?.revision||0;
  if(method!=="POST"&&body.revision!==revision)return error("This item changed. Reload it before editing.",409);
  let item=null;
  if(method!=="DELETE"){
    const title=text(body.title,220),titleAr=text(body.titleAr,220),price=Number(body.price),image=url(body.image,true);
    const source=url(body.source),photoCredit=url(body.photoCredit);
    if(!title||!Number.isFinite(price)||price<=0||price>1e12||!image||!categories.has(body.category)||!kinds.has(body.kind)){
      return error("Enter an item name, a positive USD price, a category, a price type, and a real image.");
    }
    if((body.source&&!source)||(body.photoCredit&&!photoCredit))return error("Use an HTTPS source or photo credit link.");
    item={id,title,titleAr,price:Math.round(price*100)/100,image,source,photoCredit,category:body.category,kind:body.kind};
  }
  const removed=method==="DELETE"?1:0;
  const result=stored?await env.DB.prepare("UPDATE price_duel_overrides SET revision=revision+1,item_json=?,deleted=? WHERE id=? AND revision=?")
    .bind(item?JSON.stringify(item):null,removed,id,revision).run():
    await env.DB.prepare("INSERT OR IGNORE INTO price_duel_overrides VALUES (?,1,?,?)")
      .bind(id,item?JSON.stringify(item):null,removed).run();
  if(!result.meta.changes)return error("This item changed. Reload it before editing.",409);
  return json({id,item:item?{...item,revision:revision+1}:null},method==="POST"?201:200);
}
