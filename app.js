'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const game=$('#game'), board=$('#board'), panel=$('#panel'), boxes=new Map();
const prefs={
  get(key){try{return localStorage.getItem('miaosuda_'+key)}catch{return null}},
  set(key,v){try{localStorage.setItem('miaosuda_'+key,String(v))}catch{}}
};
let shift, state='home', last=0, noticeUntil=0, muted=prefs.get('mute')==='true';
let tickSecond=0;
let mode='story', soundContext, tip='', talkUntil=0;
const highScore=k=>Math.max(0,Number(prefs.get(MODES[k].key))||0);
let best=highScore(mode);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const mobile=matchMedia('(max-aspect-ratio: 1/1)');
const pad2=n=>String(n).padStart(2,'0');
function txt(el,value){if(el.textContent!==String(value))el.textContent=value}
function audioStart(){
  if(muted)return;
  try{
    soundContext??=new AudioContext();
    if(soundContext.state==='suspended') soundContext.resume().catch(()=>{});
  }catch{}
}
function chime(notes,volume=.06,wave='sine'){
  if(muted||!soundContext)return;
  const ctx=soundContext;
  notes.forEach((frequency,i)=>{
    const t=ctx.currentTime+i*.085,osc=ctx.createOscillator(),amp=ctx.createGain();
    osc.type=wave;osc.frequency.value=frequency;
    amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(volume,t+.009);
    amp.gain.exponentialRampToValueAtTime(.0001,t+.21);
    osc.connect(amp);amp.connect(ctx.destination);osc.start(t);osc.stop(t+.23);
  });
}
function soundIcon(){
  const b=$('#sound');
  b.classList.toggle('muted',muted);
  b.setAttribute('aria-label',muted?'Unmute':'Mute');
  b.title=b.getAttribute('aria-label');
}
function mute(){
  muted=!muted;prefs.set('mute',muted);soundIcon();audioStart();chime([587,880]);
}
$('#sound').onclick=mute;soundIcon();
if(!document.fullscreenEnabled)$('#full').hidden=true;
$('#full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{$('#full').hidden=true}
};
function dialog(title,html,actions){
  txt($('#heading'),title);
  $('#detail').innerHTML=html;
  $('#actions').replaceChildren();
  for(const [label,action] of actions){
    const button=document.createElement('button');
    button.className=$('#actions').children.length?'minor':'primary';
    button.textContent=label;button.onclick=action;$('#actions').append(button);
  }
  if(!panel.open)panel.showModal();
  $('#actions button').focus({preventScroll:true});
}
function home(){
  panel.close();state='home';game.dataset.screen='home';
  $('#cover').hidden=false;$('#menu').hidden=false;board.hidden=true;$('#mobile').hidden=true;
  txt($('.bestValue'),best);txt($('#choose span'),MODES[mode].title);shift=null;
}
const crew=createCrew($('#crew'));
function chooseMode(){
  state='modes';
  const options=Object.entries(MODES).map(([k,m])=>
    '<button class="modeOption" data-mode="'+k+'" aria-pressed="'+(mode===k)+'"><strong>'+m.title+
    '</strong><em>'+m.tag+'</em><b>Best '+highScore(k)+'</b><small>'+m.desc+'</small></button>').join('');
  dialog('Choose a Shift',options,[['Main Menu',home]]);
  for(const btn of all('.modeOption')){
    btn.onclick=()=>{
      mode=btn.dataset.mode;
      best=highScore(mode);home();
      $('#start').focus({preventScroll:true});
    };
  }
  $('.modeOption[aria-pressed=true]').focus({preventScroll:true});
}
function howTo(){
  state='guide';
  const help=`<p>When the front parcel enters the gold zone, tap its bin or press the matching key. <strong>Hit the center line for double points!</strong></p>
  <div class="keygrid">${directions.map(k=>{const d=TYPES[k];return '<span>'+d.arrow+' '+d.label+' ('+d.key+')</span>'}).join('')}</div>
  <p>A miss costs a heart. Heart stickers heal you. ${mode==='sprint'?'':'Send cats up. A perfect hit sorts all three boxes in a bundle.'}</p>
  <p>At full charge, tap the paw or press Space to clear the belt. ${mode==='story'?'In the last 5 seconds, follow the arrows to open the final parcel.':MODES[mode].desc}</p>`;
  dialog('How to Play',help+(mode==='sprint'?'':'<p>Boss Mail pauses your shift. Reply with 1 or 2, or press Esc to skip. Sort marked boxes by hand.</p>'),[['Clock In',start],['Main Menu',home]]);
}
function start(){
  panel.close();document.activeElement?.blur();audioStart();chime([392,523,659,784]);
  boxes.clear();$('#parcels').replaceChildren();$('#effects').replaceChildren();
  for(const id of ['#boss','#combo','#event','#notice'])$(id).hidden=true;
  noticeUntil=0;tip='';board.className='';game.dataset.screen='play';
  $('#menu').hidden=true;$('#cover').hidden=true;board.hidden=false;$('#mobile').hidden=false;
  tickSecond=-1;talkUntil=0;$('#talk').hidden=true;
  crew.reset();shift=new Shift(report,mode);state='playing';last=performance.now();
  shift.tick(0);
  notice(mode==='story'?'Wait for gold, then go left ←':mode==='sprint'?'30 boxes! First one goes left ←':'Endless shift! First one goes left ←',1.6);
  render();
}
const inbox=$('#mail');
function readMail(memo){
  state='mail';
  txt($('#mailSubject'),memo.subject);txt($('#mailBody'),memo.text);
  for(const [i,button] of all('#mail [data-answer]').entries()){
    txt(button.querySelector('span'),memo.answers[i].label);
    txt(button.querySelector('small'),memo.answers[i].hint);
  }
  inbox.dataset.memo=memo.key;
  inbox.showModal();
  // Keep Space from accepting a reply when the player intended to use the skill.
  inbox.querySelector('h2').tabIndex=-1;
  inbox.querySelector('h2').focus({preventScroll:true});
  chime([784,1175,988],.068);
}
function answerMail(index){
  if(state!=='mail')return;
  const option=shift.reply(index);
  inbox.close();document.activeElement?.blur();
  state='playing';last=performance.now();
  if(option){
    if(option.dir)notice('Watch for the marked box! '+TYPES[option.dir].arrow,1.45);
    else if(option.bonus)flash('RAISE! +'+option.bonus);
    say(option.dir?'On it!':option.line);
    chime([587,784]);
  }else say('Left on read.');
  render();
}
for(const btn of all('#mail [data-answer]'))btn.onclick=()=>answerMail(Number(btn.dataset.answer));
$('#skipMail').onclick=()=>answerMail();
inbox.addEventListener('cancel',event=>{event.preventDefault();answerMail()});

