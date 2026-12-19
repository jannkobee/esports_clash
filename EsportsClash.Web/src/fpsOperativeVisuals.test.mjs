import { readFileSync } from 'node:fs';
import { OperativeRigLibrary } from './fps/fpsOperativeRig.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Color3, FreeCamera, NullEngine, Scene, StandardMaterial, TransformNode, Vector3, VertexBuffer } from '@babylonjs/core';
import {
  CT_OPERATIVE_STYLES,
  OPERATIVE_FACE_TRAITS,
  T_OPERATIVE_STYLES,
  resolveOperativeStyle,
} from './fps/fpsOperativeDesign.ts';
import { LIVE_WEAPONS } from './fps/fpsLiveWeapons.ts';
import { FpsBroadcastAudio } from './fps/fpsBroadcastAudio.ts';
import {
  applyOperativeAnimation,
  create3DWeaponMesh,
  createTacticalOperativeMesh,
  createViewmodelMesh,
  updateOperativeUtilityCarry,
} from './fps/fpsLiveViewer.ts';
import { FpsLiveSimulation } from './fps/fpsLiveSimulation.ts';
import { FPS_IDENTITY_PERSONALITIES, generatePlayerDNA } from './fps/fpsIdentity.ts';
import { FPS_CT_POSITIONS, FPS_T_POSITIONS } from './fps/fpsPlayerArchitecture.ts';

function createSceneFixture() {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const materials = new Map();
  const libraries = [];
  const getMat = (hex) => {
    const key = hex.toLowerCase();
    let mat = materials.get(key);
    if (!mat) {
      mat = new StandardMaterial(`mat-${key}`, scene);
      mat.diffuseColor = Color3.FromHexString(hex);
      materials.set(key, mat);
    }
    return mat;
  };
  return {
    scene,
    getMat,
    async attachRig(op,force) {
      const library=new OperativeRigLibrary(scene);libraries.push(library);
      await library.loadFromBuffer(force,readFileSync(new URL(`../public/models/fps-operatives/${force}-operative.glb`,import.meta.url)));
      const rig=library.instantiate(force,op.root.name);rig.root.parent=op.root;op.rigged=rig;return rig;
    },
    dispose: () => {
      for(const library of libraries)library.dispose();
      scene.dispose();
      engine.dispose();
    },
  };
}

function makeBasePlayer(force, id) {
  const plan = { tempo: 0.6, structure: 0.7, aggression: 0.5, preparation: 0.7, freedom: 0.5, economy: 0.8 };
  const coach = { ...plan, rigidity: 0.7, communication: 0.7, leadership: 0.7, adaptability: 0.7, development: 0.5 };
  const chemistry = { trust: 0.6, communication: 0.6, understanding: 0.6, leadershipAcceptance: 0.6, roleCompetition: 0.3 };
  const cards = Array.from({ length: 10 }, (_, i) => ({
    id: `vis-p-${i}`,
    name: `Vis ${i}`,
    stats: { rifling: 80, positioning: 80, entry: 80, sniping: 80, utility: 80, shotcalling: 80 },
  }));
  const identity = {
    players: Object.fromEntries(cards.map((p, i) => [
      p.id,
      {
        id: p.id,
        assignments: { t: FPS_T_POSITIONS[i % 5], ct: FPS_CT_POSITIONS[i % 5] },
        personality: FPS_IDENTITY_PERSONALITIES[i],
        dna: generatePlayerDNA(p.id),
        intensity: 0.6,
        roleSuitability: 0.6,
        familiarity: 0.5,
      },
    ])),
    teams: { blue: { coach, plan, chemistry }, red: { coach, plan, chemistry } },
  };
  const sim = new FpsLiveSimulation(cards.slice(0, 5), cards.slice(5), 1142026, identity);
  const snap = sim.snapshot();
  const template = snap.players.find((p) => (force === 't' ? p.attacking : !p.attacking)) ?? snap.players[0];
  return {
    ...template,
    id,
    attacking: force === 't',
    hp: 100,
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    recoilYaw: 0,
    recoilPitch: 0,
    speed: 0,
    jump: false,
    jumpY: 0,
    crouch: false,
    weapon: 'ak47',
    equipped: 'ak47',
    weaponReady: 0,
    lastShot: -10,
    lastSwing: -10,
    reload: 0,
    reloadDuration: 2.2,
    channel: 0,
    blinded: 0,
    throwAt: undefined,
    utilityPrep: undefined,
    scopeState: 'hip',
    scopeLevel: 0,
    radioMessage: undefined,
  };
}

test('handling anchors contain no legacy CT or T body geometry',()=>{
  const f=createSceneFixture();
  try{for(const force of ['ct','t']){
    const op=createTacticalOperativeMesh(force,`anchors-${force}`,f.scene,f.getMat,0);
    assert.equal(op.root.getChildMeshes().filter(m=>m.isEnabled()).length,0);
    assert.equal(op.root.getChildMeshes().length,5,'Only the reload magazine and four carried utilities are meshes');
    assert.ok(op.root.getChildTransformNodes().length>=10);
  }}finally{f.dispose();}
});

