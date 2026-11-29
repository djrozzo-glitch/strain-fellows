const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const game = fs.readFileSync(path.join(__dirname, '..', 'game.js'), 'utf8');
const element=()=>({textContent:'',style:{},dataset:{},addEventListener(){},setAttribute(){}});
for(const [width,height] of [[390,844],[520,900]]){
 const field={getContext:()=>({setTransform(){}}),getBoundingClientRect:()=>({width,height,left:0}),addEventListener(){}};
 const entries={field,brand:{alt:'Strain Fellows'},hero:element()};
 const env={console,URL,document:{currentScript:{src:'https://weirdflex.online/strainfellows/game.js?v=15'},getElementById:id=>entries[id]??=element(),addEventListener(){}},
  Image:class{},ResizeObserver:class{observe(){}},matchMedia:()=>({matches:false}),requestAnimationFrame(){},
  devicePixelRatio:1,window:{addEventListener(){}},localStorage:{getItem(){},setItem(){}},
  gameAudio:{isEnabled:()=>true,play(){},unlock(){}},runFeedback:{reset(){},overlay(){},award(){},quip(){},update(){},showRun(){}}};
 vm.createContext(env);
 const report=vm.runInContext(game+`
 ;(()=>{
  const assert=(value,label)=>{if(!value)throw Error(label)};
  let pairCount=0, simulations=0, riskPads=0;
  function jump(from,to,offset,vx,fps,pace,threats=[]){
   reset();
   time=motionTime=0; camera=Math.max(0,from.y-250); peak=Math.floor(from.y/10);
   platforms=[{...to}]; nextY=Infinity;
   drones=threats.map(drone=>({...drone}));
   items=[]; player.x=(from.x+offset+W)%W;player.y=from.y;player.vx=vx;player.vy=jumpSpeed;
   pointer={target:to.x};
   const simulated=(1/fps)*pace;
   const steps=Math.ceil(simulated/maxStep);
   for(let frame=0;frame<fps;frame++){
    for(let i=0;i<steps;i++){
     update(simulated/steps,1/fps/steps);
     if(player.y===to.y&&player.vy>0)return true;
     if(player.y<from.y-10)return false;
    }
   }
   return false;
  }
  for(let seed=1;seed<=300;seed++){
   let random=seed;
   Math.random=()=>((random=(1664525*random+1013904223)>>>0)/4294967296);
   reset(); camera=12600; generate();
   const stable=platforms.filter(p=>!p.side);
   const branches=platforms.filter(p=>p.side);
   const hazards=drones;
   for(let i=1;i<stable.length;i++){
    const a=stable[i-1], b=stable[i];
    assert(a.type==='normal'||a.type==='boost','missing permanent pad');
    assert(b.y-a.y<=108.000001&&distanceX(a.x,b.x)<=80.000001,'gap exceeds reach limits');
    pairCount++;
    if(seed<=12&&i%3===0){
     const backwards=wrappedDelta(b.x,a.x)>0?-1:1;
     const near=hazards.filter(d=>d.y>=a.y&&d.y<=b.y+115);
     assert(jump(a,b,0,backwards*285,30,paceAt(Math.floor(b.y/10)),near),'normal bounce fails '+JSON.stringify({seed,a,b,near}));
     simulations++;
    }
   }
   for(const branch of branches){
    const peer=stable.find(p=>p.y===branch.y);
    const higher=stable.find(p=>p.y>branch.y);
    assert(peer&&(peer.type==='normal'||peer.type==='boost'),'side pad requires a permanent peer');
    if(branch.type!=='normal'){
     if(!higher)continue;
     riskPads++;
     assert(higher&&higher.y-peer.y<=90.000001&&distanceX(branch.base,higher.x)<56,'optional pad has a converging exit '+JSON.stringify({seed,branch,peer,higher}));
     if(seed<=8){
      const side=wrappedDelta(branch.x,higher.x)>0?1:-1;
      const start={...branch,x:branch.x+side*(branch.amplitude||0)};
      assert(jump(start,higher,side*(branch.w/2+8),side*285,25,1.29),'risk exit out of reach '+JSON.stringify({seed,branch,higher}));
      simulations++;
     }
    }
   }
   for(const drone of hazards){
    const pad=stable.find(p=>p.y===drone.y-58);
    if(pad)assert(Math.abs(drone.center-pad.x)-drone.amplitude>=47.99999,'drone crosses the safe lane');
   }
  }
  reset(); camera=5200; generate();
  const fragile=platforms.find(p=>p.type==='breakable');
  const backup=platforms.find(p=>p.y===fragile.y&&!p.side);
  const next=platforms.find(p=>p.y>fragile.y&&!p.side);
  land(fragile);
  assert(fragile.dead&&!backup.dead&&next.y-backup.y<=108.000001,'breakable pad cannot remove the route');
  assert(paceAt(0)===1&&paceAt(518)>1.15&&paceAt(1200)===1.29,'pace bounds');
  for(let h=1;h<=2000;h++)assert(paceAt(h)>=paceAt(h-1),'pace must be monotonic');
  reset(); platforms=[]; items=[]; drones=[]; nextY=Infinity; camera=0;
  player.y=400; player.vy=0; player.hitUntil=0;
  update(.008,.006);
  assert(time===.006&&motionTime===.008,'perks use real elapsed time');
  return {pairCount,simulations,riskPads,maxPace:paceAt(1500)};
 })()
 `,env);
 console.log(width+'x'+height,report);
}
