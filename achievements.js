'use strict';

const runFeedback = (() => {
 const achievements = [
  {id:'first-flight', title:'First Flight', detail:'Reach 20 m.'},
  {id:'edge-case', title:'Edge Case', detail:'Cross the edge at the Dutch Streets shortcut.'},
  {id:'coffee-break', title:'Coffee Break', detail:'Complete all three Espresso landings.'},
  {id:'star-attraction', title:'Star Attraction', detail:'Collect a star pulled in by the Magnet.'},
  {id:'nice-try', title:'Nice Try, Drone', detail:'Block a patrol hit with the Bubble Shield.'},
  {id:'above-the-roofs', title:'Above the Roofs', detail:'Reach 365 m.'},
  {id:'orbit', title:'Out of Office', detail:'Reach 750 m.'},
  {id:'personal-best', title:'Past You Called', detail:'Beat the personal best from an earlier run.'}
 ];
 const altitudeAwards=[[20,'first-flight'],[365,'above-the-roofs'],[750,'orbit']];
 const lines = [
  [8,'Look at you go.'],
  [44,'Gravity has been notified.'],
  [105,'Ground floor? Never heard of it.'],
  [157,'Sorry, rooftop residents.'],
  [239,'Keep it up. Literally.'],
  [385,'Clouds make terrible handrails.'],
  [518,'You make this look easy.'],
  [755,'No Wi-Fi. Great signal, though.'],
  [945,'Earth looks tiny from here.'],
  [1210,'Physics left the group chat.'],
  [1500,'At this point, the sky owes you rent.']
 ];
 const storageKey='higher-achievements-v1';
 const byId=new Map(achievements.map(achievement=>[achievement.id,achievement]));
 const unlocked=new Set();
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey)||'[]');
  if(Array.isArray(saved))for(const id of saved)if(byId.has(id))unlocked.add(id);
 }catch{}
 const notice=document.getElementById('run-notice');
 const dialog=document.getElementById('achievements-dialog');
 const openButton=document.getElementById('achievements-open');
 const list=document.getElementById('achievement-list');
 const result=document.getElementById('run-achievements');
 let queued=[], earned=[], expires=0, quietUntil=0, activeKind, nextLine=0, nextAltitudeAward=0;

 function show(kind,message,now,duration){
  const card=document.createElement('div');
  card.className='run-notice-card';
  card.dataset.kind=kind;
  if(kind==='achievement'){
   const label=document.createElement('small');
   label.textContent='ACHIEVEMENT UNLOCKED';
   card.append(label);
  }
  const title=document.createElement('span');
  title.textContent=message;
  card.append(title);
  notice.replaceChildren(card);
  activeKind=kind;
  expires=now+duration;
  quietUntil=expires+7;
 }

 function award(id) {
  const achievement=byId.get(id);
  if(!achievement||unlocked.has(id))return false;
  unlocked.add(id);
  queued.push(achievement);
  earned.push(achievement);
  try{localStorage.setItem(storageKey,JSON.stringify([...unlocked]));}catch{}
  return true;
 }

 function quip(message,now) {
  if(now>=quietUntil&&!queued.length)show('quip',message,now,2.35);
 }

 function update(now,height) {
  while(nextAltitudeAward<altitudeAwards.length&&height>=altitudeAwards[nextAltitudeAward][0]){
   award(altitudeAwards[nextAltitudeAward++][1]);
  }
  if(activeKind&&now>=expires){
   notice.replaceChildren();
   activeKind=undefined;
  }
  if(queued.length&&activeKind!=='achievement'){
   show('achievement',queued.shift().title,now,2.75);
   gameAudio.play('achievement');
  }
  let next;
  while(nextLine<lines.length&&height>=lines[nextLine][0])next=lines[nextLine++][1];
  if(next)quip(next,now);
 }

 function reset() {
  queued=[]; earned=[];
  expires=0; quietUntil=0; nextLine=0; nextAltitudeAward=0; activeKind=undefined;
  notice.replaceChildren();
  result.textContent='';
 }

 function overlay(mode){
  notice.hidden=true;
  openButton.hidden=mode==='pause';
  openButton.textContent='Achievements '+unlocked.size+'/'+achievements.length;
  result.textContent=mode==='over'&&earned.length
   ?'Unlocked this run: '+earned.map(achievement=>achievement.title).join(' · ') : '';
 }

 function open(){
  list.replaceChildren();
  for(const {id,title,detail} of achievements){
   const item=document.createElement('li');
   const name=document.createElement('strong');
   const description=document.createElement('span');
   name.textContent=title;
   description.textContent=detail;
   const status=document.createElement('span');
   const complete=unlocked.has(id);
   status.className='achievement-state';
   status.textContent=complete?'Unlocked':'Locked';
   item.dataset.complete=String(complete);
   item.append(name,status,description);
   list.append(item);
  }
  dialog.showModal();
 }

 openButton.addEventListener('click',open);
 document.getElementById('achievements-close').addEventListener('click',()=>dialog.close());
 return {award,quip,update,reset,overlay,showRun:()=>{notice.hidden=false;}};
})();
