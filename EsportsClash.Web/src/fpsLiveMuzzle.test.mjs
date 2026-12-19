import test from 'node:test';
import assert from 'node:assert/strict';
import {FreeCamera,TransformNode,NullEngine,Scene,StandardMaterial,Vector3} from '@babylonjs/core';
import {create3DWeaponMesh,createViewmodelMesh} from './fps/fpsLiveViewer.ts';
import {LiveShotEffects,poseShotFlash} from './fps/fpsShotEffects.ts';
import {LIVE_WEAPONS} from './fps/fpsLiveWeapons.ts';

const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-5,`${actual} != ${expected}`);
const pointClose=(actual,expected)=>{close(actual.x,expected.x);close(actual.y,expected.y);close(actual.z,expected.z);};
function sceneFixture(){
  const engine=new NullEngine(),scene=new Scene(engine),materials=new Map();
  const getMat=hex=>{if(!materials.has(hex))materials.set(hex,new StandardMaterial(hex,scene));return materials.get(hex);};
  return {scene,getMat,dispose:()=>{scene.dispose();engine.dispose();}};
}

test('every firearm socket matches its actual barrel, brake or suppressor tip',()=>{
  const f=sceneFixture();
  const expected={pistol:[.038,.19],glock:[.038,.19],usp_s:[.038,.305],p250:[.036,.18],fiveseven:[.038,.22],tec9:[.036,.255],cz75:[.038,.21],deagle:[.04,.24],
    rifle:[.035,.585],ak47:[.035,.585],m4a1_s:[.035,.54],budget_ct:[.035,.385],budget_t:[.035,.515],sniper:[.038,.82],scout:[.036,.672],
    smg:[.03,.35],mp9:[.035,.24],mac10:[.03,.22],mag7:[.045,.33],nova:[.042,.535],negev:[.04,.522]};
  try{
    for(const weapon of Object.keys(LIVE_WEAPONS)){
      const gun=create3DWeaponMesh(weapon,weapon,f.scene,f.getMat),socket=gun.metadata?.muzzle;
      assert.ok(socket,`${weapon} has no muzzle socket`);assert.equal(socket.parent,gun);
      close(socket.position.x,0);close(socket.position.y,expected[weapon][0]);close(socket.position.z,expected[weapon][1]);
    }
    for(const item of ['knife','flash','smoke','incendiary','bomb'])
      assert.equal(create3DWeaponMesh(item,item,f.scene,f.getMat).metadata?.muzzle,undefined);
  }finally{f.dispose();}
});

test('muzzle sockets follow the gun position, crouch height, yaw and scale',()=>{
  const f=sceneFixture();
  try{
    const gun=create3DWeaponMesh('ak47','world',f.scene,f.getMat),socket=gun.metadata.muzzle;
    gun.position.set(5,.8,9);gun.rotation.y=Math.PI/2;gun.scaling.setAll(1.2);
    gun.computeWorldMatrix(true);socket.computeWorldMatrix(true);
    pointClose(socket.getAbsolutePosition(),new Vector3(5+.585*1.2,.8+.035*1.2,9));
  }finally{f.dispose();}
});