test('first-person viewmodels reflect operative sleeve roll, fingerless gloves, and fabric palette', () => {
  const f = createSceneFixture();
  try {
    const rolledCt = CT_OPERATIVE_STYLES.find((s) => s.sleeveRolled);
    const fullCt = CT_OPERATIVE_STYLES.find((s) => !s.sleeveRolled);
    const fingerlessT = T_OPERATIVE_STYLES.find((s) => s.fingerless);
    assert.ok(rolledCt && fullCt && fingerlessT);

    const vmRolled = createViewmodelMesh('m4a1_s', 'blue', 'vm-rolled', f.scene, f.getMat, false, rolledCt);
    const rolledMeshes = vmRolled.getChildMeshes();
    assert.ok(rolledMeshes.some((m) => m.name === 'vm-rolled-r-sleeve'), 'rolled variant builds right cuff');
    assert.ok(rolledMeshes.some((m) => m.name === 'vm-rolled-l-sleeve'), 'rolled variant builds left cuff');
    assert.equal(rolledMeshes.find((m) => m.name === 'vm-rolled-r-forearm')?.material, f.getMat(rolledCt.skin));
    assert.equal(rolledMeshes.find((m) => m.name === 'vm-rolled-r-fingers')?.material, f.getMat(rolledCt.glove));

    const vmFull = createViewmodelMesh('m4a1_s', 'blue', 'vm-full', f.scene, f.getMat, false, fullCt);
    const fullMeshes = vmFull.getChildMeshes();
    assert.ok(fullMeshes.some((m) => m.name === 'vm-full-r-strap'), 'full-sleeve variant wears a cuff strap');
    assert.equal(fullMeshes.some((m) => m.name === 'vm-full-r-sleeve'), false);
    assert.equal(fullMeshes.find((m) => m.name === 'vm-full-r-forearm')?.material, f.getMat(fullCt.fabric));

    const vmFingerless = createViewmodelMesh('ak47', 'red', 'vm-fingerless', f.scene, f.getMat, true, fingerlessT);
    const fingerlessMeshes = vmFingerless.getChildMeshes();
    assert.equal(fingerlessMeshes.find((m) => m.name === 'vm-fingerless-r-fingers')?.material, f.getMat(fingerlessT.skin));
    assert.equal(fingerlessMeshes.find((m) => m.name === 'vm-fingerless-l-fingers')?.material, f.getMat(fingerlessT.skin));
    assert.equal(fingerlessMeshes.find((m) => m.name === 'vm-fingerless-r-palm')?.material, f.getMat(fingerlessT.glove));
  } finally {
    f.dispose();
  }
});

