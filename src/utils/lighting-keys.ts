import type {VIAKey} from '@the-via/reader';
import {describePosition, getKeyPositions, getKeyRows} from './a11y-keyboard';
import type {LayerRole} from './layer-roles';

// Which keys on the keyboard change the lighting, worked out from the keymap:
// "Lighting on or off: Fn + Tab". The lighting pane lists them, and each
// lighting control names the keys that change it, since a screen reader user
// cannot see the lights react.

// QMK's RGB keycodes drive RGB matrix or RGB light (underglow), whichever the
// keyboard has; BL_ keycodes drive single-colour backlight. 'custom' is a
// keyboard's own keycode, from its definition (Wilba's "Bright +").
export type LightingSystem = 'rgb' | 'backlight' | 'custom';
// Which control in the lighting pane a function changes.
export type LightingGroup = 'power' | 'effect' | 'brightness' | 'speed' | 'color';

export type LightingFunction = {
  id: string;
  label: string;
  system: LightingSystem;
  group: LightingGroup;
  order: number;
};

const fn = (
  id: string,
  label: string,
  group: LightingGroup,
  system: LightingSystem = 'rgb',
): LightingFunction => ({id, label, group, system, order: 0});

// The order here is the order they are listed in.
const FUNCTIONS: [string[], LightingFunction][] = [
  [['RGB_TOG', 'RM_TOGG'], fn('toggle', 'Lighting on or off', 'power')],
  [['RM_ON'], fn('on', 'Lighting on', 'power')],
  [['RM_OFF'], fn('off', 'Lighting off', 'power')],
  [['RGB_MOD', 'RM_NEXT'], fn('next', 'Next effect', 'effect')],
  [['RGB_RMOD', 'RM_PREV'], fn('previous', 'Previous effect', 'effect')],
  [['RGB_VAI', 'RM_VALU'], fn('brightnessUp', 'Brightness up', 'brightness')],
  [['RGB_VAD', 'RM_VALD'], fn('brightnessDown', 'Brightness down', 'brightness')],
  [['RGB_SPI', 'RM_SPDU'], fn('speedUp', 'Effect speed up', 'speed')],
  [['RGB_SPD', 'RM_SPDD'], fn('speedDown', 'Effect speed down', 'speed')],
  [['RGB_HUI', 'RM_HUEU'], fn('hueUp', 'Hue up', 'color')],
  [['RGB_HUD', 'RM_HUED'], fn('hueDown', 'Hue down', 'color')],
  [['RGB_SAI', 'RM_SATU'], fn('satUp', 'Saturation up', 'color')],
  [['RGB_SAD', 'RM_SATD'], fn('satDown', 'Saturation down', 'color')],
  [['RGB_M_P'], fn('solid', 'Solid color effect', 'effect')],
  [['RGB_M_B'], fn('breathe', 'Breathing effect', 'effect')],
  [['RGB_M_R'], fn('rainbow', 'Rainbow effect', 'effect')],
  [['RGB_M_SW'], fn('swirl', 'Swirl effect', 'effect')],
  [['RGB_M_SN'], fn('snake', 'Snake effect', 'effect')],
  [['RGB_M_K'], fn('knight', 'Knight Rider effect', 'effect')],
  [['RGB_M_X'], fn('xmas', 'Christmas effect', 'effect')],
  [['RGB_M_G'], fn('gradient', 'Gradient effect', 'effect')],
  [['RGB_MODE_RGBTEST'], fn('test', 'RGB test effect', 'effect')],
  [['BL_TOGG'], fn('blToggle', 'Backlight on or off', 'power', 'backlight')],
  [['BL_ON'], fn('blOn', 'Backlight on', 'power', 'backlight')],
  [['BL_OFF'], fn('blOff', 'Backlight off', 'power', 'backlight')],
  [
    ['BL_INC', 'BL_UP'],
    fn('blUp', 'Backlight brightness up', 'brightness', 'backlight'),
  ],
  [
    ['BL_DEC', 'BL_DOWN'],
    fn('blDown', 'Backlight brightness down', 'brightness', 'backlight'),
  ],
  [
    ['BL_STEP'],
    fn('blStep', 'Backlight brightness step', 'brightness', 'backlight'),
  ],
  [
    ['BL_BRTG'],
    fn('blBreathe', 'Backlight breathing on or off', 'effect', 'backlight'),
  ],
];

