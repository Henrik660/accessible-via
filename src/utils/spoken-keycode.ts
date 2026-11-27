import type {VIADefinitionV2, VIADefinitionV3} from '@the-via/reader';
import {
  getCodeForByte,
  getCustomKeycodeIndex,
  getMacroKeycodeIndex,
  IKeycode,
  isCustomKeycodeByte,
  isMacroKeycodeByte,
  keycodesList,
} from './key';

// Names for keycodes that read well in a screen reader.
//
// The visual names are built for a keycap: "!\n1" draws two legends, "▽" is
// transparent, "Mouse ↑" uses an arrow glyph. Spoken as-is they come out as
// "exclamation 1", nothing at all, or depend on the user's punctuation level,
// which by default skips most symbols. So symbols get words, and two-legend
// keys are named after the unshifted legend, the way a key is usually called.

type KeycodeLUT = Record<string, {name: string; title?: string}> | undefined;

const SYMBOL_WORDS: Record<string, string> = {
  '-': 'Minus',
  '=': 'Equals',
  '`': 'Grave',
  '~': 'Tilde',
  '[': 'Left bracket',
  ']': 'Right bracket',
  '{': 'Left brace',
  '}': 'Right brace',
  '\\': 'Backslash',
  '|': 'Pipe',
  ';': 'Semicolon',
  ':': 'Colon',
  "'": 'Quote',
  '"': 'Double quote',
  ',': 'Comma',
  '.': 'Period',
  '/': 'Slash',
  '?': 'Question mark',
  '<': 'Less than',
  '>': 'Greater than',
  '!': 'Exclamation mark',
  '@': 'At sign',
  '#': 'Hash',
  $: 'Dollar',
  '%': 'Percent',
  '^': 'Caret',
  '&': 'Ampersand',
  '*': 'Asterisk',
  '(': 'Left parenthesis',
  ')': 'Right parenthesis',
  _: 'Underscore',
  '+': 'Plus',
  '÷': 'Divide',
  '×': 'Multiply',
  '¥': 'Yen',
  '↑': 'Up',
  '↓': 'Down',
  '←': 'Left',
  '→': 'Right',
  '▽': 'Transparent',
};

const GLYPHS = /[↑↓←→÷×▽¥]/g;
const KEYPAD = /^KC_P(\d|SLS|AST|MNS|PLS|DOT|EQL|CMM|ENT)$/;
// Anything outside Latin-1 plus our glyphs, e.g. the Japanese and Korean
// IME keys. Those have an English title, which reads better with most voices.
const NON_LATIN = /[^\u0000-ÿ↑↓←→÷×▽]/;

const speakChar = (c: string) => SYMBOL_WORDS[c] ?? c;

const speakText = (text: string) =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      word.length === 1
        ? speakChar(word)
        : word.replace(GLYPHS, (c) => ` ${SYMBOL_WORDS[c]} `),
    )
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

// Facts about the connected keyboard's layers, when known, so a layer key can
// say "layer 3, Windows Fn layer" and point out layers the keyboard lacks.
export type LayerContext = {names?: string[]; count?: number};

type LayerKeyText = {
  // Spoken as the key's name: "Hold for layer 3, Windows Fn layer".
  name: string;
  // What it does, in plain words, without the QMK code.
  summary: string;
  // The summary, any warning, and the QMK code.
  description: string;
};

// FN_MO13 / FN_MO23: VIA's tri-layer keys (QMK's TL_LOWR / TL_UPPR with the
// default layers 1, 2 and 3): [its own layer, the partner's layer, both].
const TRI_LAYER: Record<string, [number, number, number]> = {
  FN_MO13: [1, 2, 3],
  FN_MO23: [2, 1, 3],
};

// Layer keys, described from QMK's documentation (docs/feature_layers.md,
// one_shot_keys.md, features/tri_layer.md) rather than VIA's one-liners,
// which assume you already know what "momentary" or "default layer" means.
// Kept to one short sentence: the name already says which layer it is.
export const describeLayerCode = (
  code: string,
  ctx?: LayerContext,
  keycodeLUT?: KeycodeLUT,
): LayerKeyText | null => {
  const missing = (n: number) => ctx?.count !== undefined && n >= ctx.count;
  // For names: "layer 3, Windows Fn layer".
  const ref = (n: number) =>
    missing(n)
      ? `layer ${n}, not on this keyboard`
      : ctx?.names?.[n]
      ? `layer ${n}, ${ctx.names[n]}`
      : `layer ${n}`;
  const finish = (name: string, summary: string, layers: number[]) => {
    const warning =
      layers.some(missing) && ctx?.count !== undefined
        ? ` This keyboard only has layers 0 to ${ctx.count - 1}.`
        : '';
    return {name, summary, description: `${summary}${warning} ${code}`};
  };

  const tri = TRI_LAYER[code];
  if (tri) {
    const [own, partner, both] = tri;
    return finish(
      `Fn${own}: hold for ${ref(own)}`,
      `Held together with Fn${partner}, gives layer ${both} instead.`,
      [own, partner, both],
    );
  }

  const tap = code.match(/^LT\((\d+),\s*([A-Z0-9_]+)\)$/);
  if (tap) {
    const n = Number(tap[1]);
    const basic = findBasicKeycode(tap[2], keycodeLUT);
    const tapped = basic ? spokenNameForKeycode(basic) : tap[2].replace('KC_', '');
    return finish(
      `${tapped}, or hold for ${ref(n)}`,
      `Tap for ${tapped}, hold for the layer.`,
      [n],
    );
  }

  const key = code.match(/^(MO|TG|TT|OSL|TO|DF)\((\d+)\)$/);
  if (!key) {
    return null;
  }
  const n = Number(key[2]);
  switch (key[1]) {
    case 'MO':
      return finish(`Hold for ${ref(n)}`, 'On only while held, like Fn.', [n]);
    case 'TG':
      return finish(
        `Toggle ${ref(n)}`,
        'Press to turn on, press again to turn off.',
        [n],
      );
    case 'TT':
      return finish(
        `Hold or tap-lock ${ref(n)}`,
        'Hold like Fn, or tap 5 times to lock it on.',
        [n],
      );
    case 'OSL':
      return finish(
        `Next key from ${ref(n)}`,
        'Press, then the next key comes from that layer.',
        [n],
      );
    case 'TO':
      return finish(
        `Switch to ${ref(n)}`,
        'Turns off all other layers except the base layer.',
        [n],
      );
    case 'DF':
      return finish(
        `Set base layer to ${ref(n)}`,
        'Like a Mac/Windows switch. Lasts until power off.',
        [n],
      );
  }
  return null;
};