test('applyOperativeAnimation differentiates weapon stances, landing compression, hit flinch, sprint lean, and converges cleanly across 60Hz/120Hz', () => {
  const f = createSceneFixture();
  try {
    const buildActor = (id, force, weapon) => {
      const operative = createTacticalOperativeMesh(force, id, f.scene, f.getMat, 0);
      const gunNode = create3DWeaponMesh(weapon, `${id}-gun`, f.scene, f.getMat, force === 't');
      gunNode.parent = new TransformNode(`${id}-gun-holder`, f.scene);
      return { operative, force, gunNode, gunWeapon: weapon };
    };

    // 1. Distinct stances for rifle vs pistol vs heavy vs knife
    const rifleActor = buildActor('st-rifle', 'ct', 'm4a1_s');
    const pistolActor = buildActor('st-pistol', 'ct', 'deagle');
    const heavyActor = buildActor('st-heavy', 'ct', 'negev');
    const knifeActor = buildActor('st-knife', 't', 'knife');

    const baseCt = makeBasePlayer('ct', 'st-ct');
    applyOperativeAnimation(rifleActor, { ...baseCt, equipped: 'm4a1_s', weapon: 'm4a1_s' }, 1, 1 / 60);
    applyOperativeAnimation(pistolActor, { ...baseCt, equipped: 'deagle', weapon: 'deagle' }, 1, 1 / 60);
    applyOperativeAnimation(heavyActor, { ...baseCt, equipped: 'negev', weapon: 'negev' }, 1, 1 / 60);
    const slashingT = { ...makeBasePlayer('t', 'st-t'), equipped: 'knife', weapon: 'knife', lastSwing: 0.9 };
    applyOperativeAnimation(knifeActor, slashingT, 1.02, 1 / 60);

    assert.ok(pistolActor.operative.rightElbowPivot.rotation.x > rifleActor.operative.rightElbowPivot.rotation.x + 0.25,
      'pistol extends right forearm more than rifle shoulder-stock grip');
    assert.ok(heavyActor.gunNode.position.y < rifleActor.gunNode.position.y - 0.02,
      'heavy weapon sits slightly lower at hip support height');
    assert.ok(Math.abs(knifeActor.operative.spine.rotation.y) > 0.1,
      'knife slash drives torso torque follow-through');
    assert.equal(rifleActor.operative.headPivot.rotation.y, 0,
      'stationary unblinded operative keeps zero idle head yaw sweep');

    // 2. Airborne jump tuck -> landing squash & recovery
    const jumpActor = buildActor('jump-actor', 'ct', 'm4a1_s');
    const jumpState = { ...baseCt, equipped: 'm4a1_s', weapon: 'm4a1_s' };
    applyOperativeAnimation(jumpActor, { ...jumpState, jump: false, jumpY: 0 }, 0.5, 1 / 60);
    applyOperativeAnimation(jumpActor, { ...jumpState, jump: true, jumpY: 0.65 }, 0.52, 1 / 60);
    const riseKneeX = jumpActor.operative.leftKneePivot.rotation.x;
    applyOperativeAnimation(jumpActor, { ...jumpState, jump: true, jumpY: 0.35 }, 0.54, 1 / 60);
    const fallKneeX = jumpActor.operative.leftKneePivot.rotation.x;
    assert.notEqual(riseKneeX, fallKneeX, 'rising and descending jump phases adjust knee tuck differently');

    applyOperativeAnimation(jumpActor, { ...jumpState, jump: false, jumpY: 0 }, 0.56, 1 / 60);
    assert.ok((jumpActor.operative.landSquash ?? 0) > 0.5, 'landing triggers impact compression impulse');
    assert.ok(jumpActor.operative.spine.position.y < 1.03, 'landing squash visibly dips pelvis/spine height');
    for (let i = 0; i < 20; i++) {
      applyOperativeAnimation(jumpActor, { ...jumpState, jump: false, jumpY: 0 }, 0.58 + i * (1 / 60), 1 / 60);
    }
    assert.ok((jumpActor.operative.landSquash ?? 1) < 0.08, 'landing squash recovers back to neutral stance');

    // 3. Non-lethal damage hit flinch
    const flinchActor = buildActor('flinch-actor', 't', 'ak47');
    const healthy = makeBasePlayer('t', 'flinch-t');
    applyOperativeAnimation(flinchActor, { ...healthy, hp: 100 }, 1.0, 1 / 60);
    applyOperativeAnimation(flinchActor, { ...healthy, hp: 60 }, 1.02, 1 / 60);
    applyOperativeAnimation(flinchActor, { ...healthy, hp: 60 }, 1.04, 1 / 60);
    assert.ok((flinchActor.operative.flinch ?? 0) > 0.5, 'non-lethal damage triggers hit flinch');
    assert.ok(Math.abs(flinchActor.operative.spine.rotation.z) > 0.02, 'hit flinch rolls torso');
    for (let i = 0; i < 20; i++) {
      applyOperativeAnimation(flinchActor, { ...healthy, hp: 60 }, 1.06 + i * (1 / 60), 1 / 60);
    }
    assert.ok((flinchActor.operative.flinch ?? 1) < 0.05, 'hit flinch recovers cleanly');

    // 4. Sprint forward lean + 60Hz vs 120Hz convergence
    const sprint60 = buildActor('conv-a', 'ct', 'm4a1_s');
    const sprint120 = buildActor('conv-b', 'ct', 'm4a1_s');
    const stepPose = (actor, dt, steps) => {
      for (let i = 0; i < steps; i++) {
        const t = i * dt;
        applyOperativeAnimation(actor, {
          ...baseCt,
          equipped: 'm4a1_s',
          weapon: 'm4a1_s',
          x: t * 2.5,
          z: t * 2.5,
          speed: 3.1,
          crouch: false,
          pitch: -0.08,
        }, t, dt);
      }
    };
    stepPose(sprint60, 1 / 60, 18);
    stepPose(sprint120, 1 / 120, 36);
    assert.ok(sprint60.operative.spine.rotation.x > 0.04, 'forward sprint produces athletic torso lean');
    const pivots60 = [
      sprint60.operative.spine, sprint60.operative.headPivot,
      sprint60.operative.leftArmPivot, sprint60.operative.rightArmPivot,
      sprint60.operative.leftElbowPivot, sprint60.operative.rightElbowPivot,
    ];
    const pivots120 = [
      sprint120.operative.spine, sprint120.operative.headPivot,
      sprint120.operative.leftArmPivot, sprint120.operative.rightArmPivot,
      sprint120.operative.leftElbowPivot, sprint120.operative.rightElbowPivot,
    ];
    for (let i = 0; i < pivots60.length; i++) {
      assert.ok(Math.abs(pivots60[i].rotation.x - pivots120[i].rotation.x) < 0.01);
      assert.ok(Math.abs(pivots60[i].rotation.y - pivots120[i].rotation.y) < 0.01);
      assert.ok(Math.abs(pivots60[i].rotation.z - pivots120[i].rotation.z) < 0.01);
    }
  } finally {
    f.dispose();
  }
});

