'use strict';
const $=id=>document.getElementById(id), canvas=$('field'), ctx=canvas.getContext('2d');
const W=400, jumpSpeed=650, gravity=1500, maxStep=1/120, maxRouteRise=108;
let H=720, scale=1, state='menu', best=0, last=0, camera=0, peak=0, points=0, platforms=[], items=[], particles=[], player, nextY, lastX, time=0, motionTime=0, pointer=null, keys=new Set();
try{best=Number(localStorage.getItem('higher-best'))||0}catch{} $('best').textContent=best+' m';
const images={}, groups={}, assetPaths={};
const gameUrl=new URL('./',document.currentScript?.src||document.baseURI);
const paths = [
 "assets/collectibles/lounge/cookie.webp",
 "assets/collectibles/lounge/green-cloud-bud.webp",
 "assets/collectibles/lounge/espresso.webp",
 "assets/hero/idle/00.png",
 "assets/hero/jump/00.png",
 "assets/hero/jump/01.png",
 "assets/hero/jump/02.png",
 "assets/hero/jump/03.png",
 "assets/hero/jump/04.png",
 "assets/hero/jump/05.png",
 "assets/hero/fall/00.png",
 "assets/hero/fall/01.png",
 "assets/hero/fall/02.png",
 "assets/hero/fall/03.png",
 "assets/hero/fall/04.png",
 "assets/hero/fall/05.png",
 "assets/hero/boost/00.png",
 "assets/hero/boost/01.png",
 "assets/hero/boost/02.png",
 "assets/hero/boost/03.png",
 "assets/hero/boost/04.png",
 "assets/hero/boost/05.png",
 "assets/hero/boost/06.png",
 "assets/hero/boost/07.png",
 "assets/platforms/normal/00.png",
 "assets/platforms/normal/01.png",
 "assets/platforms/normal/02.png",
 "assets/platforms/normal/03.png",
 "assets/platforms/moving/00.png",
 "assets/platforms/moving/01.png",
 "assets/platforms/moving/02.png",
 "assets/platforms/moving/03.png",
 "assets/platforms/breakable/00.png",
 "assets/platforms/breakable/01.png",
 "assets/platforms/breakable/02.png",
 "assets/platforms/breakable/03.png",
 "assets/platforms/boost/00.png",
 "assets/platforms/boost/01.png",
 "assets/platforms/boost/02.png",
 "assets/platforms/boost/03.png",
 "assets/collectibles/coin/00.png",
 "assets/collectibles/coin/01.png",
 "assets/collectibles/coin/02.png",
 "assets/collectibles/coin/03.png",
 "assets/collectibles/coin/04.png",
 "assets/collectibles/star/00.png",
 "assets/collectibles/spring/00.png",
 "assets/collectibles/spring/01.png",
 "assets/collectibles/spring/02.png",
 "assets/collectibles/spring/03.png",
 "assets/collectibles/rocket/00.png",
 "assets/collectibles/rocket/01.png",
 "assets/collectibles/rocket/02.png",
 "assets/collectibles/rocket/03.png",
 "assets/environment/lounge/sofa.png",
 "assets/environment/lounge/window.png",
 "assets/environment/lounge/counter.png",
 "assets/environment/lounge/lamp.png",
 "assets/environment/lounge/table.png",
 "assets/environment/composed/cloud-bank.webp",
 "assets/environment/composed/cloud-high.webp",
 "assets/environment/composed/cloud-low.webp",
 "assets/environment/composed/islands.webp",
 "assets/environment/composed/moon.webp",
 "assets/environment/composed/night.webp",
 "assets/environment/composed/planet.webp",
 "assets/environment/composed/roofs.webp",
 "assets/environment/composed/street.webp",
 "assets/environment/composed/twilight.webp",
];
for(const path of paths){
 const key=path.replace(/^assets\//,'').replace(/\.(png|webp)$/,'');
 assetPaths[key]=path;
 const group=key.replace(/\/\d+$/,'');
 (groups[group] ||= []).push(key);
}
function asset(key){
 if(!assetPaths[key])return;
 if(!images[key]){
  const image=new Image();
  image.src=assetPaths[key];
  images[key]=image;
 }
 return images[key];
}
function warm(group){
 for(const key of groups[group]||[])asset(key);
}
function sprite(group,frame=0){
 const names=groups[group];
 if(!names?.length)return;
 const first=asset(names[0]);
 const selected=asset(names[frame%names.length]);
 return ready(selected)?selected:first;
}
function ready(i){return i&&i.complete&&i.naturalWidth>0}
function paint(i,x,y,w,h){if(ready(i))ctx.drawImage(i,x,y,w,h)}
function resize(){const r=canvas.getBoundingClientRect(); H=W*r.height/r.width;const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);scale=canvas.width/W;ctx.setTransform(scale,0,0,scale,0,0)}
new ResizeObserver(resize).observe(canvas);resize();
const brandLogo = $('brand');
const loungeBrand = brandLogo.alt;
const loungePickups = ['cookie', 'green-cloud', 'espresso'];
const pickupColors = {cookie:'#ef9aff', 'green-cloud':'#87f5ac', espresso:'#ffd49b', magnet:'#e89cff', shield:'#7ce8ff'};
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let routeStep, nextLoungeDrop, loungeDrop, perks;

function reset() {
 camera=0; peak=0; points=0; time=0; motionTime=0; pointer=null; keys.clear();
 runFeedback.reset();
 platforms=[{x:200,y:0,w:140,type:'normal',base:200}];
 items=[]; particles=[]; drones=[];
 nextPatrolY=firstPatrols[0]; patrolCount=0; wrapEntryY=null; wrapStep=0;
 nextPowerY=1440; powerDrop=0; rejoinX=null;
 player={x:200,y:0,vx:0,vy:jumpSpeed,boost:0,hitUntil:0};
 nextY=0; lastX=200; routeStep=0; nextLoungeDrop=3; loungeDrop=0;
 perks={glitchUntil:0, smokeUntil:0, nextPuff:0, espresso:0, espressoTarget:null, smokeTarget:null, magnetUntil:0, shield:false, shieldFlashUntil:0};
 generate();
 $('height').textContent='0 m';
 $('points').textContent='0';
 $('zone').textContent='THE LOUNGE';
 refreshPerks();
}

const wrapRoute = {
 entryHeight:540,
 mainX:[330,288,235,174],
 sideX:[null,43,95,null]
};
const firstPatrols=[1650,2180,2730];
let drones, nextPatrolY, patrolCount, wrapEntryY, wrapStep, nextPowerY, powerDrop, rejoinX;
const magnetDuration=6;
const magnetRadius=118;

function routeDifficulty(y) {
 // Keep the opening forgiving, then bring in moving and fragile platforms separately.
 return .48*smooth(340,2300,y)+.52*smooth(2350,10800,y);
}

