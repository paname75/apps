const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {join}=require('node:path')

;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
 try{
  const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,locale:'fr-FR',timezoneId:'Europe/Paris'})
  const errors=[]
  page.setDefaultTimeout(4500)
  page.on('pageerror',error=>errors.push(error.message))
  page.on('dialog',dialog=>dialog.accept())
  await page.clock.setFixedTime(new Date('2026-03-28T12:00:00Z'))
  await page.route('**/*',route=>{
   const url=new URL(route.request().url()),path=url.pathname.slice(1)
   if(url.host!=='apps.test'||!['suivi-muscu/index.html','today/index.html','today/today.js'].includes(path))return route.abort()
   return route.fulfill({path:join(__dirname,'..',path)})
  })
  const click=(a,v)=>page.locator('[data-a="'+a+'"]'+(v?'[data-v="'+v+'"]':'')).first().click()
  const session=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('today.session.1')))
  await page.goto('https://apps.test/suivi-muscu/index.html')
  await click('swap','bike')
  assert.equal((await session()).bikeWeek,true)
  assert(await page.locator('[data-a="start"][data-v="bike"]').isVisible())
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await click('view','hist')
  const history={t:Date.parse('2026-03-28T10:00:00Z'),sid:'bike',week:1,dur:2700000,n:3,vol:0}
  const data={cycle:2,week:1,ropeWeek:true,bikeWeek:true,log:{},hist:[history]}
  await page.fill('#backup',JSON.stringify(data))
  await click('import')
  const copy=JSON.parse(await page.inputValue('#backup'))
  assert.deepEqual(copy.hist,[history])
  assert.equal(copy.bikeWeek,true)
  assert.equal(copy.ropeWeek,true)
  assert.match(await page.locator('body').innerText(),/Vélo d’intérieur/)
  const week=['upperA','lowerA','hyrox','upperB','lowerB','run','recover'].map(id=>({
   id,title:'Test',duration:'20 min',detail:'Test',meal:'Test',kcal:1800,protein:100,carbs:200,fat:60,steps:6000
  }))
  const plan={schema:'genome.today/1',goal:65,base:1800,maintenance:2000,week,source:'Test',end:'2026-05-01',
   coaching:'Test',nutrition:'Test',doses:[],warnings:[],nutrients:[],existing:[]}
  await page.evaluate(p=>localStorage.setItem('today.plan.1',JSON.stringify(p)),plan)
  await page.goto('https://apps.test/today/index.html')
  assert.match(await page.locator('#session').innerText(),/Vélo d’intérieur/)
  assert.match(await page.locator('#session').innerText(),/Enregistrée/)
  await page.goto('https://apps.test/suivi-muscu/index.html')
  await click('week','1')
  assert.equal((await session()).bikeWeek,false)
  assert.equal((await session()).ropeWeek,false)
  assert.deepEqual(errors,[])
  console.log('Vélo · import, export, affichage et alternance vérifiés à 375 px')
 } finally {await browser.close()}
})().catch(err=>{console.error(err); process.exitCode=1})