export function spokenNameForKeycode(
  keycode: IKeycode,
  ctx?: LayerContext,
): string {
  const {code, name, title} = keycode;
  const layerKey = describeLayerCode(code, ctx);
  if (layerKey) {
    return layerKey.name;
  }
  if (code === 'KC_NO') {
    return 'Nothing';
  }
  if (code === 'KC_TRNS') {
    return 'Transparent';
  }
  if (/^MACRO\(\d+\)$/.test(code) && title) {
    return title;
  }
  if (title && NON_LATIN.test(name)) {
    return title;
  }
  // "Screen -", "Hue +": an adjustment, not a minus or plus sign. The title
  // says it best when there is one ("Screen Brightness Down"); otherwise
  // read it as up or down.
  const adjust = name.trim().match(/^(.*\S)\s*([+-])$/);
  if (adjust && !name.includes('\n')) {
    if (title) {
      return title;
    }
    return `${speakText(adjust[1])} ${adjust[2] === '+' ? 'up' : 'down'}`;
  }
  const legends = name.split('\n');
  let spoken =
    legends.length === 2 && legends[0].length === 1 && legends[1].length === 1
      ? speakChar(legends[1])
      : speakText(legends.join(' '));
  if (!spoken) {
    spoken = title || code;
  }
  if (KEYPAD.test(code)) {
    spoken = `Keypad ${spoken}`;
  }
  return spoken;
}

// The extra detail read after the name: what the keycode does, and its QMK code.
export function describeKeycode(
  keycode: IKeycode,
  spoken?: string,
  ctx?: LayerContext,
): string {
  const layerKey = describeLayerCode(keycode.code, ctx);
  if (layerKey) {
    return layerKey.description;
  }
  const name = spoken ?? spokenNameForKeycode(keycode, ctx);
  const parts: string[] = [];
  if (keycode.title && keycode.title !== name) {
    parts.push(keycode.title);
  }
  if (keycode.code && keycode.code !== name) {
    parts.push(keycode.code);
  }
  return parts.join('. ');
}

const findBasicKeycode = (code: string, keycodeLUT: KeycodeLUT) => {
  const lutEntry = keycodeLUT ? keycodeLUT[code] : undefined;
  if (lutEntry) {
    return {code, name: lutEntry.name, title: lutEntry.title} as IKeycode;
  }
  return keycodesList.find((k) => k.code === code);
};

// "LT(1,KC_SPC)" -> "LT(1, Space)", "LCTL_T(KC_A)" -> "LCTL T(A)".
const speakCompositeCode = (code: string, keycodeLUT: KeycodeLUT) =>
  code
    .replace(/KC_[A-Z0-9_]+/g, (inner) => {
      const basic = findBasicKeycode(inner, keycodeLUT);
      return basic ? spokenNameForKeycode(basic) : inner.replace('KC_', '');
    })
    .replace(/_/g, ' ')
    .replace(/,\s*/g, ', ');

export type SpokenKey = {name: string; description: string; code: string};

export function describeByte(
  byte: number,
  basicKeyToByte: Record<string, number>,
  byteToKey: Record<number, string>,
  definition: VIADefinitionV2 | VIADefinitionV3 | null,
  macroExpressions: string[],
  keycodeLUT?: KeycodeLUT,
  ctx?: LayerContext,
): SpokenKey {
  if (
    isCustomKeycodeByte(byte, basicKeyToByte) &&
    definition?.customKeycodes &&
    definition.customKeycodes[getCustomKeycodeIndex(byte, basicKeyToByte)]
  ) {
    const index = getCustomKeycodeIndex(byte, basicKeyToByte);
    const custom = definition.customKeycodes[index] as IKeycode;
    const keycode = {...custom, code: `CUSTOM(${index})`};
    const name = spokenNameForKeycode(keycode);
    return {name, description: describeKeycode(keycode, name), code: keycode.code};
  }

  const code = getCodeForByte(byte, basicKeyToByte, byteToKey) ?? '';

  if (isMacroKeycodeByte(byte, basicKeyToByte)) {
    const index = getMacroKeycodeIndex(byte, basicKeyToByte);
    const expression = macroExpressions[index];
    return {
      name: `Macro ${index}`,
      description: expression ? `Types ${expression}. ${code}` : code,
      code,
    };
  }

  const layerKey = describeLayerCode(code, ctx, keycodeLUT);
  if (layerKey) {
    return {name: layerKey.name, description: layerKey.description, code};
  }

  const basic = findBasicKeycode(code, keycodeLUT);
  if (basic) {
    const name = spokenNameForKeycode(basic, ctx);
    return {name, description: describeKeycode(basic, name, ctx), code};
  }
  const name = speakCompositeCode(code, keycodeLUT);
  return {name, description: name === code ? '' : code, code};
}
