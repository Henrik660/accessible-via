import type {VIAKey} from '@the-via/reader';
import {getKeyRows} from './a11y-keyboard';

// What each layer is for, worked out from the keymap itself, so layers can be
// called "Windows layout" or "Mac Fn" instead of just 0 to 3.
//
// * A layer reached by holding a key (MO, LT, TT, OSL) on another layer is an
//   Fn layer of that layer.
// * A layer reached by a toggle (TG, TO) is a toggled layer.
// * Anything else with content is a base layer. Keyboards with a Mac/Windows
//   switch (Keychron's, for one) keep one base layer per system and the
//   switch picks between them, which is why the second base layer is not
//   reached from any key.
// * A base layer is Mac-style when Option comes before Command on the bottom
//   row, Windows-style when the Windows key comes before Alt. OS names are
//   only used when the base layers differ, i.e. there is a choice to make.

export type LayerKind = 'base' | 'fn' | 'toggle' | 'empty';
export type LayerOS = 'mac' | 'windows';

export type LayerRole = {
  index: number;
  kind: LayerKind;
  os?: LayerOS;
  // The layer this one is reached from, and the key (index into keys) on it.
  parent?: number;
  viaKey?: number;
  // "Windows layout", "Mac Fn", "Unused".
  name: string;
  // "Layer 2, Windows layout".
  label: string;
};

type CustomKeycode = {name?: string; title?: string; shortName?: string};

const KC_NO = 0x0000;
const KC_TRNS = 0x0001;
const LALT = 0xe2;
const LGUI = 0xe3;
const RALT = 0xe6;
const RGUI = 0xe7;

const inRange = (byte: number, lo?: number, hi?: number) =>
  lo !== undefined && hi !== undefined && byte >= lo && byte <= hi;

// The layer a key activates while held, if it is that kind of key.
const holdTarget = (byte: number, k: Record<string, number>) => {
  if (inRange(byte, k._QK_MOMENTARY, k._QK_MOMENTARY_MAX)) {
    return (byte - k._QK_MOMENTARY) & 0x1f;
  }
  if (inRange(byte, k._QK_LAYER_TAP_TOGGLE, k._QK_LAYER_TAP_TOGGLE_MAX)) {
    return (byte - k._QK_LAYER_TAP_TOGGLE) & 0x1f;
  }
  if (inRange(byte, k._QK_ONE_SHOT_LAYER, k._QK_ONE_SHOT_LAYER_MAX)) {
    return (byte - k._QK_ONE_SHOT_LAYER) & 0x1f;
  }
  if (inRange(byte, k._QK_LAYER_TAP, k._QK_LAYER_TAP_MAX)) {
    return (byte >> 8) & 0xf;
  }
  return null;
};

const toggleTarget = (byte: number, k: Record<string, number>) => {
  if (inRange(byte, k._QK_TOGGLE_LAYER, k._QK_TOGGLE_LAYER_MAX)) {
    return (byte - k._QK_TOGGLE_LAYER) & 0x1f;
  }
  if (inRange(byte, k._QK_TO, k._QK_TO_MAX)) {
    // Firmware before QMK's keycode overhaul (VIA protocol 10) sets bit 4 in
    // TO() for "on press": TO(1) is 0x5011, not 0x5001.
    return (byte - k._QK_TO) & 0x0f;
  }
  return null;
};

const detectOS = (
  codes: number[],
  bottomRow: number[],
  basicKeyToByte: Record<string, number>,
  customKeycodes: CustomKeycode[],
): LayerOS | undefined => {
  const customText = (byte: number) => {
    if (!inRange(byte, basicKeyToByte._QK_KB, basicKeyToByte._QK_KB_MAX)) {
      return '';
    }
    const custom = customKeycodes[byte - basicKeyToByte._QK_KB];
    return custom
      ? [custom.name, custom.title, custom.shortName].filter(Boolean).join(' ')
      : '';
  };
  const isCommand = (b: number) =>
    b === LGUI || b === RGUI || /\bcmd\b|command/i.test(customText(b));
  const isOption = (b: number) =>
    b === LALT || b === RALT || /\bopt\b|option/i.test(customText(b));

  const row = bottomRow.map((key) => codes[key]);
  const command = row.findIndex(isCommand);
  const option = row.findIndex(isOption);
  if (command !== -1 && option !== -1) {
    return command < option ? 'windows' : 'mac';
  }
  // No usable modifier pair: fall back to system-specific keys, if named.
  const named = codes.map(customText).join(' ');
  if (/siri|mission control|spotlight/i.test(named)) {
    return 'mac';
  }
  if (/cortana|task view|file explorer/i.test(named)) {
    return 'windows';
  }
  return undefined;
};

