const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require('/tmp/parlor-tour-validation/node_modules/playwright-core')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{for(const width of [390,720,1120]){
 const p=await browser.newPage({viewport:{width,height:1600}})
 await p.route('**/*',r=>{
  const url=r.request().url()
  if(url.includes('leaflet@1.9.4/dist/leaflet.')){const css=url.endsWith('.css');return r.fulfill({contentType:css?'text/css':'text/javascript',body:fs.readFileSync('/tmp/parlor-tour-validation/node_modules/leaflet/dist/leaflet.'+(css?'css':'js'))})}
  if(url.endsWith('/host'))return r.fulfill({contentType:'text/html',body:'<body></body>'})
  if(url.includes('/map.html'))return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../public/embeds/cumberland-satellite-map.html'),'utf8')})
  return r.abort()
 })
 await p.goto('https://map.fixture/host')
 await p.setContent('<iframe src="https://child.fixture/map.html?embed=1" style="width:100%;height:500px;border:0"></iframe>',{waitUntil:'load'})
 await p.evaluate(()=>{window.reportedHeight=0;addEventListener('message',e=>{if(e.source===document.querySelector('iframe').contentWindow&&e.data?.type==='embed-height')window.reportedHeight=e.data.height});document.querySelector('iframe').contentWindow.postMessage({type:'parlor-request-height'},'*')})
 await p.waitForFunction(()=>window.reportedHeight>500)
 await p.goto('https://map.fixture/map.html?embed=1')
 const buttons=p.locator('nav button'),boxes=[]
 for(let i=0;i<5;i++)boxes.push(await buttons.nth(i).boundingBox())
 assert.equal(boxes[0].y,boxes[1].y);assert.equal(boxes[1].y,boxes[2].y)
 assert.equal(boxes[3].y,boxes[4].y);assert.ok(boxes[3].y>boxes[0].y)
 assert.ok(Math.abs((boxes[0].x+boxes[2].x+boxes[2].width)/2-width/2)<2)
 assert.ok(Math.abs((boxes[3].x+boxes[4].x+boxes[4].width)/2-width/2)<2)
 for(const selected of [1,2,3,4]){
 await buttons.nth(selected).click()
 await p.waitForTimeout(500)
 await p.locator('.leaflet-tooltip').waitFor({state:'visible'})
 const label=await p.locator('.leaflet-tooltip').boundingBox(),map=await p.locator('#map').boundingBox(),marker=await p.locator('.pin-icon').nth(selected-1).boundingBox()
 assert.ok(label.x>=map.x&&label.x+label.width<=map.x+map.width,JSON.stringify({width,label,map}))
 assert.ok(label.y>=map.y,JSON.stringify({width,selected,label,map}))
 assert.ok(label.y+label.height<marker.y+marker.height/2)
 assert.ok(Math.abs(label.x+label.width/2-marker.x-marker.width/2)<3)
 if(selected===2){
  const arrow=p.locator('.flow-arrow')
  const box=await arrow.boundingBox();assert.ok(box.width>=44&&box.height>=44)
  assert.equal(await arrow.locator('svg').evaluate(el=>el.style.transform),'rotate(0deg)')
  await p.locator('[data-flow="release"]').click()
  assert.equal(await p.locator('.flow-arrow svg').evaluate(el=>el.style.transform),'rotate(180deg)')
  await p.locator('[data-flow="store"]').click()
 }
 const wrapper=await p.locator('.map-wrap').boundingBox()
 assert.ok(Math.abs(map.height-wrapper.height)<2,JSON.stringify({width,selected,map,wrapper}))
 }
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.close();console.log(`PASS centered 3+2 buttons and unclipped label above marker at ${width}px`)
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
