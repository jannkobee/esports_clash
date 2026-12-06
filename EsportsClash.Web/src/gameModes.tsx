import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export interface GameModes { active: 'fps'; fps_enabled: boolean; moba_enabled: boolean; historical_replays_enabled: boolean }
const defaults: GameModes = { active: 'fps', fps_enabled: true, moba_enabled: false, historical_replays_enabled: true };
const Context = createContext(defaults);
export const useGameModes = () => useContext(Context);

export function GameModesProvider({ children }: { children: ReactNode }) {
  const [modes, setModes] = useState(defaults);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    const load = async () => {
      if (controller.signal.aborted || pending) return;
      pending = true;
      try {
        const response = await fetch(`${(import.meta.env.VITE_API_URL ?? '/backend/api/v1').replace(/\/$/, '')}/game-modes`, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw Error();
        const { data } = await response.json();
        if (!controller.signal.aborted && typeof data?.moba_enabled === 'boolean') setModes({ ...defaults, moba_enabled: data.moba_enabled });
      } catch {
        if (!controller.signal.aborted) setModes(defaults);
      } finally {
        pending = false;
      }
    };
    // StrictMode replays mount effects before this task runs, avoiding a cancelled first fetch.
    // Modes change only by owner action, so a returning manager's focus is enough to pick one up.
    const initialLoad = window.setTimeout(load, 0);
    window.addEventListener('focus', load);
    return () => { window.clearTimeout(initialLoad); controller.abort(); window.removeEventListener('focus', load); };
  }, []);
  return <Context.Provider value={modes}>{children}</Context.Provider>;
}
