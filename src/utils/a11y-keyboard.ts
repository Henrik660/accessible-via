import type {VIAKey} from '@the-via/reader';
import {getKeyboardRowPartitions} from './keyboard-rendering';

// The physical keyboard as rows of key indices (indices into `keys`), top to
// bottom and each row left to right. It uses the same traversal the visual
// keyboard uses for fast remap, so "next key" means the same thing in both.
export const getKeyRows = (keys: VIAKey[]): number[][] => {
  const displayed = keys.filter((k) => !k.d);
  if (!displayed.length) {
    return [];
  }
  const {partitionedKeys} = getKeyboardRowPartitions(displayed);
  return partitionedKeys.map((row) => row.map((k) => keys.indexOf(k)));
};

export type KeyPosition = {row: number; column: number};

export const getKeyPositions = (rows: number[][]) => {
  const positions: Record<number, KeyPosition> = {};
  rows.forEach((row, r) =>
    row.forEach((keyIndex, c) => {
      positions[keyIndex] = {row: r + 1, column: c + 1};
    }),
  );
  return positions;
};

export const describePosition = (position?: KeyPosition) =>
  position ? `row ${position.row} key ${position.column}` : 'key';

// The key in `row` whose horizontal centre is closest to that of `fromKey`,
// so up and down arrows land on the key physically above or below.
export const nearestKeyInRow = (
  keys: VIAKey[],
  row: number[] | undefined,
  fromKey: number,
): number | undefined => {
  if (!row || !row.length) {
    return undefined;
  }
  const centre = (k: VIAKey) => k.x + k.w / 2;
  const target = centre(keys[fromKey]);
  return row.reduce((best, candidate) =>
    Math.abs(centre(keys[candidate]) - target) <
    Math.abs(centre(keys[best]) - target)
      ? candidate
      : best,
  );
};

// The Test tab and matrix tester swallow every key press so that testing a key
// does nothing else. These keep their normal action, so a keyboard user can
// still leave: Tab always moves focus, and Enter or Space still activate the
// link or button that focus is on. The press is still recorded as tested.
const INTERACTIVE =
  'a[href], button, input, select, textarea, [role="tab"], [role="button"], [role="link"]';
export const keepsDefaultWhileTesting = (evt: KeyboardEvent) => {
  if (evt.key === 'Tab') {
    return true;
  }
  if (evt.key !== 'Enter' && evt.key !== ' ') {
    return false;
  }
  const target = evt.target;
  return target instanceof Element && target.closest(INTERACTIVE) !== null;
};

// Element ids shared between the keyboard grid and the keycode list, so focus
// can move between them without the two components knowing about each other.
export const ACCESSIBLE_KEYBOARD_ID = 'via-accessible-keyboard';
export const KEYCODE_LIST_ID = 'via-keycode-list';
export const ENCODER_PANE_ID = 'via-encoder-pane';

const focusRovingItem = (containerId: string) => {
  const container = document.getElementById(containerId);
  const target =
    container?.querySelector<HTMLElement>('[tabindex="0"]') ??
    container?.querySelector<HTMLElement>('button:not([disabled])');
  if (target) {
    target.focus();
    return true;
  }
  return false;
};

export const focusKeyboardGrid = () => focusRovingItem(ACCESSIBLE_KEYBOARD_ID);
export const focusKeycodeList = () =>
  focusRovingItem(KEYCODE_LIST_ID) || focusRovingItem(ENCODER_PANE_ID);
