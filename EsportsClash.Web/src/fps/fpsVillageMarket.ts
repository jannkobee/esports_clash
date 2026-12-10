import {Mesh,MeshBuilder,Vector3,type Scene} from '@babylonjs/core';
import type {VillageBuilder} from './fpsVillageArchitecture.ts';

import {FONTESSA_MARKET_STALLS,FONTESSA_MARKET_TABLE,VILLAGE_MARKET_STALLS} from './fpsVillageMarketLayout.ts';

export function buildVillageMarket(scene:Scene,{box,detail}:VillageBuilder,exhibition=false):void {
  for(const stall of exhibition?FONTESSA_MARKET_STALLS:VILLAGE_MARKET_STALLS){
    const {id,x,z,w,d}=stall;
    for(let board=0;board<8;board++)box(`market-${id}-timber-slat-${board}`,x-w/2+(board+.5)*w/8,.52,z-d/2-.018,w/8-.018,.8,.035,'#a17b50');
    box(`market-${id}-counter-top`,x,1.04,z,w+.08,.08,d+.08,'#c8ab77');
    for(let stripe=0;stripe<9;stripe++){
      if(exhibition){
        const stripeWidth=(w+.38)/9;
        const left=x-(w+.38)/2+stripe*stripeWidth;
        const shade=stripe%2?'#e5d9bd':stall.canvas;
        const pathArray=[left,left+stripeWidth].map(sx=>Array.from({length:13},(_,i)=>{
          const v=i/12;
          const profile=id==='fish'? .45*Math.sin(v*Math.PI) : id==='bread'? .26*Math.sin(v*Math.PI/2) : .32*Math.sin(v*Math.PI);
          return new Vector3(sx,2.73+profile,z+(v-.5)*(d+.78));
        }));
        detail(MeshBuilder.CreateRibbon(`market-${id}-canvas-stripe-${stripe}`,{pathArray,sideOrientation:Mesh.DOUBLESIDE},scene),shade);
        const valance=box(`market-${id}-valance-${stripe}`,left+stripeWidth/2,2.675,z-(d+.78)/2,stripeWidth,.15,.032,shade);
        valance.metadata={castShadow:false};
        continue;
      }
      box(`market-${id}-canvas-stripe-${stripe}`,x-(w+.5)/2+(stripe+.5)*(w+.5)/9,2.745,z,(w+.5)/9,.018,d+1,stripe%2?'#e9d9ae':stall.canvas);
      box(`market-${id}-scalloped-valance-${stripe}`,x-(w+.5)/2+(stripe+.5)*(w+.5)/9,2.61,z-(d+1)/2,(w+.5)/9,.23,.035,stripe%2?'#e9d9ae':stall.canvas);
    }
    if(exhibition)for(const face of [-1,1]){
      box(`market-${id}-canvas-crossbar-${face}`,x,2.7,z+face*(d/2+.36),w+.36,.065,.075,'#796346');
      for(const side of [-1,1])box(`market-${id}-trim-${face}-${side}`,x+side*(w/2-.045),.55,z+face*(d/2+.022),
        .055,.77,.055,'#785e46');
    }
    if(id==='produce')for(let bin=0;bin<3;bin++){
      const bx=x-.51+bin*.51;
      box(`market-produce-tray-${bin}`,bx,1.11,z,.47,.12,.78,'#795e3e');
      for(let fruit=0;fruit<15;fruit++){
        const item=detail(MeshBuilder.CreateSphere(`market-fruit-${bin}-${fruit}`,{diameter:.105,segments:6},scene),['#c56b49','#b7aa47','#789449'][bin]);
        item.position.set(bx-.15+(fruit%3)*.15,1.23+Math.floor(fruit/9)*.075,z-.27+Math.floor(fruit%9/3)*.23);
      }
    }
    if(id==='bread'){
      // Round loaves in a row, baguettes laid at an angle and a basket of rolls (the overlapping capsules
      // used to fuse into two long bars).
      for(let loaf=0;loaf<5;loaf++){
        const item=detail(MeshBuilder.CreateSphere(`market-bread-loaf-${loaf}`,{diameter:.18,segments:8},scene),loaf%2?'#b98446':'#c89d5e');
        item.position.set(x-.5+loaf*.25,1.13,z+.24);item.scaling.y=.58;
      }
      for(let stick=0;stick<4;stick++){
        const item=detail(MeshBuilder.CreateCapsule(`market-baguette-${stick}`,{height:.56,radius:.034,tessellation:8},scene),'#d0a565');
        item.position.set(x-.32+stick*.13,1.12,z-.12);item.rotation.set(0,.5,Math.PI/2);
      }
      const basket=detail(MeshBuilder.CreateCylinder('market-bread-basket',{height:.13,diameterTop:.38,diameterBottom:.3,tessellation:12},scene),'#977447');
      basket.position.set(x+.48,1.145,z-.2);
      for(let roll=0;roll<6;roll++){
        const item=detail(MeshBuilder.CreateSphere(`market-bread-roll-${roll}`,{diameter:.09,segments:6},scene),'#c8975a');
        item.position.set(x+.48+Math.cos(roll*1.05)*.09,1.225,z-.2+Math.sin(roll*1.05)*.09);
      }
    }
    if (id === 'spices' || id === 'ceramics') for (let item = 0; item < 6; item++) {
      const tint = (id === 'spices' ? ['#a74737', '#d6913b', '#9e8c47'] : ['#daccaf', '#54787c', '#a46e5a'])[item % 3];
      const bowl = detail(MeshBuilder.CreateCylinder(`market-${id}-wares-${item}`, { height: .17, diameterTop: .22, diameterBottom: .14, tessellation: 12 }, scene), tint);
      bowl.position.set(x + (item % 3 - 1) * .35, 1.165, z + (item < 3 ? -.23 : .2));
    }
    if(id==='fish'){
      box('market-fish-ice-tray',x,1.11,z,w-.15,.1,d-.12,'#c8d6ce');
      for(let fish=0;fish<7;fish++){
        const fx=x-.72+fish*.23;
        const item=detail(MeshBuilder.CreateSphere(`market-fish-${fish}`,{diameter:.25,segments:8},scene),'#839d9a');item.position.set(fx,1.19,z);item.scaling.set(.4,.25,1.6);
        const tail=detail(MeshBuilder.CreateCylinder(`market-fish-tail-${fish}`,{height:.09,diameter:.1,tessellation:3},scene),'#728783');tail.position.set(fx,1.19,z+.22);tail.rotation.x=Math.PI/2;tail.scaling.z=.2;
      }
    }
    for(const side of [-1,1]){
      const basket=detail(MeshBuilder.CreateCylinder(`market-${id}-basket-${side}`,{height:.3,diameterTop:.35,diameterBottom:.27,tessellation:12},scene),'#977447');basket.position.set(x+side*w*.33,.2,z);
    }
    const sign=box(`market-${id}-hanging-trade-sign`,x,2.22,z-d/2-.03,.48,.31,.04,'#6a6044');
    sign.rotation.z=.035;
    box(`market-${id}-sign-emblem`,x,2.22,z-d/2-.056,.19,id==='fish'?.065:.16,.015,id==='fish'?'#b1c5bd':'#dbb777');
  }
  if (exhibition) {
    const { x, z } = FONTESSA_MARKET_TABLE;
    box('mercato-table-top', x, .75, z, 1.36, .08, .74, '#946e4b');
    box('mercato-table-runner', x, .795, z, .54, .012, .75, '#a3463a');
    for (const dx of [-.56, .56]) for (const dz of [-.27, .27]) {
      box(`mercato-table-leg-${dx}-${dz}`, x + dx, .36, z + dz, .085, .72, .085, '#684c38');
    }
  }
}
