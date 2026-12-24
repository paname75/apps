// Exécuter avec Node 20+, playwright-core et Chromium. Voir README.md.
const assert=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const {chromium}=require('playwright-core')

const week=['upperA','lowerA','hyrox','upperB','lowerB','run','recover'].map(id=>({
 id,title:'Séance A',detail:'Test',duration:'20 min',meal:'Repas',kcal:1800,protein:100,carbs:200,fat:60,steps:6000
}))
const dose={id:'a',name:'Produit A',dose:2,unit:'ml',time:'Matin',note:'Consigne A'}
const slot={name:'Produit X',dose:4,unit:'g',start:'2001-01-01',end:null,time:'09:00'}
const first={
 schema:'genome.today/1',goal:65,weight:null,base:1800,maintenance:2000,end:'2020-01-01',asOf:'2020-01-01',
 source:'Test',logged:0,coaching:'Test',nutrition:'Test',week,nutrients:[],warnings:['Alerte A'],
 existing:[slot,{...slot,time:'13:00'}],
 doses:[dose,{...dose,id:'b',name:'Produit B'},{...dose,id:'c',name:'Produit C',optional:true}]
}
const second={
 ...first,base:1900,week:week.map(x=>({...x,title:'Séance B',kcal:1900})),
 doses:[{...dose,dose:1,unit:'gélule'},first.doses[2]],existing:[slot,{...slot,time:'11:00'}],
 warnings:['Alerte B'],nutrients:[{name:'Cible B',target:'Test',why:'Test'}]
}

