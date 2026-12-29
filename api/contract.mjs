// Vercel Function. DISCORD_WEBHOOK_URL is a server-side environment secret.
const services = {land:"Battle support",naval:"Naval support",rebellion:"Rebellion services"};
const sides = new Set(["Attacker","Defender"]);
const payments = new Set(["Gold","Equipment supplied","Gold + equipment"]);
const recent = new Map();
const MAX_BODY = 4096;
const reply = (status, body) => Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const clean = (value, limit) => typeof value === "string" ? value.replace(/[\r\n]+/g," ").trim().slice(0,limit) : "";
function validBattleUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return ["https:","http:"].includes(url.protocol) && !url.username && !url.password;
  } catch (_) { return false; }
}
function configuredWebhook() {
  try {
    const url = new URL(process.env.DISCORD_WEBHOOK_URL || "");
    if (url.protocol !== "https:" || url.hostname !== "discord.com" || !/^\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+\/?$/.test(url.pathname) || url.username || url.password || url.port) return null;
    url.search = "?wait=true"; url.hash = ""; return url;
  } catch (_) { return null; }
}
export default {
  async fetch(request) {
    if(request.method !== "POST")return reply(405,{error:"Method not allowed."});
    const origin = request.headers.get("origin");
    if(origin && origin !== new URL(request.url).origin)return reply(403,{error:"Invalid origin."});
    if(!request.headers.get("content-type")?.startsWith("application/json"))return reply(415,{error:"JSON required."});
    if(Number(request.headers.get("content-length"))>MAX_BODY)return reply(413,{error:"Request too large."});
    let data;
    try{
      const body=await request.text();if(body.length>MAX_BODY)return reply(413,{error:"Request too large."});
      data=JSON.parse(body);
    }catch(_){return reply(400,{error:"Invalid request."});}
    if(!data||typeof data!=="object"||Array.isArray(data)||data.website)return reply(400,{error:"Invalid request."});
    const service=clean(data.service,30),payment=clean(data.payment,30),player=clean(data.player,60),region=clean(data.region,100),notes=clean(data.notes,500);
    if(!Object.hasOwn(services,service)||!payments.has(payment)||!player||!region)return reply(400,{error:"Missing or invalid contract details."});
    const rebellion=service==="rebellion";
    if(rebellion){
      if(data.nonCapital!==true||payment!=="Gold"||!Number.isInteger(data.supporters)||data.supporters<1||data.supporters>5)return reply(400,{error:"Invalid supporter count or payment."});
    }else if(!Number.isInteger(data.damage)||data.damage<10000||data.damage>7000000||data.damage%10000!==0||!sides.has(data.side))return reply(400,{error:"Invalid damage or side."});
    const battleUrl=clean(data.battleUrl,500);
    if((typeof data.battleUrl==="string"&&data.battleUrl.length>500)||!validBattleUrl(battleUrl))return reply(400,{error:"Invalid battle link."});
    const fields=[{name:"Player",value:player,inline:true},{name:rebellion?"Target region":"Region / battle",value:region,inline:true}];
    if(battleUrl)fields.push({name:rebellion?"Region link":"Battle link",value:battleUrl});
    fields.push({name:"Service",value:services[service],inline:true});
    if(rebellion)fields.push({name:"Target eligibility",value:"Requester confirms non-capital region",inline:true},{name:"Supporters needed",value:String(data.supporters)+" / 5",inline:true},{name:"In-game activation cost",value:String(data.supporters*50)+" G (excluding travel and PEACE fees)",inline:true},{name:"Scope",value:"Activation only; combat support booked separately."});
    else fields.push({name:"Side",value:data.side,inline:true},{name:"Requested damage",value:data.damage.toLocaleString("en-US")+" DMG",inline:true});
    fields.push({name:"Payment",value:payment,inline:true});
    if(notes)fields.push({name:"Notes",value:notes});
    const webhook=configuredWebhook();
    if(!webhook)return reply(503,{error:"Discord is not configured. Copy the request and send it in-game."});
    // Best-effort throttle per warm function instance. For strict limits, enable Vercel Firewall.
    const now=Date.now();
    for(const [key,time] of recent)if(now-time>30000)recent.delete(key);
    const ip=request.headers.get("x-vercel-forwarded-for")||request.headers.get("x-forwarded-for")||"unknown";
    if(recent.has(ip))return reply(429,{error:"Please wait 30 seconds before submitting another request."});
    if(recent.size>1000)recent.clear();
    recent.set(ip,now);
    try{
      const result=await globalThis.fetch(webhook,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        username:"PEACE Contract Desk",
        // Only this server-controlled mention can notify; visitor text stays in the embed.
        content:process.env.DISCORD_NOTIFY_MENTION==="@everyone"?"@everyone":"@here",
        allowed_mentions:{parse:["everyone"]},
        embeds:[{title:"New contract request",color:0xD9AA5D,fields,footer:{text:"Parlamentum · In-game services only"},timestamp:new Date().toISOString()}]
      }),redirect:"error",signal:AbortSignal.timeout(8000)});
      if(!result.ok)return reply(502,{error:"Discord could not confirm the request. Contact PEACE in-game."});
      return reply(200,{ok:true});
    }catch(_){return reply(502,{error:"Delivery could not be confirmed. Contact PEACE in-game."});}
  }
};
