import React, {useEffect, useMemo, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {
  getBasicKeyToByte,
  getSelectedDefinition,
  getSelectedKeyDefinitions,
} from 'src/store/definitionsSlice';
import {useAppDispatch, useAppSelector} from 'src/store/hooks';
import {
  getNumberOfLayers,
  getSelectedKey,
  getSelectedKeymap,
  getSelectedKeymaps,
  getSelectedLayerIndex,
  setLayer,
  updateSelectedKey,
} from 'src/store/keymapSlice';
import {resolveTransparent} from 'src/utils/layer-roles';
import {announce} from './announcer';
import {
  useActiveDefaultLayer,
  useLayerContext,
  useLayerRoles,
} from './use-layer-info';
import {getExpressions} from 'src/store/macrosSlice';
import {getHostKeyboardLayout} from 'src/store/settingsSlice';
import {
  ACCESSIBLE_KEYBOARD_ID,
  focusKeycodeList,
  describePosition,
  getKeyPositions,
  getKeyRows,
  nearestKeyInRow,
} from 'src/utils/a11y-keyboard';
import {keymapExtras} from 'src/utils/keymap-extras';
import {describeByte, SpokenKey} from 'src/utils/spoken-keycode';
import {VisuallyHidden} from './visually-hidden';

// The keyboard as a screen reader sees it.
//
// The visual keyboard draws each legend on a <canvas> (or, in 3D mode, the
// whole board in WebGL), so it has no text to read and nothing to focus. This
// is a parallel, visually hidden ARIA grid built from the same key
// definitions and keymap: one row per physical row, a button per key named by
// what the key currently does. Focusing a key selects it, exactly like
// clicking it on the drawing, so the visual highlight follows along and the
// keycode list below acts on it.

const INSTRUCTIONS =
  'Arrow keys move between keys, and moving to a key selects it. ' +
  'Up and down go to the key physically above or below. ' +
  'Page Up and Page Down switch to the previous or next layer, staying on the same key. ' +
  'Press Enter to choose a new keycode for the selected key from the list that follows. ' +
  'In browse mode, table navigation commands move by row and column.';

const KC_TRNS = 0x0001;

export const AccessibleKeyboard: React.FC = () => {
  const {t} = useTranslation();
  const dispatch = useAppDispatch();
  const keys = useAppSelector(getSelectedKeyDefinitions);
  const keymap = useAppSelector(getSelectedKeymap);
  const selectedKey = useAppSelector(getSelectedKey);
  const layer = useAppSelector(getSelectedLayerIndex);
  const definition = useAppSelector(getSelectedDefinition);
  const {basicKeyToByte, byteToKey} = useAppSelector(getBasicKeyToByte);
  const macroExpressions = useAppSelector(getExpressions);
  const hostKeyboardLayout = useAppSelector(getHostKeyboardLayout);
  const keycodeLUT = keymapExtras[hostKeyboardLayout]?.keycodeLUT;
  const keymaps = useAppSelector(getSelectedKeymaps);
  const numberOfLayers = useAppSelector(getNumberOfLayers);
  const roles = useLayerRoles();
  const layerContext = useLayerContext();
  const activeLayer = useActiveDefaultLayer();

  const rows = useMemo(() => getKeyRows(keys || []), [keys]);
  const positions = useMemo(() => getKeyPositions(rows), [rows]);
  const [active, setActive] = useState<number | null>(null);
  const buttons = useRef<Record<number, HTMLButtonElement | null>>({});
  const gridRef = useRef<HTMLDivElement>(null);

  const isShown = (index: number | null) =>
    index !== null && rows.some((row) => row.includes(index));
  const activeKey = isShown(active) ? active : rows[0]?.[0] ?? null;

  const spoken: SpokenKey[] = useMemo(
    () =>
      (keys || []).map((k, i) => {
        if (k.ei !== undefined) {
          return {
            name: `Encoder ${k.ei}`,
            description: 'Press Enter to set what turning it does',
            code: '',
          };
        }
        if (!keymap || keymap[i] === undefined) {
          return {name: 'Loading', description: '', code: ''};
        }
        const describe = (byte: number) =>
          describeByte(
            byte,
            basicKeyToByte,
            byteToKey,
            definition,
            macroExpressions,
            keycodeLUT,
            layerContext,
          );
        const spokenKey = describe(keymap[i]);
        // On an Fn layer most keys are transparent: say what shows through.
        if (keymap[i] === KC_TRNS && keymaps) {
          const below = resolveTransparent(roles, keymaps, layer, i);
          if (below) {
            const where = roles[below.layer]?.name ?? `layer ${below.layer}`;
            spokenKey.description = `Passes through to the ${where}: ${
              describe(below.byte).name
            }`;
          }
        }
        return spokenKey;
      }),
    [
      keys,
      keymap,
      keymaps,
      roles,
      layer,
      basicKeyToByte,
      byteToKey,
      definition,
      macroExpressions,
      keycodeLUT,
      layerContext,
    ],
  );

  // Follow a selection made somewhere else: a click on the drawing, or fast
  // remap moving on to the next key after a keycode is assigned. Focus only
  // moves with it if it was already in the grid.
  useEffect(() => {
    if (selectedKey !== null && selectedKey !== active && isShown(selectedKey)) {
      setActive(selectedKey);
      if (gridRef.current?.contains(document.activeElement)) {
        buttons.current[selectedKey]?.focus();
      }
    }
  }, [selectedKey]);

  if (!keys || !keymap || !rows.length) {
    return null;
  }

  const select = (index: number) => {
    setActive(index);
    if (selectedKey !== index) {
      dispatch(updateSelectedKey(index));
    }
  };

  const moveTo = (index: number | undefined) => {
    if (index === undefined) {
      return;
    }
    buttons.current[index]?.focus();
  };

  const role = roles[layer];
  const layerLabel = (index: number) =>
    (roles[index]?.label ?? `Layer ${index}`) +
    (index === activeLayer ? ', keyboard is set to this' : '');

  // "row 6 key 6 on the Windows layout": where the key that reaches a layer
  // is, so it can be found in the grid.
  const viaKeyName = (index: number) => {
    const r = roles[index];
    if (r?.viaKey === undefined || r.parent === undefined) {
      return null;
    }
    const parentName = roles[r.parent]?.name ?? `layer ${r.parent}`;
    return `${describePosition(positions[r.viaKey])} on the ${parentName}`;
  };

  // What the shown layer is and how it is reached, for the note above the grid.
  const layerNote = (() => {
    const parts = [`Showing ${layerLabel(layer)}.`];
    const via = viaKeyName(layer);
    if (role?.kind === 'fn' && via) {
      parts.push(`It is on while you hold down ${via}.`);
    } else if (role?.kind === 'toggle' && via) {
      // Reached by TG or TO, which differ in how it is turned off again; the
      // key's own description at that position says which.
      parts.push(`It is switched on by pressing ${via}.`);
    }
    if (activeLayer !== null && activeLayer !== layer) {
      parts.push(`Your keyboard is set to ${layerLabel(activeLayer).replace(', keyboard is set to this', '')}.`);
    }
    const bases = roles.filter((r) => r.kind === 'base' && r.os);
    if (bases.length > 1) {
      parts.push(
        `The keyboard's Mac/Windows switch chooses between ${bases
          .map((r) => r.label)
          .join(' and ')}.`,
      );
    }
    return parts.join(' ');
  })();

  // Switching layers keeps focus on the same key, which then reads its
  // keycode on the new layer.
  const changeLayer = (index: number, speak = true) => {
    if (index < 0 || index >= numberOfLayers || index === layer) {
      return;
    }
    dispatch(setLayer(index));
    if (speak) {
      announce(layerLabel(index));
    }
  };

  const onKeyDown = (
    evt: React.KeyboardEvent,
    rowIndex: number,
    columnIndex: number,
    keyIndex: number,
  ) => {
    const row = rows[rowIndex];
    const lastRow = rows[rows.length - 1];
    switch (evt.key) {
      case 'ArrowRight':
        moveTo(row[columnIndex + 1]);
        break;
      case 'ArrowLeft':
        moveTo(row[columnIndex - 1]);
        break;
      case 'ArrowDown':
        moveTo(nearestKeyInRow(keys, rows[rowIndex + 1], keyIndex));
        break;
      case 'ArrowUp':
        moveTo(nearestKeyInRow(keys, rows[rowIndex - 1], keyIndex));
        break;
      case 'Home':
        moveTo(evt.ctrlKey ? rows[0][0] : row[0]);
        break;
      case 'End':
        moveTo(evt.ctrlKey ? lastRow[lastRow.length - 1] : row[row.length - 1]);
        break;
      case 'PageUp':
        changeLayer(layer - 1);
        break;
      case 'PageDown':
        changeLayer(layer + 1);
        break;
      case 'Enter':
        // Suppress the native click and act on key up instead (onKeyUp), once
        // the keystroke is over. Moving focus into the keycode list while
        // Enter is still down -- or auto-repeating -- would send the rest of
        // it to a keycode button and assign that keycode by accident.
        break;
      default:
        return;
    }
    evt.preventDefault();
    evt.stopPropagation();
  };

  const onKeyUp = (evt: React.KeyboardEvent, keyIndex: number) => {
    if (evt.key === 'Enter') {
      evt.preventDefault();
      onActivate(keyIndex);
    }
  };

  const onActivate = (index: number) => {
    select(index);
    // Let the pane re-render for the new selection (an encoder swaps the
    // keycode list for its own controls) before moving focus into it.
    window.setTimeout(() => focusKeycodeList(), 0);
  };

  return (
    <VisuallyHidden as="section" aria-labelledby="via-a11y-keyboard-heading">
      <h2 id="via-a11y-keyboard-heading">{t('Keyboard')}</h2>
      <p id="via-a11y-keyboard-layer-note">{layerNote}</p>
      <label>
        {t('Layer')}{' '}
        <select
          value={layer}
          // The list box already reads its new value; no announcement.
          onChange={(evt) => changeLayer(Number(evt.target.value), false)}
        >
          {new Array(numberOfLayers).fill(0).map((_, index) => (
            <option key={index} value={index}>
              {layerLabel(index)}
            </option>
          ))}
        </select>
      </label>
      <p id="via-a11y-keyboard-instructions">{INSTRUCTIONS}</p>
      <div
        role="grid"
        id={ACCESSIBLE_KEYBOARD_ID}
        ref={gridRef}
        aria-label={`Keys on ${roles[layer]?.label ?? `layer ${layer}`}`}
        aria-describedby="via-a11y-keyboard-instructions"
      >
        {rows.map((row, rowIndex) => (
          <div role="row" key={rowIndex}>
            {row.map((keyIndex, columnIndex) => (
              <div
                role="gridcell"
                key={keyIndex}
                aria-selected={keyIndex === selectedKey}
              >
                <button
                  type="button"
                  ref={(el) => {
                    buttons.current[keyIndex] = el;
                  }}
                  tabIndex={keyIndex === activeKey ? 0 : -1}
                  aria-description={spoken[keyIndex]?.description || undefined}
                  onFocus={() => select(keyIndex)}
                  onClick={() => onActivate(keyIndex)}
                  onKeyDown={(evt) =>
                    onKeyDown(evt, rowIndex, columnIndex, keyIndex)
                  }
                  onKeyUp={(evt) => onKeyUp(evt, keyIndex)}
                >
                  {spoken[keyIndex]?.name}
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </VisuallyHidden>
  );
};