function generate() {
 while(nextY<camera+H+240){
  const difficulty=routeDifficulty(nextY);
  const joining=rejoinX!==null;
  // Leave margin below the normal jump apex, including at the largest physics step.
  const rise=74+Math.random()*20+difficulty*23;
  nextY+=Math.min(joining?90:maxRouteRise,rise);
  const recovery=joining||routeStep%7<2;
  let x=joining?rejoinX:Math.max(47,Math.min(W-47,lastX+(Math.random()-.5)*(136+difficulty*24)));
  rejoinX=null;
  let w=joining?114:(recovery?124:113)-difficulty*(recovery?22:30);
  const roll=Math.random();
  let type='normal';
  if(!recovery&&nextY>415){
   const special=.19+.26*difficulty;
   if(roll<.09)type='boost';
   else if(roll<.09+.10*smooth(900,2800,nextY))type='breakable';
   else if(roll<special)type='moving';
  }
  if(loungeDrop<3&&routeStep+1===nextLoungeDrop)type='normal';

  let sideX=null;
  if(wrapStep<wrapRoute.mainX.length&&nextY>=wrapRoute.entryHeight){
   if(wrapStep===0)wrapEntryY=nextY;
   x=wrapRoute.mainX[wrapStep];
   sideX=wrapRoute.sideX[wrapStep];
   wrapStep++;
   w=116;
   type='normal';
  }else if(wrapStep===0&&nextY>=215){
   x=lastX+Math.min(58,Math.max(-58,330-lastX));
   w=Math.max(w,116);
   type='normal';
  }

  if(powerDrop===0&&nextY>=nextPowerY)type='normal';
  const patrol=nextY>=nextPatrolY;
  if(patrol){
   type='normal';
   x=lastX;
   w=Math.max(w,112);
   rejoinX=x;
   addPatrol(x,nextY);
  }

  // Moving and breakable platforms are optional. A solid pad remains on the
  // main route even after a side platform breaks or moves away.
  const special=type==='moving'||type==='breakable';
  platforms.push({x,y:nextY,w,type:special?'normal':type,base:x});
  if(special&&wrapStep===wrapRoute.mainX.length&&nextY+maxRouteRise<nextPatrolY){
   const branchX=x+(x<W/2?1:-1)*110;
   platforms.push({x:branchX,y:nextY,w:62,type,base:branchX,phase:Math.random()*6,amplitude:22,side:true});
   items.push({x:branchX,y:nextY+42,type:'star'});
   rejoinX=(x+branchX)/2;
  }
  if(special)type='normal';
  if(sideX!==null){
   platforms.push({x:sideX,y:nextY,w:76,type:'normal',side:true});
   items.push({x:sideX,y:nextY+41,type:wrapStep===3?'magnet':'star'});
   if(wrapStep===2)items.push({x:8,y:nextY+22,type:'star'});
  }
  lastX=x;
  routeStep++;
  if(!patrol&&type==='normal'&&nextY>=nextPowerY){
   // The first shield sits on a stable platform before the rooftop patrol.
   const power=powerDrop%2===0?'shield':'magnet';
   const offset=powerDrop===0?0:(x>W/2?-1:1)*24;
   items.push({x:x+offset,y:nextY+42,type:power});
   powerDrop++;
   nextPowerY=nextY+940+Math.random()*320;
  }else if(routeStep>=nextLoungeDrop&&type==='normal'&&nextY!==wrapEntryY){
   items.push({x,y:nextY+42,type:loungePickups[loungeDrop%loungePickups.length]});
   loungeDrop++;
   nextLoungeDrop=routeStep+(loungeDrop<3?3:7+Math.floor(Math.random()*3));
  }else if(!patrol&&nextY!==wrapEntryY&&Math.random()<.30){
   const r=Math.random();
   items.push({x,y:nextY+45,type:r<.57?'coin':r<.77?'star':r<.93?'spring':'rocket'});
  }
 }
}

function addPatrol(platformX,y) {
 const index=patrolCount++;
 const distance=index===0?104:index===1?88:76;
 const side=platformX<W/2?1:-1;
 const center=Math.max(72,Math.min(W-72,platformX+side*distance));
 // Keep the entire patrol sweep outside the stable route's takeoff lane.
 const amplitude=Math.min(54,34+index*9,Math.abs(center-platformX)-48,center-26,W-26-center);
 const altitude=y+58;
 drones.push({x:center,y:altitude,center,amplitude,speed:Math.min(1.55,1.02+index*.11),
  phase:index*Math.PI*.72,travel:0,heading:1});
 if(index===2)items.push({x:center,y:altitude+44,type:'star'});
 nextPatrolY=firstPatrols[patrolCount]??(y+380+Math.random()*175);
}

function updatePatrols() {
 const p=player;
 for(const drone of drones){
  const phase=motionTime*drone.speed+drone.phase;
  drone.travel=Math.sin(phase);
  drone.x=drone.center+drone.amplitude*drone.travel;
  drone.heading=Math.cos(phase)<0?-1:1;
  if(time<p.hitUntil||Math.abs(p.y+33-drone.y)>=21||distanceX(p.x,drone.x)>=30)continue;
  if(perks.shield){
   perks.shield=false;
   perks.shieldFlashUntil=time+.48;
   p.hitUntil=time+.7;
   burst(p.x,p.y+33,pickupColors.shield,12,true);
   ripple(p.x,p.y+33,pickupColors.shield,43);
   gameAudio.play('shield-block');
   if(!runFeedback.award('nice-try'))runFeedback.quip('Return to sender.',time);
   continue;
  }
  perks.shieldFlashUntil=0;
  p.hitUntil=time+1.10;
  p.vy=Math.min(p.vy,-125);
  p.boost=0;
  perks.espresso=0;
  perks.espressoTarget=null;
  perks.smokeUntil=0;
  perks.smokeTarget=null;
  burst(p.x,p.y+29,'#ffad91',10,true);
  ripple(p.x,p.y+29,'#ffd2a7',31);
  gameAudio.play('hit');
  runFeedback.quip('You can still stick the landing.',time);
 }
}

function start() {
 const resuming=state==='pause';
 if(!resuming){
  reset();
  for(const group of ['hero/jump','hero/fall','platforms/normal','collectibles/coin'])warm(group);
 }
 state='play';
 runFeedback.showRun();
 $('overlay').hidden=true;
 $('hint').style.opacity=peak>20?'0':'1';
 last=performance.now();
 gameAudio.unlock(resuming?'resume':'start');
}