const BY_CODE: Record<string, LightingFunction> = {};
FUNCTIONS.forEach(([codes, f], idx) => {
  f.order = idx;
  codes.forEach((c) => (BY_CODE[c] = f));
});

export const lightingFunctionForCode = (code: string | null | undefined) =>
  code ? BY_CODE[code] : undefined;

// A keyboard's own keycode that changes its lighting, judged by its name:
// "Bright +", "RGB Matrix Toggle", "Color1 Hue +". OLED and screen keys are
// not lighting.
const CUSTOM_LIGHTING =
  /\b(rgb|lighting|light|leds?|backlight|underglow|glow|bright(ness)?|effects?|hue|sat(uration)?)\b/i;
export const customLightingFunction = (
  index: number,
  keycode: {name?: string; title?: string; shortName?: string},
  spokenName: string,
): LightingFunction | undefined => {
  const text = [keycode.name, keycode.title].filter(Boolean).join(' ');
  if (!CUSTOM_LIGHTING.test(text) || /\boled\b|screen|display/i.test(text)) {
    return undefined;
  }
  const group: LightingGroup = /speed/i.test(text)
    ? 'speed'
    : /hue|sat|colou?r/i.test(text)
    ? 'color'
    : /bright|\bval\b/i.test(text)
    ? 'brightness'
    : /toggle|\bon\b|\boff\b/i.test(text)
    ? 'power'
    : 'effect';
  return {
    id: `custom-${index}`,
    // "Brightness +" is an adjustment: "Brightness up", not "plus".
    label: spokenName
      .replace(/\s*\+$/, ' up')
      .replace(/\s*-$/, ' down')
      .replace(/\s*\+(?=\s|$)/g, ' up ')
      .replace(/\s+/g, ' ')
      .trim(),
    system: 'custom',
    group,
    order: 1000 + index,
  };
};

// The lighting system and control a custom-menu command belongs to, from
// QMK's standard ids: id_qmk_rgb_matrix_brightness, id_qmk_backlight_effect...
export const lightingControlFor = (
  commandId: string,
): {system: LightingSystem; group: LightingGroup} | null => {
  const match = commandId.match(
    /^id_qmk_(rgb_matrix|rgblight|led_matrix|backlight)_(brightness|effect_speed|effect|color)$/,
  );
  if (!match) {
    return null;
  }
  const system: LightingSystem = match[1] === 'backlight' ? 'backlight' : 'rgb';
  const group: LightingGroup =
    match[2] === 'effect_speed'
      ? 'speed'
      : match[2] === 'effect'
      ? 'effect'
      : match[2] === 'color'
      ? 'color'
      : 'brightness';
  return {system, group};
};

export const isLightingCommand = (commandId: string) =>
  /^id_qmk_(rgb_matrix|rgblight|led_matrix|backlight)_/.test(commandId);

export type LightingHotkey = {
  // "Fn + Tab".
  keys: string;
  // The base layers it works on; empty when it works on all of them.
  layouts: number[];
};

export type LightingKeyEntry = LightingFunction & {hotkeys: LightingHotkey[]};

const KC_NO = 0x0000;
const KC_TRNS = 0x0001;

type Input = {
  keymaps: number[][] | undefined;
  keys: VIAKey[];
  roles: LayerRole[];
  // QMK code and spoken name for a keycode byte.
  codeFor: (byte: number) => string;
  nameFor: (byte: number) => string;
  // The lighting function of a keycode byte, standard or the keyboard's own.
  lightingFor: (byte: number) => LightingFunction | undefined;
  // [layer][encoder] = [clockwise byte, counter-clockwise byte], if read.
  encoders?: Record<number, Record<number, [number, number]>>;
};

