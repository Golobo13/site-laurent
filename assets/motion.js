/* LG Conseil — dedicated, shared scroll motion.
 * Editorial milestones drive continuous white/night dissolves. One surface;
 * stable mobile viewport and measured phase geometry. The backdrop follows
 * the actual scroll position over a long continuous ramp, not a timed switch.
 * Keep this module independent of navigation, calendars and accordion scripts.
 */
(function (root) {
  'use strict';
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const ease = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
  // Dissolve as the next editorial phase moves from the bottom towards
  // the reading line. Never compress all other phases for the last screen.
  function intervals(boundaries, height, maxScroll, wide=false) {
    if (!boundaries.length || maxScroll <= 0) return [];
    const lead=Math.min(height*.54,Math.max(0,boundaries[0].top*.55));
    const raw=boundaries.map(({top})=>Math.max(0,top-lead));
    // Only compensate if the last heading cannot reach the reading line
    // before the actual scroll limit (e.g. a very short legal page).
    const lastRoom=maxScroll-Math.min(height*.12,maxScroll*.12);
    const fit=Math.min(1,lastRoom/Math.max(1,raw.at(-1)));
    const centers=raw.map(x=>x*fit);
    return boundaries.map(({dark},i)=>{
      const center=centers[i], previous=centers[i-1], next=centers[i+1];
      const gapBefore=i?center-previous:Infinity;
      const gapAfter=next===undefined?Infinity:next-center;
      const span=wide?1.25:.95;
      const left=Math.min(height*span,gapBefore*.40);
      const right=Math.min(height*span,gapAfter*.40);
      let start=clamp(center-left,0,maxScroll);
      let end=clamp(center+right,0,maxScroll);
      // At a short opening, give the fade the available travel rather
      // than beginning mid-fade on the first rendered frame.
      if(i===0 && end-start<height*.85)end=Math.min(maxScroll,center+Math.min(height*.95,gapAfter*.43));
      if(i===centers.length-1 && end-start<height*.85)start=Math.max(0,center-Math.min(height*.95,gapBefore*.43));
      // Keep a real clear opening and ending even on short reading pages.
      const edge=Math.min(height*.12,maxScroll*.045);
      if(i===0)start=Math.min(end,Math.max(start,edge));
      if(i===centers.length-1)end=Math.max(start,Math.min(end,maxScroll-edge));
      return {dark,start,end,center};
    });
  }
  // Choose one coherent dark reading phase by real rendered heights.
  // Candidates are editorial chapter boundaries, never arbitrary percentages
  // of an individual paragraph. A reference layout stays intact on Home/Cession.
  function balancedPair(tops,height,maxScroll) {
    if(tops.length<2||maxScroll<height*1.65)return null;
    const room=Math.max(1,maxScroll),lead=Math.min(height*.52,tops[0]*.62);
    const centers=tops.map(t=>clamp(t-lead,0,room));
    let best=null,bestScore=Infinity;
    for(let i=0;i<centers.length-1;i++)for(let j=i+1;j<centers.length;j++){
      const a=centers[i]/room,b=centers[j]/room,share=b-a;
      if(a<.075||b>.94||centers[j]-centers[i]<height*.8)continue;
      const score=4*Math.abs(share-.48)+.95*Math.abs(a-.24)+.95*Math.abs(b-.72);
      if(score<bestScore){bestScore=score;best=[i,j];}
    }
    return best;
  }
  function toneAt(changes,y) {
    let tone=0;
    for(const change of changes) {
      if(y<change.start)break;
      const target=change.dark?1:0;
      if(y<change.end && change.end>change.start)
        return tone+(target-tone)*ease((y-change.start)/(change.end-change.start));
      tone=target;
    }
    return tone;
  }
  // Generate a native scroll-linked animation with exact plateaus and
  // a smoothstep easing over each measured reading distance. The browser
  // interpolates the fixed layer in the compositor, not a JS colour repaint.
  function scrollKeyframes(changes,maxScroll) {
    const keys=new Map();
    const add=(y,t,curve='linear')=>keys.set((clamp(y/Math.max(1,maxScroll),0,1)*100).toFixed(7),{t,curve});
    let t=0;add(0,t);
    for(const {start,end,dark} of changes){
      add(start,t,'cubic-bezier(.333333,0,.666667,1)');
      t=dark?1:0;add(end,t);
    }
    add(maxScroll,t);
    return [...keys].map(([pct,{t,curve}])=>pct+'%{opacity:'+t+';animation-timing-function:'+curve+';}').join('');
  }
  // Frame-rate independent damping: touch flings, mouse wheels and
  // trackpads all follow the same curve without a hard threshold.
  function follow(value,target,dt,tau=105) {
    const result=value+(target-value)*(1-Math.exp(-Math.max(0,dt)/tau));
    return Math.abs(target-result)<.0005?target:result;
  }
  // A fast wheel can cross several hundred pixels in one event. On desktop
  // cap the visual rate as well as using a large scroll distance. Damping
  // converges towards the current scroll shade, not a white/black endpoint.
  function pace(value,target,dt,desktop=true) {
    const elapsed=clamp(dt,1,32);
    const next=follow(value,target,elapsed,desktop?200:95);
    const limit=elapsed*(desktop?.00105:.0022);
    const delta=clamp(next-value,-limit,limit);
    return Math.abs(target-value)<.0005?target:value+delta;
  }
  const white = [255,255,255], black = [16,16,18];
  const rgb = c => 'rgb(' + c.map(Math.round).join(',') + ')';
  const mix = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t);
  const lum = c => c.map(v=>{const n=v/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  function contrast(a,b) { const l=lum(a),r=lum(b);return (Math.max(l,r)+.05)/(Math.min(l,r)+.05); }
  function safe(c,bg,dark) {
    const target=dark?white:[0,0,0];
    if (contrast(c,bg)>=4.55) return c;
    // Preserve the brand hue except for the small mid-tone range where
    // stronger contrast is essential.
    for(let i=1;i<=20;i++){const candidate=mix(c,target,i/20);if(contrast(candidate,bg)>=4.55)return candidate;}
    return target;
  }
  function palette(tone) {
    const bg=mix(white,black,tone).map(Math.round);
    const dark=contrast(white,bg)>=contrast([0,0,0],bg);
    const ink=safe(dark?[255,255,255]:[23,22,25],bg,dark);
    const muted=safe(dark?[238,233,239]:[72,69,74],bg,dark);
    const accent=safe(dark?[223,197,242]:[88,53,107],bg,dark);
    return { bg, dark, ink, muted, accent, rule:mix(bg,ink,.34) };
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {intervals, toneAt, ease, palette, contrast, follow, balancedPair, scrollKeyframes, pace}; return;
  }
  const page = document.body, main = document.getElementById('contenu');
  if (!main || !page.classList.contains('accueil')) return;
  const wideLayout=root.matchMedia('(min-width: 781px)');
  // Reflow existing nodes into the vacant desktop column. The source markup
  // and its exact reading order remain unchanged on mobile; no duplicated
  // content, IDs, or links. Restore the same nodes on viewport changes.
  const heroGrid=main.querySelector('.editorial-hero-grid.has-side,.cession-hero');
  const heroNav=heroGrid?.querySelector('.opening-copy .cession-breadcrumb');
  const navMarker=heroNav?document.createComment('hero-breadcrumb-position'):null;
  if(heroNav)heroNav.before(navMarker);
  const fill=main.querySelector('.opening-fill');
  const moved=fill?[...main.querySelectorAll('[data-opening-fill-item]')].map(node=>{
    const marker=document.createComment('opening-position');
    node.before(marker);return {node,marker,parent:node.parentElement};
  }):[];
  function arrangeOpening(){
    if(heroGrid&&heroNav){
      if(wideLayout.matches){heroGrid.prepend(heroNav);heroGrid.classList.add('hero-aligned');}
      else{navMarker.after(heroNav);heroGrid.classList.remove('hero-aligned');}
    }
    if(!fill||!moved.length)return;
    const grid=fill.parentElement;
    if(wideLayout.matches){
      moved.forEach(({node})=>fill.append(node));
      fill.hidden=false;grid.classList.add('has-opening-fill');
    }else{
      moved.forEach(({node,marker})=>marker.after(node));
      fill.hidden=true;grid.classList.remove('has-opening-fill');
    }
    for(const parent of new Set(moved.map(x=>x.parent))){
      const empty=!parent.children.length&&!parent.textContent.trim();
      parent.classList.toggle('opening-source-empty',empty);
      const band=parent.closest('.editorial-band');
      if(band&&parent.classList.contains('cession-article'))band.classList.toggle('opening-source-empty',empty);
    }
  }
  arrangeOpening();
  const media = root.matchMedia('(prefers-reduced-motion: reduce)');
  const bands = [...main.querySelectorAll('[data-tone]')];
  const titles = [...main.querySelectorAll('[data-stretch]')];
  const candidates = page.classList.contains('editorial')
    ? [...main.querySelectorAll('.editorial-chapter,.contact-paper')] : [];
  let selectedPair=null,titleMetrics=[];
  let bookingJourney=root.location.hash==="#echange";
  const bookingSection=document.getElementById("echange");
  let frame=0, previousTheme='', ranges=[], height=0, width=0, maxScroll=0;
  let needsMeasure=true, renderedTone=null, lastTime=0, queuedAt=0, paintedKey='';
  const scales=new Map();
  const surface=main.querySelector('.page-tone');
  const nativeScroll=!!(surface&&root.CSS?.supports('animation-timeline: scroll(root block)'));
  const toneSheet=nativeScroll?document.createElement('style'):null;
  if(toneSheet){toneSheet.id='lg-scroll-tone-keyframes';document.head.append(toneSheet);}
  let keyframes='';
  const palettes=new Map(),written=new Map();
  function writeVar(name,value){
    if(written.get(name)===value)return;
    written.set(name,value);page.style.setProperty(name,value);
  }
  function cachedPalette(t){
    const k=Math.round(clamp(t,0,1)*255);
    if(!palettes.has(k))palettes.set(k,palette(k/255));
    return palettes.get(k);
  }
  const mobile=root.matchMedia('(max-width: 780px), (pointer: coarse)');
  function measure(y) {
    const w=document.documentElement.clientWidth;
    // The mobile browser's URL bar retracts while scrolling. Its changing
    // visual viewport is not a content milestone; freeze the baseline
    // height until a real orientation/width change.
    if(!height || w!==width || !mobile.matches){
      if(w!==width)selectedPair=null;
      height=Math.max(1,document.documentElement.clientHeight);width=w;
    }
    maxScroll=Math.max(0,document.documentElement.scrollHeight-document.documentElement.clientHeight);
    let dark=false;
    const boundaries=[];
    for(const band of bands) {
      if(!band.getClientRects().length)continue;
      const nextDark=band.dataset.tone==='dark';
      if(dark!==nextDark) {
        // Use the actual start of the reading band, never chapter count,
        // sliding toolbar, or the height of the currently open accordion.
        boundaries.push({top:band.getBoundingClientRect().top+y,dark:nextDark});
        dark=nextDark;
      }
    }
    if(candidates.length>=3){
      const tops=candidates.map(n=>n.getBoundingClientRect().top+y);
      // Select on initial load, orientation change, or before reading starts.
      // An open accordion changes the anchor positions but not the chosen chapters.
      if(!selectedPair||y<height*.25)selectedPair=balancedPair(tops,height,maxScroll);
      if(selectedPair){
        boundaries.splice(0,boundaries.length,
          {top:tops[selectedPair[0]],dark:true},
          {top:tops[selectedPair[1]],dark:false});
      }
    }
    ranges=intervals(boundaries,height,maxScroll,wideLayout.matches);
    if(toneSheet){
      const next=scrollKeyframes(ranges,maxScroll);
      if(next!==keyframes){
        toneSheet.textContent='@keyframes lg-reading-tone{'+next+'}';keyframes=next;
      }
      main.classList.toggle('scroll-linked-tone',!wideLayout.matches);
    }
    titleMetrics=titles.map(title=>{
      const box=title.getBoundingClientRect();
      const heading=title.closest('h1,h2,h3');
      const hb=heading?.getBoundingClientRect();
      const room=hb?hb.right-box.left:title.offsetWidth*1.07;
      const following=title.parentElement?.nextSibling;
      const cap=following?.nodeType===3 && following.textContent.trim()?1:
        Math.min(1.07,Math.max(1,room/Math.max(1,title.offsetWidth)));
      return {title,top:box.top+y,hero:!!title.closest('.opening h1'),cap};
    });
    needsMeasure=false;
  }
  function paint(timestamp=performance.now()) {
    frame=0;
    if(media.matches){
      page.classList.remove('with-motion');
      page.removeAttribute('data-reading-theme');
      titles.forEach(title=>title.style.removeProperty('transform'));
      previousTheme='';paintedKey='';renderedTone=null;lastTime=0;scales.clear();written.clear();main.classList.remove('scroll-linked-tone','booking-journey');if(surface)surface.style.removeProperty('opacity');return;
    }
    const y=Math.max(0,root.scrollY||document.documentElement.scrollTop);
    if(needsMeasure)measure(y);
    const rawTarget=toneAt(ranges,y);
    const target=bookingJourney?0:rawTarget;
    const dt=lastTime?Math.max(1,Math.min(48,timestamp-lastTime)):Math.max(16,timestamp-queuedAt);
    lastTime=timestamp;
    if(nativeScroll&&!wideLayout.matches){
      main.classList.toggle('booking-journey',bookingJourney);
      if(surface.style.opacity)surface.style.removeProperty('opacity');
      renderedTone=target;
    }else{
      renderedTone=renderedTone===null?target:pace(renderedTone,target,dt,wideLayout.matches);
      if(surface)surface.style.opacity=renderedTone.toFixed(5);
    }
    // All geometry reads precede all style writes. Avoid repeated layout
    // flushes across a long page's violet headings during fast scroll.
    const rects=titleMetrics.map(({title,top,hero,cap})=>{
      const ratio=hero?ease(y/Math.max(120,height*.52)):ease((height*.98-(top-y))/(height*.86));
      return {title,target:.82+(cap-.82)*ratio};
    });
    const p=cachedPalette(renderedTone);
    const key=(Math.round(renderedTone*255)/255).toFixed(5);
    if(key!==paintedKey){
      paintedKey=key;
      // Only write foreground colours when their quantized value changes.
      writeVar('--tone',key);
      writeVar('--reading-background',rgb(p.bg));
      writeVar('--reading-ink',rgb(p.ink));
      writeVar('--reading-muted',rgb(p.muted));
      writeVar('--reading-accent',rgb(p.accent));
      writeVar('--reading-rule',rgb(p.rule));
      const theme=p.dark?'dark':'light';
      if(theme!==previousTheme){page.dataset.readingTheme=theme;previousTheme=theme;}
    }
    let pending=renderedTone!==target;
    for(const item of rects){
      const {title,target}=item;
      // Visible, reversible type movement, independent of the background.
      const near=target>.821&&target<1.069;
      const scale=near&&scales.has(title)?follow(scales.get(title),target,dt,90):target;
      if(scales.get(title)!==scale){
        scales.set(title,scale);
        title.style.transform='scaleX('+scale.toFixed(5)+')';
      }
      if(scale!==target)pending=true;
    }
    page.classList.add('with-motion');
    if(pending)schedule();else lastTime=0;
  }
  function schedule(){if(!frame){queuedAt=performance.now();frame=root.requestAnimationFrame(paint);}}
  function remeasure(){needsMeasure=true;schedule();}
  main.addEventListener('click',event=>{
    const a=event.target.closest('a[href="#echange"]');
    if(a&&bookingSection&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
      bookingJourney=true;schedule();
    }else if(event.target.closest("a"))cancelJourney();
  });
  function cancelJourney(){if(bookingJourney){bookingJourney=false;schedule();}}
  root.addEventListener('wheel',cancelJourney,{passive:true});
  root.addEventListener('touchstart',cancelJourney,{passive:true});
  root.addEventListener('keydown',cancelJourney);
  root.addEventListener('scroll',schedule,{passive:true});
  wideLayout.addEventListener?.('change',()=>{arrangeOpening();selectedPair=null;remeasure();});
  root.addEventListener('resize',()=>{
    if(!mobile.matches||document.documentElement.clientWidth!==width)remeasure();
  },{passive:true});
  root.addEventListener('pageshow',remeasure);
  root.addEventListener('hashchange',()=>{if(root.location.hash!=='#echange')cancelJourney();remeasure();});
  document.addEventListener('visibilitychange',remeasure);
  document.addEventListener('toggle',remeasure,true);
  if(media.addEventListener)media.addEventListener('change',remeasure);else media.addListener(remeasure);
  if(root.ResizeObserver)new ResizeObserver(remeasure).observe(main);
  if(document.fonts?.ready)document.fonts.ready.then(remeasure);
  paint();
})(typeof window !== 'undefined' ? window : globalThis);
