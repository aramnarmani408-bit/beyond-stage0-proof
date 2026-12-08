// Phase 10: active-project hint carries existence/title/type only.
import { activeProjectHint } from '../src/lib/intent'
import { createRecord, setActiveProjectId } from '../src/lib/project-record'
let passed=0,failed=0
const check=(n:string,c:boolean,d='')=>{c?passed++:failed++;console.log(`${c?'PASS':'FAIL'} — ${n}${d?' — '+d:''}`)}
check('no active project', JSON.stringify(activeProjectHint())==='{"exists":false}')
const rec=createRecord('زما اپ','app','SECRET PROMPT')
setActiveProjectId(rec.manifest.projectId)
const h=activeProjectHint()
check('hint exists/title/type',h.exists&&h.title==='زما اپ'&&h.type==='app',JSON.stringify(h))
check('hint keys only',Object.keys(h).sort().join(',')==='exists,title,type')
check('no id/prompt/files in hint',!JSON.stringify(h).includes(rec.manifest.projectId)&&!JSON.stringify(h).includes('SECRET'))
console.log(`phase10 hint: ${passed} passed, ${failed} failed`)
if(failed)process.exit(1)
