// Authored per-map tactical points, kept only as test fixtures (W3-5, owner 2026-12-11, Option A). Bots never read
// these: every go-here point in play comes from `generatedTacticalProfile` (fpsLiveMapCandidates.ts). The map keeps
// its labels (callouts, chokes, area classifier, spawn direction, surfaces, underpass region) in
// `definition.tactical`; `authoredTactics(runtime)` returns those labels plus the points below, in the shape the
// tests were written against. The values are the ones the maps carried before W3-5, unchanged.
import {LIVE_B_APARTMENTS,LIVE_MID_WINDOW} from '../fps/fpsLiveTerrain.ts';

export const LIVE_TACTICAL={
  A:{
    staging:[{x:-20,z:-12},{x:-30,z:-12}],
    rally:[{x:-19,z:-7},{x:-31,z:-7}],
    entries:[{x:-18,z:9},{x:-30,z:7}],
    flash:{x:-21,z:14},
    holds:[{x:-19.6,z:26.8},{x:-29.7,z:24.5},{x:-17.3,z:20.0}],
    postPlant:[{x:-20,z:15},{x:-30,z:14},{x:-26,z:24},{x:-13,z:24},{x:-19,z:9}],
  },
  B:{
    staging:[{x:20,z:-12},{x:31,z:-10}],
    rally:[{x:19,z:-7},{x:31,z:-7}],
    entries:[{x:20,z:10},{x:31,z:9}],
    flash:{x:21,z:15},
    holds:[{x:23,z:29},{x:32,z:26},{x:18,z:24},LIVE_B_APARTMENTS.hold],
    postPlant:[{x:20,z:14},LIVE_B_APARTMENTS.hold,{x:23,z:28},{x:19,z:26},{x:19,z:8}],
  },
};

export const LIVE_MID={
  approach:{x:0,z:-21},
  control:{x:0,z:1},
  underpass:{west:{x:-8.7,z:-10},east:{x:0,z:-10}},
  window:LIVE_MID_WINDOW,
  splits:{A:{x:-19,z:5},B:{x:19,z:5}},
};

export const LIVE_MARKET_PASSAGE={south:{x:16.9,z:18},center:{x:16.9,z:20},north:{x:18,z:24}};

const FONTESSA_BASE={
  A:{
    ...LIVE_TACTICAL.A,
    retakeEntrances:[{x:-17.5,z:27.8},{x:-19.6,z:29.5},{x:-29.7,z:24.5},{x:-19,z:9}],
    postPlantCheeky:[{x:-29.7,z:24.5},{x:-17.3,z:20.0},{x:-27.8,z:14.1}],
    retakeExtras:[{x:-29,z:16},{x:-34,z:16},{x:-25.6,z:25.4}],
    retakeStaging:[{x:-13.5,z:36},{x:-19.6,z:36},{x:-8,z:31}],
    plantChoices:[
      {x:-23,z:18.1,style:'for main'},
      {x:-20.1,z:21,style:'for middle'},
      {x:-23,z:23.9,style:'for guard street'},
      {x:-24.8,z:20,style:'safe civic cover'},
    ],
  },
  B:{
    ...LIVE_TACTICAL.B,
    retakeEntrances:[{x:20,z:32},{x:31,z:29},{x:20,z:10}],
    postPlantCheeky:[{x:22,z:29},{x:29.8,z:19},{x:19.5,z:16}],
    retakeExtras:[LIVE_MARKET_PASSAGE.north,LIVE_MARKET_PASSAGE.center,{x:14.5,z:23},{x:11.5,z:25}],
    retakeStaging:[{x:12,z:36},{x:24,z:36},{x:17,z:34}],
    plantChoices:[
      {x:23,z:18.1,style:'for main'},
      {x:20.1,z:21,style:'for catwalk'},
      {x:23,z:23.9,style:'for guard street'},
      {x:25.9,z:21,style:'for gallery'},
    ],
  },
  mid:LIVE_MID,
  assaultExtras:(site,from)=>[
    ...(from.z>=-18?(site==='A'?[
      {key:'A:west-flank',point:{x:-34,z:12},purpose:'flank'},
      {key:'A:pit-pocket',point:{x:-29,z:16},purpose:'entry'},
      ...(from.z<4?[{key:'A:mid-underpass',point:{x:-8.5,z:-8},purpose:'flank'}]:[]),
    ]:[
      {key:'B:flower-alley',point:{x:14.5,z:23},purpose:'flank'},
      {key:'B:apartments-ramp',point:{x:32,z:14},purpose:'entry'},
      ...(from.z<4?[{key:'B:banana-car',point:{x:20,z:-4},purpose:'clear'}]:[]),
    ]):[]),
    ...(site==='B'&&from.z<19?[{key:'B:market-passage',point:LIVE_MARKET_PASSAGE.center,purpose:'flank'}]:[]),
    ...(from.z<3?[{key:`${site}:mid-split`,point:LIVE_MID.splits[site],purpose:'flank'}]:[]),
  ],
  anchorPoints:{
    A:[{x:-29.7,z:24.5},{x:-19.6,z:26.8}],
    B:[{x:23,z:29},{x:32,z:26}],
  },
  lurkPoints:{
    A:[{x:-12.5,z:-4},{x:-18,z:8}],
    B:[{x:14,z:-11},{x:20,z:10}],
  },
};

/** The unified Fontessa runtime (the only Fontessa in play) carried the base points with its own Mid window and a
 *  filtered set of assault extras. */
