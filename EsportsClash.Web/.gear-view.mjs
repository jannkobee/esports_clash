import {Engine,Scene,FreeCamera,Vector3,HemisphericLight,DirectionalLight,StandardMaterial,Color3,Color4} from '@babylonjs/core';
import {createViewmodelMesh,create3DWeaponMesh} from './src/fps/fpsLiveViewer.ts';
import {resolveOperativeStyle} from './src/fps/fpsOperativeDesign.ts';
import {EquipmentPool} from './src/fps/fpsEquipmentPool.ts';
const errs=[];console.error=(...s)=>errs.push(s.join(' ')); const canvas=document.createElement('canvas');canvas.width=1312;canvas.height=820;
const engine=new Engine(canvas,true,{preserveDrawingBuffer:true});
const scene=new Scene(engine);scene.clearColor=new Color4(.32,.38,.42,1);
const camera=new FreeCamera('cam',new Vector3(0,0,0),scene);camera.minZ=.01;camera.fov=.99;
new HemisphericLight('sky',new Vector3(.2,1,-.2),scene).intensity=.91;
new DirectionalLight('sun',new Vector3(.55,-.9,.45),scene).intensity=.98;
const cache=new Map;function mat(h){if(!cache.has(h)){let m=new StandardMaterial(h,scene);m.diffuseColor=Color3.FromHexString(h);m.specularColor.set(.1,.11,.12);cache.set(h,m)}return cache.get(h)}
import {OperativeRigLibrary} from './src/fps/fpsOperativeRig.ts';
import {compactLiveRig,LiveTintMaterials} from './src/fps/fpsLiveRenderOptimization.ts';
const tints=new LiveTintMaterials(scene,'preview');
const pool=new EquipmentPool((k,t)=>{
 const root=create3DWeaponMesh(k,'preview',scene,mat,t);
 compactLiveRig(root,tints,m=>m===root.metadata?.slide||m.name.endsWith('-grenade-pull-ring')||m.name.endsWith('-grenade-spoon'));
 return root;
});
const library=new OperativeRigLibrary(scene);
const ctx=document.querySelector('canvas').getContext('2d');
const groups=[[],[],[],[]];
import {createTacticalOperativeMesh,applyOperativeAnimation} from './src/fps/fpsLiveViewer.ts';
camera.position.set(0,1.24,0);
for(const force of ['t','ct']){
 await library.loadFromBuffer(force,Uint8Array.from(atob(window.kitBytes[force]),c=>c.charCodeAt(0)));
 const rig=library.instantiate(force,'model'+force),op=createTacticalOperativeMesh(force,force,scene,mat,0);
 op.rigged=rig;rig.root.parent=op.root;rig.root.setEnabled(true);
 const ct=force==='ct', weapon=ct?'m4a1_s':'ak47';
 const p={id:force,x:ct?-.43:.42,z:1.44,yaw:Math.PI+(ct?.19:-.18),hp:100,attacking:!ct,weapon,equipped:weapon,pitch:-.23,recoilPitch:0,recoilYaw:0,speed:0,jumpY:0,groundY:0,crouch:false,weaponReady:0,lastShot:-10,lastSwing:-10,ammo:24,reload:0,reloadDuration:2,channel:0,blinded:0,scopeLevel:0,scopeState:'hip',sprayIndex:0};
 const actor={operative:op,force,gunWeapon:weapon,gunNode:pool.take(weapon,!ct,force)};
 groups[0].push(op.root,actor.gunNode);op.root.position.set(p.x,0,p.z);op.root.rotation.y=p.yaw;
 for(let i=0;i<18;i++)applyOperativeAnimation(actor,p,i/60,1/60);
}

for(const [i,k] of ['he','flash','smoke','incendiary','incendiary'].entries()){
 const m=pool.take(k,i===4,k);m.position.set((i-2)*.126,0,.42);m.rotation.set(-.19,.46,.115);groups[1].push(m)
}
for(const [i,k] of ['ak47','m4a1_s'].entries()){
 const t=i===0,root=createViewmodelMesh(k,t?'red':'blue','op',scene,mat,t,resolveOperativeStyle(t?'t':'ct','op',0),camera);
 root.position.set(.24,-.22,.46);groups[2+i].push(root)
}
function draw(){
 ctx.fillStyle='#151d24';ctx.fillRect(0,0,1640,940)
 groups.forEach((group,i)=>{
  groups.forEach((list,j)=>list.forEach(m=>m.setEnabled(i===j)));
  camera.position.set(0,i===0?1.15:0,0);camera.fov=i===0?1.02:i===1?.88:1.08;
  scene.clearColor=i<2?new Color4(.315,.358,.387,1):new Color4(.43,.47,.48,1);
  for(const m of scene.meshes)if(m.isEnabled())m.isReady()
  scene.render();
  let x=i%2*818+4,y=i<2?4:496;
  if(i<2)ctx.drawImage(canvas,0,0,1312,800,x,y,814,488);
  else ctx.drawImage(canvas,474,414,838,405,x,y,814,395);
  ctx.font='600 13px Arial';ctx.fillStyle='#f5f3e9';ctx.fillText(['01    /    CT + T     •     READY STANCE','02    /    UTILITY','03    /    ATTACKER     •     AK','04    /    DEFENDER     •     M4'][i],x+20,y+30)
 });
 ctx.fillStyle='#b5c7d0';ctx.font='14px Arial';ctx.fillText('FONTESSA     /     OPERATIVE EQUIPMENT                                          In-engine models    •    neutral studio lighting',22,920);
}
draw();setInterval(draw,4000)


