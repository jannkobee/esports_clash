// Read-only owner UI review. Run from the repository root; no jobs/settings or
// deletions are submitted. BROWSER_PATH can select a local Chrome/Chromium.
import { withBrowser } from './backoffice-browser.mjs';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
await withBrowser(async ({ send, evaluate, until, navigate, viewport, screenshot, pause, errors, reviewRoot }) => {
  const result = { afterLogin: await evaluate(`({account:!!document.querySelector('.account-block'),csrfMatches:document.querySelector('meta[name=csrf-token]').content===document.querySelector('input[name=_token]')?.value})`) };
  assert.ok(result.afterLogin.account && result.afterLogin.csrfMatches);
  console.log('Sign-in header and CSRF passed');

  // Toast content is text, and dismiss works with and without motion.
  await evaluate(`window.Evolution.showToast('<strong>UI-only notification</strong>','info',10000)`);
  assert.equal(await evaluate(`document.querySelector('.toast-body strong')`), null);
  await evaluate(`document.querySelector('.toast-close').click()`);
  await until(`!document.querySelector('.toast')`);
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await evaluate(`window.Evolution.showToast('UI-only notification','info',100)`);
  await until(`!document.querySelector('.toast')`);
  await send('Emulation.setEmulatedMedia',{features:[]});
  result.toastDismissal = true;

  // A canceled form must never reach the shared AJAX handler.
  await evaluate(`window.__uiPosts=0;window.__nativeFetch=window.fetch;window.fetch=(...args)=>{if(args[1]?.method==='POST')window.__uiPosts++;return window.__nativeFetch(...args)};const f=document.createElement('form');f.action='/evolution/settings';f.method='post';f.dataset.uiFixture='true';f.addEventListener('submit',e=>e.preventDefault());document.querySelector('main').append(f);f.requestSubmit();`);
  assert.equal(await evaluate(`window.__uiPosts`), 0);
  await evaluate(`document.querySelector('[data-ui-fixture]').remove();window.fetch=window.__nativeFetch`);
  result.cancelledFormsRespected = true;

  // The real editor must keep its dirty-state review guard after navigation.
  await navigate('/evolution/management/avatar');
  const editorPath = await evaluate(`new URL(document.querySelector('.manage-card').href).pathname`);
  await navigate(editorPath);
  await until(`document.querySelector('#content-editor')?.dataset.ready === 'true'`);
  await evaluate(`(()=>{const field=document.querySelector('#brief-appearancePrompt');field.value+=' UI-only probe';field.dispatchEvent(new Event('input',{bubbles:true}));const form=document.querySelector('form[data-saved-action]');form.addEventListener('submit',event=>{window.__reviewWasBlocked=event.defaultPrevented;event.preventDefault()},{once:true});form.requestSubmit();})()`);
  assert.equal(await evaluate(`window.__reviewWasBlocked`),true);
  assert.ok(await evaluate(`document.querySelector('[data-save-status]').textContent.includes('Save your changes first')`));
  // Reset only the in-memory dirty flag, without submitting a save.
  await evaluate(`document.querySelector('#content-editor').dispatchEvent(new Event('submit'))`);
  result.unsavedReviewGuard = true;

  for (const [path, id] of [['/evolution','modal-ml-settings']]) {
    await navigate(path);
    await viewport(320,844);
    await evaluate(`document.getElementById('${id}').showModal()`);
    const dialog = await evaluate(`(()=>{const dialog=document.getElementById('${id}'),r=dialog.getBoundingClientRect(),close=dialog.querySelector('.modal-close').getBoundingClientRect();return {width:r.width,bottom:r.bottom,top:r.top,closeTop:close.top,closeBottom:close.bottom,viewport:innerWidth,height:innerHeight}})()`);
    assert.ok(dialog.width<=dialog.viewport && dialog.top>=0 && dialog.bottom<=dialog.height+1);
    assert.ok(dialog.closeTop>=0 && dialog.closeBottom<=dialog.height);
    await evaluate(`document.getElementById('${id}').querySelector('.modal-close').click()`);
    assert.equal(await evaluate(`document.getElementById('${id}').open`),false);
  }
  result.smallScreenDialogs = true;

  result.pages = [];
  for (const path of ['/evolution/management/avatar','/evolution/management/item/create','/evolution','/evolution/ml/reports']) {
    await navigate(path);
    for (const width of [1440, 768, 390, 320]) {
      await viewport(width, width <= 390 ? 844 : 1000);
      const info = await evaluate(`({title:document.querySelector('h1').textContent,viewport:document.documentElement.clientWidth,content:document.documentElement.scrollWidth,header:document.querySelector('.topbar').getBoundingClientRect().height})`);
      result.pages.push({ path, ...info });
      assert.ok(info.content <= info.viewport + 1, `${path} overflow at ${width}: ${info.content} > ${info.viewport}`);
      if (width === 390) await screenshot(`after-${path.split('/').filter(Boolean).slice(-1)[0]}-mobile.png`);
    }
    console.log(`Responsive layout passed: ${path}`);
  }

  await viewport(1440);
  await navigate('/evolution/management/item/create');
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.manage-stat-grid')).display`), 'grid');
  await screenshot('after-editor-desktop.png');
  result.errors=errors;
  assert.deepEqual(errors,[]);
  result.noJobsOrDeletesSubmitted=true;
  result.verifiedAt=new Date().toISOString();
  await writeFile(`${reviewRoot}/audit-after.json`,JSON.stringify(result,null,2));
  console.log(JSON.stringify({ownerLogin:true,viewportChecks:result.pages.length,errors,noJobsOrDeletesSubmitted:true}));
});
