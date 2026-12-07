import type {FpsPoint,FpsWall} from './fpsSpatialWorld.ts';

/** Immutable broad phase. Exact capsule/ray/height tests remain authoritative. */
export function createLiveGeometryIndex<T extends FpsWall>(solids:readonly T[],size=6){
  const empty:readonly T[]=Object.freeze([]);
  if(!solids.length)return ()=>empty;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  const boundsX0=new Int32Array(solids.length),boundsX1=new Int32Array(solids.length);
  const boundsZ0=new Int32Array(solids.length),boundsZ1=new Int32Array(solids.length);
  for(let i=0;i<solids.length;i++){
    const solid=solids[i];
    const x0=Math.floor(solid.minX/size),x1=Math.floor(solid.maxX/size),z0=Math.floor(solid.minZ/size),z1=Math.floor(solid.maxZ/size);
    boundsX0[i]=x0;boundsX1[i]=x1;boundsZ0[i]=z0;boundsZ1[i]=z1;
    if(x0<minX)minX=x0;if(x1>maxX)maxX=x1;if(z0<minZ)minZ=z0;if(z1>maxZ)maxZ=z1;
  }
  const cols=maxX-minX+1,rows=maxZ-minZ+1,cellCount=cols*rows;
  const cells:number[][]=Array.from({length:cellCount},()=>[]);
  for(let i=0;i<solids.length;i++){
    for(let z=boundsZ0[i];z<=boundsZ1[i];z++){
      const rowOffset=(z-minZ)*cols;
      for(let x=boundsX0[i];x<=boundsX1[i];x++)cells[rowOffset+(x-minX)].push(i);
    }
  }
  const cellSolids:(readonly T[])[]=cells.map(ids=>ids.length?Object.freeze(ids.map(i=>solids[i])):empty);
  const regions=new Map<number,readonly T[]>();
  const seen=new Int32Array(solids.length);
  let seenGen=0;
  const scratch:number[]=[];
  const invSize=1/size;
  return (a:FpsPoint,b:FpsPoint=a,radius=0):readonly T[]=>{
    const ax=a.x,bx=b.x,az=a.z,bz=b.z;
    let x0=Math.floor(((ax<bx?ax:bx)-radius)*invSize);
    let x1=Math.floor(((ax>bx?ax:bx)+radius)*invSize);
    let z0=Math.floor(((az<bz?az:bz)-radius)*invSize);
    let z1=Math.floor(((az>bz?az:bz)+radius)*invSize);
    if(x0<minX)x0=minX;if(x1>maxX)x1=maxX;
    if(z0<minZ)z0=minZ;if(z1>maxZ)z1=maxZ;
    if(x0>x1||z0>z1)return empty;
    const lx0=x0-minX,lx1=x1-minX,lz0=z0-minZ,lz1=z1-minZ;
    if(lx0===lx1&&lz0===lz1)return cellSolids[lz0*cols+lx0];
    const key=((lx0*cols+lx1)*rows+lz0)*rows+lz1;
    const cached=regions.get(key);
    if(cached!==undefined)return cached;
    let gen=++seenGen;
    if(gen===0x7fffffff){seen.fill(0);seenGen=gen=1;}
    scratch.length=0;
    for(let z=lz0;z<=lz1;z++){
      const rowOffset=z*cols;
      for(let x=lx0;x<=lx1;x++){
        const ids=cells[rowOffset+x];
        for(let k=0;k<ids.length;k++){
          const idx=ids[k];
          if(seen[idx]!==gen){seen[idx]=gen;scratch.push(idx);}
        }
      }
    }
    scratch.sort((u,v)=>u-v);
    const result=scratch.length?Object.freeze(scratch.map(i=>solids[i])):empty;
    if(regions.size>=4096)regions.delete(regions.keys().next().value!);
    regions.set(key,result);
    return result;
  };
}
