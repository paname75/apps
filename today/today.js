'use strict'
const $=id=>document.getElementById(id)
$('version').textContent=new URL(document.currentScript.src).searchParams.get('v')||'locale'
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
 const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&shift(d,0)===d
 const ids=['upperA','lowerA','hyrox','upperB','lowerB','run','recover']
 const dose=x=>text(x?.id)&&/^[a-z0-9-]+$/.test(x.id)&&!Object.hasOwn(Object.prototype,x.id)&&
  (x.optional===undefined||typeof x.optional==='boolean')&&[x.name,x.unit,x.note,x.time].every(text)&&number(x.dose)
 const schedule=x=>text(x?.name)&&number(x.dose)&&text(x.unit)&&text(x.time)&&date(x.start)&&
  (x.end==null||date(x.end)&&x.end>=x.start)
 return Array.isArray(p.week)&&p.week.length===7&&p.week.every((s,i)=>s?.id===ids[i]&&
  [s.title,s.duration,s.detail,s.meal].every(text)&&[s.kcal,s.protein,s.carbs,s.fat,s.steps].every(number))&&
  Array.isArray(p.doses)&&p.doses.length<=30&&p.doses.every(dose)&&new Set(p.doses.map(x=>x.id)).size===p.doses.length&&
  Array.isArray(p.nutrients)&&p.nutrients.every(x=>x&&[x.name,x.target,x.why].every(text))&&
  Array.isArray(p.warnings)&&p.warnings.every(text)&&Array.isArray(p.existing)&&p.existing.every(schedule)
}
function el(p,tag,value='',cls=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=value;p.append(e);return e
}
function button(p,label,fn,cls=''){const b=el(p,'button',label,cls);b.onclick=fn;return b}
function row(p,a,b){const r=el(p,'div','','row');el(r,'b',a);el(r,'b',b);return r}
function details(p,title,text){const d=el(p,'details');el(d,'summary',title);el(d,'p',text);return d}
function reset(id){const p=$(id);p.replaceChildren();return p}
function log(){return journal[day]??{}}
function editLog(){return journal[day]??={}}
function write(){return save(journalKey,journal)}
const maxPlanBytes=500000
const amount=(n,unit)=>n.toLocaleString('fr-FR',{maximumSignificantDigits:17})+' '+unit
const scheduleKey=x=>JSON.stringify([x.name,x.dose,x.unit,x.time,x.start,x.end??null])
const doseKey=x=>JSON.stringify([x.id,x.name,x.dose,x.unit,x.time,!!x.optional,x.note])
function routineKey(p){
 return JSON.stringify([p.doses.map(doseKey).sort(),p.existing.map(scheduleKey).sort()])
}
function keepRoutine(current,incoming){
 const schedules=[...current.existing,...incoming.existing]
 return {...incoming,doses:current.doses,
  existing:[...new Map(schedules.map(x=>[scheduleKey(x),x])).values()],
  warnings:[...new Set([...current.warnings,...incoming.warnings])]}
}
function describeRoutine(title,p,other,missing){
 const card=el($('routines'),'article')
 el(card,'small',title,'tag')
 if(!p.doses.length)el(card,'p','Aucune prise')
 for(const x of p.doses){
  const item=el(card,'div','','item')
  const match=other.doses.find(d=>d.id===x.id)
  if(!match)el(item,'small',missing,'change')
  else if(doseKey(x)!==doseKey(match))el(item,'small','Modifié','change')
  el(item,'b',x.name)
  el(item,'div',amount(x.dose,x.unit))
  el(item,'small',x.time+(x.optional?' · si besoin':' · quotidien'))
  if(x.note)details(item,match&&x.note!==match.note?'Consigne modifiée':'Consigne',x.note)
 }
 const slots=new Set(other.existing.map(scheduleKey))
 if(p.existing.length)el(card,'b','Suivi Muscu')
 for(const x of p.existing){
  if(!slots.has(scheduleKey(x)))el(card,'small',missing,'change')
  el(card,'p',x.name+' · '+amount(x.dose,x.unit)+' · '+x.time)
  el(card,'small','Du '+x.start+(x.end?' au '+x.end:' · sans fin'))
 }
 for(const warning of p.warnings)el(card,'p',warning,'warn')
}
function loggedLabel(event){
 return event.name+' · '+(event.taken?amount(event.actual,event.unit)+' à '+event.time:'sauté')
}
function applyPlan(data){
 $('compare').close()
 if(new Blob([JSON.stringify(data)]).size>maxPlanBytes){
  $('error').textContent='Plan trop volumineux après fusion. Ton plan actuel est conservé.'
  return
 }
 if(!save(planKey,data)){
  $('error').textContent='Stockage local indisponible. Le plan n’a pas été modifié.'
  return
 }
 plan=data;day=today();draw()
}
function reviewPlan(data){
 if(!plan||(routineKey(plan)===routineKey(data)&&plan.warnings.every(w=>data.warnings.includes(w)))){applyPlan(data);return}
 const prior=reset('prior')
 const taken=Object.values(journal[today()]?.doses||{}).filter(x=>x.taken)
 if(taken.length)el(prior,'p','Déjà pris aujourd’hui · '+taken.map(loggedLabel).join(' · ')+'. Évite les doubles prises.','warn')
 reset('routines')
 describeRoutine('Actuelle',plan,data,'Retiré')
 describeRoutine('Importée',data,plan,'Ajouté')
 $('keep').onclick=()=>applyPlan(keepRoutine(plan,data))
 $('replace').onclick=()=>applyPlan(data)
 $('compare').showModal()
 $('compare').scrollTop=0
}
$('cancel').onclick=()=>$('compare').close()
$('start').onclick=$('load').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{
  if(file.size>maxPlanBytes)throw Error()
  const data=JSON.parse(await file.text())
  if(!valid(data))throw Error()
  $('error').textContent=''
  reviewPlan(data)
 }catch{$('error').textContent='Fichier incompatible. Choisis le plan Today exporté par Genome Explorer.'}
 finally{e.target.value=''}
}
function go(d){day=d;draw()}
$('prev').onclick=()=>go(shift(day,-1));$('next').onclick=()=>go(shift(day,1));$('back').onclick=()=>go(today())
// Sur iOS, un lien hors de Today ouvre Safari avec un historique distinct.
const separateApps=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true||
 /iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
