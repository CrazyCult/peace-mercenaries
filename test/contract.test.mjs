import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/contract.mjs';

const base={player:"Test",region:"Example",battleUrl:"https://parlamentum.org/region/example",notes:"Test only",payment:"Gold"};
const request=(body,ip="test")=>new Request("https://peace4hire.vercel.app/api/contract",{method:"POST",headers:{"Content-Type":"application/json","x-forwarded-for":ip},body:JSON.stringify({...base,...body})});

test("rebellion uses supporters, confirmed non-capital, Gold, and activation cost",async()=>{
  const prev=process.env.DISCORD_WEBHOOK_URL, old=globalThis.fetch;
  process.env.DISCORD_WEBHOOK_URL="https://discord.com/api/webhooks/123/mock_token";
  let deliveries=[];
  globalThis.fetch=async(url,options)=>{deliveries.push(JSON.parse(options.body));return {ok:true};};
  try{
    const good={service:"rebellion",supporters:3,nonCapital:true};
    for(const invalid of [{supporters:0},{supporters:6},{supporters:1.5},{supporters:"3"},{nonCapital:false},{nonCapital:undefined},{payment:"Equipment supplied"}]){
      assert.equal((await handler.fetch(request({...good,...invalid}))).status,400);
    }
    assert.equal(deliveries.length,0);
    const result=await handler.fetch(request(good));
    assert.equal(result.status,200);assert.deepEqual(await result.json(),{ok:true});
    const fields=Object.fromEntries(deliveries[0].embeds[0].fields.map(f=>[f.name,f.value]));
    assert.equal(fields["Supporters needed"],"3 / 5");assert.match(fields["In-game activation cost"],/^150 G/);
    assert.match(fields["Target eligibility"],/non-capital/);assert.equal(fields["Requested damage"],undefined);
    assert.equal(fields.Side,undefined);assert.equal(fields["Region link"],base.battleUrl);
    for(const service of ["land","naval"]){
      const combat={service,damage:10000,side:"Defender"};
      assert.equal((await handler.fetch(request({...combat,damage:9999},service))).status,400);
      assert.equal((await handler.fetch(request(combat,service))).status,200);
      const f=Object.fromEntries(deliveries.at(-1).embeds[0].fields.map(f=>[f.name,f.value]));
      assert.equal(f.Side,"Defender");assert.equal(f["Requested damage"],"10,000 DMG");
      assert.equal(f["Supporters needed"],undefined);
    }
    assert.equal((await handler.fetch(request({service:"security",damage:10000,side:"Defender"},"old"))).status,400);
  }finally{globalThis.fetch=old;if(prev===undefined)delete process.env.DISCORD_WEBHOOK_URL;else process.env.DISCORD_WEBHOOK_URL=prev;}
});