export const findLightingKeys = ({
  keymaps,
  keys,
  roles,
  codeFor,
  nameFor,
  lightingFor,
  encoders,
}: Input): LightingKeyEntry[] => {
  if (!keymaps || !keymaps.length || !roles.length) {
    return [];
  }
  const rows = getKeyRows(keys);
  const positions = getKeyPositions(rows);
  const shown = rows.flat();
  const bases = roles.filter((r) => r.kind === 'base').map((r) => r.index);
  const encoderIds = Array.from(
    new Set(keys.filter((k) => k.ei !== undefined).map((k) => k.ei as number)),
  ).sort((a, b) => a - b);
  const knob = (ei: number) =>
    encoderIds.length > 1 ? `knob ${encoderIds.indexOf(ei) + 1}` : 'knob';

  const baseOf = (layer: number, seen = new Set<number>()): number => {
    const role = roles[layer];
    if (!role || role.parent === undefined || seen.has(layer)) {
      return layer;
    }
    seen.add(layer);
    return baseOf(role.parent, seen);
  };

  // What a physical key is called: what it types on the base layers,
  // starting with the one this layer belongs to. A key that is a lighting
  // key on every base layer (Keychron's light key) goes by that, and by
  // where it is.
  const physicalName = (key: number, base: number, self?: LightingFunction) => {
    const ei = keys[key]?.ei;
    if (ei !== undefined) {
      return `${knob(ei)} press`;
    }
    const where = describePosition(positions[key]);
    let lighting: LightingFunction | undefined;
    for (const layer of [base, ...bases.filter((b) => b !== base)]) {
      const byte = keymaps[layer]?.[key];
      if (byte === undefined || byte === KC_NO || byte === KC_TRNS) {
        continue;
      }
      const code = codeFor(byte);
      const asLighting = lightingFor(byte);
      if (asLighting) {
        lighting = lighting ?? asLighting;
        continue;
      }
      if (/^(MO|TT|OSL|TG|TO|DF|LT)\(/.test(code)) {
        continue;
      }
      return nameFor(byte);
    }
    if (lighting && lighting.id !== self?.id) {
      return `${lighting.label} key (${where})`;
    }
    return where;
  };

  // The keys held to reach a layer: "Fn", or "Fn (layer 4)" where one layer
  // has several Fn layers.
  const accessKeys = (layer: number, seen = new Set<number>()): string[] => {
    const role = roles[layer];
    if (!role || role.kind !== 'fn' || role.parent === undefined || seen.has(layer)) {
      return [];
    }
    seen.add(layer);
    const siblings = roles.filter(
      (r) => r.kind === 'fn' && r.parent === role.parent,
    ).length;
    const byte =
      role.viaKey !== undefined ? keymaps[role.parent]?.[role.viaKey] : undefined;
    const tap =
      byte !== undefined ? codeFor(byte).match(/^LT\(\d+,\s*(\w+)\)$/) : null;
    const own = tap
      ? `hold ${physicalName(role.viaKey as number, baseOf(role.parent))}`
      : siblings > 1
      ? `Fn (layer ${layer})`
      : 'Fn';
    return [...accessKeys(role.parent, seen), own];
  };

  const found = new Map<string, Map<string, Set<number>>>();
  const functions = new Map<string, LightingFunction>();
  const add = (f: LightingFunction, keysText: string, base: number) => {
    functions.set(f.id, f);
    const byKeys = found.get(f.id) ?? new Map<string, Set<number>>();
    found.set(f.id, byKeys);
    const layouts = byKeys.get(keysText) ?? new Set<number>();
    byKeys.set(keysText, layouts);
    layouts.add(base);
  };

  roles.forEach((role) => {
    // Toggled layers are on until switched off, so there is no combination to
    // name; their keys are left out rather than described wrongly.
    if (role.kind !== 'base' && role.kind !== 'fn') {
      return;
    }
    const layer = role.index;
    const base = baseOf(layer);
    const prefix = accessKeys(layer);
    shown.forEach((key) => {
      const byte = keymaps[layer]?.[key];
      if (byte === undefined) {
        return;
      }
      const f = lightingFor(byte);
      if (f) {
        add(f, [...prefix, physicalName(key, base, f)].join(' + '), base);
      }
    });
    Object.entries(encoders?.[layer] ?? {}).forEach(([ei, [cw, ccw]]) => {
      (
        [
          [cw, 'right'],
          [ccw, 'left'],
        ] as [number, string][]
      ).forEach(([byte, direction]) => {
        const f = lightingFor(byte);
        if (f) {
          add(
            f,
            [...prefix, `turn ${knob(Number(ei))} ${direction}`].join(' + '),
            base,
          );
        }
      });
    });
  });

  const ordered = Array.from(functions.values()).sort((a, b) => a.order - b.order);
  return ordered.map(({id}) => {
    const hotkeys = Array.from(found.get(id)!.entries()).map(
      ([keysText, layouts]) => ({
        keys: keysText,
        layouts:
          layouts.size >= bases.length
            ? []
            : bases.filter((b) => layouts.has(b)),
      }),
    );
    // Ones that work everywhere first.
    hotkeys.sort((a, b) => a.layouts.length - b.layouts.length);
    return {...functions.get(id)!, hotkeys};
  });
};

// "Fn + W", or "F6, Mac layout only".
export const describeHotkey = (
  hotkey: LightingHotkey,
  roles: LayerRole[],
): string => {
  if (!hotkey.layouts.length) {
    return hotkey.keys;
  }
  const names = hotkey.layouts.map((b) => roles[b]?.name ?? `layer ${b}`);
  const unique = new Set(roles.filter((r) => r.kind === 'base').map((r) => r.name))
    .size === roles.filter((r) => r.kind === 'base').length;
  const where = unique
    ? names.join(' and ')
    : hotkey.layouts.map((b) => roles[b]?.label ?? `layer ${b}`).join(' and ');
  return `${hotkey.keys}, ${where} only`;
};

// For a control's description: only what works on the layout the keyboard
// is set to, when that is known, so it stays short.
export const describeEntryFor = (
  entry: LightingKeyEntry,
  roles: LayerRole[],
  activeLayout: number | null,
): string | null => {
  const hotkeys =
    activeLayout === null
      ? entry.hotkeys
      : entry.hotkeys
          .filter((h) => !h.layouts.length || h.layouts.includes(activeLayout))
          .map((h) => ({...h, layouts: []}));
  if (!hotkeys.length) {
    return null;
  }
  return `${entry.label}: ${hotkeys
    .map((h) => describeHotkey(h, roles))
    .join('; ')}`;
};

// What one lighting pane covers and how it names things: only the lighting
// systems it controls (a backlight-only keyboard's default keymap may still
// have RGB keys that do nothing), "Underglow on or off" on a keyboard with
// RGB light, and "Underglow brightness up" where it also has a backlight.
export type LightingScope = {
  systems?: LightingSystem[];
  rgbName?: string;
  prefixRgb?: boolean;
};

export const scopeLightingEntries = (
  entries: LightingKeyEntry[],
  scope: LightingScope,
): LightingKeyEntry[] =>
  entries
    .filter(
      (e) =>
        !scope.systems || e.system === 'custom' || scope.systems.includes(e.system),
    )
    .map((e) => {
      if (e.system !== 'rgb' || !scope.rgbName) {
        return e;
      }
      if (e.group === 'power') {
        return {...e, label: e.label.replace(/^Lighting/, scope.rgbName)};
      }
      return scope.prefixRgb
        ? {
            ...e,
            label: `${scope.rgbName} ${e.label.charAt(0).toLowerCase()}${e.label.slice(1)}`,
          }
        : e;
    });

// The scope of a custom menu, from the QMK ids its controls use. A menu with
// none of them (a keyboard's own lighting menu) shows every lighting key.
export const lightingScopeForIds = (ids: string[]): LightingScope => {
  const has = (re: RegExp) => ids.some((id) => re.test(id));
  const rgbMatrix = has(/^id_qmk_(rgb_matrix|led_matrix)_/);
  const rgblight = has(/^id_qmk_rgblight_/);
  const backlight = has(/^id_qmk_backlight_/);
  const systems: LightingSystem[] = [
    ...(rgbMatrix || rgblight ? (['rgb'] as const) : []),
    ...(backlight ? (['backlight'] as const) : []),
  ];
  if (!systems.length) {
    return {};
  }
  return {
    systems,
    rgbName: rgblight && !rgbMatrix ? 'Underglow' : 'Lighting',
    prefixRgb: systems.length > 1,
  };
};

// The same for VIA's older (v2) definitions, from their lighting type. Wilba's
// types have their own keycodes, so they show every lighting key.
export const lightingScopeForV2 = (lighting: unknown): LightingScope => {
  const type =
    typeof lighting === 'string'
      ? lighting
      : (lighting as {extends?: string} | undefined)?.extends;
  switch (type) {
    case 'qmk_backlight':
      return {systems: ['backlight']};
    case 'qmk_rgblight':
      return {systems: ['rgb'], rgbName: 'Underglow'};
    case 'qmk_backlight_rgblight':
      return {systems: ['rgb', 'backlight'], rgbName: 'Underglow', prefixRgb: true};
    default:
      return {};
  }
};