function pause(){
  if(state!=='playing')return;
  state='pause';
  dialog('On Break',`<p>${MODES[mode].title} / ${shift.sorted} sorted / ${shift.score} pts</p>
   <p>Arrows or WASD to sort. Space for Paw Storm.<br>Press P or Esc to resume.</p>`,[
    ['Resume',resume],[muted?'Sound On':'Sound Off',e=>{mute();txt(e.target,muted?'Sound On':'Sound Off')}],['Restart',start],['Main Menu',home]]);
}
function resume(){
  if(state!=='pause')return;
  panel.close();document.activeElement?.blur();state='playing';last=performance.now();audioStart();
}
function settle([title,caption]){
  state='over';
  const record=shift.score>best;
  if(record){best=shift.score;prefs.set(MODES[mode].key,best)}
  const rows=[['Time on shift',Math.ceil(shift.time)+'s'],['Parcels sorted',shift.sorted],['Perfect hits',shift.perfect],
    ['Best combo',shift.record],['Cats rescued',shift.cats],['Mistakes',shift.errors],['Best score',best]];
  if(shift.jobs)rows.splice(5,0,['Boss jobs done',shift.jobs]);
  dialog(title,`<p>${caption}</p><strong>Pay slip / ${shift.score} pts ${record?' / New best!':''}</strong>`+
    rows.map(([a,b])=>'<div class="line">'+a+'<b>'+b+'</b></div>').join(''),
    [['Play Again',start],['Clock Out',home]]);
  chime(shift.lives?[523,659,784,1046]:[330,277,196]);
}
$('#choose').onclick=chooseMode;$('#start').onclick=start;$('#guide').onclick=howTo;$('#pause').onclick=pause;
panel.addEventListener('cancel',e=>{e.preventDefault();if(state==='pause')resume();else home()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('blur',pause);

function notice(message,duration=1.45){
  noticeUntil=shift.time+duration;tip=message;
  txt($('#notice'),message);$('#notice').hidden=false;
}
function say(line,seconds=1.4){
  talkUntil=shift.time+seconds;
  txt($('#talk'),line);$('#talk').hidden=false;
}
function flash(text,bad=false){
  const node=document.createElement('div');
  node.className='word'+(bad?' bad':'');node.textContent=text;
  $('#effects').append(node);
  node.onanimationend=()=>node.remove();
  if(reduced.matches){node.style.setProperty('animation','none','important');node.style.transform='translate(-50%,0)';setTimeout(()=>node.remove(),480)}
}
function pulse(el,frames=[{scale:1},{scale:1.15},{scale:1}],ms=210){
  if(!reduced.matches) el.animate(frames,{duration:ms,easing:'ease-out'});
}
function stars(x,y,n=7){
  if(reduced.matches)return;
  for(let i=0;i<n;i++){
    const star=document.createElement('i');star.className='spark';star.textContent=i%2?'✦':'★';
    star.style.left=x+'%';star.style.top=y+'%';$('#effects').append(star);
    const a=i*Math.PI*2/n;
    star.animate([{transform:'scale(.4)'},{transform:'translate('+Math.cos(a)*9+'cqw,'+Math.sin(a)*7+'cqw) rotate(115deg)',opacity:0}],{duration:440}).onfinish=()=>star.remove();
  }
}
const destinations={left:[15,57],right:[85,57],up:[50,14],down:[50,89]};
function pawStorm(){
  if(reduced.matches)return;
  for(const side of [-1,1]){
    const arm=document.createElement('div');
    arm.className='storm';
    arm.innerHTML='<svg viewBox="0 0 220 330"><path d="M35 330V151C-16 127 7 45 46 63C37 15 78 5 97 37C109 4 170 21 159 62C214 29 234 130 176 151V330" stroke="#4f2413" fill="#ffa83d" stroke-width="7"/><path d="M38 151C-14 124 6 45 48 68C39 17 77 11 98 44C116 5 166 30 155 70C212 32 227 130 173 151V187L131 174 100 191 82 172 38 185Z" fill="#fff3cc"/><path fill="#d55b1a" d="M38 218L119 237 38 249ZM173 256L92 273 173 293Z"/><use href="#paw" x="50" y="42" width="114" height="114" color="#ff8471"/></svg>';
    $('#effects').append(arm);
    const pose=(x,y,r)=>({transform:'translate('+side*x+'cqw,'+y+'cqw) rotate('+side*r+'deg)'});
    arm.animate([pose(34,24,30),pose(12,-9,4),pose(5,-15,-18),pose(10,26,20)],{duration:720,easing:'ease-out'}).onfinish=()=>arm.remove();
  }
}
function send(item,success){
  const node=boxes.get(item.id);if(!node)return;
  boxes.delete(item.id);
  if(reduced.matches){node.remove();return}
  const [x,y]=success?destinations[item.type]:[50,86];
  const top=parseFloat(node.style.top)||65;
  node.style.zIndex=8;
  node.animate([
    {left:'50%',top:top+'%',transform:'translate(-50%,-50%)'},
    {left:((50+x)/2)+'%',top:((top+y)/2-(success?10:0))+'%',transform:'translate(-50%,-50%) rotate('+(x<50?-12:12)+'deg) scale(.84)',offset:.5},
    {left:x+'%',top:y+'%',transform:'translate(-50%,-50%) scale(.12)',opacity:.25}
  ],{duration:success?255:185,easing:'ease-in'}).onfinish=()=>node.remove();
}
function shake(){
  board.classList.remove('shake');void board.offsetHeight;board.classList.add('shake');
}
board.addEventListener('animationend',e=>{if(e.target===board)board.classList.remove('shake')});
function drawSeal(boss){
  $('#seal').innerHTML=boss.won?'<strong>DENIED!</strong>':boss.sequence.map((k,i)=>
   '<b class="'+(i<boss.index?'passed':i===boss.index?'next':'')+'">'+TYPES[k].arrow+'</b>').join('');
  txt($('#boss h2'),boss.won?'Weekend overtime?':'One Last Parcel');
  txt($('#boss p'),boss.won?'Parcel opened! +300':'Press the arrows in order!');
}
function report(name,data){
  if(['hit','wrong','skill','step','misstep','bonus'].includes(name))
    crew.cue(name==='hit'&&data.perfect?'perfect':name,shift.time);
  switch(name){
    case 'memo':readMail(data);break;
    case 'protected':
      send(data,false);say('Saved!');flash('SHIELD!');chime([784,659]);break;
    case 'jobEnd':notice(data);break;
    case 'spawn':{
      const node=drawBox(data);boxes.set(data.id,node);$('#parcels').prepend(node);
      if(data.mod==='group'){
        for(const offset of [-1,1]){
          const copy=node.querySelector('svg:not(.bundle)').cloneNode(true);
          copy.querySelector('defs').remove();
          copy.classList.add('bundle');
          copy.style.transform='translate('+offset*29+'%,-16%) rotate('+offset*12+'deg) scale(.79)';
          node.prepend(copy);
        }
      }
      if(data.mod==='group')notice('Perfect hit = all 3 boxes!',1.7);
      if(data.mod==='cat')notice('Cat on board! Send up ↑',1.48);
      break;
    }
    case 'phase':
      notice(['','Fragile parcels go down ↓','Special parcels go up ↑',mode==='endless'?'Next load! Picking up speed':'Last truck! Hang in there!'][data],2);
      chime([523,659,784]);break;
    case 'warn':notice('Up next: '+EVENTS[data][0],1.32);break;
    case 'event':
      say({nap:'My turn next!',check:'Act busy!',rush:'More kibble?!',gold:'Shiny!',fish:'Tuna time!',boost:'Power up!'}[data]);
      chime([392,587,784]);break;
    case 'bonus':notice(data);chime([660,880,990]);break;
    case 'hit':{
      const {item,gain,perfect,extra,count}=data;
      if(item.order)say(item.order.line);
      else if(count===3)say('Triple stamp!');
      else if(item.mod==='cat')say('Got you!');
      else if(shift.combo%10===0)say(pick(['Hot paws!','Tuna for me!','Too fast!']));
      else if(shift.energy===100&&!$('#skill').classList.contains('charged'))say('Paw Storm!');
      send(item,true);flash((extra||(perfect?'PERFECT!':'GOOD'))+' +'+gain);
      stars(...destinations[item.type],perfect?9:4);
      const tone=523*2**(Math.min(shift.combo,12)/12);
      chime(perfect?[tone,tone*1.5]:[tone]);
      pulse($('#score'));pulse($('#combo'));break;
    }
    case 'wrong':
      say(shift.lives===1?'Last heart!':'Oops!');send(data.item,false);shake();flash(data.why+' '+TYPES[data.item.type].arrow,true);
      chime([160,103],.07,'triangle');break;
    case 'skill':
      for(const item of data.items)send(item,true);
      pawStorm();stars(50,60,15);flash('PAW STORM! +'+data.gain);chime([392,523,659,784,1046]);
      break;
    case 'boss':
      $('#effects').replaceChildren();$('#boss').hidden=false;$('#notice').hidden=true;drawSeal(data);chime([262,330,392]);break;
    case 'misstep':shake();chime([160],.1,'triangle');break;
    case 'step':
      drawSeal(data);chime(data.won?[659,784,1046]:[392+data.index*110]);stars(50,35);break;
    case 'end':settle(data);break;
  }
}
const controls={};
for(const dir of directions){
  const type=TYPES[dir];controls[dir]=[];
  for(const region of ['#targets','#pad']){
    const btn=document.createElement('button');
    btn.dataset.dir=dir;btn.dataset.arrow=type.arrow;
    btn.setAttribute('aria-label',type.arrow+type.label);
    if(region==='#pad')btn.textContent=type.arrow+' '+type.label;
    $(region).append(btn);controls[dir].push(btn);
    btn.onclick=()=>sortParcel(dir);
  }
}
function sortParcel(dir){
  if(state!=='playing')return;
  if(!shift.canSort && !shift.boss && shift.time<8)notice('Wait for the gold zone!',.54);
  for(const btn of controls[dir]){
    btn.classList.add('press');setTimeout(()=>btn.classList.remove('press'),165);
  }
  shift.sort(dir);render();
}
function skill(){
  if(state!=='playing'||!shift.canSkill)return;
  if(shift.mission||shift.queue.some(item=>item.order))notice('By paw only! Finish the job first.',1);
  else if(shift.energy!==100)notice('Charge '+shift.energy+'% • Perfect hits charge faster',1.2);
  else if(!shift.queue.length)notice('Wait for a parcel first',.85);
  else shift.useSkill();
  render();
}
$('#skill').onclick=$('#mobileSkill').onclick=skill;
function purr(){
  if(muted||!soundContext)return;
  const ctx=soundContext, tone=ctx.createOscillator(),flutter=ctx.createOscillator();
  const level=ctx.createGain(),depth=ctx.createGain(),envelope=ctx.createGain(),t=ctx.currentTime;
  tone.type='triangle';tone.frequency.setValueAtTime(126,t);tone.frequency.exponentialRampToValueAtTime(98,t+.56);
  flutter.frequency.value=24;level.gain.value=.55;depth.gain.value=.44;
  flutter.connect(depth).connect(level.gain);
  envelope.gain.setValueAtTime(.001,t);envelope.gain.linearRampToValueAtTime(.17,t+.08);
  envelope.gain.exponentialRampToValueAtTime(.001,t+.69);
  tone.connect(level).connect(envelope).connect(ctx.destination);
  tone.start(t);flutter.start(t);tone.stop(t+.7);flutter.stop(t+.7);
}
function tease(who){
  if(state!=='playing'||shift.boss)return;
  crew.cue(who,shift.time);
  if(who==='pet'){say(pick(['Prrrrr!','Tuna, please!','More pats!']));purr()}
  else{say(pick(['Act natural!','He saw that!','Uh-oh…']));chime([330,247],.06,'triangle')}
}
$('#pet').onclick=()=>tease('pet');
$('#prod').onclick=()=>tease('prod');
const bindings={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down',ArrowUp:'up',KeyA:'left',KeyD:'right',KeyS:'down',KeyW:'up'};
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
  const key=e.code;
  if(state==='mail'){
    if(['Digit1','Digit2','Numpad1','Numpad2'].includes(key)){
      e.preventDefault();if(!e.repeat)answerMail(Number(key.slice(-1))-1);
    }else if(bindings[key]||key==='Space')e.preventDefault();
    return;
  }
  if(state==='playing'&&(bindings[key]||['KeyP','Escape','Space'].includes(key))){
    e.preventDefault();if(e.repeat)return;
    if(key==='KeyP'||key==='Escape')pause();
    else if(key==='Space')skill();
    else sortParcel(bindings[key]);
  }else if(!e.repeat&&state==='pause'&&key==='KeyP'){e.preventDefault();resume()}
  else if(!e.repeat&&state==='home'&&['Space','Enter'].includes(key)&&document.activeElement===document.body){e.preventDefault();start()}
});
$('#lives').innerHTML='<svg><use href="#life"/></svg>'.repeat(3);
const hearts=all('#lives svg'),timer=$('#timer b'),score=$('#score'),msg=$('#event');
function render(){
  const g=shift;
  if(!g)return;
  crew.render(g,reduced.matches);
  const chasing=g.mission?.task==='cover';
  $('#laserDot').hidden=!chasing;
  if(chasing&&!reduced.matches){
    $('#laserDot').style.left=72+6*Math.sin(7*g.time)+'%';
    $('#laserDot').style.top=17+5*Math.sin(9*g.time)+'%';
  }
  const packed=g.mail?.key==='boxed'||g.delivery?.key==='boxed'||g.queue.some(i=>i.order?.key==='boxed');
  board.classList.toggle('bossAway',!!packed);
  $('#prod').disabled=!!packed;
  const timed=Number.isFinite(g.rules.limit);
  const seconds=timed?Math.ceil(g.rules.limit-g.time):Math.floor(g.time);
  $('#talk').hidden=g.time>=talkUntil || !!g.boss;
  $('#tracks').style.setProperty('--offset',g.travel%1);
  $('#tracks').hidden=!!g.boss;
  if(seconds!==tickSecond){
    tickSecond=seconds;
    if(timed && seconds>0 && seconds<=10 && !g.boss?.won)chime([seconds>5?560:760],.027,'triangle');
  }
  txt(timer,pad2(Math.floor(seconds/60))+':'+pad2(seconds%60));
  $('#timer').classList.toggle('urgent',timed && seconds<=10);
  txt(score,String(g.score).padStart(5,'0'));
  hearts.forEach((el,i)=>el.classList.toggle('lost',g.lives<=i));
  $('#sunset').style.opacity=Math.max(0,(g.time-44)/60);
  for(const item of g.queue){
    const el=boxes.get(item.id),age=item.age;
    el.style.top=(18+22.5*age)+'%';
    el.style.width=(9.3+age*4.05)+'%';
    el.style.opacity=Math.min(age*6,1);
    el.classList.toggle('active',item===g.front&&g.onGold);
  }
  board.classList.toggle('ready',g.canSort);
  board.classList.toggle('gold',g.onGold);
  const f=g.front, teach=f&&(f.id<=4||f.mod==='cat'||f.order);
  for(const dir of directions){
    const lit=!!(g.canSort&&teach&&dir===f.type);
    for(const btn of controls[dir])btn.classList.toggle('hint',lit);
  }
  $('#combo').hidden=g.combo<2;
  txt($('#combo strong'),g.combo);txt($('#combo small'),'× '+g.multiplier);
  $('#skill b').style.width=g.energy+'%';
  txt($('#mobileSkill b'),g.energy+'%');
  for(const btn of [$('#skill'),$('#mobileSkill')]){
    btn.classList.toggle('charged',g.energy===100&&g.canSkill);
    btn.disabled=!g.canSkill;
  }
  if(g.time>=noticeUntil)$('#notice').hidden=true;
  if(g.mode==='story'&&g.time>=82&&!g.boss&&!g.front&&g.queue.length===0&&noticeUntil<82)notice('Get ready to follow the arrows!',85-g.time);
  let eventText='',eventLine='';
  $('#shield').hidden=!g.shields;
  txt($('#shield b'),g.shields>1?g.shields:'');
  const e=g.event;
  if(e){
    const [title,hint,duration]=EVENTS[e.type];
    const timer=duration?' '+Math.ceil(e.at+duration-g.time)+'s':'';
    const detail={
      check:'Streak '+e.streak+'/5 • +100 pts',
      fish:'Sort '+e.catch+'/3 • '+(g.lives<3?'+1 heart':'+60 pts'),
      gold:'Perfect +30 • Earned '+e.earned,
      boost:g.energy===100?'Full charge • +15 per hit':hint,
      rush:'Kibble ← • '+(e.remaining+g.queue.filter(i=>i.mod==='food').length)+' left'
    }[e.type]||hint;
    eventText=title+timer+'<small>'+detail+'</small>';
    eventLine=title+timer+' / '+detail;
  }else if(g.slow)eventLine=eventText='Paw Storm • Slow motion';
  const delivery=g.queue.find(item=>item.order);
  if(delivery||g.mission){
    const job=g.mission;
    const headline=delivery?(delivery.order.key==='boxed'?'Boss in a Box':'Lunch Run'):
      job.task==='cover'?'Acting Manager':'Double or Nothing';
    const task=delivery?'Send to '+TYPES[delivery.type].label+' '+TYPES[delivery.type].arrow:
      job.task==='cover'?job.left+' left • +40 per hit':job.perfect+'/2 Perfect • '+job.left+' left';
    eventText=headline+'<small>'+task+'</small>';
    eventLine=headline+' / '+task;
  }
  if(msg.innerHTML!==eventText)msg.innerHTML=eventText;
  msg.hidden=!eventText;
  if(msg.dataset.type!==(e?.type||''))msg.dataset.type=e?.type||'';
  txt($('#mobileEvent'),eventLine||MODES[g.mode].title+' / '+g.sorted+' sorted');
  if(g.boss) $('.meter i').style.width=(90-g.time)*20+'%';
  if(mobile.matches){
    const label=f?(f.mod==='cat'?'Rescue':TYPES[f.type].label):'';
    let hint=g.canSort?(g.onGold?'Now! ':'Sort ')+TYPES[f.type].arrow+' '+label:
      !$('#notice').hidden?tip:'Wait for the gold zone';
    if(g.boss)hint=g.boss.won?'Parcel opened!':'Follow '+g.boss.sequence.slice(g.boss.index).map(k=>TYPES[k].arrow).join(' ');
    txt($('#mobileHint'),hint);
  }
}
function loop(now){
  if(state==='playing'){
    let delta=Math.max(0,(now-last)/1000);last=now;
    if(delta>1)pause();
    while(state==='playing'&&delta>0){
      const part=Math.min(1/60,delta);shift.tick(part);delta-=part;
    }
    render();
  }
  requestAnimationFrame(loop);
}
home();requestAnimationFrame(loop);
