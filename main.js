(function () {
  'use strict';
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = window.matchMedia('(max-width: 900px)');
  const motionButton = document.querySelector('.motion-toggle');
  let saved = false;
  try { saved = localStorage.getItem('sunflare-motion-paused') === 'true'; } catch (_) {}
  let paused = saved || reduce.matches;
  let frame = 0;
  const thin = document.querySelector('.thin-section');
  const day = document.querySelector('.day-section');
  const railSection = document.querySelector('.rail-section');
  const rail = document.querySelector('.application-rail');
  const railViewport = document.querySelector('.rail-viewport');
  const hero = document.querySelector('.hero');
  const stops = Array.from(document.querySelectorAll('.day-stop'));
  const dots = Array.from(document.querySelectorAll('.day-dot'));
  const sun = document.getElementById('travelling-sun');
  const performance = document.getElementById('performance-value');
  const comparison = document.getElementById('compare-value');
  const values = [65, 90, 100, 98, 92];
  const stats = Array.from(document.querySelectorAll('[data-count]')).map(el => ({el, value:Number(el.dataset.count), start:0, done:false}));
  const clamp = (n, low=0, high=1) => Math.min(high, Math.max(low, n));
  const progress = el => { const r=el.getBoundingClientRect(); return clamp(-r.top / Math.max(1,r.height-window.innerHeight)); };
  let active = -1;
  let performanceTween;
  function selectStop(index) {
    if(!performance) return;
    if (active === index) return;
    const previous=active;
    active=index;
    if(performanceTween)performanceTween.cancel();
    performance.textContent=String(values[index]);
    if(previous!==-1 && !paused && performance.animate){
      performanceTween=performance.animate(
        [{opacity:.6,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:300,easing:'ease-out'}
      );
    }
    stops.forEach((el,i) => {el.classList.toggle('active',i===index);});
    dots.forEach((el,i) => {el.classList.toggle('active',i===index); if(i===index) el.setAttribute('aria-current','step'); else el.removeAttribute('aria-current');});
  }
  function skyAt(p) {
    const x=60+880*p, y=265-930*p*(1-p);
    sun.setAttribute('transform','translate('+x+' '+y+')');
    day.style.setProperty('--noon',String(Math.sin(Math.PI*p)));
    day.style.setProperty('--dusk',String(clamp((p-.5)*2)));
  }
  function render(now) {
    frame=0;
    if(paused || !performance || !hero || !thin || !day) return;
    const hp=clamp(-hero.getBoundingClientRect().top/window.innerHeight);
    hero.style.setProperty('--parallax',(hp*100)+'px');
    const tp=mobile.matches ? clamp((window.innerHeight-thin.getBoundingClientRect().top)/(window.innerHeight+thin.offsetHeight)) : progress(thin);
    const thick=100-98.3*tp;
    thin.style.setProperty('--bar-scale',String(thick/100));
    comparison.textContent=thick.toFixed(1);
    if(mobile.matches) {
      let closest=0, distance=Infinity;
      stops.forEach((el,i)=>{const d=Math.abs(el.getBoundingClientRect().top-window.innerHeight*.45);if(d<distance){closest=i;distance=d;}});
      selectStop(closest);skyAt(closest/4);
    } else {
      const p=progress(day);selectStop(Math.min(4,Math.round(p*4)));skyAt(p);
      const overflow=Math.max(0,rail.scrollWidth-railViewport.clientWidth);
      rail.style.setProperty('--rail-x',(-progress(railSection)*overflow)+'px');
    }
    let counting=false;
    stats.forEach(stat=>{
      if(stat.done)return;
      const r=stat.el.getBoundingClientRect();
      if(!stat.start && r.top<window.innerHeight*.92 && r.bottom>0)stat.start=now;
      if(stat.start){const p=clamp((now-stat.start)/1250);stat.el.textContent=String(Math.max(1,Math.round(stat.value*(1-Math.pow(1-p,3)))));stat.done=p===1;counting=counting||!stat.done;}
    });
    if(counting) requestFrame();
  }
  function requestFrame(){if(!frame)frame=requestAnimationFrame(render);}
  function applyMotion(){
    if(!performance){root.classList.add('js');return;}
    paused=saved||reduce.matches;
    root.classList.toggle('motion-off',paused);
    motionButton.setAttribute('aria-pressed',String(paused));
    motionButton.querySelector('.motion-label').textContent=reduce.matches?'Motion paused':paused?'Resume motion':'Pause motion';
    if(paused){
      if(frame)cancelAnimationFrame(frame);frame=0;
      comparison.textContent='1.7';
      if(performanceTween)performanceTween.cancel();
      selectStop(4);
      sun.setAttribute('transform','translate(940 265)');
      stats.forEach(s=>{s.el.textContent=String(s.value);});
      document.querySelectorAll('.rv').forEach(el=>el.classList.add('is-visible'));
    } else requestFrame();
  }
  motionButton.addEventListener('click',()=>{
    // An operating-system reduced-motion preference always takes precedence.
    if(reduce.matches){saved=false;motionButton.querySelector('.motion-label').textContent='Reduced motion on';return;}
    saved=!saved;
    try{localStorage.setItem('sunflare-motion-paused',String(saved));}catch(_){}
    applyMotion();
  });
  reduce.addEventListener('change',applyMotion);
  mobile.addEventListener('change',requestFrame);
  const menuButton=document.querySelector('.menu-toggle');
  const menu=document.getElementById('mobile-menu');
  function closeMenu(returnFocus){menu.hidden=true;menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Open navigation');document.body.classList.remove('menu-open');if(returnFocus)menuButton.focus();}
  menuButton.addEventListener('click',()=>{const opening=menu.hidden;if(opening){menu.hidden=false;menuButton.setAttribute('aria-expanded','true');menuButton.setAttribute('aria-label','Close navigation');document.body.classList.add('menu-open');menu.querySelector('a').focus();}else closeMenu(true);});
  menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>closeMenu(false)));
  document.addEventListener('keydown',event=>{
    if(menu.hidden)return;
    if(event.key==='Escape'){closeMenu(true);return;}
    if(event.key==='Tab'){
      const focusable=[...document.querySelectorAll('.site-header a,.site-header button'),...menu.querySelectorAll('a')].filter(el=>el.getClientRects().length);
      const first=focusable[0],last=focusable[focusable.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  });
  dots.forEach((dot,i)=>dot.addEventListener('click',event=>{
    if(paused||mobile.matches)return;
    event.preventDefault();
    const top=day.getBoundingClientRect().top+window.scrollY;
    window.scrollTo({top:top+(day.offsetHeight-window.innerHeight)*(i/4),behavior:'smooth'});
  }));
  const reveals=document.querySelectorAll('.rv');
  // Schedule the safety net before enabling any hidden reveal states.
  window.setTimeout(()=>reveals.forEach(el=>el.classList.add('is-visible')),2500);
  applyMotion();
  selectStop(paused?4:0);
  if('IntersectionObserver' in window && !paused){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target);}}),{threshold:.08});
    reveals.forEach(el=>{el.classList.add('reveal-ready');observer.observe(el);});
  }
  root.classList.add('js');
  window.addEventListener('scroll',requestFrame,{passive:true});
  window.addEventListener('resize',()=>{if(window.innerWidth>900)closeMenu(false);requestFrame();},{passive:true});
  window.addEventListener('load',requestFrame,{once:true});
  requestFrame();
}());