test('Fontessa operatives use 1 CT and 1 T outfit with varied facial traits and reserve alternate outfits for map slots', () => {
  assert.equal(OPERATIVE_FACE_TRAITS.length, 5);
  const f = createSceneFixture();
  try {
    const ctIds = ['ct-alpha', 'ct-bravo', 'ct-charlie', 'ct-delta', 'ct-echo'];
    const tIds = ['t-alpha', 't-bravo', 't-charlie', 't-delta', 't-echo'];

    const ctStyles = ctIds.map((id, i) => resolveOperativeStyle('ct', id, i));
    const tStyles = tIds.map((id, i) => resolveOperativeStyle('t', id, i));
    assert.equal(new Set(ctStyles.map((s) => s.code)).size, 1, 'default Fontessa CT squad shares 1 unit outfit');
    assert.equal(new Set(tStyles.map((s) => s.code)).size, 1, 'default Fontessa T squad shares 1 unit outfit');
    assert.equal(new Set(ctStyles.map((s) => s.face?.code)).size, 5, '5 distinct facial profiles across CT squad');
    assert.equal(new Set(tStyles.map((s) => s.face?.code)).size, 5, '5 distinct facial profiles across T squad');

    // Other maps can still select all 5 CT and 5 T unit styles explicitly via mapStyleSlot
    assert.equal(new Set([0, 1, 2, 3, 4].map((slot) => resolveOperativeStyle('ct', 'm', 0, slot).code)).size, 5);
    assert.equal(new Set([0, 1, 2, 3, 4].map((slot) => resolveOperativeStyle('t', 'm', 0, slot).code)).size, 5);
  } finally {
    f.dispose();
  }
});

test('two-handed weapon IK seats both palms on grips and forends within 15mm across weapons, crouches, and pitch', () => {
  const f = createSceneFixture();
  new FreeCamera('ik-cam', new Vector3(0, 2, -5), f.scene);
  try {
    const cases = [
      { weapon: 'ak47', right: new Vector3(0, -0.058, -0.055), left: new Vector3(0, -0.010, 0.185) },
      { weapon: 'm4a1_s', right: new Vector3(0, -0.055, -0.055), left: new Vector3(0, -0.010, 0.185) },
      { weapon: 'deagle', right: new Vector3(0, -0.056, -0.030), left: new Vector3(-0.020, -0.054, -0.006) },
      { weapon: 'usp_s', right: new Vector3(0, -0.045, -0.025), left: new Vector3(-0.020, -0.048, -0.008) },
      { weapon: 'mp9', right: new Vector3(0, -0.048, -0.015), left: new Vector3(0, -0.048, 0.138) },
      { weapon: 'nova', right: new Vector3(0, -0.050, -0.055), left: new Vector3(0, 0.008, 0.195) },
      // The support hand sits 40 mm further back under the AWP's forend since the 2026-12-04 hold pass.
      { weapon: 'sniper', right: new Vector3(0, -0.055, -0.115), left: new Vector3(0, 0.012, 0.085) },
    ];
    const palmOffset = new Vector3(0, -0.24, 0);
    const op = createTacticalOperativeMesh('ct', 'ik-check', f.scene, f.getMat, 0);

    for (const c of cases) {
      const gun = create3DWeaponMesh(c.weapon, `ik-${c.weapon}`, f.scene, f.getMat, false);
      const view = { operative: op, force: 'ct', gunNode: gun, gunWeapon: c.weapon };
      for (const [crouch, pitch] of [[false, 0], [true, 0], [false, 0.35], [false, -0.35]]) {
        if (op.poseMemory) op.poseMemory.initialized = false;
        op.crouchPose = crouch ? 1 : 0;
        op.root.position.set(1.5, 0, -0.8);
        op.root.rotation.y = 0.7;
        applyOperativeAnimation(view, {
          ...makeBasePlayer('ct', 'ik-p'),
          x: 1.5,
          z: -0.8,
          yaw: 0.7,
          pitch,
          crouch,
          equipped: c.weapon,
          weapon: c.weapon,
        }, 10, 1 / 60);
        op.root.computeWorldMatrix(true);
        op.leftElbowPivot.computeWorldMatrix(true);
        op.rightElbowPivot.computeWorldMatrix(true);
        gun.computeWorldMatrix(true);

        const rightPalm = Vector3.TransformCoordinates(palmOffset, op.rightElbowPivot.getWorldMatrix());
        const leftPalm = Vector3.TransformCoordinates(palmOffset, op.leftElbowPivot.getWorldMatrix());
        const rightSocket = Vector3.TransformCoordinates(c.right, gun.getWorldMatrix());
        const leftSocket = Vector3.TransformCoordinates(c.left, gun.getWorldMatrix());

        const errR = Vector3.Distance(rightPalm, rightSocket);
        const errL = Vector3.Distance(leftPalm, leftSocket);
        assert.ok(errR < 0.015, `${c.weapon} crouch=${crouch} pitch=${pitch} right hand err=${errR.toFixed(4)}`);
        assert.ok(errL < 0.015, `${c.weapon} crouch=${crouch} pitch=${pitch} left hand err=${errL.toFixed(4)}`);
      }
      gun.dispose();
    }
  } finally {
    f.dispose();
  }
});