function overlay(mode) {
 if(mode==='pause')gameAudio.play('pause');
 state=mode; pointer=null; keys.clear();
 runFeedback.overlay(mode);
 if(mode==='over')asset('environment/composed/roofs');
 $('overlay').hidden=false;
 $('overlay').dataset.mode=mode;
 $('hero').src='assets/hero/'+(mode==='over'?'fall':'idle')+'/00.png';
 $('start').textContent=mode==='pause'?'RESUME':mode==='over'?'PLAY AGAIN':'START RUN';
 $('message').textContent=mode==='pause'?'Paused':mode==='over'?peak+' m  ·  '+points+' pts':'How high can you go?';
 $('result-zone').textContent=mode==='over'?zoneAt(peak).label+'  ·  BEST '+best+' m':'';
 $('share').hidden=mode!=='over';
 $('save').hidden=mode!=='over';
 $('share-status').textContent='';
}

function finish() {
 const record=peak>best;
 if(record){
  if(best>0)runFeedback.award('personal-best');
  best=peak;
  try{localStorage.setItem('higher-best',best)}catch{}
  $('best').textContent=best+' m';
 }
 overlay('over');
 gameAudio.play(record?'record':'over');
}

function scoreCard() {
 const card=document.createElement('canvas');
 card.width=600; card.height=800;
 const c=card.getContext('2d');
 const sky=c.createLinearGradient(0,0,580,800);
 sky.addColorStop(0,'#08152e'); sky.addColorStop(1,'#2a1149');
 c.fillStyle=sky; c.fillRect(0,0,600,800);
 const skyline=asset('environment/composed/roofs');
 if(ready(skyline)){
  c.globalAlpha=.37;
  c.drawImage(skyline,-31,459,662,404);
  c.globalAlpha=1;
 }
 const hero=asset('hero/idle/00');
 if(ready(hero))c.drawImage(hero,318,350,225,251);
 c.strokeStyle='#6a79bd'; c.lineWidth=2; c.strokeRect(25,25,550,750);
 if(ready(brandLogo)){
  c.drawImage(brandLogo,389,48,150,150*brandLogo.naturalHeight/brandLogo.naturalWidth);
 }else{
  c.fillStyle='#ace3ff'; c.font='700 19px system-ui'; c.textAlign='right';
  c.fillText(loungeBrand,539,77);
  c.textAlign='left';
 }
 c.fillStyle='#fff'; c.font='italic 900 65px system-ui';
 c.fillText('HIGHER',51,174);
 c.fillStyle='#8ed6ff'; c.fillText('& HIGHER',51,243);
 c.fillStyle='#fff'; c.font='900 84px system-ui';
 c.fillText(peak+' m',51,382);
 c.font='700 22px system-ui'; c.fillStyle='#ccecff';
 c.fillText(points+' PTS   /   BEST '+best+' m',55,433);
 c.font='650 17px system-ui'; c.fillText(zoneAt(peak).label,55,472);
 c.fillStyle='#0b1329'; c.fillRect(26,688,548,86);
 c.fillStyle='#d6ebff'; c.font='600 17px system-ui';
 c.fillText('BEAT MY RUN',55,722);
 c.font='500 15px system-ui';
 c.fillText(gameUrl.host+gameUrl.pathname,55,749,490);
 return card;
}

function saveScoreCard() {
 const link=document.createElement('a');
 link.href=scoreCard().toDataURL('image/png');
 link.download='higher-and-higher-'+peak+'m.png';
 link.click();
 $('share-status').textContent='Score card saved.';
}

async function shareScore() {
 const url=gameUrl.href;
 const title='Higher & Higher · '+loungeBrand;
 const text='I reached '+peak+' m with '+points+' pts at '+loungeBrand+'. Beat my run!';
 try{
  if(navigator.share)await navigator.share({title,text,url});
  else if(navigator.clipboard){
   await navigator.clipboard.writeText(text+' '+url);
   $('share-status').textContent='Score link copied.';
  }else $('share-status').textContent=text+' '+url;
 }catch(error){
  if(error.name!=='AbortError')$('share-status').textContent=text+' '+url;
 }
}

$('start').onclick=start;
$('pause').onclick=()=>{
 if(state==='play')overlay('pause');
 else if(state==='pause')start();
};
function updateSoundButtons() {
 const enabled=gameAudio.isEnabled();
 $('sound').textContent=enabled?'♫':'♩';
 $('menu-sound').textContent=enabled?'Sound on':'Sound off';
 for(const id of ['sound','menu-sound'])$(id).setAttribute('aria-pressed',String(enabled));
}
$('sound').onclick=$('menu-sound').onclick=()=>{
 gameAudio.toggle();
 updateSoundButtons();
};
updateSoundButtons();
$('share').onclick=shareScore;
$('save').onclick=saveScoreCard;
window.addEventListener('keydown',e=>{if($('achievements-dialog').open)return;if(e.key===' '&&e.target instanceof HTMLButtonElement)return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','a','d','A','D'].includes(e.key))e.preventDefault();keys.add(e.key.toLowerCase());if(e.key==='Escape'){if(state==='play')overlay('pause');else if(state==='pause')start()}if(e.key===' '&&state!=='play')start()});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();pointer=null;if(state==='play')overlay('pause')});document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')overlay('pause')});
function px(e){return (e.clientX-canvas.getBoundingClientRect().left)*W/canvas.getBoundingClientRect().width}canvas.addEventListener('pointerdown',e=>{if(state==='play'){canvas.setPointerCapture(e.pointerId);pointer={id:e.pointerId,x:px(e),target:player.x}}});canvas.addEventListener('pointermove',e=>{if(pointer?.id===e.pointerId){const x=px(e);pointer.target+=x-pointer.x;pointer.x=x}});for(const n of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,e=>{if(pointer?.id===e.pointerId)pointer=null});
function burst(x,y,color,count,twinkle=false) {
 const reduced=reduceMotion.matches;
 const amount=reduced?Math.ceil(count/3):count;
 for(let i=0;i<amount;i++){
  const angle=twinkle?i/amount*Math.PI*2:Math.PI*(.1+Math.random()*.8);
  const speed=(35+Math.random()*87)*(reduced?.55:1);
  const duration=.22+Math.random()*.21;
  particles.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
   life:duration,duration,gravity:twinkle?80:225,color,twinkle,size:1.35+Math.random()*1.65});
 }
}

function ripple(x,y,color,radius) {
 if(!reduceMotion.matches)particles.push({x,y,vx:0,vy:0,gravity:0,life:.29,duration:.29,color,ripple:radius});
}
function atWrapRoute() {
 return wrapEntryY!==null&&player.y>wrapEntryY-70&&player.y<wrapEntryY+113;
}

