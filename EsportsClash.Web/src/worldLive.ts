let socket:WebSocket|null=null,retry=0,users=0,revision='',attempt=0,fallback=0;
export const WORLD_UPDATED='hexatrick-world-updated';
function publish(topics?:string[]){window.dispatchEvent(new CustomEvent(WORLD_UPDATED,{detail:{topics}}));}
function connect(){
 if(!users||document.hidden||socket)return;clearTimeout(retry);
 const url=new URL('/world-live',location.href);url.protocol=location.protocol==='https:'?'wss:':'ws:';
 const connection=new WebSocket(url);socket=connection;connection.onopen=()=>{if(socket!==connection)return;attempt=0;if(fallback){clearInterval(fallback);fallback=0;}};
 connection.onmessage=e=>{if(socket!==connection)return;try{const r=JSON.parse(e.data);if(r.type==='world.revision'&&typeof r.revision==='string'){if(revision&&revision!==r.revision)publish(r.topics);revision=r.revision;}}catch{}};
 connection.onclose=()=>{if(socket!==connection)return;socket=null;if(!users||document.hidden)return;retry=window.setTimeout(connect,Math.min(30000,1500*2**Math.min(attempt++,4)));if(!fallback)fallback=window.setInterval(()=>publish(),60000);};connection.onerror=()=>connection.close();
}
function visibility(){if(document.hidden){clearTimeout(retry);clearInterval(fallback);fallback=0;socket?.close();socket=null;}else if(users&&!socket){publish();connect();}}
// The last user's teardown waits one task: React remounts effects in development, and closing a
// socket that is still connecting logs a browser warning for nothing.
let teardown=0;
export function startWorldLive(){users++;if(users===1){if(teardown){clearTimeout(teardown);teardown=0;}else{document.addEventListener('visibilitychange',visibility);connect();}}return()=>{users--;if(!users)teardown=window.setTimeout(()=>{teardown=0;if(users)return;document.removeEventListener('visibilitychange',visibility);clearTimeout(retry);clearInterval(fallback);fallback=0;socket?.close();socket=null;},0);};}

export function onWorldUpdate(topics:string[],refresh:()=>void){const listener=(event:Event)=>{const changed=(event as CustomEvent<{topics?:string[]}>).detail?.topics;if(!changed||topics.some(t=>changed.includes(t)))refresh();};window.addEventListener(WORLD_UPDATED,listener);return()=>window.removeEventListener(WORLD_UPDATED,listener);}
/**
 * Background refresh that pauses while the tab is hidden and catches up once when it is shown again.
 * The world-live socket already pushes changes; fixed timers are only a safety net, so a hidden tab
 * (often most of a manager's open tabs) costs the server nothing.
 */
export function visibleInterval(refresh:()=>void,ms:number):()=>void{
 let missed=false;
 const timer=window.setInterval(()=>{if(document.hidden){missed=true;return;}refresh();},ms);
 const shown=()=>{if(!document.hidden&&missed){missed=false;refresh();}};
 document.addEventListener('visibilitychange',shown);
 return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',shown);};
}
