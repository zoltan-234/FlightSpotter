/** Ennyi pixel húzás után vált a lap állapota. */
const DISTANCE_PX = 60;
/** Vagy ekkora sebességű rántásra (px/ms). */
const VELOCITY = 0.5;

/** A húzás vége után a lap nyitva legyen-e. */
export function snapExpanded(expanded: boolean, dy: number, vy: number): boolean {
  if (expanded) return !(dy > DISTANCE_PX || vy > VELOCITY);
  return dy < -DISTANCE_PX || vy < -VELOCITY;
}

export type Stop = 'peek' | 'half' | 'full';
const STOPS: Stop[] = ['peek', 'half', 'full'];
/** Ekkora sebességű rántás két állást lép (px/ms). */
const FLING = 1.5;

/** Háromállású panel: egy húzás egy állást lép, gyors rántás kettőt. */
export function snapStop(current: Stop, dy: number, vy: number): Stop {
  const i = STOPS.indexOf(current);
  const up = dy < -DISTANCE_PX || vy < -VELOCITY;
  const down = dy > DISTANCE_PX || vy > VELOCITY;
  const steps = Math.abs(vy) > FLING ? 2 : 1;
  const next = up ? i + steps : down ? i - steps : i;
  return STOPS[Math.max(0, Math.min(STOPS.length - 1, next))];
}

/** Fogantyúra koppintás: lecsukva → fél → teljes → fél. */
export const tapStop = (current: Stop): Stop => (current === 'half' ? 'full' : 'half');