function refreshPerks() {
 const labels=[];
 if(time<perks.glitchUntil)labels.push('GLITCH · BONUS STARS');
 if(time<perks.smokeUntil)labels.push('GREEN CLOUD · LIFT');
 if(perks.espresso)labels.push('ESPRESSO · '+perks.espresso+' LEFT');
 if(time<perks.magnetUntil)labels.push('MAGNET · '+Math.ceil(perks.magnetUntil-time)+' s');
 if(perks.shield)labels.push('SHIELD READY');
 if(time<perks.shieldFlashUntil)labels.push('HIT BLOCKED');
 else if(time<player.hitUntil-.42)labels.push('PATROL HIT');
 if(atWrapRoute()){
  labels.push('CROSS THE EDGE FOR STARS');
 }
 const text=labels.join('  /  ');
 const status=$('power');
 if(status.textContent!==text)status.textContent=text;
 status.hidden=!text;
}

function wrappedDelta(target,current) {
 const offset=target-current;
 return ((offset+W/2)%W+W)%W-W/2;
}

function distanceX(a,b) {
 return Math.abs(wrappedDelta(a,b));
}

function selectEspressoTarget(fromY) {
 // The marked pad is the next intact one above the pickup or last bounce.
 perks.espressoTarget=platforms.find(q=>!q.dead&&q.y>fromY+24) || null;
}

function attract(item,dt) {
 item.pulled=false;
 if(time>=perks.magnetUntil||(item.type!=='coin'&&item.type!=='star'))return;
 const dx=wrappedDelta(player.x,item.x);
 const dy=player.y+25-item.y;
 const distance=Math.hypot(dx,dy);
 if(distance>=magnetRadius||distance===0)return;
 const step=Math.min(distance,(125+185*(1-distance/magnetRadius))*dt);
 item.x=(item.x+dx/distance*step+W)%W;
 item.y+=dy/distance*step;
 item.pulled=true;
}

function collect(item) {
 item.dead=true;
 const {x,y,type}=item;
 points+=type==='star'?50:10;
 if(type==='star'&&item.pulled)runFeedback.award('star-attraction');
 const color=pickupColors[type]??({star:'#b4ddff',coin:'#ffda8b',spring:'#a7efff',rocket:'#7cb5ff'})[type];
 if(type==='spring'||type==='rocket'){
  player.vy=type==='rocket'?1100:900;
  player.boost=.75;
 }
 if(type==='cookie'){
  perks.glitchUntil=time+5.5;
  runFeedback.quip('That cookie had a plot twist.',time);
  const nextPads=platforms.filter(q=>!q.dead&&q.y>y-20).slice(0,4);
  for(const pad of nextPads){
   items.push({x:Math.max(22,Math.min(W-22,pad.x+35)),y:pad.y+49,type:'star',glitch:true});
  }
 }
 if(type==='green-cloud'){
  player.vy=Math.max(player.vy,1230);
  player.boost=.86;
  perks.smokeUntil=time+1.45;
  perks.nextPuff=time;
  perks.smokeTarget=null;
  runFeedback.quip('Express elevator. Hold on.',time);
 }
 if(type==='magnet')perks.magnetUntil=time+magnetDuration;
 if(type==='shield')perks.shield=true;
 if(type==='espresso'){
  perks.espresso=3;
  selectEspressoTarget(y);
 }
 burst(x,y,color,type==='star'?10:8,true);
 if(type!=='coin')ripple(x,y,color,type==='green-cloud'?34:24);
 gameAudio.play(type);
}

function land(q) {
 const p=player;
 p.y=q.y;
 p.vy=q.type==='boost'?940:jumpSpeed;
 let cue=q.type==='normal'?'jump':q.type;
 if(q.type==='boost')p.boost=.65;
 if(q.type==='breakable'){
  q.dead=true;
  particles.push({x:q.x,y:q.y,vx:0,vy:0,life:.45,duration:.45,gravity:210,broken:true,w:q.w});
 }
 if(perks.espresso){
  if(q===perks.espressoTarget){
   points+=(4-perks.espresso)*35;
   p.vy=Math.max(p.vy,765);
   cue='combo-'+(4-perks.espresso);
   perks.espresso--;
   if(!perks.espresso&&!runFeedback.award('coffee-break'))runFeedback.quip('That was a triple shot.',time);
   if(perks.espresso)selectEspressoTarget(q.y);
   burst(p.x,p.y,pickupColors.espresso,7,true);
   ripple(p.x,p.y,pickupColors.espresso,32);
  }else if(perks.espressoTarget&&q.y>=perks.espressoTarget.y){
   perks.espresso=0;
  }
  if(!perks.espresso)perks.espressoTarget=null;
 }
 if(perks.smokeTarget===q)perks.smokeTarget=null;
 const color=q.type==='boost'?'#ffde9e':q.type==='breakable'?'#c1a7ff':'#7bd7ff';
 burst(p.x,p.y,color,q.type==='boost'?10:5);
 if(q.type==='boost')ripple(p.x,p.y,color,37);
 gameAudio.play(cue);
}

function updateLift() {
 const p=player;
 if(time<perks.smokeUntil){
  if(time>=perks.nextPuff){
   particles.push({x:p.x+(Math.random()-.5)*24,y:p.y-9,vx:(Math.random()-.5)*45,vy:-40,gravity:30,life:.55,duration:.55,smoke:true});
   perks.nextPuff=time+(reduceMotion.matches?.19:.065);
  }
  if(p.vy<400){
   // Choose a reachable-looking pad below the runner near the top of the arc.
   perks.smokeTarget=platforms.findLast(q=>!q.dead&&q.y<p.y-24&&distanceX(q.x,p.x)<100)||null;
  }
 }else perks.smokeTarget=null;
}

