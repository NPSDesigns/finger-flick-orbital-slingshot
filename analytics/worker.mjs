const SITE='https://npsdesigns.github.io';
const DASH='https://orbital-slingshot-developer.prosperousgeranium5.chatgpt.site';
const origins=new Set([SITE,DASH]);
const events=new Set(['play_visit','run_start','level_start','shot','miss','level_exit','level_win','stars','score','play_seconds','gameover','campaign_complete']);
const modes=new Set(['all','campaign','practice','daily','endless']);
const reasons=new Set(['','planet','blackhole','asteroid','offscreen','abort','switch','restart','title','gameover','skip','page_exit']);
const devices=new Set(['touch','non-touch']);
function headers(req) {
  return {'Access-Control-Allow-Origin':origins.has(req.headers.get('Origin'))?req.headers.get('Origin'):SITE,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'};
}
function response(req,body,status=200){return new Response(JSON.stringify(body),{status,headers:{...headers(req),'Content-Type':'application/json'}});}
async function authorized(req,env){
  const key=env.DASHBOARD_TOKEN;
  const header=req.headers.get('Authorization')||'';
  if(typeof key!=='string'||key.length<32||!header.startsWith('Bearer '))return false;
  const hash=async v=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
  const a=await hash(header.slice(7)),b=await hash(key);let diff=0;
  for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
function valid(r){
 if(!r||!events.has(r.event)||!modes.has(r.mode)||!reasons.has(r.reason)||!devices.has(r.device)||!Number.isInteger(r.level)||r.level<0||r.level>100||!Number.isInteger(r.count)||r.count<1||r.count>1000||!Number.isInteger(r.value)||r.value<0||r.value>1000000)return false;
 if(r.event==='level_win'&&r.value<r.count)return false;
 if(r.event==='stars'&&(r.value<r.count||r.value>3*r.count))return false;
 if(!['level_win','stars','score','play_seconds'].includes(r.event)&&r.value!==0)return false;
 return true;
}
export default {async fetch(req,env){
  const url=new URL(req.url),origin=req.headers.get('Origin');
  if(origin&&!origins.has(origin))return response(req,{error:'Origin rejected'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:headers(req)});
  if(url.pathname==='/health'&&req.method==='GET'){try{await env.DB.prepare('SELECT 1 FROM gameplay LIMIT 1').all();return response(req,{ok:true,database:true,dashboardConfigured:typeof env.DASHBOARD_TOKEN==='string'&&env.DASHBOARD_TOKEN.length>=32});}catch{return response(req,{error:'Storage unavailable'},503);}}
  if(url.pathname==='/collect'&&req.method==='POST'){
    if(origin!==SITE)return response(req,{error:'Origin required'},403);
    const length=Number(req.headers.get('Content-Length')||'0');
    if(length>16000)return response(req,{error:'Too large'},413);
    let rows;try{const reader=req.body.getReader();let bytes=0;const decoder=new TextDecoder();let body='';while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>16000){await reader.cancel();return response(req,{error:'Too large'},413);}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();rows=JSON.parse(body).rows;}catch{return response(req,{error:'Invalid JSON'},400);}
    if(!Array.isArray(rows)||rows.length<1||rows.length>40||!rows.every(valid))return response(req,{error:'Invalid metrics'},400);
    const day=new Date().toISOString().slice(0,10);
    const query='INSERT INTO gameplay(day,event,mode,level,reason,device,count,value) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(day,event,mode,level,reason,device) DO UPDATE SET count=count+excluded.count,value=value+excluded.value';
    try{await env.DB.batch(rows.map(r=>env.DB.prepare(query).bind(day,r.event,r.mode,r.level,r.reason,r.device,r.count,r.value)));}catch{return response(req,{error:'Storage unavailable'},503);}
    return response(req,{ok:true});
  }
  if(url.pathname==='/stats'&&req.method==='GET'){
    if(!await authorized(req,env))return response(req,{error:'Unauthorized'},401);
    const days=Number(url.searchParams.get('days')||30);
    if(![7,30,90,365].includes(days))return response(req,{error:'Invalid period'},400);
    const start=new Date(Date.now()-(days-1)*86400000).toISOString().slice(0,10);
    try{const {results}=await env.DB.prepare('SELECT day,event,mode,level,reason,device,count,value FROM gameplay WHERE day>=? ORDER BY day').bind(start).all();return response(req,{rows:results,start,days});}catch{return response(req,{error:'Storage unavailable'},503);}
  }
  return response(req,{error:'Not found'},404);
}};
