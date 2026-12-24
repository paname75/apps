'use strict'
const $=id=>document.getElementById(id)
const today=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
const shift=(day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10)
const index=day=>(new Date(day).getUTCDay()+6)%7
const fmt=n=>n==null?'—':n.toLocaleString('fr-FR',{maximumFractionDigits:2})
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
const planKey='today.plan.1',journalKey='today.log.1'
let plan=read(planKey),journal=read(journalKey)||{},day=today(),clock=day
function save(k,v){
 try{localStorage.setItem(k,JSON.stringify(v));return true}
 catch{$('error').textContent='Stockage local indisponible. Exporte ton journal avant de quitter.';return false}
}
function valid(p){
 const text=s=>typeof s==='string'&&s.length<1500,number=n=>Number.isFinite(n)&&n>0
 if(p?.schema!=='genome.today/1'||!number(p.goal)||!number(p.maintenance)||!number(p.base)||!text(p.end)||!text(p.source)||!text(p.coaching)||!text(p.nutrition))return false
 const ids=['upperA','lowerA','hyrox','upperB','lowerB','run','recover']
 return Array.isArray(p.week)&&p.week.length===7&&p.week.every((s,i)=>s.id===ids[i]&&[s.title,s.duration,s.detail,s.meal].every(text)&&[s.kcal,s.protein,s.carbs,s.fat,s.steps].every(number))&&
 Array.isArray(p.doses)&&p.doses.length<=30&&new Set(p.doses.map(x=>x.id)).size===p.doses.length&&p.doses.every(x=>/^[a-z0-9-]+$/.test(x.id)&&!Object.hasOwn(Object.prototype,x.id)&&[x.name,x.unit,x.note,x.time].every(text)&&number(x.dose))&&
 Array.isArray(p.nutrients)&&p.nutrients.every(x=>[x.name,x.target,x.why].every(text))&&Array.isArray(p.warnings)&&p.warnings.every(text)&&Array.isArray(p.existing)&&p.existing.every(x=>text(x.name)&&number(x.dose)&&text(x.unit))
}
function el(p,tag,value='',cls=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=value;p.append(e);return e
}
function button(p,label,fn,cls=''){const b=el(p,'button',label,cls);b.onclick=fn;return b}
function row(p,a,b){const r=el(p,'div','','row');el(r,'b',a);el(r,'b',b);return r}
function details(p,title,text){const d=el(p,'details');el(d,'summary',title);el(d,'p',text);return d}
function reset(id){const p=$(id);p.replaceChildren();return p}
function log(){return journal[day]??={}}
function write(){return save(journalKey,journal)}
$('start').onclick=$('load').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{
  if(file.size>500000)throw Error()
  const data=JSON.parse(await file.text())
  if(!valid(data))throw Error()
  $('error').textContent=''
  plan=data;save(planKey,plan);day=today();draw()
 }catch{$('error').textContent='Fichier incompatible. Choisis le plan Today exporté par Genome Explorer.'}
 finally{e.target.value=''}
}
function go(d){day=d;draw()}
$('prev').onclick=()=>go(shift(day,-1));$('next').onclick=()=>go(shift(day,1));$('back').onclick=()=>go(today())
function workout(s){
 const state=read('today.session.1')
 const box=reset('session'),rope=s.id==='run'&&state?.ropeWeek
 const id=rope?'rope':s.id,done=state?.last?.[id]===day
 el(box,'small','SÉANCE  /  '+(rope?'36 min':s.duration)+'  ·  '+fmt(s.steps)+' pas','tag')
 el(box,'h2',rope?'Corde':s.title)
 el(box,'p',rope?'3 tours de 6 intervalles, 60 s de corde et 15 s de pause.':s.detail)
 const actions=el(box,'div','','actions')
 el(actions,'a','Suivi Muscu →','btn').href='../suivi-muscu/?session='+id
 const b=button(actions,done?'Enregistrée ✓':log().done?'Terminée ✓':'Marquer faite',()=>{log().done=!log().done;write();workout(s)},done||log().done?'done':'')
 b.disabled=done
 if(log().sleep!=null&&log().sleep<6)el(box,'p','Nuit courte. Si tu es somnolent, remplace l’intensité par une marche ou du repos.')
}
function supplements(){
 const p=reset('supp'),logs=log().doses??={}
 row(p,'Prises du jour',plan.doses.filter(x=>logs[x.id]?.taken).length+' prises')
 const quick=reset('quick')
 button(quick,plan.doses.map(x=>(logs[x.id]?.taken?'✓ ':logs[x.id]?'× ':'')+({creatine:'Créatine',d3:'D3',whey:'Whey'}[x.id]||x.name)+' '+fmt(logs[x.id]?.actual??x.dose)+' '+x.unit+(x.optional?'*':'')).join('  ·  '),()=>$('supp').scrollIntoView({behavior:'smooth'}))
 el(quick,'small','* Selon les apports · Toucher pour saisir les prises')
 if(plan.nutrients.length)button(quick,plan.nutrients.map(x=>x.name.split(' · ')[0]+' '+x.target).join('  ·  ')+' au total',()=>$('vit').scrollIntoView({behavior:'smooth'}))
 el(p,'small','Les options peuvent être sautées. Vérifie les doublons.')
 for(const x of plan.existing.filter(x=>day>=x.start&&(!x.end||day<=x.end)))el(p,'p','Déjà prévu dans Suivi Muscu · '+x.name+' '+fmt(x.dose)+' '+x.unit+' · '+x.time+' — ne pas cumuler.','warn')
 for(const x of plan.doses){
  const item=el(p,'div','','item'),event=logs[x.id]
  row(item,x.name,fmt(x.dose)+' '+x.unit)
  el(item,'small',x.time+(x.optional?' · si besoin':' · quotidien'))
  el(item,'p',x.note)
  const actions=el(item,'div','','actions')
  if(event){
   el(actions,'b',event.taken?'✓ '+fmt(event.actual)+' '+event.unit+' · '+event.time:'Sauté','muted')
   button(actions,'Modifier',()=>{delete logs[x.id];write();supplements()})
  }else{
   const input=el(actions,'input')
   Object.assign(input,{type:'number',step:'any',min:'0',value:x.dose,required:true})
   input.setAttribute('aria-label',x.name+' · dose réelle en '+x.unit)
   el(actions,'small',x.unit)
   function record(taken){
    if(taken&&!(input.valueAsNumber>0)){input.focus();return}
    logs[x.id]={taken,name:x.name,actual:taken?input.valueAsNumber:0,unit:x.unit,time:taken?new Date().toTimeString().slice(0,5):null}
    write();supplements()
   }
   button(actions,'Pris',()=>record(true),'primary');button(actions,'Sauter',()=>record(false))
  }
 }
}
function trend(){
 const p=reset('trend'),span=Array.from({length:14},(_,i)=>journal[shift(day,-i)]||{})
 const avg=xs=>{const a=xs.map(x=>x.kg).filter(Number.isFinite);return a.length>=4?a.reduce((a,b)=>a+b)/a.length:null}
 const a=avg(span.slice(7)),b=avg(span.slice(0,7))
 el(p,'p','Objectif '+fmt(plan.goal)+' kg · Moyenne 7 j '+fmt(b)+' kg')
 let advice='Pèse-toi au réveil. Deux semaines avec au moins 4 pesées chacune permettent de comparer les moyennes.'
 if(a&&b){
  const weak=span.slice(0,7).filter(x=>x.strength==='En baisse').length>=2
  advice='Écart sur 7 jours · '+fmt(b-a)+' kg. '+(b<=plan.goal?'Objectif atteint. Passe progressivement à la maintenance.':weak||a-b>.007*a?'Si confirmé hors variation d’eau, ajoute 100 à 150 kcal et allège les accessoires.':a-b<.002*a?'Si le tour de taille et le poids stagnent 3 semaines, vérifie le journal puis ajoute 1 000 pas par jour.':'Garde les mêmes cibles si ta force reste stable.')
 }
 el(p,'p',advice,'muted')
}
$('measures').onsubmit=e=>{
 e.preventDefault()
 for(const f of e.target.elements)if(f.name){
  if(f.value==='')delete log()[f.name]
  else log()[f.name]=f.type==='number'?f.valueAsNumber:f.value
 }
 $('saved').textContent=write()?'Enregistré ✓':''
 trend();workout(plan.week[index(day)])
}
function draw(){
 if(!plan)return
 $('app').hidden=false;$('intro').hidden=true
 $('date').textContent=new Date(day+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})
 $('back').hidden=day===today()
 const nav=reset('week'),i=index(day),s=plan.week[i]
 plan.week.forEach((v,j)=>{
  const d=shift(day,j-i),b=button(nav,['L','M','M','J','V','S','D'][j],()=>go(d),d===today()?'now':'')
  el(b,'b',d.slice(-2));b.setAttribute('aria-pressed',String(day===d));b.title=v.title
 })
 workout(s);supplements()
 const fuel=reset('fuel')
 row(fuel,'Nutrition',fmt(s.kcal)+' kcal')
 const macro=el(fuel,'div','','macro'),bar=el(fuel,'div','','bar')
 for(const [label,n,k] of [['Protéines',s.protein,4],['Glucides',s.carbs,4],['Lipides',s.fat,9]]){
  const col=el(macro,'div');el(col,'small',label);el(col,'b',fmt(n)+' g');el(bar,'span').style.flex=String(n*k)
 }
 el(fuel,'p',s.meal,'muted')
 details(fuel,'Répartition et récupération',plan.nutrition+' '+plan.coaching)
 const vit=reset('vit')
 el(vit,'h2','Vitamines · total quotidien')
 el(vit,'small','Alimentation et compléments réunis. Un variant seul ne confirme aucune carence.')
 if(!plan.nutrients.length)el(vit,'p','Aucune cible génétique dans ce plan.')
 for(const x of plan.nutrients)details(vit,x.name+' · '+x.target,x.why)
 const caution=reset('caution');caution.hidden=!plan.warnings.length
 for(const x of plan.warnings)el(caution,'p',x,'warn')
 const info=reset('source')
 el(info,'p',plan.source+' · '+plan.asOf+' · '+fmt(plan.maintenance)+' kcal/j · '+plan.logged+'/28 jours alimentaires.')
 el(info,'p','Poids moyen importé '+fmt(plan.weight)+' kg · Cible moyenne '+fmt(plan.base)+' kcal/j. Réexporte le plan après une évolution durable de ton poids ou de ton activité.')
 for(const x of plan.week)el(info,'p',x.title+' · '+x.duration+' · '+fmt(x.kcal)+' kcal')
 $('saved').textContent=''
 for(const f of $('measures').elements)if(f.name)f.value=log()[f.name]??''
 trend()
}
$('export').onclick=()=>{
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify({schema:'today.log/1',journal},null,2)],{type:'application/json'}))
 link.download='journal-today-'+today()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function refresh(){
 const date=today()
 if(date!==clock){if(day===clock)go(date);clock=date}
 if(plan)workout(plan.week[index(day)])
}
window.addEventListener('pageshow',refresh)
window.addEventListener('storage',e=>{if(e.key==='today.session.1')refresh()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
setInterval(()=>{if(clock!==today())refresh()},60000)
draw()