function update(dt,elapsed=dt) {
 time+=elapsed;
 motionTime+=dt;
 const p=player;
 const direction=(keys.has('arrowright')||keys.has('d')?1:0)-(keys.has('arrowleft')||keys.has('a')?1:0);
 let target=direction*285;
 if(pointer){
  const diff=wrappedDelta(pointer.target,p.x);
  target=Math.max(-340,Math.min(340,diff*14));
 }
 p.vx+=(target-p.vx)*Math.min(1,dt*15);
 const oldX=p.x;
 p.x=(p.x+p.vx*dt+W)%W;
 if(Math.abs(oldX-p.x)>W/2&&atWrapRoute()){
  if(!runFeedback.award('edge-case'))runFeedback.quip('Wrong way? Nice shortcut.',time);
 }
 if(pointer)pointer.target=((pointer.target%W)+W)%W;
 const previousY=p.y;
 p.vy-=gravity*dt;
 p.y+=p.vy*dt;
 p.boost=Math.max(0,p.boost-dt);

 for(const q of platforms){
  if(q.type==='moving')q.x=Math.max(q.w/2,Math.min(W-q.w/2,q.base+Math.sin(motionTime*1.65+q.phase)*q.amplitude));
  if(!q.dead&&p.vy<0&&previousY>=q.y&&p.y<=q.y&&distanceX(p.x,q.x)<q.w/2+12){
   land(q);
   break;
  }
 }
 // Snapshot the length so a cookie's new stars enter play on the next step.
 for(let index=0,count=items.length;index<count;index++){
  const item=items[index];
  if(item.dead||(item.glitch&&time>=perks.glitchUntil))continue;
  attract(item,dt);
  if(Math.abs(p.y+25-item.y)<32&&distanceX(p.x,item.x)<26)collect(item);
 }
 updatePatrols();
 updateLift();
 peak=Math.max(peak,Math.floor(p.y/10));
 camera=Math.max(camera,p.y-H*.43);
 generate();
 platforms=platforms.filter(q=>q.y>camera-180&&!q.dead);
 drones=drones.filter(q=>q.y>camera-160);
 if(perks.espressoTarget&&!platforms.includes(perks.espressoTarget)){
  perks.espresso=0;
  perks.espressoTarget=null;
 }
 items=items.filter(i=>i.y>camera-180&&!i.dead&&(!i.glitch||time<perks.glitchUntil));
 for(const particle of particles){
  particle.x+=particle.vx*dt;
  particle.y+=particle.vy*dt;
  particle.vy-=particle.gravity*dt;
  particle.life-=dt;
 }
 particles=particles.filter(s=>s.life>0);
 if(particles.length>96)particles.splice(0,particles.length-96);
 const height=peak+' m';
 if($('height').textContent!==height)$('height').textContent=height;
 if($('points').textContent!==String(points))$('points').textContent=points;
 const zone=zoneAt(peak).label;
 if($('zone').textContent!==zone){
  $('zone').textContent=zone;
  gameAudio.play('zone');
 }
 refreshPerks();
 runFeedback.update(time,peak);
 if(peak>20)$('hint').style.opacity='0';
 if(p.y<camera-100)finish();
}
function drawImg(name,x,y,w,h){let group=name.startsWith('hero-')?'hero/'+name.slice(5):name.startsWith('platform-')?'platforms/'+name.slice(9):'collectibles/'+name;let frame=Math.floor(time*8);if(group==='platforms/breakable')frame=0;if(group==='hero/jump')frame=Math.max(1,Math.min(5,Math.floor((650-player.vy)/140)+1));if(group==='hero/fall')frame=Math.min(5,Math.floor(Math.abs(player.vy)/150));const i=sprite(group,frame);if(ready(i)){const ratio=i.naturalWidth/i.naturalHeight;let dw=w,dh=w/ratio;if(group.startsWith('hero/')){dh=h;dw=dh*ratio;paint(i,x+(w-dw)/2,y,dw,dh)}else if(group.startsWith('platforms/')){paint(i,x,y,dw,dh)}else{dh=Math.min(h,w/ratio);dw=dh*ratio;paint(i,x+(w-dw)/2,y+(h-dh)/2,dw,dh)}}else{ctx.fillStyle=group.startsWith('hero/')?'#69dfff':group.startsWith('platforms/')?'#258aff':'#f9d874';ctx.fillRect(x,y,w,h)}}
const zones = [
 {label:'THE LOUNGE', center:0, top:[8,14,34], bottom:[23,28,54]},
 {label:'DUTCH STREETS', center:80, top:[9,18,47], bottom:[31,44,80]},
 {label:'ROOFTOPS', center:225, top:[12,18,52], bottom:[54,49,99]},
 {label:'CLOUD CITY', center:505, top:[12,23,61], bottom:[52,69,117]},
 {label:'DEEP SPACE', center:920, top:[4,6,26], bottom:[24,20,62]},
 {label:'ANOTHER DIMENSION', center:1450, top:[15,6,37], bottom:[51,24,84]},
];

