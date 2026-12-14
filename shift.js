'use strict';
// The simulation runs on shift time (seconds), independent of the DOM.
const TYPES = {
  left:  { label:'Regular', arrow:'←', key:'A', points:10, paint:['#F4B66E','#C98042','#FFDA98'] },
  right: { label:'Chilled', arrow:'→', key:'D', points:10, paint:['#59C9F5','#218DC8','#ADEFFF'] },
  down:  { label:'Fragile', arrow:'↓', key:'S', points:15, paint:['#FF8475','#D44842','#FFC5A4'] },
  up:    { label:'Special', arrow:'↑', key:'W', points:20, paint:['#554750','#282436','#847783'] }
};
const EVENTS = {
  nap:   ['Catnap', 'Belt at half speed', 5],
  check: ['Boss Check', '5 in a row', 9],
  rush:  ['Kibble Rush', 'Kibble goes left', 0],
  fish:  ['Snack Break', 'Sort 3 for a heart', 8],
  gold:  ['Gold Rush', '+30 per Perfect', 7],
  boost: ['Power Paws', 'Double charge', 7]
};
const TIMES = {open:1.6, gold:2, tolerance:0.15, end:2.4};
const directions = Object.keys(TYPES);
const pick = list => list[Math.floor(Math.random()*list.length)];
const MODES = {
  story: {title:'Story', tag:'90s', desc:'Sort parcels and beat the boss to clock out on time.',limit:90,cutoff:82,key:'best'},
  sprint:{title:'Sprint',tag:'30s',desc:'Same 30 boxes every run. Paw Storm clears the belt without slowing it.',limit:30,cutoff:27.6,key:'best_sprint'},
  endless:{title:'Endless',tag:'Survival',desc:'The belt speeds up. Keep going until you run out of hearts.',limit:Infinity,cutoff:Infinity,key:'best_endless'}
};
// Sprint uses the same sequence and timings on every run.
const SPRINT=[0,1,0,2,1,3,2,0,1,2,3,0,3,1,2,0,0,1,3,2,1,3,0,2,1,2,3,1,0,3];
// A memo is a decision between parcels, separate from timed belt events.
const MEMOS = {
  boxed:{
    subject:'I shipped myself.',
    text:'I climbed in to check the padding. Someone taped the box shut. Ginger, I can hear the conveyor.',
    answers:[
      {label:'Rescue the boss',hint:'↑ Special · +120 pts',dir:'up',bonus:120,line:'You saw nothing.'},
      {label:'Send him to Hawaii',hint:'← Regular · 1 shield',dir:'left',shield:true,line:'Aloha, boss!'}
    ]
  },
  lunch:{
    subject:'My lunch is in transit.',
    text:'My tuna sandwich is on its way to a very confused accountant. Can you intercept it?',
    answers:[
      {label:'Put it on ice',hint:'→ Chilled · +1 heart or 80 pts',dir:'right',heal:true,line:'Lunch saved!'},
      {label:'Deliver as ordered',hint:'← Regular · +110 pts',dir:'left',bonus:110,line:'Enjoy, Dave!'}
    ]
  },
  dot:{
    subject:'The red dot is back.',
    text:'It was on my desk. Now it’s on the wall. You’re in charge until I catch it.',
    answers:[
      {label:'Cover the shift',hint:'Next 3 boxes · +40 per hit',task:'cover',line:'I run this place!'},
      {label:'Take a breather',hint:'Half speed for 5 seconds',slow:5,line:'Nice and easy.'}
    ]
  },
  overtime:{
    subject:'One tiny favor…',
    text:'I promised the board two perfect deliveries. Apparently they meant today. Help me out?',
    answers:[
      {label:'Double or nothing',hint:'2 Perfects in 3 boxes · +180 pts',task:'perfect',line:'Deal!'},
      {label:'Ask for a raise',hint:'Get 60 points now',bonus:60,line:'Paid in tuna!'}
    ]
  }
};
class Shift {
  constructor(report=()=>{},mode='story') {
    this.mode=mode;
    this.rules=MODES[mode];
    Object.assign(this,{report,time:0,lives:3,score:0,energy:0,combo:0,record:0,
      perfect:0,sorted:0,cats:0,errors:0,queue:[],next:0,serial:0,split:0,
      specialAt:0,heartSent:false,catSent:false,slowUntil:0,event:null,
      boss:null,done:false,phase:0,travel:0});
    this.mailTimes=mode==='story'?[8,34,64]:mode==='endless'?[8]:[];
    this.mailDeck=['boxed'];this.mail=null;this.delivery=null;this.mission=null;
    this.shields=0;this.jobs=0;
    this.deck=[];
    this.schedule=mode==='sprint'?[{at:7,type:'check'},{at:19,type:'gold'}]:
      (mode==='story'?[11,24,38,53,72]:[11]).map(at=>({at,type:this.drawEvent(at)}));
    if(mode==='sprint') this.phase=3;
  }
  // Draw from a shuffled bag. Reserve long challenges for the faster belt.
  drawEvent(at,previous){
    if(!this.deck.length) this.deck=Object.keys(EVENTS);
    const choices=this.deck.filter(k=>k!==previous && (at>15 || !['check','rush'].includes(k)));
    const type=pick(choices.length?choices:this.deck);
    this.deck.splice(this.deck.indexOf(type),1);
    return type;
  }
  checkInbox(){
    // Avoid cutting off a decision on the gold line or a live timed challenge.
    if(!this.mailTimes.length || this.time<this.mailTimes[0] || this.event ||
        this.front?.age>1.38 || this.split || this.front?.mod==='group')return;
    const at=this.mailTimes.shift();
    if(this.mode==='endless')this.mailTimes.push(at+39);
    if(!this.mailDeck.length)this.mailDeck=Object.keys(MEMOS).filter(k=>k!==this.lastMail);
    const key=pick(this.mailDeck);
    this.mailDeck.splice(this.mailDeck.indexOf(key),1);
    this.lastMail=key;
    this.mail={...MEMOS[key],key};
    this.report('memo',this.mail);
  }
  reply(index){
    if(!this.mail)return;
    const {key,answers}=this.mail,choice=answers[index];
    this.mail=null;
    if(!choice)return;
    if(choice.dir){
      this.delivery={...choice,key};
    }else if(choice.task){
      this.mission={task:choice.task,left:3,perfect:0,hits:0};
    }else{
      if(choice.slow)this.slowUntil=Math.max(this.slowUntil,this.time+choice.slow);
      if(choice.bonus)this.score+=choice.bonus;
    }
    return choice;
  }
  completeDelivery(item){
    const option=item.order;
    if(option.shield)this.shields++;
    if(option.heal && this.lives<3){this.lives++;return [0,'+1 HEART']}
    return [option.bonus||0,option.shield?'SHIELD!':option.heal?'FULL HP':'DELIVERED!'];
  }
  trackJob(success,perfect){
    const job=this.mission;
    if(!job)return 0;
    job.left--;
    if(success)job.hits++;
    if(perfect)job.perfect++;
    const covering=job.task==='cover';
    const bonus=covering?(success?40:0):(job.perfect>=2?180:0);
    if(!job.left||(!covering&&job.perfect>=2)){
      const passed=covering?job.hits===3:job.perfect>=2;
      if(passed)this.jobs++;
      this.report('jobEnd',covering?'The dot escaped!':passed?'Deal closed! +180':'Nice try. No penalty!');
      this.mission=null;
    }
    return bonus;
  }
  get multiplier() {return this.combo>=30?3:this.combo>=20?2.5:this.combo>=10?2:this.combo>=5?1.5:1}
  get canSkill(){return !this.done && (this.mode==='sprint'||this.time<this.rules.cutoff)}
  get slow() {return this.canSkill && this.mode!=='sprint' && (this.time<this.slowUntil || this.event?.type==='nap')}
  get front(){return this.queue[0]}
  get canSort(){return !!this.front && this.front.age>=TIMES.open}
  get onGold(){return this.canSort && Math.abs(this.front.age-TIMES.gold)<=TIMES.tolerance+1e-8}
  get interval(){
    if(this.mode==='sprint')return .94;
    if(this.mode==='endless')return [1.45,1.2,1,.9][this.phase];
    return [1.8,1.4,1.1,0.85][this.phase];
  }
  get beltSpeed(){
    if(this.slow)return .5;
    return this.mode==='endless'?1+Math.min(.65,Math.max(0,this.time-60)/180):1;
  }
  spawn(){
    const id=++this.serial;
    let type=pick(directions.slice(0,Math.min(4,2+this.phase))), mod='';
    if(this.delivery){
      type=this.delivery.dir;mod='bossMail';
    }else if(this.mode==='sprint'){
      type=directions[SPRINT[id-1]];
      if(id===12||id===24) mod='heart';
    }else if(id<=4){
      type=['left','right','left','left'][id-1];
      if(id===4) mod='group';
    }else if(this.split>0){
      this.split--;type='left';
    }else if(this.event?.type==='rush' && this.event.remaining>0){
      type='left';this.event.remaining--;mod='food';
    }else if(this.phase>=1 && !this.heartSent){
      mod='heart';this.heartSent=true;
    }else if(this.phase>=2 && !this.catSent){
      mod='cat';this.catSent=true; this.specialAt=id+3+Math.floor(Math.random()*6);
    }else if(this.specialAt && id>=this.specialAt){
      mod=pick(['cat','heart']);this.specialAt=id+10;
    }
    if(mod==='cat') type='up';
    const item={id,type,mod,age:0,base:mod==='cat'?50:TYPES[type].points};
    if(mod==='bossMail'){item.order=this.delivery;this.delivery=null}
    this.queue.push(item);
    this.report('spawn',item);
    this.next+=this.interval;
  }
  tick(dt){
    if(this.done||this.mail) return;
    this.time=Math.min(this.rules.limit,this.time+dt);
    if(this.time>=this.rules.limit){
      if(this.mode==='story'&&!this.boss?.won) this.hurt();
      this.finish();return;
    }
    if(this.mode==='story'&&this.time>=85){
      if(!this.boss) {
        const sequence=Array.from({length:4},()=>pick(directions));
        this.boss={sequence,index:0,won:false,lock:0};
        this.report('boss',this.boss);
      }
      return;
    }
    const stageTime=this.mode==='endless'?this.time*1.5:this.time;
    const phase=this.mode==='sprint'||stageTime>=70?3:stageTime>=45?2:stageTime>=20?1:0;
    if(phase!==this.phase){
      this.phase=phase;
      this.report('phase',phase);
    }
    const next=this.schedule[0];
    if(next && !next.warned && this.time>=next.at-1.35){
      next.warned=true;this.report('warn',next.type);
    }
    if(next && this.time>=next.at){
      this.event={...this.schedule.shift(),streak:0,remaining:5,catch:0,earned:0};
      if(this.mode==='endless'&&!this.schedule.length){
        const at=next.at+13;
        this.schedule.push({at,type:this.drawEvent(at,this.event.type)});
      }
      this.report('event',this.event.type);
    }
    if(this.event){
      const e=this.event;
      // Wait until all kibble parcels are resolved, even when the belt is slow.
      if(e.type==='rush' ? e.remaining===0 && !this.queue.some(i=>i.mod==='food')
        : this.time>=e.at+EVENTS[e.type][2]) this.event=null;
    }
    const conveyorDt=dt*this.beltSpeed;
    this.travel+=conveyorDt;
    for(const item of this.queue) item.age+=conveyorDt;
    if(this.front?.age>=TIMES.end) this.reject('MISSED');
    if(this.done) return;
    // Reserve the next spot for a possible split delivery.
    this.next-=conveyorDt;
    if(this.next<=0 && this.time<this.rules.cutoff){
      if(this.front?.mod==='group') this.next=0;
      else this.spawn();
    }
    this.checkInbox();
  }
  hurt(){
    this.combo=0;this.lives--;this.errors++;
    if(this.event) this.event.streak=0;
  }
  reject(why){
    const item=this.queue.shift();
    if(item.mod==='group') this.split=2;
    this.trackJob(false,false);
    if(this.shields){this.shields--;this.report('protected',item);return}
    this.hurt();
    this.report('wrong',{item,why});
    if(!this.lives) this.finish();
  }
  sort(dir){
    if(this.done||this.mail) return;
    if(this.boss){
      const b=this.boss;
      if(b.won || this.time<b.lock)return;
      if(dir!==b.sequence[b.index]) {
        b.lock=this.time+0.2;this.report('misstep');return;
      }
      if(++b.index===b.sequence.length){
        b.won=true;this.score+=300;
      }
      this.report('step',b);
      return;
    }
    if(!this.canSort) return;
    if(dir!==this.front.type){this.reject('OOPS!');return}
    const perfect=this.onGold;
    const item=this.queue.shift();
    const count=perfect && item.mod==='group'?3:1;
    if(item.mod==='group'&&!perfect) this.split=2;
    this.combo++; this.record=Math.max(this.record,this.combo);
    this.sorted+=count;
    this.perfect+=Number(perfect);
    const boost=this.event?.type==='boost';
    const full=this.energy===100;
    this.energy=Math.min(100,this.energy+(perfect?15:5)*(boost?2:1));
    let gain=Math.round(item.base*this.multiplier*(perfect?2:1))*count, extra='';
    if(item.mod==='cat'){this.cats++;extra='SAVED!'}
    if(item.mod==='heart'){
      if(this.lives===3){gain+=50;extra='FULL HP'}
      else {this.lives++; extra='+1 LIFE'}
    }
    if(count===3) extra='TRIPLE!';
    if(item.order){
      const [points,label]=this.completeDelivery(item);
      gain+=points;extra=label;this.jobs++;
    }
    gain+=this.trackJob(true,perfect);
    const e=this.event;
    if(e?.type==='check' && ++e.streak===5){
      gain+=100;this.event=null;this.report('bonus','Inspection passed! +100');
    }else if(e?.type==='fish' && ++e.catch===3){
      if(this.lives<3){this.lives++;this.report('bonus','Snack time! +1 heart')}
      else{gain+=60;this.report('bonus','Three fish! +60')}
      this.event=null;
    }else if(e?.type==='gold' && perfect){
      gain+=30;e.earned+=30;extra='GOLD!';
    }else if(boost && full){
      gain+=15;extra='POWER!';
    }
    this.score+=gain;
    this.report('hit',{item,gain,perfect,extra,count});
  }
  useSkill(){
    if(this.mail || !this.canSkill || this.energy<100 || !this.queue.length)return;
    // A manual delivery or a three-box bet must remain playable.
    if(this.mission||this.queue.some(item=>item.order))return;
    const items=this.queue.splice(0);
    let gain=0;
    for(const item of items){
      const n=item.mod==='group'?3:1;
      this.sorted+=n;gain+=item.base*n;
      if(item.mod==='cat')this.cats++;
    }
    this.score+=gain;this.energy=0;this.slowUntil=this.mode==='sprint'?0:this.time+5;
    this.report('skill',{items,gain});
  }
  finish(){
    if(this.done) return;
    this.done=true;
    const ending=this.mode==='endless'?['Off the Clock!', 'You lasted '+Math.floor(this.time)+' seconds. The boss can take it from here.']:
      this.mode==='sprint'&&this.lives?[this.perfect===30?'Purrfect Run!':'Sprint Complete!',this.perfect+' perfect hits out of 30 boxes.']:
      !this.lives?['I Quit!', 'Ginger turned in the cap. Time to sell fish.']:
      !this.boss?.won?['Overtime!', 'The boss has “just one more thing” for you.']:
      this.lives===3?['Out Early!', 'Three hearts, a tin of tuna, and a head start home.']:
      this.record>=20?['Top Cat!', 'Your picture is up on the break room wall.']:
      ['Right on Time!', 'Another shift done. Time for a nap.'];
    this.report('end',ending);
  }
}
if(typeof module!=='undefined') module.exports={Shift,TYPES,TIMES,MODES,MEMOS};