// Owner, 2026-12-19: tracers came out of the bots' eyes. They leave the drawn barrel in each view and end at the
// simulation's impact; the eye ray stays the fallback when no gun is drawn. Colour: white, not yellow.
test('tracers leave the drawn muzzle in each view, end at the authoritative impact, and are white',()=>{
  const f=sceneFixture();
  try{
    const gun=create3DWeaponMesh('m4a1_s','world',f.scene,f.getMat);
    gun.position.set(5,.8,9);gun.rotation.y=.5;
    const first=createViewmodelMesh('m4a1_s','blue','first',f.scene,f.getMat);
    first.position.set(5.25,1.1,9.3);first.rotation.set(.08,.5,.04);
    assert.ok(first.metadata.muzzle);assert.notEqual(first.metadata.muzzle.parent,first,'The socket must inherit the nested gun transform');
    const viewer=new LiveShotEffects(f.scene);
    let resolve=(id,fp)=>id==='shooter'?(fp?first.metadata.muzzle:gun.metadata.muzzle):undefined;
    const update=time=>{viewer.begin(1,time,false);viewer.update([shot],(id,fp)=>resolve(id,fp));};
    const shot={id:1,time:10,actorId:'shooter',weapon:'m4a1_s',from:{x:5,z:9},fromY:1.6,to:{x:20,z:30},toY:.82,team:'blue'};
    const socketAt=node=>{node.computeWorldMatrix(true);return node.getAbsolutePosition().clone();};
    update(10);
    const tracer=viewer.tracers.get(1);
    const starts=()=>{
      const world=tracer.world.getVerticesData('position'),fp=tracer.firstPerson.getVerticesData('position');
      pointClose(new Vector3(...world.slice(3,6)),new Vector3(20,.82,30));
      pointClose(new Vector3(...fp.slice(3,6)),new Vector3(20,.82,30));
      return {world:new Vector3(...world.slice(0,3)),fp:new Vector3(...fp.slice(0,3))};
    };
    const check=()=>{
      const {world,fp}=starts();
      pointClose(world,socketAt(gun.metadata.muzzle));
      pointClose(fp,socketAt(first.metadata.muzzle));
      assert.ok(Vector3.Distance(world,new Vector3(5,1.6,9))>.3,'world tracer must not start at the eye');
    };
    check();
    // The start follows the drawn gun as it moves between frames.
    gun.position.y=.65;first.rotation.x=.16;update(10.03);check();
    for(const line of [tracer.world,tracer.firstPerson]){
      assert.ok(Math.min(line.color.r,line.color.g,line.color.b)>.9,`tracer must be white, got ${line.color}`);
      assert.ok(line.color.b>=line.color.r,'no warm (yellow) cast');
    }
    // No drawn gun (hidden or absent): the authoritative eye ray.
    gun.setEnabled(false);update(10.04);pointClose(starts().world,new Vector3(5,1.6,9));gun.setEnabled(true);
    resolve=()=>undefined;update(10.05);pointClose(starts().world,new Vector3(5,1.6,9));pointClose(starts().fp,new Vector3(5,1.6,9));
    viewer.camera('shooter',true,false);assert.equal(tracer.world.isEnabled(),false);assert.equal(tracer.firstPerson.isEnabled(),true);
    viewer.camera('shooter',false,false);assert.equal(tracer.world.isEnabled(),true);assert.equal(tracer.firstPerson.isEnabled(),false);
    update(10.11);assert.equal(viewer.tracers.size,0);
  }finally{f.dispose();}
});
test('all firearms flash briefly and eject one case per camera on the display clock', () => {
  const f = sceneFixture();
  try {
    const fx = new LiveShotEffects(f.scene);
    const camera = new FreeCamera('eye', Vector3.Zero(), f.scene);
    const gun = new TransformNode('receiver', f.scene);
    gun.position.set(.15, 1.4, .35);
    const flash = fx.flash('fp-test', gun);
    const count = f.scene.meshes.length;
    const active = () => f.scene.meshes.filter(m => m.name.startsWith('ejected-case-') && m.isEnabled());
    const sizes = {};
    for (const [i, weapon] of Object.keys(LIVE_WEAPONS).entries()) {
      const player = { id: 'p', hp: 100, weapon, equipped: weapon, weaponReady: 0, lastShot: 2, sprayIndex: 2 };
      const delay = ['scout', 'sniper'].includes(weapon) ? .479 : ['nova', 'mag7'].includes(weapon) ? .342 : .022;
      const frame = age => {
        fx.begin(i, 2 + age, false);
        fx.eject(player, gun);
        fx.eject(player, gun, camera);
        fx.update([]);
        fx.camera('p', true, false);
        return poseShotFlash(flash, player, 2 + age, true);
      };
      assert.equal(frame(-.001), false);
      assert.equal(frame(.01), true);
      sizes[weapon] = flash.scaling.x;
      frame(delay - .001);
      assert.equal(active().length, 0, weapon);
      frame(delay + .001);
      frame(delay + .001);
      assert.equal(active().length, 1, weapon);
      const fp = active()[0], initial = fp.position.clone();
      assert.equal(fp.parent, camera);
      assert.equal(frame(delay + .04), false);
      assert.ok(fp.position.x > initial.x && fp.position.y > initial.y);
      fx.camera('p', false, false);
      assert.equal(active().length, 1);
      assert.equal(active()[0].parent, null);
      fx.camera('p', true, true);
      assert.equal(active().length, 0);
      frame(delay + .7);
      assert.equal(active().length, 0);
      assert.equal(f.scene.meshes.length, count);
    }
    assert.ok(sizes.usp_s < sizes.glock && sizes.m4a1_s < sizes.ak47 && sizes.ak47 < sizes.sniper);
  } finally { f.dispose(); }
});

test('wall strikes reuse geometry and respect impact time, target, material and rewind', () => {
  const f = sceneFixture();
  try {
    const fx = new LiveShotEffects(f.scene);
    const shot = { id: 1, time: 1, weapon: 'ak47', actorId: 'p', from: { x: 0, z: 0 }, fromY: 1.5,
      to: { x: 2, z: 10 }, toY: 1.5, wallHit: { surface: 'metal', normal: { x: 0, y: 0, z: -1 } } };
    const count = [f.scene.meshes.length, f.scene.materials.length];
    const visible = name => f.scene.meshes.filter(m => m.isEnabled() && m.name.startsWith(name));
    const frame = (time, list) => { fx.begin(1, time, false); fx.update(list); fx.camera('p', false, false); };
    frame(.999, [shot]);
    assert.equal(visible('bullet-mark').length, 0);
    frame(1, [shot, { ...shot, id: 2, targetId: 'enemy' }, { ...shot, id: 3, wallHit: undefined, to: { x: 0, z: 65 } }]);
    frame(1.03, [shot]);
    assert.equal(visible('bullet-mark').length, 1);
    assert.equal(visible('impact-chip').length, 4);
    assert.ok(visible('impact-chip').every(m => m.material.name === 'metal-spark' && m.position.z < 10));
    frame(1.24, []);
    assert.equal(visible('impact-chip').length, 0);
    assert.equal(visible('bullet-mark').length, 1);
    frame(.8, []);
    assert.equal(visible('bullet-mark').length, 0);
    for (let i = 0; i < 100; i++) {
      const time = 2 + i * .1;
      frame(time, [{ ...shot, time, id: i, wallHit: { ...shot.wallHit, surface: 'wood' } }]);
    }
    assert.ok(visible('impact-chip').every(m => m.material.name === 'wood-chip'));
    assert.equal(visible('bullet-mark').length, 64);
    assert.deepEqual([f.scene.meshes.length, f.scene.materials.length], count);
    fx.begin(2, 15, false);
    assert.equal(visible('bullet-mark').length, 0);
  } finally { f.dispose(); }
});