function smooth(from,to,value){
 const t=Math.max(0,Math.min(1,(value-from)/(to-from)));
 return t*t*(3-2*t);
}
function zoneAt(altitude){
 let i=0;
 while(i<zones.length-1&&altitude>=(zones[i].center+zones[i+1].center)/2)i++;
 return zones[i];
}
function hash(n){const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function scenery(name,x,y,w,alpha=1){
 if(alpha<.004||y>H)return;
 const image=asset('environment/'+name);
 if(!ready(image))return;
 ctx.globalAlpha=alpha;
 ctx.drawImage(image,x,y,w,w*image.naturalHeight/image.naturalWidth);
 ctx.globalAlpha=1;
}
function wash(top,bottom,y=0,height=H){
 if(height<=0)return;
 const gradient=ctx.createLinearGradient(0,y,0,y+height);
 gradient.addColorStop(0,top);
 gradient.addColorStop(1,bottom);
 ctx.fillStyle=gradient;
 ctx.fillRect(0,y,W,height);
}
function skyline(name,width,base,alpha){
 if(alpha<.004)return;
 const image=asset('environment/composed/'+name);
 if(!ready(image))return;
 const height=width*image.naturalHeight/image.naturalWidth;
 scenery('composed/'+name,(W-width)/2,base-height,width,alpha);
 // Extend the dark ground plane if the architecture is fully inside the viewport.
 if(base<H){
  ctx.globalAlpha=alpha;
  wash('#0b1025','#080d21',base,H-base);
  ctx.globalAlpha=1;
 }
}
function drifting(group,sizes,speed,alpha,seed){
 if(alpha<.004)return;
 const padding=300;
 const span=H+padding*2;
 for(let i=0;i<group.length;i++){
  const w=sizes[i];
  const x=(i%2 ? W-w*.8 : -w*.22)+(hash(seed+i)-.5)*60;
  const y=(span*(i+.28)/group.length+camera*speed)%span-padding;
  scenery('composed/'+group[i],x,y,w,alpha);
 }
}
function lounge(alpha){
 if(alpha<.004)return;
 const floor=H-66+camera*.2;
 const ceiling=floor-324;
 ctx.globalAlpha=alpha;
 wash('#131e3d','#0c132b',0,Math.min(H,floor));
 wash('#181e39','#080f25',floor,Math.max(0,H-floor));
 ctx.fillStyle='#202e4b';
 ctx.fillRect(0,ceiling,W,2);
 ctx.fillRect(0,floor-2,W,2);
 ctx.globalAlpha=1;
 scenery('lounge/sofa',234,floor-177,218,alpha*.83);
 scenery('lounge/window',37,floor-228,121,alpha*.74);
 scenery('lounge/counter',-33,floor-122,305,alpha*.87);
 if(ready(brandLogo)){
  const width=88;
  const height=width*brandLogo.naturalHeight/brandLogo.naturalWidth;
  ctx.save();
  ctx.globalAlpha=alpha*.86;
  ctx.shadowColor='#4884fc';
  ctx.shadowBlur=12*scale;
  ctx.drawImage(brandLogo,144-width/2,floor-135-height,width,height);
  ctx.restore();
 }
 scenery('lounge/lamp',92,ceiling,52,alpha*.74);
 scenery('lounge/table',277,floor-62,99,alpha*.82);
}

function bg(){
 const altitude=peak;
 let i=0;
 while(i<zones.length-2&&altitude>zones[i+1].center)i++;
 const a=zones[i],b=zones[i+1],blend=smooth(a.center,b.center,altitude);
 const color=key=>'rgb('+a[key].map((v,j)=>Math.round(v+(b[key][j]-v)*blend)).join(',')+')';
 wash(color('top'),color('bottom'));

 const stars=smooth(185,840,altitude);
 if(stars>0){
  for(let j=0;j<65;j++){
   const y=(hash(j+300)*H+camera*.023)%H;
   ctx.globalAlpha=stars*(.19+hash(j+85)*.64);
   ctx.fillStyle='#cde1ff';
   const size=.65+hash(j+160)*1.35;
   ctx.fillRect(hash(j)*W,y,size,size);
  }
  ctx.globalAlpha=1;
 }
 const cloudCity=smooth(250,440,altitude)*(1-smooth(570,800,altitude));
 const space=smooth(585,845,altitude)*(1-smooth(1130,1370,altitude));
 const dimension=smooth(1110,1430,altitude);
 const celestialY=H*.04+90*(1-Math.exp(-camera/8200));
 scenery('composed/moon',-173,celestialY-28,710,cloudCity*.74);
 scenery('composed/planet',-146,celestialY-38,710,space*.95);
 // Colorize the existing illustrated planet for the final zone.
 if(dimension>.004){
  ctx.filter='hue-rotate(54deg)';
  scenery('composed/planet',-248,0,870,dimension*.89);
  ctx.filter='none';
 }

 const city=smooth(13,67,altitude)*(1-smooth(255,415,altitude));
 const streetShift=Math.min(150,camera*.11);
 skyline('night',W*1.48,H-126+streetShift*.43,city*.83);
 skyline('twilight',W*1.42,H-73+streetShift*.9,city*.77*smooth(63,157,altitude));
 const street=city*(1-smooth(107,226,altitude));
 const roofs=city*smooth(92,197,altitude);
 skyline('street',W*1.15,H+37+streetShift*.43,street*.86);
 skyline('roofs',W*1.16,H+24+streetShift*.5,roofs*.80);

 const clouds=smooth(122,365,altitude)*(1-smooth(595,835,altitude));
 drifting(['cloud-high','cloud-low','cloud-bank','cloud-high'],[270,260,390,310],.048,clouds*.39,130);
 drifting(['islands','islands'],[233,285],.076,cloudCity*.82*smooth(363,455,altitude),210);
 drifting(['cloud-bank','cloud-low','cloud-high'],[290,225,260],.15,clouds*.32,330);
 drifting(['islands','islands'],[188,240],.044,dimension*.48*smooth(1185,1425,altitude),420);

 lounge(1-smooth(13,73,altitude));
 wash('rgba(4,9,26,.28)','rgba(6,10,26,.16)');
}
const fxTextures=new Map();
let starCore;

function softLight(color) {
 if(fxTextures.has(color))return fxTextures.get(color);
 const texture=document.createElement('canvas');
 texture.width=texture.height=96;
 const c=texture.getContext('2d');
 const gradient=c.createRadialGradient(48,48,0,48,48,48);
 gradient.addColorStop(0,color+'ee');
 gradient.addColorStop(.24,color+'b0');
 gradient.addColorStop(.54,color+'46');
 gradient.addColorStop(.8,color+'0e');
 gradient.addColorStop(1,color+'00');
 c.fillStyle=gradient;
 c.fillRect(0,0,96,96);
 fxTextures.set(color,texture);
 return texture;
}

function glow(x,y,width,height,color,opacity) {
 const alpha=ctx.globalAlpha;
 ctx.globalAlpha=alpha*opacity;
 ctx.drawImage(softLight(color),x-width/2,y-height/2,width,height);
 ctx.globalAlpha=alpha;
}

function cleanStar() {
 if(starCore)return starCore;
 const image=sprite('collectibles/star');
 if(!ready(image))return null;
 starCore=document.createElement('canvas');
 starCore.width=image.naturalWidth;
 starCore.height=image.naturalHeight;
 const c=starCore.getContext('2d');
 // Trace the colored outline in the original 95 × 87 frame to exclude its baked matte.
 const outline=[[48,4],[51,6],[62,28],[86,32],[89,35],[87,39],[70,53],
  [74,77],[71,79],[48,68],[25,79],[21,78],[24,53],[8,38],[7,34],[10,31],[34,28],[45,7]];
 c.beginPath();
 c.moveTo(...outline[0]);
 for(const point of outline.slice(1))c.lineTo(...point);
 c.closePath();
 c.clip();
 c.drawImage(image,0,0);
 return starCore;
}

function glint(x,y,size,color,alpha) {
 ctx.fillStyle=color;
 ctx.globalAlpha=alpha;
 ctx.beginPath();
 ctx.moveTo(x,y-size);
 ctx.quadraticCurveTo(x+size*.16,y-size*.16,x+size*.57,y);
 ctx.quadraticCurveTo(x+size*.16,y+size*.16,x,y+size);
 ctx.quadraticCurveTo(x-size*.16,y+size*.16,x-size*.57,y);
 ctx.quadraticCurveTo(x-size*.16,y-size*.16,x,y-size);
 ctx.fill();
 ctx.globalAlpha=1;
}

function glitchScenery() {
 const remaining=perks.glitchUntil-time;
 if(remaining<=0)return;
 const envelope=smooth(0,.55,5.5-remaining)*smooth(0,.85,remaining);
 const opacity=envelope*(reduceMotion.matches?.58:1);
 glow(W*.08,H*.36,W*1.18,H*1.25,'#8d52fa',opacity*.23);
 glow(W*.97,H*.73,W*.83,H,'#48a4f8',opacity*.16);
 if(reduceMotion.matches)return;
 // Soft, broken scan lines stay near the edges and behind the playfield.
 for(let i=0;i<6;i++){
  const phase=time*1.8+i*1.7;
  const signal=Math.pow((Math.sin(phase)+1)/2,5);
  const x=i%2?W*.93:W*.07;
  const y=H*(.18+i*.129)+Math.sin(phase*.67)*18;
  glow(x,y,98+i*10,4+i%3*2,i%2?'#69dcff':'#ec8dff',signal*opacity*.32);
 }
}

function drawPadMarker(q,y,color) {
 const half=q.w/2+6;
 glow(q.x,y+8,q.w*1.42,28,color,.3);
 ctx.save();
 ctx.strokeStyle=color;
 ctx.globalAlpha=.9;
 ctx.lineWidth=1.4;
 ctx.lineCap='round';
 ctx.beginPath();
 for(const sign of [-1,1]){
  const x=q.x+sign*half;
  ctx.moveTo(x-sign*9,y-4);
  ctx.lineTo(x,y-4);
  ctx.lineTo(x,y+4);
  ctx.moveTo(x,y+9);
  ctx.lineTo(x-sign*9,y+9);
 }
 ctx.stroke();
 ctx.restore();
}

const powerIcons=new Map();

function powerIcon(type) {
 if(powerIcons.has(type))return powerIcons.get(type);
 const image=document.createElement('canvas');
 image.width=image.height=96;
 const c=image.getContext('2d');
 c.scale(2,2);
 c.lineJoin='round';
 if(type==='magnet'){
  const metal=c.createLinearGradient(12,9,37,36);
  metal.addColorStop(0,'#ffdfff');
  metal.addColorStop(.36,'#b973e6');
  metal.addColorStop(1,'#5e3592');
  c.beginPath();
  c.moveTo(12,14);c.lineTo(12,25);c.arc(24,25,12,Math.PI,0,true);c.lineTo(36,14);
  c.strokeStyle='#321c52';c.lineWidth=12;c.stroke();
  c.strokeStyle=metal;c.lineWidth=9;c.stroke();
  for(const x of [8,32]){
   c.fillStyle='#f8e5ff';
   c.beginPath();c.roundRect(x,11,8,8,1.5);c.fill();
   c.fillStyle='#a8afff';c.fillRect(x,17,8,2);
  }
  c.fillStyle='#e6c1ff';
  c.beginPath();
  c.moveTo(24,9);c.lineTo(21,17);c.lineTo(25,17);c.lineTo(23,25);c.lineTo(29,15);c.lineTo(25,15);
  c.closePath();c.fill();
 }else{
  const glass=c.createLinearGradient(9,6,34,40);
  glass.addColorStop(0,'#bdf7ff');
  glass.addColorStop(.38,'#3cafd5');
  glass.addColorStop(1,'#17416d');
  c.beginPath();
  c.moveTo(24,5);c.lineTo(38,12);c.lineTo(36,27);
  c.quadraticCurveTo(34,35,24,42);c.quadraticCurveTo(14,35,12,27);
  c.lineTo(10,12);c.closePath();
  c.fillStyle=glass;c.fill();
  c.strokeStyle='#123659';c.lineWidth=5;c.stroke();
  c.strokeStyle='#b3f5ff';c.lineWidth=1.7;c.stroke();
  c.strokeStyle='#d9faff';c.lineWidth=2.3;
  c.beginPath();c.moveTo(18,23);c.lineTo(23,28);c.lineTo(31,18);c.stroke();
 }
 powerIcons.set(type,image);
 return image;
}

function drawAttraction(item,y,targetY) {
 if(reduceMotion.matches)return;
 const targetX=item.x+wrappedDelta(player.x,item.x);
 ctx.save();
 ctx.globalAlpha=.34;
 ctx.strokeStyle=pickupColors.magnet;
 ctx.lineWidth=1.25;
 for(const shift of [-W,0,W]){
  if(Math.max(item.x,targetX)+shift<0||Math.min(item.x,targetX)+shift>W)continue;
  ctx.beginPath();
  ctx.moveTo(item.x+shift,y);
  ctx.quadraticCurveTo((item.x+targetX)/2+shift,(y+targetY)/2-8,targetX+shift,targetY);
  ctx.stroke();
 }
 ctx.restore();
}

function drawShield() {
 const flash=Math.max(0,perks.shieldFlashUntil-time)/.48;
 if(!perks.shield&&!flash)return;
 const expansion=perks.shield?0:(1-flash)*12;
 const alpha=perks.shield?.66:flash*.82;
 ctx.save();
 glow(0,-34,86+expansion,100+expansion,pickupColors.shield,alpha*.29);
 ctx.strokeStyle='#a1efff';
 ctx.globalAlpha=alpha;
 ctx.lineWidth=1.4;
 ctx.beginPath();
 ctx.ellipse(0,-34,25+expansion,33+expansion,0,0,Math.PI*2);
 ctx.stroke();
 ctx.restore();
}

function drawPickup(item,y) {
 const {x,type}=item;
 const phase=time*3.2+item.y*.04;
 const motion=reduceMotion.matches?0:Math.sin(phase);
 if(type==='star'){
  const color=item.glitch?'#a77bff':'#59bdff';
  glow(x,y,61+motion*4,59+motion*4,color,.43+motion*.05);
  const star=cleanStar();
  if(star)ctx.drawImage(star,x-16,y-15,32,29.3);
  if(!reduceMotion.matches){
   glint(x+17,y-12,3.2,'#d7efff',.3+(motion+1)*.22);
   glint(x-16,y+12,2.1,'#eadbff',.3+(1-motion)*.14);
  }
  return;
 }
 const color=pickupColors[type];
 if(type==='magnet'||type==='shield'){
  const bob=motion*2.3;
  glow(x,y+bob,59,60,color,.46);
  ctx.drawImage(powerIcon(type),x-22,y-22+bob,44,44);
  return;
 }
 if(color){
  const bob=motion*2.3;
  glow(x,y+bob,52,55,color,.33);
  const name=type==='green-cloud'?'green-cloud-bud':type;
  paint(asset('collectibles/lounge/'+name),x-21,y-21+bob,42,42);
 }else drawImg(type,x-13,y-13,26,26);
}

function drawParticle(p,y) {
 const strength=p.life/p.duration;
 if(p.smoke){
  const size=16+(1-strength)*54;
  const opacity=Math.min(1,(1-strength)*5)*strength*.63;
  glow(p.x,y,size*1.28,size,'#f3f6ff',opacity);
  glow(p.x-size*.26,y+size*.08,size*.71,size*.69,'#ffffff',opacity*.68);
  glow(p.x+size*.27,y-size*.13,size*.78,size*.72,'#f3f6ff',opacity*.75);
 }else if(p.broken){
  const frame=Math.min(3,1+Math.floor((1-strength)*3));
  const image=sprite('platforms/breakable',frame);
  ctx.globalAlpha=strength;
  if(ready(image))paint(image,p.x-p.w/2,y,p.w,p.w*image.naturalHeight/image.naturalWidth);
  ctx.globalAlpha=1;
 }else if(p.ripple){
  const progress=1-strength;
  ctx.strokeStyle=p.color;
  ctx.lineWidth=1.25;
  ctx.globalAlpha=strength*.66;
  ctx.beginPath();
  ctx.ellipse(p.x,y+3,6+progress*p.ripple,2+progress*9,0,0,Math.PI*2);
  ctx.stroke();
  ctx.globalAlpha=1;
 }else if(p.twinkle){
  glint(p.x,y,p.size*strength,p.color,strength);
 }else{
  ctx.fillStyle=p.color;
  ctx.globalAlpha=strength*.79;
  ctx.beginPath();
  ctx.arc(p.x,y,p.size*(.4+.6*strength),0,Math.PI*2);
  ctx.fill();
  ctx.globalAlpha=1;
 }
}

let droneChassis;

function patrolChassis() {
 if(droneChassis)return droneChassis;
 droneChassis=document.createElement('canvas');
 droneChassis.width=144;
 droneChassis.height=80;
 const c=droneChassis.getContext('2d');
 c.scale(2,2);
 const shell=c.createLinearGradient(0,8,0,32);
 shell.addColorStop(0,'#aab3cc');
 shell.addColorStop(.33,'#515d80');
 shell.addColorStop(.64,'#212c4a');
 shell.addColorStop(1,'#12182b');
 const glass=c.createLinearGradient(0,13,0,26);
 glass.addColorStop(0,'#27345a');
 glass.addColorStop(1,'#080e26');

 c.fillStyle='#13192e';
 c.strokeStyle='#8798ba';
 c.lineWidth=1;
 for(const x of [9,59]){
  c.beginPath();c.roundRect(x,15,11,12,3);c.fill();c.stroke();
  c.fillStyle='#6d7594';c.fillRect(x+2,17,7,2);
  c.fillStyle='#181b34';
 }
 c.beginPath();
 c.moveTo(7,18);c.lineTo(20,14);c.lineTo(26,7);c.lineTo(46,7);
 c.lineTo(52,14);c.lineTo(65,18);c.lineTo(58,23);c.lineTo(50,24);
 c.lineTo(45,31);c.lineTo(27,31);c.lineTo(22,24);c.lineTo(14,23);c.closePath();
 c.fillStyle=shell;c.fill();c.stroke();
 c.strokeStyle='#adb6d0';
 c.beginPath();c.moveTo(22,14);c.lineTo(28,9);c.lineTo(44,9);c.lineTo(50,14);c.stroke();
 c.fillStyle=glass;
 c.beginPath();c.roundRect(22,14,28,11,3);c.fill();
 c.fillStyle='#211933';c.fillRect(30,28,12,3);
 c.fillStyle='#968fb1';c.fillRect(34,29,4,1);
 c.strokeStyle='#b7a0cc';
 for(const x of [17,53]){
  c.beginPath();c.moveTo(x-2,19);c.lineTo(x+2,19);c.stroke();
 }
 return droneChassis;
}

function drawPatrol(drone,y) {
 const {x,heading,travel}=drone;
 // Amber lights and a steady arrow make the direction readable at low motion.
 const turning=Math.abs(travel)>.83;
 const color=turning?'#ffe1a4':'#ff9578';
 const arrow=turning?(travel>0?-1:1):heading;
 glow(x,y+9,75,36,color,turning?.46:.28);
 ctx.drawImage(patrolChassis(),x-36,y-20,72,40);
 ctx.fillStyle=color;
 ctx.beginPath();
 ctx.roundRect(x-8,y-3,16,6,2);
 ctx.fill();
 ctx.fillStyle='#431c33';
 ctx.beginPath();
 ctx.moveTo(x-3*arrow,y-2.3);
 ctx.lineTo(x+3.8*arrow,y);
 ctx.lineTo(x-3*arrow,y+2.3);
 ctx.closePath();
 ctx.fill();
}

function drawWrapGuide(y) {
 const alpha=reduceMotion.matches?.63:.55+.13*Math.sin(time*2);
 ctx.save();
 ctx.globalAlpha=alpha;
 ctx.strokeStyle='#acdefe';
 ctx.lineWidth=1.7;
 ctx.lineCap='round';
 for(const edge of [0,W]){
  const span=edge===0?1:-1;
  glow(edge,y,55,92,'#68c7ff',.32);
  for(let i=0;i<2;i++){
   const x=edge+span*(10+10*i);
   ctx.beginPath();
   ctx.moveTo(x+span*4,y-5);
   ctx.lineTo(x,y);
   ctx.lineTo(x+span*4,y+5);
   ctx.stroke();
  }
 }
 ctx.restore();
}

function draw() {
 ctx.setTransform(scale,0,0,scale,0,0);
 bg();
 if(state==='menu')return;
 glitchScenery();
 const sy=y=>H-100-(y-camera);
 // Effects sit beneath the platforms and runner so landings stay legible.
 for(const particle of particles)drawParticle(particle,sy(particle.y));
 for(const item of items){
  if(item.pulled)drawAttraction(item,sy(item.y),sy(player.y+25));
 }
 for(const q of platforms){
  const y=sy(q.y);
  if(y<-40||y>H+40)continue;
  if(q===perks.smokeTarget)drawPadMarker(q,y,pickupColors['green-cloud']);
  if(q===perks.espressoTarget)drawPadMarker(q,y,pickupColors.espresso);
  drawImg('platform-'+q.type,q.x-q.w/2,y-2,q.w,24);
 }
 for(const item of items){
  const y=sy(item.y);
  if(y>-45&&y<H+45)drawPickup(item,y);
 }
 if(atWrapRoute()){
  drawWrapGuide(sy(wrapEntryY+87));
 }
 for(const drone of drones){
  const y=sy(drone.y);
  if(y>=-30&&y<=H+30)drawPatrol(drone,y);
 }
 const p=player,y=sy(p.y),name=p.boost>0?'boost':p.vy>0?'jump':'fall';
 for(const x of [p.x,p.x-W,p.x+W]){
  if(x<-40||x>W+40)continue;
  ctx.save();
  ctx.translate(x,y);
  drawShield();
  if(time<p.hitUntil&&!perks.shieldFlashUntil)glow(0,-34,62,70,'#ff9c80',Math.min(.4,(p.hitUntil-time)*.4));
  if(p.vx<-15)ctx.scale(-1,1);
  drawImg('hero-'+name,-35,-83.5,70,87.5);
  ctx.restore();
 }
}
function paceAt(height) {
 return 1+.16*smooth(12,420,height)+.13*smooth(400,1200,height);
}
function frame(t) {
 const elapsed=Math.min(.04,Math.max(0,(t-last)/1000));
 last=t;
 if(state==='play'&&elapsed>0){
  const simulated=elapsed*paceAt(peak);
  const steps=Math.ceil(simulated/maxStep);
  for(let n=0;n<steps&&state==='play';n++)update(simulated/steps,elapsed/steps);
 }
 draw();
 requestAnimationFrame(frame);
}
reset();
overlay('menu');
requestAnimationFrame(frame);