const FONTESSA_EXHIBITION={
  ...FONTESSA_BASE,
  mid:{...LIVE_MID,window:{
    hold:LIVE_MID_WINDOW.hold,watch:LIVE_MID_WINDOW.watch,rearApproach:LIVE_MID_WINDOW.rearApproach,
    tApproach:LIVE_MID_WINDOW.tApproach,
  }},
  assaultExtras:(site,from)=>FONTESSA_BASE.assaultExtras(site,from)
    .filter(candidate=>!['B:apartments-ramp','B:banana-car','B:market-passage','A:west-flank'].includes(candidate.key)),
};

const SPILLWAY={
  A:{
    staging:[{x:-36,z:4},{x:-26,z:8},{x:-14,z:4}],
    rally:[{x:-34,z:16},{x:-26,z:18},{x:-12,z:16}],
    entries:[{x:-27,z:28},{x:-12,z:24}],
    flash:{x:-22,z:22},
    holds:[{x:-12,z:38},{x:-24,z:39},{x:-7,z:32},{x:-12,z:46}],
    postPlant:[{x:-25,z:30},{x:-12,z:30},{x:-33,z:26},{x:-20,z:21},{x:-16,z:41},{x:-12,z:46}],
    retakeEntrances:[{x:-12,z:45},{x:-2,z:37},{x:-12,z:22},{x:-32,z:29}],
    postPlantCheeky:[{x:-26,z:39},{x:-19,z:39},{x:-38,z:32},{x:-7,z:37}],
    retakeExtras:[{x:-12,z:46},{x:-4,z:38},{x:-19,z:41},{x:-32,z:28}],
    retakeStaging:[{x:-8,z:48},{x:2,z:40},{x:-10,z:19},{x:-35,z:22}],
    plantChoices:[
      {x:-15,z:28.2,style:'open for Kiosk'},
      {x:-17.5,z:31,style:'behind truck'},
      {x:-12.5,z:31,style:'safe telemetry box'},
      {x:-15,z:33.8,style:'for CT gate & Bank'},
    ],
  },
  B:{
    staging:[{x:18,z:2},{x:28,z:0},{x:40,z:-2}],
    rally:[{x:18,z:11},{x:28,z:12},{x:40,z:10}],
    entries:[{x:20,z:16},{x:28,z:16},{x:39,z:16}],
    flash:{x:26,z:14},
    holds:[{x:24,z:27.1,level:'upper'},{x:35.5,z:26.8},{x:23.5,z:22.0},{x:43.2,z:20.4}],
    postPlant:[{x:37,z:21},{x:22,z:19},{x:20,z:11},{x:39,z:11},{x:24.5,z:27.2,level:'upper'},{x:43.2,z:20.4}],
    retakeEntrances:[{x:36,z:32},{x:23,z:29,level:'upper'},{x:18,z:12},{x:13,z:35,level:'upper'}],
    postPlantCheeky:[{x:25,z:31},{x:42,z:20},{x:35,z:30},{x:17,z:28}],
    retakeExtras:[{x:36,z:33},{x:23,z:30,level:'upper'},{x:18,z:12}],
    retakeStaging:[{x:36,z:36},{x:22,z:36,level:'upper'},{x:24,z:6}],
    plantChoices:[
      {x:28.5,z:20.5,style:'default Pillar'},
      {x:32.5,z:21.5,style:'for Main Tunnel'},
      {x:26.5,z:22.0,style:'safe under Control Deck'},
      {x:31.5,z:18.8,style:'open Short/Pipe'},
    ],
  },
  mid:{
    approach:{x:-12,z:-24},
    control:{x:-12,z:4},
    underpass:{west:{x:-24,z:-1},east:{x:-16,z:-1}},
    window:{
      hold:{x:-12,z:18},
      watch:{x:-12,z:0},
      rearApproach:{x:-12,z:26},
      sideApproach:{x:-20,z:14},
      tApproach:{x:-12,z:6},
    },
    splits:{A:{x:-26,z:8},B:{x:14,z:-5}},
  },
  assaultExtras:(site,from)=>site==='A'?[
    {key:'A:promenade-long',point:{x:-34,z:24},purpose:'flank'},
    {key:'A:parkhouse-toilets',point:{x:-26,z:8},purpose:'control'},
    {key:'A:kiosk-center',point:{x:-12,z:18},purpose:'entry'},
    ...(from.x>0&&from.z<10?[{key:'A:connector-up',point:{x:2,z:4},purpose:'flank'}]:[]),
  ]:[
    {key:'B:short-canal',point:{x:18,z:11},purpose:'entry'},
    {key:'B:storm-pipe',point:{x:28,z:8},purpose:'entry'},
    {key:'B:main-tunnel',point:{x:40,z:10},purpose:'entry'},
    ...(from.x<4?[{key:'B:connector-drop',point:{x:14,z:-6},purpose:'flank'}]:[]),
  ],
  anchorPoints:{
    A:[{x:-12,z:38},{x:-24,z:39},{x:-12,z:46}],
    B:[{x:24,z:27.1,level:'upper'},{x:35.5,z:28.5}],
  },
  lurkPoints:{
    A:[{x:-26,z:8},{x:-34,z:12}],
    B:[{x:7,z:-6},{x:28,z:10},{x:14,z:1}],
  },
};

const BY_MAP={fontessa:FONTESSA_EXHIBITION,spillway:SPILLWAY};

/** The authored profile a test was written against: the runtime's labels plus the old authored points. Accepts a
 *  runtime or a definition. Test fixtures only. */
export function authoredTactics(runtimeOrDefinition){
  const definition=runtimeOrDefinition.definition??runtimeOrDefinition;
  const points=BY_MAP[definition.id];
  if(!points)throw new Error(`No authored test points for map ${definition.id}`);
  return {...definition.tactical,...points};
}
