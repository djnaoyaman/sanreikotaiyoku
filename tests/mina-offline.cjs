'use strict';
// This context only serves local bytes. Google requests are counted and discarded.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const site='sanreikotaiyoku', prefix='/'+site+'/', origin='https://djnaoyaman.github.io';
const base=origin+prefix,root=path.resolve(__dirname,'..'),key='mina:consent:'+site+':v1';
const pages=[...fs.readFileSync(path.join(root,'sitemap.xml'),'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1].replace(/\/index\.html$/,'/'));
const cards=site==='ppp'?[]:Array.from({length:10},(_,i)=>base+'quiz-results/'+String(i+1).padStart(2,'0')+'.html');
pages.push(...cards);
const excluded=['404.html'];
const script=fs.readFileSync(path.join(root,'mina.js'),'utf8');
const registry=JSON.parse(script.match(/const routes=Object.freeze\((\{[\s\S]*?\})\);/)[1]);
assert.equal(pages.length,site==='ppp'?46:14);
assert.deepEqual(Object.keys(registry).map(x=>origin+x).sort(),pages.slice().sort());
for(const url of cards)assert.equal(registry[new URL(url).pathname],'card');
assert.equal(new Set(Object.values(registry)).size,site==='ppp'?46:5);
for(const url of [...pages,...excluded.map(f=>base+f)]) {
  const file=url.slice(base.length)||'index.html';
  const html=fs.readFileSync(path.join(root,file),'utf8');
  assert.doesNotMatch(html,/visitorbadge\.io|googletagmanager\.com|google-analytics\.com|\bgtag\s*\(|G-(?:W4CTGEX355|NX6NQN9RZ1)/i,file);
  for(const item of ['data-mina-settings',prefix+'mina.js',prefix+'mina.css'])
    assert.equal(html.split(item).length-1,pages.includes(url)?1:0,file+' '+item);
}
const engine=process.env.BROWSER==='webkit'?webkit:chromium;
(async()=>{
 const browser=await engine.launch({headless:true});
 try {
  const ctx=await browser.newContext({viewport:{width:375,height:812},serviceWorkers:'block',reducedMotion:'reduce'});
  let requests=[];
  await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.hostname==='www.googletagmanager.com'){
     requests.push({url:u.href,ref:route.request().headers().referer});
     return route.fulfill({contentType:'application/javascript',body:'// request intercepted'});
   }
   if(u.origin!==origin||!u.pathname.startsWith(prefix))return route.abort();
   const f=path.resolve(root,u.pathname.slice(prefix.length)||'index.html');
   if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return route.abort();
   return route.fulfill({path:f});
  });
  let tab=await ctx.newPage();tab.setDefaultTimeout(9000);
  const go=async url=>{
    requests=[];await tab.goto(url,{waitUntil:'load',timeout:25000});
  };
  const views=()=>tab.evaluate(()=>Array.from(window.dataLayer||[]).filter(x=>x[0]==='event').map(x=>[x[1],x[2]]));
  const silent=async()=>{assert.deepEqual(await views(),[]);assert.deepEqual(requests,[])};
  const open=()=>tab.locator('button[data-mina-settings]').click();
  const choose=async yes=>{await open();await tab.locator(yes?'#mina-privacy [data-yes]':'#mina-privacy [data-no]').click()};
  const verify=async url=>{
    const data=await views();
    const route=new URL(url).pathname.replace(/\/index\.html$/,'/');
    assert.deepEqual(data,[['page_view',{site_id:site,site_category:'lifestyle',content_group:cards.includes(url)?'quiz':'article',content_id:registry[route],page_location:base,page_title:'MINA / '+site,page_referrer:'',send_to:'G-H8FLV1B8H1'}]]);
    assert.deepEqual(requests,[{url:'https://www.googletagmanager.com/gtm.js?id=GTM-5C8NB8QH',ref:undefined}]);
  };
  await go(base);await silent();
  await tab.evaluate(k=>localStorage.setItem(k,'granted'),key);
  await go(base);await silent(); // an automated browser remains excluded even after consent
  await tab.evaluate(k=>localStorage.removeItem(k),key);
  // Simulated ordinary visitors are confined to the fully intercepted context.
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'webdriver',{get:()=>false});
    Object.defineProperty(navigator,'userAgent',{get:()=> 'Offline reader'});
  });
  await go(base);await silent();await open();await silent();
  await tab.keyboard.press('Escape');assert(await tab.locator('[data-mina-settings]').evaluate(e=>e===document.activeElement));
  await choose(false);await go(base);await silent();
  const tagLoaded=tab.waitForEvent('requestfinished',{predicate:r=>r.url().startsWith('https://www.googletagmanager.com/gtm.js')});
  await choose(true);await tagLoaded;
  await tab.waitForFunction(()=>!!window.dataLayer);await verify(base);
  await tab.evaluate(()=>{window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('storage'))});
  await verify(base);await choose(false);
  assert(await tab.evaluate(()=>window['ga-disable-G-H8FLV1B8H1']===true));
  await go(base);await silent();
  await tab.evaluate(k=>localStorage.setItem(k,'granted'),key);
  const fresh=async()=>{await tab.close();tab=await ctx.newPage();tab.setDefaultTimeout(9000)};
  for(const url of [...pages,base+'index.html']){await fresh();await go(url);await verify(url)}
  await fresh();await go(base+'quiz.html');await verify(base+'quiz.html');
  const before=await views();
  await tab.locator('#quiz-start-form button[type=submit]').click();
  await tab.locator('[data-answer]').first().click();
  assert.deepEqual(await views(),before);
  await tab.locator('#finish-early').click();
  await tab.locator('#result-title').waitFor();
  const result=['page_view',{site_id:site,site_category:'lifestyle',content_group:'quiz',content_id:'result',page_location:base,page_title:'MINA / '+site,page_referrer:'',send_to:'G-H8FLV1B8H1'}];
  assert.deepEqual(await views(),[...before,result]);
  await tab.evaluate(()=>{window.dispatchEvent(new Event('pageshow'));document.getElementById('quiz-result').hidden=false});
  assert.deepEqual(await views(),[...before,result]);
  await tab.locator('#continue-quiz').click();await tab.locator('#finish-early').click();
  assert.deepEqual(await views(),[...before,result,result]);
  await choose(false);await tab.locator('#continue-quiz').click();await tab.locator('#finish-early').click();
  assert.deepEqual(await views(),[...before,result,result]);
  for(const url of cards){await fresh();await go(url);await silent()}
  await tab.evaluate(k=>localStorage.setItem(k,'granted'),key);
  for(const file of excluded){await fresh();await go(base+file);await silent()}
  await fresh();
  await go(base+'?q=private');await silent();
  await go(base+'#test?preview=1');await silent();
  await go(base);await silent();
  await tab.evaluate(()=>sessionStorage.removeItem('mina:preview'));
  for(const flag of ['mina:production','mina:opt-out','mina_internal','mina_analytics_disabled','kpp_internal','sanrei_analytics_debug','analytics_consent']){
    await tab.evaluate(k=>localStorage.setItem(k,k==='analytics_consent'?'denied':'1'),flag);
    await fresh();await go(base);await silent();await tab.evaluate(k=>localStorage.removeItem(k),flag);
  }
  await fresh();await tab.setViewportSize({width:1280,height:900});await go(base);await verify(base);
  await tab.evaluate(k=>{localStorage.setItem(k,'denied');window.dispatchEvent(new Event('storage'))},key);
  assert(await tab.evaluate(()=>window['ga-disable-G-H8FLV1B8H1']===true));
  await go(base+'?mina_internal=1');await silent();await tab.evaluate(k=>localStorage.setItem(k,'granted'),key);
  await go(base);await silent();
  console.log('PASS',site,pages.length,'allowed views, index alias,',excluded.length,'excluded pages, private queries, consent, refusal, withdrawal, internal visits, no network');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
