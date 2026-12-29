// Vercel Function. DISCORD_WEBHOOK_URL is a server-side environment secret.
const services = {land:"Battle support",naval:"Naval forces",security:"Security",emergency:"Emergency response",standby:"Standby",logistics:"Military logistics"};
const sides = new Set(["To be agreed","Attacker","Defender","Rebels","Government"]);
const payments = new Set(["Gold","Equipment supplied","Gold + equipment"]);
const recent = new Map();
const MAX_BODY = 4096;
const reply = (status, body) => Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const clean = (value, limit) => typeof value === "string" ? value.replace(/[\r\n]+/g," ").trim().slice(0,limit) : "";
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
    const fields=[{name:"Player",value:player,inline:true},{name:"Region / battle",value:region,inline:true},{name:"Service",value:services[service],inline:true}];
    if(service==="standby"){
      if(!Number.isInteger(data.days)||data.days<1||data.days>7)return reply(400,{error:"Invalid standby duration."});
      fields.push({name:"Duration",value:data.days+" day(s)",inline:true});
    }else if(service==="logistics"){
      const equipment=clean(data.equipment,120);if(!equipment)return reply(400,{error:"Specify equipment."});
      fields.push({name:"Equipment",value:equipment});
    }else{
      if(!Number.isInteger(data.damage)||data.damage<10000||data.damage>7000000||data.damage%10000!==0||!sides.has(data.side))return reply(400,{error:"Invalid damage or side."});
      fields.push({name:"Requested damage",value:data.damage.toLocaleString("en-US")+" DMG",inline:true},{name:"Side",value:data.side,inline:true});
    }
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
        allowed_mentions:{parse:[]},
        embeds:[{title:"New contract request",color:0xD9AA5D,fields,footer:{text:"Parlamentum · In-game services only"},timestamp:new Date().toISOString()}]
      }),redirect:"error",signal:AbortSignal.timeout(8000)});
      if(!result.ok)return reply(502,{error:"Discord could not confirm the request. Contact PEACE in-game."});
      return reply(200,{ok:true});
    }catch(_){return reply(502,{error:"Delivery could not be confirmed. Contact PEACE in-game."});}
  }
};
