import type { Fix } from '@awaz/shared';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

export type Place = Fix & { at: number };

const KNOWN_MS = 10 * 60_000;
const LOOK_MS = 30_000;
/** Better than this needs no more battery. */
const GOOD_M = 15;
/** Good enough to show at once in place of an older, exact one. */
const FAIR_M = 50;
/** People are moved, or walk to a safer place. */
const OLD_MS = 90_000;

const toPlace = ({ coords, timestamp }: Location.LocationObject): Place => ({
  lat: coords.latitude, lon: coords.longitude, accuracy_m: coords.accuracy, source: Date.now() - timestamp > 60_000 ? 'last_known' : 'gps', at: timestamp,
});
const error = (p: Place) => p.accuracy_m ?? Infinity;

const RAD = Math.PI / 180;
export function metresBetween(a: Pick<Fix, 'lat' | 'lon'>, b: Pick<Fix, 'lat' | 'lon'>) {
  const x = (b.lon - a.lon) * RAD * Math.cos(((a.lat + b.lat) / 2) * RAD);
  const y = (b.lat - a.lat) * RAD;
  return Math.hypot(x, y) * 6_371_000;
}

/** Whether helpers should hear about it: a place 50 m off, or 50 m more exact. */
export const worthTelling = (from: Fix | null, to: Fix) =>
  !from || (metresBetween(from, to) > 50 && metresBetween(from, to) > (to.accuracy_m ?? 0)) || (from.accuracy_m ?? Infinity) - (to.accuracy_m ?? Infinity) > 50;

/**
 * Where the phone is, from the moment SOS is pressed: at once from what the phone already knows, then better for up to
 * 30 seconds, or for as long as it takes to find anything. An old place is looked for again. Never asks for permission;
 * that was done in the setup, not in an emergency.
 */
export function useLocation(on: boolean) {
  const [place, setPlace] = useState<Place | null>(null);
  const [improving, setImproving] = useState(false);

  useEffect(() => {
    if (!on) return;
    let gone = false;
    let shown: Place | null = null;
    /** The best of this look. */
    let best: Place | null = null;
    let watch: Location.LocationSubscription | null = null;
    let looking = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const show = (next: Place) => {
      shown = next;
      setPlace(next);
    };
    const stop = () => {
      clearTimeout(timer);
      watch?.remove();
      watch = null;
      looking = false;
      if (gone) return;
      if (best && best !== shown) show(best);
      setImproving(false);
    };
    const timeUp = () => {
      // Indoors the first fix can take minutes. Until there is one, there is nothing better to do than wait for it.
      if (best) stop();
      else timer = setTimeout(timeUp, 5_000);
    };
    const take = (next: Place) => {
      if (gone || !looking || next.source !== 'gps' || (best && error(next) >= error(best))) return;
      best = next;
      if (!shown || shown.source !== 'gps' || error(next) <= FAIR_M || error(next) < error(shown)) show(next);
      if (error(next) <= GOOD_M) stop();
    };
    const look = async () => {
      if (looking || gone) return;
      looking = true;
      best = null;
      try {
        if (!(await Location.getForegroundPermissionsAsync()).granted) {
          looking = false;
          return;
        }
        if (gone) return;
        setImproving(true);
        if (!shown) {
          const known = await Location.getLastKnownPositionAsync({ maxAge: KNOWN_MS });
          if (known && !gone && !shown) show(toPlace(known));
        }
        timer = setTimeout(timeUp, LOOK_MS);
        const started = await Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 }, (at) => take(toPlace(at)));
        if (gone || !looking) started.remove();
        else watch = started;
      } catch {
        // Location is switched off for the whole phone. The home address still goes out.
        stop();
      }
    };
    const lookAgain = () => {
      if (!looking && (!shown || shown.source !== 'gps' || Date.now() - shown.at > OLD_MS)) look();
    };
    // What an earlier emergency found says nothing about this one.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlace(null);
    look();
    const again = setInterval(lookAgain, 15_000);
    const back = AppState.addEventListener('change', (state) => state === 'active' && lookAgain());
    return () => {
      gone = true;
      stop();
      clearInterval(again);
      back.remove();
      setImproving(false);
    };
  }, [on]);

  return { place, improving };
}