test('drawn GLB walking keeps the firearm steady while feet stride and crouching bends the knees', async () => {
  const f=createSceneFixture();
  try{
    const op=createTacticalOperativeMesh('t','walk-t',f.scene,f.getMat,1),rig=await f.attachRig(op,'t');
    const gun=create3DWeaponMesh('ak47','walk-ak',f.scene,f.getMat,true);
    const view={operative:op,force:'t',gunNode:gun,gunWeapon:'ak47'};
    const base={...makeBasePlayer('t','walk-p'),equipped:'ak47',weapon:'ak47',speed:3.1,stance:'run',jump:false,jumpY:0,groundY:0};
    const heights=[],feet=[];
    for(let i=0;i<84;i++){
      const z=i/60*3.1;op.root.position.set(0,0,z);
      applyOperativeAnimation(view,{...base,x:0,z},5+i/60,1/60);
      op.root.computeWorldMatrix(true);rig.root.computeWorldMatrix(true);for(const bone of rig.boneList)bone.computeWorldMatrix(true);
      if(i>=60){heights.push(gun.position.y);feet.push(rig.bones.LeftFoot.getAbsolutePosition().z-z);}
    }
    assert.ok(Math.max(...heights)-Math.min(...heights)<.04,'drawn firearm has less than 4 cm of vertical walk motion');
    assert.ok(Math.max(...feet)-Math.min(...feet)>.12,`drawn foot must stride (range ${Math.max(...feet)-Math.min(...feet)}, phase ${op.stridePhase})`);
    op.root.position.set(0,0,0);
    for(let i=0;i<45;i++)applyOperativeAnimation(view,{...base,x:0,z:0,speed:0,crouch:true},7+i/60,1/60);
    op.root.computeWorldMatrix(true);rig.root.computeWorldMatrix(true);for(const bone of rig.boneList)bone.computeWorldMatrix(true);
    const hip=rig.bones.LeftUpLeg.getAbsolutePosition(),knee=rig.bones.LeftLeg.getAbsolutePosition(),foot=rig.bones.LeftFoot.getAbsolutePosition();
    const bend=Math.acos(Math.max(-1,Math.min(1,Vector3.Dot(hip.subtract(knee).normalize(),foot.subtract(knee).normalize()))));
    assert.ok(bend<2.4,'drawn crouched knee is bent, rather than measuring an invisible handling pivot');
    assert.ok(knee.z>hip.z+.05,'the crouched knee projects forward under the thigh');
  }finally{f.dispose();}
});