/* v7 frame each hero photo so its solar panels sit centred in the space above the copy */
(function(){var hero=document.querySelector('.hero');if(!hero)return;var slides=[].slice.call(hero.querySelectorAll('.hero-slide[data-fx]'));if(!slides.length)return;
function lay(){var W=hero.clientWidth,H=hero.clientHeight,hr=hero.getBoundingClientRect(),hd=document.querySelector('.site-header'),eb=hero.querySelector('.eyebrow');
var top=hd?Math.max(0,hd.getBoundingClientRect().bottom-hr.top):0,eTop=eb?eb.getBoundingClientRect().top-hr.top:H*.3;var ty=Math.min(.45,Math.max(.08,((top+eTop)/2)/H)),tx=.5;
slides.forEach(function(im){var iw=im.naturalWidth||1920,ih=im.naturalHeight||1080,fx=+im.dataset.fx,fy=+im.dataset.fy;
var s=Math.max(W/iw,H/ih,tx*W/(fx*iw),(1-tx)*W/((1-fx)*iw),ty*H/(fy*ih),(1-ty)*H/((1-fy)*ih));
var w=iw*s,h=ih*s;im.style.width=w+'px';im.style.height=h+'px';im.style.left=(tx*W-fx*w)+'px';im.style.top=(ty*H-fy*h)+'px'})}
slides.forEach(function(im){if(!im.complete)im.addEventListener('load',lay)});addEventListener('resize',lay);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(lay);lay()})();

