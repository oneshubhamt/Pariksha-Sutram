'use strict';
const assert=require('node:assert/strict');
const matrix=require('./visual-matrix.cjs');
async function visual(api){
 const {page,desc,section,switchProfile,xatMode,mode,top,disclosure,allDetails,bring,measure,snap,action}=api;

 // 1. Default XAT 2027 multi-exam view
 await measure('xat-overview-default');await snap('xat-overview-default');
 assert(await page.locator('[data-profile-view="xat"] [data-kpi-cards] > article > h3').evaluateAll(els=>els.length===3&&els.every(e=>e.textContent.trim().length>0)),'XAT overview has 3 KPI headings');
 assert.equal(await page.locator('[data-profile-view="xat"] [data-overview-detail]:not([open])').count(),3);
 assert.equal(await page.locator('#shared-overview-tools [data-overview-detail]:not([open])').count(),1);
 assert.equal(await page.locator('[data-profile-view="xat"] [data-strategy-detail]').count(),4);
 await page.locator('[data-profile-view="xat"]').getByRole('link',{name:'Readiness checklist'}).click();
 assert(await page.locator('#xat-readiness-title').evaluate(e=>document.activeElement===e));
 await top(page);
 for(const xKey of matrix.xatModes){
  await section(page,'overview');await xatMode(page,xKey);
  await measure('xat-overview-'+xKey,{contrast:false});
  const segs=page.locator('#xat-master-bar > button');
  const exhaustive=desc.id==='c1280-light'||desc.id==='w390-light';
  for(const button of exhaustive?await segs.all():[segs.first()]){
   await button.click();
   assert((await page.locator('#xat-timeline-readout').textContent()).trim().length>15);
  }
  if(xKey===desc.xatMode){await bring(page,page.locator('#xat-timeline-readout'));await snap('xat-timeline-'+xKey);}
 }
 await top(page);await page.locator('#btn-quick-revision').click();
 assert(await page.locator('#xat-quick-revision').isVisible());
 assert.equal(await page.locator('#xat-overview-full').isVisible(),false);
 assert.equal(await page.locator('#shared-overview-tools').isVisible(),false,'Shared overview tools stay hidden during 60s revision');
 await measure('xat-quick',{contrast:true});
 if(desc.depth==='deep')await snap('xat-quick',true);
 await page.locator('#xat-btn-close-revision').click();
 assert(await page.locator('#shared-overview-tools').isVisible());
 await allDetails(page,'overview','xat');await top(page);await measure('xat-overview-expanded',{contrast:true});
 if(desc.depth==='deep')await snap('xat-overview-expanded',true);
 for(const shared of await page.locator('#shared-overview-tools [data-overview-detail]').all())await disclosure(shared,false);
 for(const tab of ['varc','dilr','qa']){
  await section(page,tab);
  await allDetails(page,tab,'xat');await top(page);await measure('xat-'+tab+'-expanded',{contrast:true});
  if(desc.depth==='deep')await snap('xat-'+tab+'-expanded',true);
 }

 // 2. Switch to CAT 99+ pack and run full CAT visual parity matrix
 await switchProfile(page,'cat');
 await measure('overview-default');await snap('overview-default');
 assert(await page.locator('[data-profile-view="cat"] [data-kpi-cards] > article > h3').evaluateAll(els=>els.length===3&&els.every(e=>{const r=document.createRange();r.selectNodeContents(e);return r.getClientRects().length===1;})),'CAT KPI section names never break across lines');
 assert.equal(await page.locator('[data-profile-view="cat"] [data-overview-detail]:not([open])').count(),5);
 assert.equal(await page.locator('#shared-overview-tools [data-overview-detail]:not([open])').count(),1);
 await page.locator('[data-profile-view="cat"]').getByRole('link',{name:'Readiness checklist'}).click();
 assert(await page.locator('#cat-readiness-title').evaluate(e=>document.activeElement===e));
 await top(page);
 assert.equal(await page.locator('[data-profile-view="cat"] [data-fixed-segment]').count(),24);
 assert.equal(await page.locator('[data-profile-view="cat"] [data-strategy-detail]').count(),7);
 assert.equal(await page.locator('[data-profile-view="cat"] [data-fixed-segment]').evaluateAll(els=>els.every(e=>e.style.width&&/\d+–\d+m/.test(e.querySelector('[data-clock-time]')?.textContent||''))),true);
 for(const key of matrix.modes){
  await section(page,'overview');await mode(page,key);
  await measure('overview-'+key,{contrast:false});
  for(const accent of ['varc','dilr','qa']){
   const group=page.locator('#panel-overview [data-profile-view="cat"] .timeline-seg[data-accent="'+accent+'"]');
   const exhaustive=desc.id==='c1280-light'||desc.id==='w390-light';
   for(const button of exhaustive?await group.all():[group.first()]){
    const detail=await button.getAttribute('data-timeline-detail');assert(detail);
    await button.click();
    assert.equal((await page.locator('#cat-timeline-readout').textContent()).trim(),detail.trim());
   }
  }
  if(key===desc.mode){await bring(page,page.locator('#cat-timeline-readout'));await snap('timeline-inspector-'+key);}
  await top(page);await page.locator('#btn-quick-revision').click();
  assert(await page.locator('#cat-quick-revision').isVisible());
  assert.equal(await page.locator('#cat-overview-full').isVisible(),false);
  assert.equal(await page.locator('#shared-overview-tools').isVisible(),false);
  assert.equal(await page.locator('#cat-quick-revision [data-plan="quick"] [data-quick-time]').count(),key==='split'?5:4);
  assert.equal(await page.locator('#cat-quick-revision [data-plan="dilrQuick"] [data-quick-time]').count(),5);
  assert.equal(await page.locator('#cat-quick-revision [data-plan="qaQuick"] [data-quick-time]').count(),3);
  assert(await page.locator('#cat-quick-revision [data-quick-time]').evaluateAll(els=>els.every(e=>/^\d+–\d+m$/.test(e.textContent)&&getComputedStyle(e).whiteSpace==='nowrap')));
  assert(await page.locator('#cat-quick-revision [data-quick-separator]').evaluateAll(els=>els.length>0&&els.every(e=>getComputedStyle(e).display==='none')),'Phase groups replace orphan-prone visible separators');
  await measure('quick-'+key,{contrast:key===desc.mode});
  if(key===desc.mode)await snap('quick-'+key,true);
  await page.locator('#cat-btn-close-revision').click();
  await section(page,'varc');await measure('varc-'+key,{contrast:false});
  if(key===desc.mode)await snap('varc-'+key);
 }
 // Change mode from the other tab too; this tests reverse synchronization.
 await section(page,'varc');await mode(page,desc.mode,'varc');
 await section(page,'overview');
 if(desc.depth==='deep'){await top(page);await snap('mode-toast');}
 for(const tab of matrix.tabs){
  await section(page,tab);
  if(tab==='dilr'||tab==='qa')await snap(tab+'-default');
  for(const d of await page.locator('#panel-'+tab+' [data-profile-view="cat"] [data-strategy-detail]').all()){
   const before=await d.evaluate(e=>e.open);await disclosure(d,!before);await disclosure(d,before);
  }
  await allDetails(page,tab,'cat');await top(page);await measure(tab+'-expanded');
  if(desc.depth==='deep')await snap(tab+'-expanded',true);
  const target={overview:'#cat-logistics-title',varc:'[data-profile-view="cat"] [data-decision-grid]',dilr:'[data-profile-view="cat"] [data-selection-steps]',qa:'#qa-skip-title'}[tab];
  await bring(page,page.locator(target));await measure(tab+'-scrolled',{pinned:true,contrast:false});
  if(desc.depth==='deep')await snap(tab+'-scrolled');
 }
 // 3. Profile Modal & Custom Mode layout + contrast audit
 await section(page,'overview');await top(page);
 await page.locator('#btn-exam-profile').click();
 await page.locator('#profile-modal-backdrop').waitFor({state:'visible'});
 await measure('profile-modal',{contrast:true});
 if(desc.depth==='deep')await snap('profile-modal');
 const xatCard=page.locator('#profile-list .profile-card',{hasText:'XAT 2027'}).first();
 await xatCard.getByRole('button',{name:'Clone',exact:true}).click();
 await page.locator('#custom-profile-form').waitFor({state:'visible'});
 await measure('profile-modal-form',{contrast:false});
 await page.locator('#custom-profile-form button[type="submit"]').click();
 await page.locator('#profile-modal-backdrop').waitFor({state:'hidden'});
 assert(await page.locator('#panel-overview [data-profile-view="custom"]').isVisible());
 await page.locator('#custom-clocks-wrap button.custom-bar-seg').first().click();
 assert((await page.locator('#custom-timeline-readout').textContent()).trim().length>10);
 await measure('custom-overview',{contrast:true});
 if(desc.depth==='deep')await snap('custom-overview');
 await section(page,'varc');
 await page.locator('#custom-sec-0 button.custom-bar-seg').first().click();
 assert((await page.locator('#custom-sec-0 [role="status"]').textContent()).trim().length>10);
 await measure('custom-sec-0',{contrast:true});
 action('XAT (3 modes, 4 tabs, disclosures/glossary) + CAT (3 modes, 4 tabs, 7 disclosures, 3 timeline accents) + Profile Modal & Custom Mode');
}
async function boundary(api){
 const {page,section,switchProfile,xatMode,mode,allDetails,measure,action}=api;
 await section(page,'overview');await xatMode(page,'quant');
 for(const v of matrix.boundaries){
  await page.setViewportSize(v);
  await section(page,'overview');await measure(v.width+'x'+v.height+'-xat-overview',{contrast:false});
  await page.locator('#btn-quick-revision').click();
  await measure(v.width+'x'+v.height+'-xat-quick',{contrast:false});
  await page.locator('#xat-btn-close-revision').click();
 }
 await switchProfile(page,'cat');await mode(page,'split');
 for(const v of matrix.boundaries){
  await page.setViewportSize(v);
  for(const tab of matrix.tabs){await section(page,tab);await allDetails(page,tab,'cat');await measure(v.width+'x'+v.height+'-'+tab,{contrast:false});}
  await section(page,'overview');await page.locator('#btn-quick-revision').click();
  await measure(v.width+'x'+v.height+'-quick',{contrast:false});await page.locator('#cat-btn-close-revision').click();
 }
 action('XAT and CAT views on both sides of five responsive boundaries');
}
module.exports={visual,boundary};