function workout(s){
 const state=read('today.session.1')
 const box=reset('session'),bike=s.id==='run'&&state?.bikeWeek===true,rope=s.id==='run'&&state?.ropeWeek
 const id=bike?'bike':rope?'rope':s.id,done=state?.last?.[id]===day
 el(box,'small','SÉANCE  /  '+(bike?'45 min':rope?'36 min':s.duration)+'  ·  '+fmt(s.steps)+' pas','tag')
 el(box,'h2',bike?'Vélo d’intérieur':rope?'Corde':s.title)
 el(box,'p',bike?'5 min d’échauffement, 35 min de pédalage, 5 min de retour au calme.':
  rope?'3 tours de 6 intervalles, 60 s de corde et 15 s de pause.':s.detail)
 if(separateApps){
  el(box,'p','Pour retrouver ton historique, ouvre Suivi Muscu depuis son icône sur l’écran d’accueil.')
 }
 const actions=el(box,'div','','actions')
 if(!separateApps){
  el(actions,'a','Suivi Muscu →','btn').href='../suivi-muscu/?session='+id
 }
 const b=button(actions,done?'Enregistrée ✓':log().done?'Terminée ✓':'Marquer faite',()=>{editLog().done=!log().done;write();workout(s)},done||log().done?'done':'')
 b.disabled=done
 if(log().sleep!=null&&log().sleep<6)el(box,'p','Nuit courte. Si tu es somnolent, remplace l’intensité par une marche ou du repos.')
}
function supplements(){
 const p=reset('supp'),logs=log().doses??{}
 const events=Object.values(logs),taken=events.filter(e=>e.taken).length
 row(p,'Prises du jour','Pris · '+taken+'  /  Sauté · '+(events.length-taken))
 const quick=reset('quick')
 const summary=plan.doses.map(x=>{
  const event=logs[x.id]
  if(event)return (event.taken?'✓ ':'× ')+loggedLabel(event)
  return x.name+' '+amount(x.dose,x.unit)+(x.optional?'*':'')
 })
 const previous=Object.entries(logs).filter(([id,event])=>{
  const x=plan.doses.find(d=>d.id===id)
  return !x||event.name!==x.name||event.unit!==x.unit||(event.taken&&event.actual!==x.dose)
 })
 if(previous.length){
  const message='Journal du jour · '+previous.map(([,event])=>loggedLabel(event)).join(' · ')+
   (previous.some(([,event])=>event.taken)?'. La routine diffère. Ne reprends pas une dose déjà prise.':'. La routine a changé.')
  el(quick,'p',message,'warn')
  el(p,'p',message,'warn')
 }
 if(summary.length){
  button(quick,summary.join('  ·  '),()=>$('supp').scrollIntoView({behavior:'smooth'}))
  el(quick,'small','* Selon les apports · Toucher pour saisir les prises')
 }else el(quick,'small','Aucune prise prévue dans Today.')
 if(plan.nutrients.length)button(quick,plan.nutrients.map(x=>x.name.split(' · ')[0]+' '+x.target).join('  ·  ')+' au total',()=>$('vit').scrollIntoView({behavior:'smooth'}))
 el(p,'small','Les options peuvent être sautées. Vérifie les doublons.')
 for(const x of plan.existing.filter(x=>day>=x.start&&(!x.end||day<=x.end)))el(p,'p','Déjà prévu dans Suivi Muscu · '+x.name+' '+amount(x.dose,x.unit)+' · '+x.time+' — ne pas cumuler.','warn')
 for(const x of plan.doses){
  const item=el(p,'div','','item'),event=logs[x.id]
  row(item,x.name,amount(x.dose,x.unit))
  el(item,'small',x.time+(x.optional?' · si besoin':' · quotidien'))
  el(item,'p',x.note)
  const actions=el(item,'div','','actions')
  if(event){
   el(actions,'b',(event.taken?'✓ ':'× ')+loggedLabel(event),'muted')
   button(actions,'Modifier',()=>{
    if((event.name!==x.name||event.unit!==x.unit)&&!confirm('Effacer cette saisie du journal ? '+loggedLabel(event)))return
    delete logs[x.id];write();supplements()
   })
  }else{
   const input=el(actions,'input')
   Object.assign(input,{type:'number',step:'any',min:'0',value:x.dose,required:true})
   input.setAttribute('aria-label',x.name+' · dose réelle en '+x.unit)
   el(actions,'small',x.unit)
   function record(taken){
    if(taken&&!(input.valueAsNumber>0)){input.focus();return}
    editLog().doses=logs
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
  if(f.value==='')delete editLog()[f.name]
  else editLog()[f.name]=f.type==='number'?f.valueAsNumber:f.value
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
function download(name,data){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
 link.download=name+'-today-'+today()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
$('exportPlan').onclick=$('backup').onclick=()=>download('plan',plan)
$('export').onclick=()=>download('journal',{schema:'today.log/1',journal})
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