test('supplied gunshot samples replace only their matching weapons and retain spatial cues', async (t) => {
  const audio = new FpsBroadcastAudio();
  const context = {
    currentTime: 10,
    state: 'running',
    sampleRate: 48000,
    createBuffer(numberOfChannels, length, sampleRate) {
      const tracks = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
      return { numberOfChannels, duration: length / sampleRate, sampleRate, getChannelData: i => tracks[i] };
    },
    async decodeAudioData(data) {
      const url = new TextDecoder().decode(data);
      const buffer = this.createBuffer(2, 48000, 48000);
      const [start, marker] = ({
        '/audio/ak.mp3': [35, .25], '/audio/m4.mp3': [31, .5], '/audio/deagle.mp3': [17, .75],
      })[url] ?? [0, 0];
      buffer.getChannelData(1)[start * 48] = marker;
      buffer.getChannelData(0).fill(.5, (start + 10) * 48);
      if (url === '/audio/ak.mp3') buffer.getChannelData(0).fill(1, 140 * 48);
      return buffer;
    },
  };
  t.mock.method(globalThis, 'fetch', async url => new Response(url, { status: url === '/audio/footsteps.mp3' ? 404 : 200 }));
  const played = [];
  let synthesized = 0;
  Object.assign(audio, {
    context,
    playBufferSlice: (_, buffer, when, offset, duration, pan, gain, pitch, filter, cutoff) =>
      played.push({ buffer, when, offset, duration, pan, gain, pitch, filter, cutoff }),
    playNoiseBurst: () => { synthesized++; },
    playTone: () => {},
  });
  const shot = (weapon, x) => audio.play({ kind: 'gunshot', weapon, x, z: 0 }, { x: 0, z: 0, yaw: 0 });
  shot('ak47', 0);
  assert.ok(synthesized > 0, 'AK stays audible while the sample is loading');
  await audio.loadAudioSamples(context);
  const fallbackBefore = synthesized;
  shot('ak47', 0);
  shot('m4a1_s', -6);
  shot('deagle', 6);
  shot('ak47', 30);
  assert.deepEqual(played.map(({ buffer }) => buffer.getChannelData(0)[0]), [.125, .25, .375, .125]);
  assert.ok(played.every(({ buffer }) => buffer.numberOfChannels === 1));
  assert.ok(played.every(({ when, offset }) => when === 10 && offset === 0), 'each shot cues its trimmed sample immediately');
  assert.ok(played[0].buffer.duration <= .105 && played[0].duration <= .105, 'one AK cue ends before the recorded follow-up shot');
  assert.deepEqual(played.map(({ pan }) => pan), [0, -1, 1, 1]);
  assert.ok(played[3].gain < played[0].gain, 'the same shot gets quieter at a distance');
  assert.equal(synthesized, fallbackBefore, 'the sample replaces the corresponding synthesized shot');
  assert.equal(audio.gunshotSamples.size, Object.keys(LIVE_WEAPONS).length);
  for (const weapon of Object.keys(LIVE_WEAPONS)) {
    played.length = 0;
    for (let i = 0; i < 5; i++) shot(weapon, 3);
    assert.equal(played.length, 5, 'one voice per shot');
    assert.equal(new Set(played.map(p => p.pitch)).size, 4);
    assert.equal(new Set(played.map(p => p.buffer)).size, 4);
    assert.equal(played[0].buffer, played[4].buffer, 'reuse prepared buffers');
    assert.ok(played.every(p => Math.abs(p.pitch - 1) < .02));
    shot(weapon, 35);
    audio.playGunshot(context, weapon, { range: 3, gain: .5, pan: .2, wetBoost: .1, lowpassHz: 1300, occludedWalls: 1 });
    const far = played[5].buffer;
    assert.equal(played[6].buffer, far, 'walls also remove close action');
    assert.equal(played[6].cutoff, 1300);
    const dry = far.getChannelData(0);
    const near = played[0].buffer.getChannelData(0);
    assert.ok(played.every(p => p.buffer.numberOfChannels === 1 && p.buffer.getChannelData(0).every(Number.isFinite)), weapon);
    assert.ok(played[0].gain > played[5].gain && played[0].pan === 1, weapon);
    assert.ok(near.some((v, i) => Math.abs(v - dry[i]) > .05), weapon);
    assert.ok(near.some((v, i) => v !== played[1].buffer.getChannelData(0)[i]), weapon);
    const energy = (start, end) => dry.slice(start * 48, end * 48).reduce((sum, v) => sum + v * v, 0);
    assert.ok(energy(0, 35) > energy(90, 125) * 1.2, weapon + ' has a clear attack');
    const stops = { sniper: [479, 707], scout: [479, 707], nova: [342, 553], mag7: [342, 553] }[weapon];
    for (const ms of stops ?? []) {
      // The report can still be reflecting when the pump reaches its stop.
      const extra = near.slice(ms * 48, (ms + 10) * 48)
        .reduce((sum, v, i) => sum + (v - dry[ms * 48 + i]) ** 2, 0);
      assert.ok(extra > .1 && extra > 100 * energy(ms, ms + 10), weapon + ' cycles only close up');
    }
    assert.equal(synthesized, fallbackBefore, weapon + ' needs no extra live layers');
  }
});

test('HE grenade detonation audio is synthesized separately from the C4 bomb explosion sample', () => {
  const audio = new FpsBroadcastAudio();
  const playedBuffers = [];
  const durations = [];
  const makeParam = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const fakeNode = () => ({ connect() {}, gain: makeParam(), frequency: makeParam(), Q: makeParam(), pan: makeParam(), type: 'lowpass' });
  const mockExplosionBuffer = { duration: 3.2 };
  const fakeContext = {
    sampleRate: 44100,
    currentTime: 10,
    createGain: () => fakeNode(),
    createBiquadFilter: () => fakeNode(),
    createStereoPanner: () => fakeNode(),
    createOscillator: () => ({
      ...fakeNode(),
      start() {},
      stop(endAt) { durations.push(endAt - 10); },
      onended: null,
    }),
    createBufferSource: () => {
      const src = {
        buffer: null,
        playbackRate: { value: 1 },
        connect() {},
        start() { playedBuffers.push(src.buffer); },
        stop(endAt) { durations.push(endAt - 10); },
        onended: null,
      };
      return src;
    },
  };

  Object.assign(audio, {
    context: fakeContext,
    dryBus: fakeNode(),
    wetBus: fakeNode(),
    noise: { duration: 1.6 },
    pinkNoise: { duration: 1.6 },
    explosionBuffer: mockExplosionBuffer,
  });

  audio.playHeExplode(fakeContext, { gain: 1, pan: 0, range: 3, lowpassHz: 18000, wetBoost: 0, occludedWalls: 0 });
  assert.equal(playedBuffers.includes(mockExplosionBuffer), false, 'HE grenade must not play the C4 bomb explosion sample');
  assert.ok(durations.length >= 4 && Math.max(...durations) <= 0.45, 'HE grenade plays a punchy ~0.38s frag burst');

  playedBuffers.length = 0;
  audio.playBombExplode(fakeContext, 1, 0);
  assert.equal(playedBuffers.includes(mockExplosionBuffer), true, 'C4 bomb detonation continues to use explosionBuffer');
});

