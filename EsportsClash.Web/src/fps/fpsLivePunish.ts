// Punishing an opponent who is not looking. When a player sees an enemy whose back or side is turned, three
// answers compete: shoot at once, take a moment to settle on the head first (trigger discipline), or put the
// gun away and walk up with the knife. None is a rule. Each is the chance of finishing the kill before the
// opponent turns around, read only from what the player can see and already knows: the opponent's facing,
// movement, whether they are firing or busy, the player's own expected kill times and the damage they dealt.

export interface LivePunishRead {
  /** Metres to the opponent. */
  distance:number;
  /** Cosine between the opponent's view and the direction to this player: 1 looks straight at them, -1 the back is turned. */
  facing:number;
  /** The opponent's ground speed, m/s. */
  speed:number;
  /** Planting, defusing or picking something up. */
  channel:boolean;
  /** Reloading or switching weapons. */
  busy:boolean;
  /** The opponent fired in the last second (at someone else, so they are looking that way). */
  firing:boolean;
  /** This player's expected seconds to the kill shooting as soon as the trigger is ready (fastest of neck and body). */
  secondsNow:number;
  /** Expected seconds to the kill when the hand first settles on the head. */
  secondsHead:number;
  /** The part of `secondsHead` spent settling before the first shot. */
  settleSeconds:number;
  /** 0 takes the first shot, 1 happily waits for the better one. */
  patience:number;
  /** Whether one knife strike to the back kills (from the damage this player has seen land). */
  knifeLethal:boolean;
  knifeInHand:boolean;
  /** Seconds to get the knife out, silent walking speed, the strike's reach and its wind-up. */
  knifeDraw:number;
  walkSpeed:number;
  knifeReach:number;
  knifeWindup:number;
  /** Other opponents believed close to this one: a shot gives the player away to them, a knife does not. */
  othersNear:number;
  /** Rounds left in the magazine. */
  ammo:number;
}

export interface LivePunishChoice {
  choice:'shoot'|'line-up'|'knife';
  /** For a line-up, how long to hold the trigger while the hand settles. */
  wait:number;
  scores:{shoot:number;lineUp:number;knife:number};
  /** The rate (per second) at which the opponent was expected to turn around. */
  turnRate:number;
}

/** How fast an opponent is expected to turn toward this player, per second, from what can be seen of them. */
export function liveTurnAroundRate(read:Pick<LivePunishRead,'facing'|'speed'|'channel'|'busy'|'firing'>):number {
  const toward=(1+Math.max(-1,Math.min(1,read.facing)))/2;
  // A moving player scans; one firing at someone else is locked onto that fight; a channel pins them down.
  const scanning=Math.min(1,read.speed/2.5)*.55;
  const locked=(read.firing?.45:0)+(read.channel?.6:0)+(read.busy?.25:0);
  return Math.max(.12,.35+toward*3.4+scanning-locked);
}

/** Once the opponent has turned, the fight is an ordinary duel. */
const FAIR_DUEL=.5;

export function evaluateLivePunish(read:LivePunishRead):LivePunishChoice {
  const rate=liveTurnAroundRate(read);
  const before=(seconds:number)=>{
    const keep=Math.exp(-rate*Math.max(0,seconds));
    return keep+(1-keep)*FAIR_DUEL;
  };
  const armed=read.ammo>0;
  // A gunshot tells every opponent nearby where the shooter is; the knife is heard only next to it.
  const heard=Math.min(2,read.othersNear)*.14;
  const shoot=armed&&Number.isFinite(read.secondsNow)?before(read.secondsNow)-heard:0;
  // Settling costs the chance they turn first (already in the head's kill time) and, to an impatient player,
  // the wait itself.
  const lineUp=armed&&Number.isFinite(read.secondsHead)?before(read.secondsHead)-heard-read.settleSeconds*(1-read.patience)*.35:0;
  // The knife: walk in silently, strike once. A back strike that does not kill leaves a losing knife fight.
  const approach=Math.max(0,read.distance-read.knifeReach)/Math.max(.5,read.walkSpeed)+(read.knifeInHand?0:read.knifeDraw)+read.knifeWindup;
  const unseen=Math.exp(-rate*approach);
  const knife=unseen*(read.knifeLethal?.96:.2);
  const choice=knife>Math.max(shoot,lineUp)?'knife':lineUp>shoot&&read.settleSeconds>.02?'line-up':'shoot';
  return {choice,wait:choice==='line-up'?read.settleSeconds:0,scores:{shoot,lineUp,knife},turnRate:rate};
}

/**
 * The other side of the same coin: a player who was looking away pays for it. Finding a threat far off the
 * crosshair (seconds added to the reaction) costs nothing inside about 7.5 degrees and up to 0.58 s for a threat
 * directly behind; awareness (0..1) shortens it.
 */
export function liveTurnAwayReaction(offset:number,awareness:number):number {
  const offAxis=Math.max(0,Math.min(1,(Math.abs(offset)-.13)/(Math.PI-.13)));
  return Math.pow(offAxis,.72)*(.32+.26*(1-Math.max(0,Math.min(1,awareness))));
}