(function(){
  var keys=['utm_source','utm_medium','utm_campaign','utm_term','utm_content'];
  var stored={};
  try{stored=JSON.parse(sessionStorage.getItem('sunflare-utm')||'{}')||{}}catch(e){stored={}}
  var params=new URLSearchParams(location.search);
  keys.forEach(function(k){var v=params.get(k); if(v) stored[k]=v;});
  try{sessionStorage.setItem('sunflare-utm', JSON.stringify(stored))}catch(e){}

  document.querySelectorAll('.accordion button').forEach(function(btn){
    btn.addEventListener('click', function(){
      var panel=document.getElementById(btn.getAttribute('aria-controls'));
      var open=btn.getAttribute('aria-expanded')==='true';
      btn.setAttribute('aria-expanded', String(!open));
      if(panel) panel.hidden=open;
    });
  });

  var form=document.getElementById('contact-form');
  if(!form) return;
  var category=form.querySelector('[name=category]');
  var industry=form.querySelector('[name=industry]');
  var map={
    'Consumer and Commercial Products Manufacturer':['Automotive','Aviation','Boating/Marine','Consumer Goods','Lighting','Modular Housing/Tiny House','RV/Recreational/Camping','Trucking & Logistics'],
    'Solar and Energy':['Developers','Distributors','GCs, Solar EPCs, Architects & Installers','Utilities'],
    'DIY Projects':['Homeowner/Residential','Recreational','School Project','Transportation','Other'],
    'Commercial and Industrial End Users':['Commercial Property & Land Owners','Commercial Property Managers'],
    'Media and Marketing':['Media and Marketing']
  };
  function fillIndustry(){
    var list=map[category.value]||[];
    industry.innerHTML='<option value="">Select</option>'+list.map(function(name){return '<option>'+name.replace(/&/g,'&amp;')+'</option>'}).join('');
    industry.disabled=!list.length;
    if(list.length===1) industry.value=list[0];
  }
  category.addEventListener('change', fillIndustry);

  var status=form.querySelector('.form-status');
  var submit=form.querySelector('[type=submit]');
  form.addEventListener('submit', function(event){
    event.preventDefault();
    var trap=form.querySelector('[name=company_website]');
    if(trap && trap.value){
      status.textContent='Thanks. Your message is on its way.';
      status.className='form-status ok';
      form.reset();
      fillIndustry();
      return;
    }
    if(!form.reportValidity()) return;
    var data=new FormData(form);
    var payload={
      site:'sunflare',
      form:'contact',
      name:(String(data.get('first_name')||'').trim()+' '+String(data.get('last_name')||'').trim()).trim(),
      email:String(data.get('email')||'').trim(),
      company:String(data.get('company')||'').trim()||null,
      page_url:location.href,
      referrer:document.referrer||null,
      utm_source:stored.utm_source||null,
      utm_medium:stored.utm_medium||null,
      utm_campaign:stored.utm_campaign||null,
      utm_term:stored.utm_term||null,
      utm_content:stored.utm_content||null,
      extra:{
        title:String(data.get('title')||'').trim()||null,
        category:data.get('category'),
        industry:data.get('industry'),
        space:String(data.get('space')||'').trim(),
        energy:String(data.get('energy')||'').trim(),
        connection:String(data.get('connection')||'').trim(),
        location:String(data.get('location')||'').trim()
      }
    };
    submit.disabled=true;
    var label=submit.textContent;
    submit.textContent='Sending…';
    status.textContent='';
    status.className='form-status';
    fetch('https://veauqlvlvorermwxmlop.supabase.co/rest/v1/submissions',{
      method:'POST',
      headers:{
        apikey:'sb_publishable_UYK-V0VWLvr08zTpyTK0uQ_D_yrOQso',
        'Content-Type':'application/json',
        Prefer:'return=minimal'
      },
      body:JSON.stringify(payload)
    }).then(function(res){
      if(!res.ok) throw new Error(String(res.status));
      form.reset();
      fillIndustry();
      status.textContent='Thanks. Your message is on its way.';
      status.className='form-status ok';
    }).catch(function(){
      status.textContent='Something went wrong. Call 888.577.9935 or try again.';
      status.className='form-status err';
    }).then(function(){
      submit.disabled=false;
      submit.textContent=label;
    });
  });
})();
