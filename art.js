'use strict';
// Each parcel has its own SVG. The front symbol indicates the destination.
const marks={
  left:'<path d="M-26-13 0-26 26-13 26 13 0 27-26 13ZM0 27V0L-26-13M0 0L26-13M-13-20 13-7" stroke="#693b20" stroke-width="5" fill="#ffda93"/>',
  right:[0,60,120,180,240,300].map(r=>'<path transform="rotate('+r+')" d="M0 0V-27M-9-20 0-13 9-20" fill="none" stroke="#fffceb" stroke-width="6"/>').join(''),
  down:'<path fill="#fff5db" d="M-21-25H21L20-11Q19 5 3 9V21H16V26H-16V21H-3V9Q-18 5-20-11Z"/><path d="M3-25-4-14 4-14-4-4" fill="none" stroke="#dc4937" stroke-width="3"/>',
  up:'<path d="M0-30 32 24H-32Z" stroke="#271914" stroke-width="4" fill="#ffcf32"/><path d="M0-10V4M0 14v1" stroke="#342016" stroke-width="7"/>',
  cat:'<path d="M-29 2-29-26-12-17Q0-21 12-17L29-26 29 1C33 34-34 34-29 2" fill="#bfb7ae" stroke="#482b24" stroke-width="4"/><path d="M-13-4v3M13-4v3M-7 8q4 4 7 0 4 4 7 0" fill="none" stroke="#351b12" stroke-width="4"/>'
};
function parcelSVG(item) {
  const [main,dark,light]=TYPES[item.type].paint;
  const mark=marks[item.mod==='cat'?'cat':item.type];
  return `<svg viewBox="0 0 200 142" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round">
   <defs><pattern id="dot${item.id}" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#5d2912" opacity=".32"/></pattern></defs>
   <path d="M6 43L23 11Q25 7 32 7H169Q178 7 180 12L195 42L191 126Q191 134 184 134H16Q8 134 8 127Z" stroke="#372118" stroke-width="6" fill="${light}"/>
   <path d="M6 44Q48 41 194 43L191 126Q191 134 184 134H16Q8 134 8 127Z" fill="${main}" stroke="#43281c" stroke-width="3"/>
   <path d="M11 111L189 80 188 129H12Z" fill="url(#dot${item.id})"/>
   <path d="M10 46L22 52 22 122 177 126 182 58 193 44 189 127Q189 132 181 132H15Q10 132 10 125Z" fill="${dark}" opacity=".65"/>
   <path d="M12 45L36 45M45 45H180M21 30L30 14H53" stroke="#fffbe8" stroke-width="4" fill="none"/>
   <path d="M88 7L84 43 85 62 90 60 98 63 106 60 115 62 115 43 112 7" fill="#fff3d3" opacity=".75" stroke="#64391c" stroke-width="1.6"/>
   <path d="M125 15H165L171 34H127Z" fill="#fff6da"/><path d="M134 20H160M135 25H149M136 30H160" stroke="#704430" stroke-width="2"/>
   <g transform="translate(100,94)">${mark}</g>
   ${item.mod==='heart'?'<use href="#life" x="143" y="36" width="51" height="49" color="#ff4047" stroke="#fff2ce" stroke-width="3"/>':''}
  </svg>`;
}
function drawBox(item) {
  const box=document.createElement('div');
  box.className='box';
  box.innerHTML=parcelSVG(item);
  if(item.mod==='group')box.insertAdjacentHTML('beforeend','<em>Bulk ×3</em>');
  if(item.mod==='cat')box.insertAdjacentHTML('beforeend','<em>↑ Rescue</em>');
  if(item.mod==='food')box.insertAdjacentHTML('beforeend','<em>← Kibble</em>');
  if(item.order){
    box.classList.add('priority');
    const isBoss=item.order.key==='boxed';
    if(isBoss)box.insertAdjacentHTML('beforeend','<svg class="inBox" viewBox="0 0 190 172"><use href="#mailCat"/></svg>');
    box.insertAdjacentHTML('beforeend','<em>'+TYPES[item.type].arrow+(isBoss?' BOSS':' LUNCH')+'</em>');
  }
  box.setAttribute('aria-label',TYPES[item.type].label);
  return box;
}