test('rig grenades follow the inventory: none carried, none shown; the one in hand leaves the pouch', () => {
  const f = createSceneFixture();
  try {
    for (const force of ['ct', 't']) {
      const op = createTacticalOperativeMesh(force, `carry-${force}`, f.scene, f.getMat);
      const shown = () => Object.fromEntries(op.utilityCarry.map((c) => [c.kind, c.mesh.isEnabled(false)]));
      assert.deepEqual(op.utilityCarry.map((c) => c.kind).sort(), ['flash', 'he', 'incendiary', 'smoke']);
      for (const c of op.utilityCarry) {
        assert.ok(c.mesh.name.includes(`-${force}-kit-`));
        assert.notEqual(c.mesh.name.endsWith('_merged'), true);
      }
      const player = { hp: 100, equipped: 'rifle', smoke: 0, flash: 0, he: 0, incendiary: 0 };
      updateOperativeUtilityCarry(op, player);
      assert.deepEqual(shown(), { smoke: false, flash: false, he: false, incendiary: false });
      updateOperativeUtilityCarry(op, { ...player, smoke: 1, flash: 2 });
      assert.deepEqual(shown(), { smoke: true, flash: true, he: false, incendiary: false });
      updateOperativeUtilityCarry(op, { ...player, smoke: 1, flash: 1, equipped: 'smoke' });
      assert.deepEqual(shown(), { smoke: false, flash: true, he: false, incendiary: false });
      updateOperativeUtilityCarry(op, { ...player, hp: 0, smoke: 1 });
      assert.equal(shown().smoke, false);
    }
  } finally {
    f.dispose();
  }
});



test('1st-person POV viewmodels use sculpted cylindrical forearms, contoured hands, and beveled AK/M4 receivers', () => {
  const f = createSceneFixture();
  try {
    const akVm = createViewmodelMesh('ak47', 'red', 'vm-pov-ak', f.scene, f.getMat, true);
    const meshes = akVm.getChildMeshes();
    const forearmL = meshes.find((m) => m.name === 'vm-pov-ak-l-forearm');
    const forearmR = meshes.find((m) => m.name === 'vm-pov-ak-r-forearm');
    const palmL = meshes.find((m) => m.name === 'vm-pov-ak-l-palm');
    const knuckleL = meshes.find((m) => m.name === 'vm-pov-ak-l-knuckle');
    const fingersL = meshes.find((m) => m.name === 'vm-pov-ak-l-fingers');
    assert.ok(forearmL && forearmR && palmL && knuckleL && fingersL);

    const vCount = (m) => (m.getVerticesData(VertexBuffer.PositionKind)?.length ?? 0) / 3;
    assert.ok(vCount(forearmL) > 80, `1P left forearm must be contoured 3D capsule geometry (got ${vCount(forearmL)} verts)`);
    assert.ok(vCount(forearmR) > 80, `1P right forearm must be contoured 3D capsule geometry (got ${vCount(forearmR)} verts)`);
    assert.ok(vCount(palmL) > 24 && vCount(fingersL) > 24, '1P hand and finger clusters are rounded 3D meshes, not raw boxes');

    assert.ok(meshes.some((m) => m.name === 'vm-pov-ak-gun-dust-cover'), 'AK-47 viewmodel has sculpted top dust cover');
    assert.ok(meshes.some((m) => m.name === 'vm-pov-ak-gun-upper-guard'), 'AK-47 viewmodel has contoured upper handguard');
    assert.ok(meshes.some((m) => m.name === 'vm-pov-ak-gun-gas-block'), 'AK-47 includes slanted gas block');
    assert.ok(meshes.some((m) => m.name === 'vm-pov-ak-gun-cleaning-rod'), 'AK-47 includes under-barrel cleaning rod');
    assert.ok(meshes.some((m) => m.name.includes('tritium')), 'firearms include 3-dot tritium iron sight beads');
    assert.equal(meshes.some((m) => m.name.includes('watch')), false, 'the owner had the watch removed (2026-11-30)');
    assert.ok(meshes.some((m) => m.name === 'vm-pov-ak-l-digit-0') && meshes.some((m) => m.name === 'vm-pov-ak-r-digit-0'),
      'both hands sculpt individual articulated finger digits');
    assert.equal(meshes.some((m) => m.name.includes('top-rail')), false, 'AK-47 omits bulky boxy Picatinny studs along dust cover');

    const m4Vm = createViewmodelMesh('m4a1_s', 'blue', 'vm-pov-m4', f.scene, f.getMat, false);
    const m4Meshes = m4Vm.getChildMeshes();
    assert.ok(m4Meshes.some((m) => m.name === 'vm-pov-m4-gun-upper-crown'), 'M4A1-S viewmodel has rounded upper receiver crown');
    assert.ok(m4Meshes.some((m) => m.name === 'vm-pov-m4-gun-charging-handle'), 'M4A1-S includes T-charging handle');
    assert.ok(m4Meshes.some((m) => m.name === 'vm-pov-m4-gun-forward-assist'), 'M4A1-S includes forward assist');
    assert.ok(m4Meshes.some((m) => m.name === 'vm-pov-m4-r-trigger-finger'), 'right hand includes trigger finger geometry');
    assert.ok(meshes.every((m) => m.renderingGroupId === 1) && m4Meshes.every((m) => m.renderingGroupId === 1),
      '1st-person viewmodels render in foreground group 1 above smoke depth');
  } finally {
    f.dispose();
  }
});

