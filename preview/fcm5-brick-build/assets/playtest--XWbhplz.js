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
}`,n=Array.from({length:17},(e,t)=>8+t),r=9,i=[`Sun`,`Mon`,`Tue`,`Wed`,`Thu`,`Fri`,`Sat`];function a(a,o=()=>new Date){let s=document.createElement(`style`);s.textContent=t,document.head.append(s);let c=document.createElement(`div`);c.id=`playtest`,c.className=`glass`,c.setAttribute(`role`,`region`),c.setAttribute(`aria-label`,`Playtest`);let l=document.createElement(`label`);l.append(`Playtest date`);let u=document.createElement(`select`);u.name=`playtest-date`;let d=document.createElement(`option`);d.value=`today`;let f=o();d.textContent=`Today (${f.getDate()} ${f.toLocaleString(`en-GB`,{month:`short`})})`,u.append(d);for(let e of n){let t=document.createElement(`option`);t.value=String(e),t.textContent=`${i[new Date(2026,11,e).getDay()]} ${e} Dec`,u.append(t)}l.append(u);let p=e(`Today`),m=e(`Reset progress`);c.append(l,p,m),document.body.append(c);let h={day:r,at:o().getTime()};u.value=String(r),u.addEventListener(`change`,()=>{h=u.value===`today`?void 0:{day:Number(u.value),at:o().getTime()},a.changed()}),p.addEventListener(`click`,()=>{u.value=`today`,h=void 0,a.changed()}),m.addEventListener(`click`,()=>{confirm(`Reset all progress? Every built door is cleared.`)&&a.reset()});let g=document.createElement(`a`);return g.id=`arcade-link`,g.className=`glass`,g.href=`../../`,g.textContent=`← Arcade`,document.body.append(g),{el:c,now(){return h?new Date(new Date(2026,11,h.day,12).getTime()+(o().getTime()-h.at)):o()},shown(e){c.hidden=!e,g.classList.toggle(`off-calendar`,!e)}}}export{a as playtestBar};