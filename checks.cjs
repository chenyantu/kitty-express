// Run the optional offline checks with node checks.cjs.
const assert = require('node:assert/strict');
const {Shift}=require('./shift.js');
function play(s,until,move=g=>g.sort(g.front.type)){
  while(!s.done && s.time<until){
    if(s.mail)s.reply(-1);
    s.tick(1/60);
    if(s.onGold)move(s);
  }
  return s;
}
const story=play(new Shift(),85.2);
assert.equal(story.lives,3);
assert.equal(story.queue.length,0);
const before=story.score;
story.boss.sequence.forEach(dir=>story.sort(dir));
assert.equal(story.score,before+300);
play(story,90);
assert(story.done && story.boss.won);
const overtime=play(new Shift(),90);
assert(!overtime.boss.won && overtime.lives===2);
const missed=play(new Shift(),7,()=>{});
assert(missed.done && missed.lives===0 && missed.errors===3);
const trio=play(new Shift(),7.6);
assert.equal(trio.score,120);
assert.equal(trio.sorted,6);
const split=play(new Shift(),7.7,g=>{if(g.front.id!==4)g.sort(g.front.type)});
split.schedule=[];
split.sort('left');
assert.equal(split.split,2);
play(split,11.6,g=>{assert.equal(g.front.type,'left');g.sort('left')});
assert.equal(split.sorted,6);
for(let i=0;i<3;i++){
  const sprint=play(new Shift(undefined,'sprint'),30);
  assert(sprint.done && sprint.sorted===30 && sprint.perfect===30);
  assert.equal(sprint.score,2050);
  assert.equal(sprint.boss,null);
}
const endless=play(new Shift(undefined,'endless'),181);
assert(!endless.boss && !endless.done && endless.time>180);
assert(endless.front);
endless.useSkill();
assert(endless.slow && !endless.front && endless.energy===0);
play(endless,202,()=>{});
assert(endless.done && endless.lives===0);
console.log('All three shifts passed scoring, ending, bundle and skill checks.');
for(let i=0;i<50;i++){
  const seen=[];
  const g=new Shift((name,data)=>{if(name==='event')seen.push(data)});
  assert.deepEqual(g.schedule.map(s=>s.at),[11,24,38,53,72]);
  play(g,84);
  assert.equal(new Set(seen).size,5);
  assert.equal(g.event,null);
}
const triggers=[];
const survival=new Shift(name=>{if(name==='event')triggers.push(Math.floor(survival.time))},'endless');
play(survival,100);
assert.deepEqual(triggers,[11,24,37,50,63,76,89]);
const marathon=new Shift(undefined,'endless');
marathon.schedule=[];play(marathon,185);
assert.equal(marathon.beltSpeed,1.65);
for(const type of ['check','fish','gold','boost','nap','rush']){
  const g=new Shift();
  g.schedule=[{at:0,type}];
  g.tick(0);
  if(type==='fish')g.lives=2;
  if(type==='nap')assert.equal(g.beltSpeed,.5);
  play(g,2.1);
  if(type==='boost')assert.equal(g.energy,30);
  if(type==='gold')assert.equal(g.score,50);
  if(type==='fish'){play(g,6);assert.equal(g.lives,3)}
}
console.log('Event schedule, rewards and speed cap verified.');

// Exercise both choices for each message, plus dismiss and repeated input.
for(const key of Object.keys(require('./shift').MEMOS)){
  for(const answer of [-1,0,1]){
    const g=new Shift();
    g.schedule=[];g.mailDeck=[key];g.mailTimes=[8];
    play(g,8.01);
    assert(g.mail?.key===key);
    const before=JSON.stringify(g);
    g.tick(10);g.sort('up');g.useSkill();
    assert.equal(JSON.stringify(g),before);
    const choice=g.reply(answer);
    assert(!g.mail);assert.equal(g.reply(0),undefined);
    if(answer<0){assert(!g.delivery&&!g.mission);continue}
    if(choice.dir){
      for(let i=0;i<500&&!g.front?.order;i++){
        g.tick(1/60);if(g.onGold&&!g.front.order)g.sort(g.front.type);
      }
      assert.equal(g.front.type,choice.dir);
      g.energy=100;g.useSkill();assert(g.front.order);
      if(choice.heal)g.lives=2;
      while(!g.onGold)g.tick(1/60);
      const s=g.score;g.sort(g.front.type);
      assert.equal(g.jobs,1);
      if(choice.heal)assert.equal(g.lives,3);
      if(choice.shield){
        assert.equal(g.shields,1);const c=g.combo;
        while(g.shields)g.tick(.02);
        assert.equal(g.lives,3);assert.equal(g.combo,c);
      }
      if(choice.bonus)assert(g.score>=s+choice.bonus);
    }else if(choice.task){
      const levels=[];g.report=(n,d)=>{if(n==='jobEnd')levels.push(d)};
      play(g,16);assert.equal(g.mission,null);assert.equal(g.jobs,1);assert.equal(levels.length,1);
    }else if(choice.slow)assert.equal(g.beltSpeed,.5);
    else assert.equal(g.score,120+choice.bonus);
  }
}
for(const mode of ['story','endless','sprint']){
  const inbox=[];
  const g=new Shift((type,m)=>{if(type==='memo')inbox.push(m.key)},mode);
  play(g,100);
  if(mode==='sprint')assert.equal(inbox.length,0);
  else{assert.equal(inbox[0],'boxed');assert.equal(inbox.length,3);assert.equal(new Set(inbox).size,3)}
}
console.log('Boss Mail: choices, pause, skip, shield and scheduling passed.');
