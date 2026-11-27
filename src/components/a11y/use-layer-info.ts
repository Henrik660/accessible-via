import {useEffect, useMemo, useSyncExternalStore} from 'react';
import {
  getBasicKeyToByte,
  getSelectedDefinition,
  getSelectedKeyDefinitions,
} from 'src/store/definitionsSlice';
import {
  getSelectedConnectedDevice,
  getSelectedKeyboardAPI,
} from 'src/store/devicesSlice';
import {getNumberOfLayers, getSelectedKeymaps} from 'src/store/keymapSlice';
import type {LayerContext} from 'src/utils/spoken-keycode';
import {useAppSelector} from 'src/store/hooks';
import {KEYCHRON_VENDOR_ID} from 'src/utils/keyboard-api';
import {getLayerRoles, LayerRole} from 'src/utils/layer-roles';

// Named layers, and which base layer the keyboard is actually using.

export const useLayerRoles = (): LayerRole[] => {
  const keymaps = useAppSelector(getSelectedKeymaps);
  const keys = useAppSelector(getSelectedKeyDefinitions);
  const definition = useAppSelector(getSelectedDefinition);
  const {basicKeyToByte} = useAppSelector(getBasicKeyToByte);
  return useMemo(
    () =>
      getLayerRoles(
        keymaps,
        keys || [],
        basicKeyToByte,
        (definition?.customKeycodes as any[]) || [],
      ),
    [keymaps, keys, basicKeyToByte, definition],
  );
};

// What layer keys need to describe themselves for this keyboard: each layer's
// name, and how many layers it has (VIA lists layer keys for 0 to 9).
export const useLayerContext = (): LayerContext => {
  const roles = useLayerRoles();
  const count = useAppSelector(getNumberOfLayers);
  return useMemo(
    () => ({
      names: roles.map((role) =>
        role.kind === 'empty' ? 'empty layer' : role.name,
      ),
      count: count || undefined,
    }),
    [roles, count],
  );
};

// The keyboard's current default layer -- on a Keychron, the layer its
// Mac/Windows switch selects. Kept outside React so one poller can feed every
// component that shows it.
type ActiveLayer = {path: string | null; layer: number | null};
let active: ActiveLayer = {path: null, layer: null};
const listeners = new Set<() => void>();
const setActive = (next: ActiveLayer) => {
  if (next.path !== active.path || next.layer !== active.layer) {
    active = next;
    listeners.forEach((listener) => listener());
  }
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useActiveDefaultLayer = (): number | null => {
  const device = useAppSelector(getSelectedConnectedDevice);
  const snapshot = useSyncExternalStore(subscribe, () => active);
  return device && snapshot.path === device.path ? snapshot.layer : null;
};

const POLL_MS = 2000;

// Mount once, where the keyboard is being configured. The switch sends no
// notification (not all Keychron firmware has Keychron's "info changed"
// feature), so it is asked every couple of seconds: one 32-byte read, nothing
// written.
export const useActiveDefaultLayerPolling = () => {
  const device = useAppSelector(getSelectedConnectedDevice);
  const api = useAppSelector(getSelectedKeyboardAPI);
  useEffect(() => {
    if (!api || !device || device.vendorId !== KEYCHRON_VENDOR_ID) {
      return;
    }
    let stopped = false;
    let timer: number | undefined;
    const poll = async () => {
      const layer = await api.getKeychronDefaultLayer();
      if (stopped) {
        return;
      }
      if (layer === null) {
        // Older firmware without the command: stop asking.
        return;
      }
      setActive({path: device.path, layer});
      timer = window.setTimeout(poll, POLL_MS);
    };
    poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [api, device?.path]);
};
