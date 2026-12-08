// Phase 10: /intent active-project hint (edit-vs-new only).
import worker from "../gateway/gateway-phase10-candidate.js";
import { randomBytes } from "node:crypto";
function makeDb(){const sessions=new Map();return{prepare(sql){let args=[];const stmt={bind(...a){args=a;return stmt;},async run(){if(/INSERT INTO beyondx_sessions/i.test(sql))sessions.set(args[0],{session_id:args[0],revoked:0,product:args[3]});return{success:true,meta:{changes:1}};},async first(){if(/FROM beyondx_sessions/i.test(sql))return sessions.get(args[0])||null;return null;},async all(){return{results:[]};}};return stmt;}};}
const env={DB:makeDb(),SESSION_SIGNING_KEY:randomBytes(32).toString("hex")};
let failures=0;const check=(n,c,d)=>{console.log((c?"PASS":"FAIL")+" "+n+(d?" — "+d:""));if(!c)failures++;};
async function call(body,token){const headers={"Content-Type":"application/json"};if(token)headers.Authorization="Bearer "+token;const res=await worker.fetch(new Request("http://localhost/api/v1/x/intent",{method:"POST",headers,body:JSON.stringify(body)}),env);let json=null;try{json=await res.json();}catch{}return{status:res.status,json};}
const guestRes=await worker.fetch(new Request("http://localhost/api/v1/x/session/guest",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}),env);
const token=(await guestRes.json()).access_token;
check("guest minted",typeof token==="string");
const hint={exists:true,title:"زما اپ",type:"app"};
let r=await call({message:{text:"رنګ یې بدل کړه"},active_project:hint},token);
check("edit existing -> appbuilder edit_existing",r.status===200&&r.json.route.doing==="appbuilder"&&r.json.route.spec.edit_existing===true,JSON.stringify(r.json.route));
check("hint echoed bounded only",JSON.stringify(r.json.route.spec.active_project)===JSON.stringify(hint));
r=await call({message:{text:"نوی اپ جوړ کړه"},active_project:hint},token);
check("explicit new stays creation, no edit flag",r.json.route.doing==="appbuilder"&&!r.json.route.spec.edit_existing,JSON.stringify(r.json.route));
r=await call({message:{text:"رنګ یې بدل کړه"},active_project:{exists:false}},token);
check("no project: edit phrase not routed to project",r.json.route.doing===null,JSON.stringify(r.json.route));
r=await call({message:{text:"رنګ یې بدل کړه"}},token);
check("no hint: unchanged",r.json.route.doing===null);
for(const [name,bad] of [["string","yes"],["exists non-bool",{exists:"yes",title:"x",type:"app"}],["bad type",{exists:true,title:"x",type:"game"}],["empty title",{exists:true,title:"  ",type:"app"}],["oversized title",{exists:true,title:"x".repeat(81),type:"app"}],["array",[]]]){
  r=await call({message:{text:"رنګ یې بدل کړه"},active_project:bad},token);
  check("malformed hint ignored: "+name,r.status===200&&r.json.route.doing===null,JSON.stringify(r.json.route));
}
r=await call({message:{text:"دا بدل کړه"},active_project:{exists:true,title:"سایټ",type:"website",projectId:"SECRETID",files:[{content:"SECRETFILE"}]}},token);
check("website edit routes website",r.json.route.doing==="website"&&r.json.route.spec.edit_existing===true);
check("privacy: extra fields never echoed",!JSON.stringify(r.json).includes("SECRETID")&&!JSON.stringify(r.json).includes("SECRETFILE"));
r=await call({message:{text:"دا جمله سم کړه"},active_project:hint},token);
check("text-edit ask is not project edit",!r.json.route.spec?.edit_existing,JSON.stringify(r.json.route));
r=await call({message:{text:"یو پروږرام جوړ کړه"},active_project:hint},token);
check("plain build unchanged with hint",r.json.route.doing==="code"&&!r.json.route.spec.edit_existing);
console.log(failures===0?"ALL PASS":"FAILURES "+failures);process.exit(failures?1:0);
