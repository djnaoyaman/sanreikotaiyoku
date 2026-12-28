/* MINA Official. Only a consented view of an approved document can start GTM. */
(() => {
  'use strict';
  const site='sanreikotaiyoku', host='https://djnaoyaman.github.io';
  const stream='G-H8FLV1B8H1', container='GTM-5C8NB8QH';
  const routes=Object.freeze({
    "/sanreikotaiyoku/": "a001",
    "/sanreikotaiyoku/profile.html": "a002",
    "/sanreikotaiyoku/guide.html": "a003",
    "/sanreikotaiyoku/quiz.html": "a004",
    "/sanreikotaiyoku/quiz-results/01.html": "card",
    "/sanreikotaiyoku/quiz-results/02.html": "card",
    "/sanreikotaiyoku/quiz-results/03.html": "card",
    "/sanreikotaiyoku/quiz-results/04.html": "card",
    "/sanreikotaiyoku/quiz-results/05.html": "card",
    "/sanreikotaiyoku/quiz-results/06.html": "card",
    "/sanreikotaiyoku/quiz-results/07.html": "card",
    "/sanreikotaiyoku/quiz-results/08.html": "card",
    "/sanreikotaiyoku/quiz-results/09.html": "card",
    "/sanreikotaiyoku/quiz-results/10.html": "card"
});
  const root='/'+site+'/', preference='mina:consent:'+site+':v1';
  const disable='ga-disable-'+stream;
  const keys=['mina:production','mina:opt-out','mina_internal','mina_analytics_disabled',
    'mina.kpp.internal','kpp_internal','mina.kikizake.internal','buncho.analytics.qa','mina:preview','mina_no_track','sanrei_analytics_debug'];
  const normalized=()=>location.pathname===root+'index.html'?root:location.pathname;
  const path=normalized();
  const button=document.querySelector('button[data-mina-settings]');
  if(!button || window.__minaOfficial || !Object.hasOwn(routes,path) ||
     (routes[path]!=='card' && document.querySelector('meta[name="robots" i][content*="noindex" i]'))) return;
  window.__minaOfficial=true;
  let seen=false, stopped=false, failed=false, locked=false, saveError=false;
  const enabled=value=>/^(1|true|yes|on)$/i.test(value||'');
  function excluded(){
    try {
      const params=[new URLSearchParams(location.search),new URLSearchParams(location.hash.slice(1).split('?').pop())];
      if(params.some(q=>q.get('mina_no_track')==='1'||q.get('mina_internal')==='1')){
        locked=true; localStorage.setItem('mina:production','1');
      }
      if(params.some(q=>[...q.keys()].some(k=>/^(qa|debug|preview|test|analytics|release|mina_preview|mina_internal|mina_no_track|gtm|gtag)(?:$|[-_])/i.test(k)) || q.get('via')==='test')){
        locked=true; sessionStorage.setItem('mina:preview','1');
      }
      if(locked || location.origin!==host || normalized()!==path || window.self!==window.top ||
        navigator.webdriver || /Codex|ChatGPT|Headless|Playwright|Googlebot|Google-InspectionTool|bingbot|crawler|spider/i.test(navigator.userAgent) ||
        navigator.globalPrivacyControl || navigator.doNotTrack==='1' || window.doNotTrack==='1' ||
        window.minaOptOut || window.__MINA_INTERNAL__ || (window[disable]&&!stopped) ||
        Object.keys(window).some(k=>k.startsWith('ga-disable-')&&k!==disable&&window[k]) ||
        keys.some(k=>enabled(localStorage.getItem(k))||enabled(sessionStorage.getItem(k))) ||
        [localStorage,sessionStorage].some(s=>s.getItem('analytics_consent')==='denied') ||
        document.cookie.split(';').some(pair=>{
          const [k,v]=pair.trim().split('=');
          return (keys.includes(k)&&enabled(v))||(k==='analytics_consent'&&v==='denied');
        }))return true;
      // No query string is required for the published article routes.
      return !!location.search || /[?=&]|^#(?:preview|debug|qa|test|gtm_)/i.test(location.hash);
    } catch { return true; }
  }
  function choice(){
    if (saveError || excluded())return 'blocked';
    try {return localStorage.getItem(preference)==='granted'?'granted':'denied';} catch {return 'blocked';}
  }
  function tag(){window.dataLayer.push(arguments);}
  const privacy={ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',personalization_storage:'denied'};
  function stop(){
    if(!seen || stopped)return;
    stopped=true; window[disable]=true;
    try { tag('consent','update',{...privacy,analytics_storage:'denied'}); } catch {}
  }
  // Count a transition to a visible result, without reading any quiz data.
  const result=path===root+'quiz.html' ? document.getElementById('quiz-result') : null;
  let showingResult=false;
  if(result)new MutationObserver(()=>{
    const visible=!result.hidden;
    if(visible===showingResult || !seen || stopped || failed || choice()!=='granted')return;
    showingResult=visible;
    if(visible)tag('event','page_view',{...fieldsFor('result'),send_to:stream});
  }).observe(result,{attributes:true,attributeFilter:['hidden']});
  const fieldsFor=id=>({site_id:site,site_category:'lifestyle',
      content_group:(id==='card'||id==='result')?'quiz':'article',content_id:id,
      page_location:host+root,page_title:'MINA / '+site,page_referrer:''});
  function start(){
    if(seen || stopped || failed || document.prerendering || choice()!=='granted')return;
    if(window.gtag||window.google_tag_manager||document.querySelector('script[src*="googletagmanager.com/"]')){
      failed=true; return;
    }
    showingResult=!!result && !result.hidden;
    const fields=fieldsFor(showingResult?'result':routes[path]);
    seen=true;
    window.dataLayer=window.dataLayer||[];
    tag('consent','default',{...privacy,analytics_storage:'granted'});
    tag('set',{...fields,send_page_view:false,allow_google_signals:false,
      allow_ad_personalization_signals:false,ads_data_redaction:true,url_passthrough:false});
    window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});
    const loader=document.createElement('script');
    loader.async=true; loader.referrerPolicy='no-referrer';
    loader.src='https://www.googletagmanager.com/gtm.js?id='+container;
    loader.onerror=()=>{failed=true;stop();refresh();};
    document.head.appendChild(loader);
    if(choice()==='granted')tag('event','page_view',{...fields,send_to:stream});
    else stop();
  }
  const panel=document.createElement('dialog');
  panel.id='mina-privacy';
  panel.setAttribute('aria-labelledby','mina-heading');
  panel.setAttribute('aria-describedby','mina-info');
  panel.innerHTML='<h2 id="mina-heading">プライバシー設定</h2>'+
    '<p id="mina-info">許可すると、Google アナリティクスのCookieを使い、MINAのサイトをまたいで閲覧数を集計します。クイズ結果の表示回数も集計します。回答、得点、称号、入力内容は送りません。広告には使いません。設定はいつでも変更できます。</p>'+
    '<p role="status"></p><div><button type="button" data-no>許可しない</button>'+
    '<button type="button" data-yes>許可する</button></div><button type="button" data-close>閉じる</button>';
  document.body.appendChild(panel);
  button.setAttribute('aria-haspopup','dialog');
  button.setAttribute('aria-controls',panel.id);
  const yes=panel.querySelector('[data-yes]'), no=panel.querySelector('[data-no]');
  function refresh(){
    const state=choice();
    if(state!=='granted')stop();
    else try{start();}catch{failed=true;stop();}
    yes.disabled=state==='blocked';
    panel.querySelector('[role=status]').textContent=saveError?'設定を保存できないため、解析を停止しています。':
      failed?'解析を開始できませんでした。':state==='blocked'?'この環境ではアクセス解析を停止しています。':
      state!=='granted'?'アクセス解析はオフです。':stopped?'次のページ表示から有効になります。':'アクセス解析はオンです。';
  }
  function choose(value){
    if(value==='granted' && choice()==='blocked')return;
    try {localStorage.setItem(preference,value);}catch{saveError=true;}
    refresh();
    if(!saveError && !failed)panel.close();
  }
  button.addEventListener('click',()=>{refresh();panel.showModal();});
  panel.addEventListener('close',()=>button.focus({preventScroll:true}));
  panel.querySelector('[data-close]').addEventListener('click',()=>panel.close());
  no.addEventListener('click',()=>choose('denied'));
  yes.addEventListener('click',()=>choose('granted'));
  for(const event of ['pageshow','storage','hashchange','popstate'])window.addEventListener(event,refresh);
  for(const event of ['visibilitychange','prerenderingchange'])document.addEventListener(event,refresh);
  refresh();
})();