test('drawn crouching, planting and defusing heads stay above the neck and chest', async () => {
  const f=createSceneFixture();
  try{
    for(const force of ['ct','t']){
      const op=createTacticalOperativeMesh(force,`neck-${force}`,f.scene,f.getMat,0),rig=await f.attachRig(op,force);
      const gun=create3DWeaponMesh('glock',`neck-gun-${force}`,f.scene,f.getMat,force==='t');
      const view={operative:op,force,gunNode:gun,gunWeapon:'glock'},base={...makeBasePlayer(force,`neck-${force}`),equipped:'glock',weapon:'glock',groundY:0,stance:'hold'};
      for(const channel of [0,2]){
        for(let i=0;i<45;i++)applyOperativeAnimation(view,{...base,equipped:channel&&force==='t'?'bomb':'glock',crouch:true,channel},2+i/60,1/60);
        op.root.computeWorldMatrix(true);rig.root.computeWorldMatrix(true);for(const bone of rig.boneList)bone.computeWorldMatrix(true);
        const head=rig.bones.Head.getAbsolutePosition(),neck=rig.bones.Neck.getAbsolutePosition(),chest=rig.bones.Chest.getAbsolutePosition();
        assert.ok(head.y>neck.y+.04,`${force}: the drawn head stays above its neck while bent forward`);
        assert.ok(head.y<1.4,`${force}: the drawn head lowers with the crouched body`);
        assert.ok(Vector3.Distance(head,chest)>.20,`${force}: the bent head stays clear of the chest in 3D (${Vector3.Distance(head,chest)})`);
        assert.ok(Vector3.Distance(head,neck)<.3,`${force}: neck-to-head continuity stays anatomical`);
      }
    }
  }finally{f.dispose();}
});

test('semi-auto pistols animate slide blowback on firing and settle cleanly between shots', () => {
  const f = createSceneFixture();
  try {
    const op = createTacticalOperativeMesh('ct', 'recoil-ct', f.scene, f.getMat, 0);
    const deagle = create3DWeaponMesh('deagle', 'recoil-deagle', f.scene, f.getMat, false);
    const view = { operative: op, force: 'ct', gunNode: deagle, gunWeapon: 'deagle' };
    const meta = deagle.metadata;
    assert.ok(meta?.slide && meta?.slideHomeZ !== undefined, '3D Deagle tracks upper slide mesh for blowback');

    const base = { ...makeBasePlayer('ct', 'recoil-ct'), equipped: 'deagle', weapon: 'deagle', lastShot: 1.0 };
    applyOperativeAnimation(view, base, 1.03, 1 / 60);
    const kickedZ = meta.slide.position.z;
    assert.ok(kickedZ < meta.slideHomeZ - 0.015, `Deagle slide blows backward cleanly at t+0.03s (${kickedZ.toFixed(4)} vs home ${meta.slideHomeZ.toFixed(4)})`);

    applyOperativeAnimation(view, base, 1.30, 1 / 60);
    assert.ok(Math.abs(meta.slide.position.z - meta.slideHomeZ) < 1e-5, 'Deagle slide returns flush to rest position after cycle');

    const empty = { ...base, ammo: 0, reload: 0 };
    applyOperativeAnimation(view, empty, 1, 0);
    assert.equal(meta.slide.position.z, meta.slideHomeZ, 'last shot starts in battery');
    applyOperativeAnimation(view, empty, 1.025, .025);
    assert.ok(meta.slide.position.z < meta.slideHomeZ - .034, 'full rearward stroke');
    applyOperativeAnimation(view, empty, 1.2, .175);
    assert.ok(meta.slide.position.z < meta.slideHomeZ - .03, 'empty catch stays engaged');

    const vm = createViewmodelMesh('usp_s', 'blue', 'vm-recoil-usp', f.scene, f.getMat, false);
    assert.ok(vm.metadata?.slide && vm.metadata?.slideHomeZ !== undefined, '1st-person pistol viewmodels expose slide metadata for blowback');
  } finally {
    f.dispose();
  }
});