;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'fr-FR'})
  await page.addInitScript(()=>{
   const device=JSON.parse(sessionStorage.getItem('browserTest'))||{standalone:true}
   for(const [key,value] of Object.entries(device))Object.defineProperty(navigator,key,{value})
  })
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.setDefaultTimeout(4000)
  await page.route('**/*',route=>{
   const file=new URL(route.request().url()).pathname.slice(1)
   if(!['index.html','today.js','icon.svg','manifest.webmanifest'].includes(file))return route.abort()
   return route.fulfill({path:join(__dirname,'../today',file)})
  })
  const click=selector=>page.locator(selector).click()
  const text=selector=>page.locator(selector).innerText()
  const stored=key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const plan=()=>stored('today.plan.1'), journal=()=>stored('today.log.1')
  async function load(data){
   const buffer=Buffer.from(typeof data==='string'?data:JSON.stringify(data))
   await page.setInputFiles('#file',{name:'test.json',mimeType:'application/json',buffer})
   await page.waitForFunction(()=>!document.querySelector('#file').value)
  }
  async function download(selector){
   const [file]=await Promise.all([page.waitForEvent('download'),click(selector)])
   return JSON.parse(await readFile(await file.path(),'utf8'))
  }
  async function fits(){
   assert.equal(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],#grid,#quick,#supp')]
    .every(x=>x.scrollWidth<=x.clientWidth)),true)
  }
  await page.goto('https://today.test/index.html')
  const script=await readFile(join(__dirname,'../today/today.js'))
  const revision=createHash('sha256').update(script).digest('hex').slice(0,12)
  assert.equal(await page.locator('script[src]').getAttribute('src'),'today.js?v='+revision)
  assert(await page.isVisible('#intro'))
  assert.equal(await text('footer'),'Today · Version '+revision)
  await load('{')
  assert.match(await text('#error'),/incompatible/)
  assert.equal(await plan(),null)
  await load(first)
  const links='a[href*="suivi-muscu"]'
  assert.equal(await page.locator(links).count(),0)
  assert.match(await text('#session'),/Suivi Muscu depuis son icône/)
  await click('#session button')
  assert.match(await text('#session'),/Terminée/)
  await fits()
  const items=page.locator('#supp .item')
  await items.nth(0).locator('input').fill('1.25')
  await items.nth(0).getByText('Pris',{exact:true}).click()
  await items.nth(1).getByText('Pris',{exact:true}).click()
  await items.nth(2).getByText('Sauter',{exact:true}).click()
  const before=await journal()
  const [day]=Object.keys(before)
  assert.equal(before[day].doses.a.actual,1.25)
  assert.equal(before[day].doses.c.taken,false)
  await load({...second,doses:[dose,dose]})
  assert.match(await text('#error'),/incompatible/)
  await load(second)
  await fits()
  assert.match(await text('#prior'),/Produit B/)
  assert.match(await text('#routines'),/gélule/)
  assert.deepEqual(await download('#backup'),first)
  await click('#cancel')
  assert.deepEqual(await plan(),first)
  assert.deepEqual(await journal(),before)
  await load(second)
  await click('#keep')
  const merged=await plan()
  assert.deepEqual(merged.doses,first.doses)
  assert.deepEqual(merged.week,second.week)
  assert.deepEqual(merged.nutrients,second.nutrients)
  assert.deepEqual(merged.warnings,['Alerte A','Alerte B'])
  assert.deepEqual(merged.existing,[...first.existing,second.existing[1]])
  assert.match(await text('#session'),/Séance B/)
  assert.equal(await page.locator('#supp p.warn').filter({hasText:'Suivi Muscu'}).count(),3)
  await load(second)
  await click('#replace')
  await page.reload()
  await fits()
  assert.equal(await page.locator(links).count(),0)
  assert.deepEqual(await plan(),second)
  assert.deepEqual(await journal(),before)
  for(const selector of ['#quick','#supp']){
   const content=await text(selector)
   assert.match(content,/1,25 ml/)
   assert.doesNotMatch(content,/1,25 gélule/)
   assert.match(content,/Produit B/)
   assert.match(content,/sauté/)
  }
  await click('#next')
  assert.doesNotMatch(await text('#quick'),/Produit B/)
  await click('#back')
  await click('#info summary')
  assert.deepEqual(await download('#export'),{schema:'today.log/1',journal:before})
  const backup=await download('#exportPlan')
  assert.deepEqual(backup,second)
  await load(first)
  await click('#replace')
  await load(backup)
  await click('#replace')
  assert.deepEqual(await plan(),second)
  await load({...second,doses:[...second.doses].reverse(),base:2000})
  assert.equal(await plan().then(p=>p.base),2000)
  assert.deepEqual(await journal(),before)
  await load({...second,doses:[{...second.doses[0],note:'Autre consigne'},second.doses[1]]})
  assert.match(await text('#routines'),/Consigne modifiée/)
  await page.keyboard.press('Escape')
  await load({...second,existing:[slot]})
  assert.match(await text('#routines'),/Retiré/)
  await click('#cancel')
  await load({...second,warnings:[]})
  await click('#keep')
  assert.deepEqual((await plan()).warnings,second.warnings)
  const beforeFailure=await plan()
  await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('test')}})
  await load(first)
  await click('#replace')
  assert.match(await text('#error'),/Stockage/)
  assert.match(await text('#session'),/Séance B/)
  assert.deepEqual(await plan(),beforeFailure)
  await page.reload()
  await load({...second,doses:[],existing:[]})
  await click('#replace')
  assert.match(await text('#quick'),/Aucune prise prévue/)
  assert.match(await text('#supp'),/Produit B/)
  await fits()
  // Safari sur iPhone, iPad en mode bureau, puis navigateur classique.
  for(const [agent,platform,touch,expected] of [
   ['iPhone','iPhone',5,0],['Macintosh','MacIntel',5,0],['Macintosh','MacIntel',0,1]
  ]){
   await page.evaluate(device=>sessionStorage.setItem('browserTest',JSON.stringify(device)),
    {userAgent:agent,platform,maxTouchPoints:touch})
   await page.reload()
   assert.equal(await page.locator(links).count(),expected)
   assert.equal(await text('footer'),'Today · Version '+revision)
  }
  assert.deepEqual(errors,[])
  console.log('Today · tests réussis à 390 px')
 }finally{await browser.close()}
})()
