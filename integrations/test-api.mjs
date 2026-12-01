import fs from 'node:fs';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../functions/api/lead.js',import.meta.url),'utf8');
const {onRequestPost}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const env={CRM_INTAKE_URL:'https://example.test/exec',CRM_INTAKE_SECRET:'test',TURNSTILE_SECRET_KEY:'test'};
const v={requestId:crypto.randomUUID(),name:'Khách kiểm thử',country:'84',phone:'0901234567',product:'Nhà phố liền kề',area:'100–125 m²',turnstileToken:'test'};
const run=(payload=v,origin='https://site.test',config=env)=>onRequestPost({request:new Request('https://site.test/api/lead',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(payload)}),env:config});
assert.equal((await run(v,'https://other.test')).status,403);
assert.equal((await run(v,'https://site.test',{})).status,503);
assert.equal((await run({...v,phone:'123'})).status,400);
let verification=true, saved=false;
globalThis.fetch=async(url,init)=>{
  if(String(url).includes('siteverify'))return Response.json({success:verification,hostname:'site.test',action:'quote'});
  const sent=JSON.parse(init.body); assert.equal(sent.lead.phone,'+84901234567');assert.equal(sent.secret,'test');saved=true;return Response.json({ok:true});
};
verification=false;assert.equal((await run()).status,400);assert.equal(saved,false);
verification=true;assert.equal((await run()).status,200);assert.equal(saved,true);
globalThis.fetch=async()=>{throw Error('network')};assert.equal((await run()).status,502);
console.log('PASS origin restriction, missing config, phone validation, challenge rejection, normalized authenticated forwarding, upstream failure');
