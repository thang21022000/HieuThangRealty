const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequestPost({request,env}) {
  const origin=new URL(request.url).origin;
  if (request.headers.get('Origin')!==origin) return reply({ok:false,error:'Yêu cầu không hợp lệ.'},403);
  if (!env.CRM_INTAKE_URL || !env.CRM_INTAKE_SECRET || !env.TURNSTILE_SECRET_KEY) return reply({ok:false,error:'Kết nối CRM đang được thiết lập. Vui lòng liên hệ Zalo 0938 380 148.'},503);
  if (Number(request.headers.get('Content-Length'))>10000) return reply({ok:false},413);
  let v;
  try { const raw=await request.text(); if(raw.length>10000) return reply({ok:false},413); v=JSON.parse(raw); } catch { return reply({ok:false},400); }
  if (v.website || !/^[a-zA-Z0-9-]{20,80}$/.test(v.requestId||'')) return reply({ok:false},400);
  const name=String(v.name||'').trim(), country=String(v.country||''), rawPhone=String(v.phone||'').trim();
  const products=['Nhà phố liền kề','Shophouse thương mại','Biệt thự song lập','Biệt thự đơn lập','Cần tư vấn thêm'];
  if(name.length>100 || (name.match(/\p{L}/gu)||[]).length<2 || !products.includes(v.product) || !v.area || String(v.area).length>80 || String(v.note||'').length>450 || !/^\d{1,3}$/.test(country) || !/^\+?[\d\s().-]+$/.test(rawPhone)) return reply({ok:false,error:'Vui lòng kiểm tra lại thông tin.'},400);
  let digits=rawPhone.replace(/\D/g,'');
  if(rawPhone.startsWith('+')) { if(!digits.startsWith(country)) return reply({ok:false},400); digits=digits.slice(country.length); }
  else if(country==='84') digits=digits.replace(/^0/,'');
  if((country==='84' && !/^(?:[35789]\d{8}|2\d{9})$/.test(digits)) || !/^[1-9]\d{5,13}$/.test(digits) || digits.length+country.length>15) return reply({ok:false,error:'Số điện thoại chưa hợp lệ.'},400);
  try {
    const challenge=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:String(v.turnstileToken||''),remoteip:request.headers.get('CF-Connecting-IP')||''}),signal:AbortSignal.timeout(10000)}).then(r=>r.json());
    if(!challenge.success || challenge.hostname!==new URL(request.url).hostname || challenge.action!=='quote') return reply({ok:false,error:'Vui lòng xác minh chống spam rồi thử lại.'},400);
    const upstream=await fetch(env.CRM_INTAKE_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:env.CRM_INTAKE_SECRET,lead:{requestId:v.requestId,name,phone:'+'+country+digits,product:v.product,area:v.area,note:v.note||''}}),signal:AbortSignal.timeout(30000)});
    const result=await upstream.json();
    if(!upstream.ok || !result.ok) throw Error('upstream');
    return reply({ok:true});
  } catch { return reply({ok:false,error:'Chưa xác nhận được việc lưu thông tin. Anh chị có thể thử lại hoặc liên hệ Zalo 0938 380 148.'},502); }
}
export function onRequestGet() { return reply({ok:false},405); }
