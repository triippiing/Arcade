import{t as e}from"./glass-Nj1iwhgO.js";var t=`
#playtest { position: fixed; z-index: 6; left: 50%; translate: -50% 0; bottom: max(12px, env(safe-area-inset-bottom));
  display: flex; align-items: center; gap: 8px; padding: 6px 8px 6px 14px; border-radius: 999px;
  font: var(--weight-regular) var(--type-small)/1 var(--font); color: var(--text-2); white-space: nowrap; }
#playtest[hidden] { display: none; }
#playtest label { display: flex; align-items: center; gap: 8px; }
#playtest select { font: inherit; color: var(--text); background: var(--icon-well); border: 0;
  border-radius: 999px; padding: 6px 10px; }
#playtest .btn { border-radius: 999px; padding-block: 6px; min-height: 0; }
/* Top right, under the calendar's scene switch and the build's sound button, clear of the door's Skip (bottom right). */
#arcade-link { position: fixed; z-index: 6; right: max(16px, env(safe-area-inset-right)); top: calc(max(16px, env(safe-area-inset-top)) + 80px);
  padding: 8px 14px; border-radius: 999px; color: var(--text); text-decoration: none;
  font: var(--weight-medium, 500) var(--type-small)/1 var(--font); }
#arcade-link:focus-visible { box-shadow: var(--focus-ring); outline: none; }
@media (max-width: 599.98px) {
  #playtest { left: 12px; right: 12px; translate: none; justify-content: center; flex-wrap: wrap; border-radius: 16px; }
  /* Phones: in the calendar's top bar, left of the scene button; off the calendar the step strip has the top, so it waits. */
  #arcade-link { top: max(16px, env(safe-area-inset-top)); right: calc(max(16px, env(safe-area-inset-right)) + 56px); padding: 12px 14px; }
  #arcade-link.off-calendar { display: none; }
}`,n=Array.from({length:17},(e,t)=>8+t),r=[`Sun`,`Mon`,`Tue`,`Wed`,`Thu`,`Fri`,`Sat`];function i(i,a=()=>new Date){let o=document.createElement(`style`);o.textContent=t,document.head.append(o);let s=document.createElement(`div`);s.id=`playtest`,s.className=`glass`,s.setAttribute(`role`,`region`),s.setAttribute(`aria-label`,`Playtest`);let c=document.createElement(`label`);c.append(`Playtest date`);let l=document.createElement(`select`);l.name=`playtest-date`;let u=document.createElement(`option`);u.value=`today`;let d=a();u.textContent=`Today (${d.getDate()} ${d.toLocaleString(`en-GB`,{month:`short`})})`,l.append(u);for(let e of n){let t=document.createElement(`option`);t.value=String(e),t.textContent=`${r[new Date(2026,11,e).getDay()]} ${e} Dec`,l.append(t)}c.append(l);let f=e(`Today`),p=e(`Reset progress`);s.append(c,f,p),document.body.append(s);let m;l.addEventListener(`change`,()=>{m=l.value===`today`?void 0:{day:Number(l.value),at:a().getTime()},i.changed()}),f.addEventListener(`click`,()=>{l.value=`today`,m=void 0,i.changed()}),p.addEventListener(`click`,()=>{confirm(`Reset all progress? Every built door is cleared.`)&&i.reset()});let h=document.createElement(`a`);return h.id=`arcade-link`,h.className=`glass`,h.href=`../../`,h.textContent=`← Arcade`,document.body.append(h),{el:s,now(){return m?new Date(new Date(2026,11,m.day,12).getTime()+(a().getTime()-m.at)):a()},shown(e){s.hidden=!e,h.classList.toggle(`off-calendar`,!e)}}}export{i as playtestBar};