const OS_NAME: Record<LayerOS, string> = {mac: 'Mac', windows: 'Windows'};

export const getLayerRoles = (
  keymaps: number[][] | undefined,
  keys: VIAKey[],
  basicKeyToByte: Record<string, number>,
  customKeycodes: CustomKeycode[] = [],
): LayerRole[] => {
  if (!keymaps || !keymaps.length) {
    return [];
  }
  const rows = getKeyRows(keys);
  const bottomRow = rows[rows.length - 1] || [];
  const shown = rows.flat();

  const heldFrom: {from: number; key: number}[] = [];
  const toggledFrom: {from: number; key: number}[] = [];
  keymaps.forEach((codes, from) =>
    shown.forEach((key) => {
      const held = holdTarget(codes[key], basicKeyToByte);
      if (held !== null && held !== from && !heldFrom[held]) {
        heldFrom[held] = {from, key};
      }
      const toggled = toggleTarget(codes[key], basicKeyToByte);
      if (toggled !== null && toggled !== from && !toggledFrom[toggled]) {
        toggledFrom[toggled] = {from, key};
      }
    }),
  );

  const roles: LayerRole[] = keymaps.map((codes, index) => {
    const empty = shown.every(
      (key) => codes[key] === KC_TRNS || codes[key] === KC_NO,
    );
    if (heldFrom[index]) {
      return {
        index,
        kind: 'fn',
        parent: heldFrom[index].from,
        viaKey: heldFrom[index].key,
        name: '',
        label: '',
      };
    }
    if (toggledFrom[index]) {
      return {
        index,
        kind: 'toggle',
        parent: toggledFrom[index].from,
        viaKey: toggledFrom[index].key,
        name: '',
        label: '',
      };
    }
    if (empty && index !== 0) {
      return {index, kind: 'empty', name: '', label: ''};
    }
    return {
      index,
      kind: 'base',
      os: detectOS(codes, bottomRow, basicKeyToByte, customKeycodes),
      name: '',
      label: '',
    };
  });

  const bases = roles.filter((r) => r.kind === 'base');
  const distinctOS = new Set(bases.map((r) => r.os));
  const useOS =
    bases.length > 1 &&
    distinctOS.size === bases.length &&
    !distinctOS.has(undefined);

  const baseOf = (role: LayerRole, seen = new Set<number>()): LayerRole => {
    if (role.kind === 'base' || role.parent === undefined || seen.has(role.index)) {
      return role;
    }
    seen.add(role.index);
    return baseOf(roles[role.parent], seen);
  };

  roles.forEach((role) => {
    if (role.kind === 'base') {
      role.name =
        useOS && role.os ? `${OS_NAME[role.os]} layout` : 'Base layout';
      if (!useOS) {
        role.os = undefined;
      }
    }
  });
  roles.forEach((role) => {
    if (role.kind === 'fn' || role.kind === 'toggle') {
      const base = baseOf(role);
      const prefix = useOS && base.os ? `${OS_NAME[base.os]} ` : '';
      role.os = useOS ? base.os : undefined;
      role.name = role.kind === 'fn' ? `${prefix}Fn layer` : `${prefix}toggled layer`;
      role.name = role.name.charAt(0).toUpperCase() + role.name.slice(1);
    } else if (role.kind === 'empty') {
      role.name = 'Unused';
    }
    role.label = `Layer ${role.index}, ${role.name}`;
  });
  return roles;
};

// The key a transparent key falls through to: on the layer this one is
// reached from, following further transparent keys down.
export const resolveTransparent = (
  roles: LayerRole[],
  keymaps: number[][],
  layer: number,
  key: number,
): {layer: number; byte: number} | null => {
  const seen = new Set<number>();
  let current = roles[layer];
  while (current && current.parent !== undefined && !seen.has(current.index)) {
    seen.add(current.index);
    const below = current.parent;
    const byte = keymaps[below]?.[key];
    if (byte === undefined) {
      return null;
    }
    if (byte !== KC_TRNS) {
      return {layer: below, byte};
    }
    current = roles[below];
  }
  // No layer it is reached from: what shows through depends on which lower
  // layers happen to be on, so do not guess.
  return null;
};
