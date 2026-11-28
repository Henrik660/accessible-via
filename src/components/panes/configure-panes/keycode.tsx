import React, {FC, useState, useEffect, useMemo, useRef} from 'react';
import styled from 'styled-components';
import {Button} from '../../inputs/button';
import {KeycodeModal} from '../../inputs/custom-keycode-modal';
import {title, component} from '../../icons/keyboard';
import * as EncoderPane from './encoder';
import {
  keycodeInMaster,
  getByteForCode,
  getCodeForByte,
  getKeycodes,
  getOtherMenu,
  IKeycode,
  IKeycodeMenu,
  categoriesForKeycodeModule,
  getQMKLightingKeycodes,
} from '../../../utils/key';
import {ErrorMessage} from '../../styled';
import {
  KeycodeType,
  getLightingDefinition,
  isVIADefinitionV3,
  isVIADefinitionV2,
  VIADefinitionV3,
} from '@the-via/reader';
import {OverflowCell, SubmenuOverflowCell, SubmenuRow} from '../grid';
import {useAppDispatch, useAppSelector} from 'src/store/hooks';
import {
  getBasicKeyToByte,
  getSelectedDefinition,
  getSelectedKeyDefinitions,
} from 'src/store/definitionsSlice';
import {getSelectedConnectedDevice} from 'src/store/devicesSlice';
import {
  getSelectedKey,
  getSelectedKeymap,
  getSelectedLayerIndex,
  updateKey as updateKeyAction,
  updateSelectedKey,
} from 'src/store/keymapSlice';
import {getExpressions, getMacroCount} from 'src/store/macrosSlice';
import {
  disableGlobalHotKeys,
  enableGlobalHotKeys,
  getDisableFastRemap,
  getHostKeyboardLayout,
} from 'src/store/settingsSlice';
import {keymapExtras} from 'src/utils/keymap-extras';
import {getNextKey} from 'src/utils/keyboard-rendering';
import {useTranslation} from 'react-i18next';
import {AccessibleKeyboard} from '../../a11y/accessible-keyboard';
import {useLayerContext, useLayerRoles} from '../../a11y/use-layer-info';
import {announce} from '../../a11y/announcer';
import {VisuallyHidden} from '../../a11y/visually-hidden';
import {
  describePosition,
  focusKeyboardGrid,
  getKeyPositions,
  getKeyRows,
  KEYCODE_LIST_ID,
} from 'src/utils/a11y-keyboard';
import {
  describeByte,
  describeKeycode,
  describeLayerCode,
  spokenNameForKeycode,
} from 'src/utils/spoken-keycode';
const KeycodeList = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, 64px);
  grid-auto-rows: 64px;
  justify-content: center;
  grid-gap: 10px;
`;

const MenuContainer = styled.div`
  padding: 15px 20px 20px 10px;
`;

const Keycode = styled(Button)<{disabled: boolean}>`
  width: 50px;
  height: 50px;
  line-height: 18px;
  border-radius: 64px;
  font-family: inherit;
  font-size: 14px;
  border: 4px solid var(--border_color_icon);
  background: var(--bg_control);
  color: var(--color_label-highlighted);
  margin: 0;
  box-shadow: none;
  position: relative;
  border-radius: 10px;
  &:hover {
    border-color: var(--color_accent);
    transform: translate3d(0, -2px, 0);
  }
  ${(props: any) => props.disabled && `cursor:not-allowed;filter:opacity(50%);`}
`;

const KeycodeContent = styled.div`
  text-overflow: ellipsis;
  overflow: hidden;
`;

const CustomKeycode = styled(Button)`
  width: 50px;
  height: 50px;
  line-height: 18px;
  border-radius: 10px;
  font-family: inherit;
  font-size: 14px;
  border: 4px solid var(--border_color_icon);
  background: var(--color_accent);
  border-color: var(--color_inside_accent);
  color: var(--color_inside_accent);
  margin: 0;
`;

const KeycodeContainer = styled.div`
  padding: 12px;
  padding-bottom: 30px;
`;

const KeycodeDesc = styled.div`
  position: fixed;
  bottom: 0;
  background: var(--bg_control);
  color: var(--color_label-highlighted);
  box-sizing: border-box;
  transition: opacity 0.4s ease-out;
  height: 25px;
  width: 100%;
  line-height: 14px;
  padding: 5px;
  font-size: 14px;
  opacity: 1;
  pointer-events: none;
  &:empty {
    opacity: 0;
  }
`;

const ANY_KEYCODE: IKeycode = {
  name: 'Any',
  code: 'text',
  title: 'Type any QMK keycode or hex code',
};

const TYPE_AHEAD_MS = 700;

const generateKeycodeCategories = (
  basicKeyToByte: Record<string, number>,
  numMacros: number = 16,
) => getKeycodes(numMacros).concat(getOtherMenu(basicKeyToByte));

const maybeFilter = <M extends Function>(maybe: boolean, filter: M) =>
  maybe ? () => true : filter;

export const Pane: FC = () => {
  const selectedKey = useAppSelector(getSelectedKey);
  const dispatch = useAppDispatch();
  const keys = useAppSelector(getSelectedKeyDefinitions);
  useEffect(
    () => () => {
      dispatch(updateSelectedKey(null));
    },
    [],
  ); // componentWillUnmount equiv

  const isEncoder =
    selectedKey !== null && keys[selectedKey]?.ei !== undefined;
  // The keyboard grid stays mounted when an encoder is selected, so focus is
  // not lost when the pane swaps the keycode list for the encoder controls.
  return (
    <>
      <AccessibleKeyboard />
      {isEncoder ? <EncoderPane.Pane /> : <KeycodePane />}
    </>
  );
};

export const KeycodePane: FC = () => {
  const {t} = useTranslation();
  const dispatch = useAppDispatch();
  const macros = useAppSelector((state: any) => state.macros);
  const selectedDefinition = useAppSelector(getSelectedDefinition);
  const selectedDevice = useAppSelector(getSelectedConnectedDevice);
  const matrixKeycodes = useAppSelector(getSelectedKeymap);
  const selectedKey = useAppSelector(getSelectedKey);
  const disableFastRemap = useAppSelector(getDisableFastRemap);
  const selectedKeyDefinitions = useAppSelector(getSelectedKeyDefinitions);
  const {basicKeyToByte, byteToKey} = useAppSelector(getBasicKeyToByte);
  const macroCount = useAppSelector(getMacroCount);
  const macroExpressions = useAppSelector(getExpressions);
  const hostKeyboardLayout = useAppSelector(getHostKeyboardLayout);
  const keycodeLUT = keymapExtras[hostKeyboardLayout]?.keycodeLUT;

  const KeycodeCategories = useMemo(
    () =>
      generateKeycodeCategories(basicKeyToByte, macroCount).map((category) =>
        category.id === 'qmk_lighting' && selectedDefinition && selectedDevice
          ? {
              ...category,
              keycodes: getQMKLightingKeycodes(
                selectedDefinition,
                selectedDevice.protocol,
              ),
            }
          : category,
      ),
    [basicKeyToByte, macroCount, selectedDefinition, selectedDevice],
  );

  const layerRoles = useLayerRoles();
  const layerContext = useLayerContext();
  const selectedLayer = useAppSelector(getSelectedLayerIndex);
  const positions = useMemo(
    () => getKeyPositions(getKeyRows(selectedKeyDefinitions || [])),
    [selectedKeyDefinitions],
  );

  // Roving focus in the keycode list: one button is in the tab order, arrow
  // keys move between them. Until the user moves it themselves, it sits on
  // the selected key's current keycode, so arriving in the list says what the
  // key does now.
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const keycodeButtons = useRef<Record<string, HTMLElement | null>>({});
  const typeAhead = useRef({text: '', time: 0});
  useEffect(() => {
    if (!listRef.current?.contains(document.activeElement)) {
      setActiveCode(null);
    }
  }, [selectedKey]);

  // TODO: improve typing so we can get rid of this
  if (!selectedDefinition || !selectedDevice || !matrixKeycodes) {
    return null;
  }

  const [selectedCategory, setSelectedCategory] = useState(
    KeycodeCategories[0].id,
  );
  const [mouseOverDesc, setMouseOverDesc] = useState<string | null>(null);
  const [showKeyTextInputModal, setShowKeyTextInputModal] = useState(false);

  const nameOfByte = (byte: number) =>
    describeByte(
      byte,
      basicKeyToByte,
      byteToKey,
      selectedDefinition,
      macroExpressions,
      keycodeLUT,
      layerContext,
    ).name;

  const nameOfKey = (keyIndex: number) => {
    const ei = selectedKeyDefinitions[keyIndex]?.ei;
    return ei !== undefined
      ? `Encoder ${ei}`
      : nameOfByte(matrixKeycodes[keyIndex]);
  };

  const getEnabledMenus = (): IKeycodeMenu[] => {
    if (isVIADefinitionV3(selectedDefinition)) {
      return getEnabledMenusV3(selectedDefinition);
    }
    const {lighting, customKeycodes} = selectedDefinition;
    const {keycodes} = getLightingDefinition(lighting);
    return KeycodeCategories.filter(
      maybeFilter(
        keycodes === KeycodeType.QMK,
        ({id}) => id !== 'qmk_lighting',
      ),
    )
      .filter(
        maybeFilter(keycodes === KeycodeType.WT, ({id}) => id !== 'lighting'),
      )
      .filter(
        maybeFilter(
          typeof customKeycodes !== 'undefined',
          ({id}) => id !== 'custom',
        ),
      );
  };
  const getEnabledMenusV3 = (definition: VIADefinitionV3): IKeycodeMenu[] => {
    const keycodes = ['default' as const, ...(definition.keycodes || [])];
    const allowedKeycodes = keycodes.flatMap((keycodeName) =>
      categoriesForKeycodeModule(keycodeName),
    );
    if ((selectedDefinition.customKeycodes || []).length !== 0) {
      allowedKeycodes.push('custom');
    }
    return KeycodeCategories.filter((category) =>
      allowedKeycodes.includes(category.id),
    );
  };

  const enabledMenus = getEnabledMenus();

  const renderMacroError = () => {
    return (
      <ErrorMessage>
        {t(
          'Your current firmware does not support macros. Install the latest firmware for your device.',
        )}
      </ErrorMessage>
    );
  };

  const focusCategory = (id: string) => {
    document.getElementById(`via-keycode-tab-${id}`)?.focus();
  };

  const onCategoryKeyDown = (evt: React.KeyboardEvent, index: number) => {
    const count = enabledMenus.length;
    let next: number | null = null;
    switch (evt.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        next = (index + 1) % count;
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
        next = (index - 1 + count) % count;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = count - 1;
        break;
      case 'Enter':
      case ' ':
        // Acted on in onCategoryKeyUp: moving focus into the list while the
        // key is still down lets the rest of the keystroke (the keypress that
        // follows keydown) land on a keycode button and assign it.
        evt.preventDefault();
        return;
      case 'Escape':
        evt.preventDefault();
        focusKeyboardGrid();
        return;
      default:
        return;
    }
    evt.preventDefault();
    const id = enabledMenus[next].id;
    setSelectedCategory(id);
    focusCategory(id);
  };

  const onCategoryKeyUp = (evt: React.KeyboardEvent, index: number) => {
    if (evt.key !== 'Enter' && evt.key !== ' ') {
      return;
    }
    evt.preventDefault();
    const id = enabledMenus[index].id;
    if (id === selectedCategory) {
      focusRovingKeycode();
    } else {
      setSelectedCategory(id);
      window.setTimeout(() => focusRovingKeycode(), 0);
    }
  };

  const renderCategories = () => {
    return (
      <MenuContainer
        role="tablist"
        aria-orientation="vertical"
        aria-label={t('Keycode categories')}
      >
        {enabledMenus.map(({id, label}, index) => (
          <SubmenuRow
            role="tab"
            id={`via-keycode-tab-${id}`}
            aria-selected={id === selectedCategory}
            aria-controls="via-keycode-panel"
            tabIndex={id === selectedCategory ? 0 : -1}
            $selected={id === selectedCategory}
            onClick={(evt: React.MouseEvent<HTMLElement>) => {
              setSelectedCategory(id);
              // Browse-mode activation doesn't move focus; keep it here
              // rather than losing it with the old category's list.
              evt.currentTarget.focus();
            }}
            onKeyDown={(evt: React.KeyboardEvent) =>
              onCategoryKeyDown(evt, index)
            }
            onKeyUp={(evt: React.KeyboardEvent) => onCategoryKeyUp(evt, index)}
            key={id}
          >
            {t(label)}
          </SubmenuRow>
        ))}
      </MenuContainer>
    );
  };

  const renderKeyInputModal = () => {
    dispatch(disableGlobalHotKeys());

    return (
      <KeycodeModal
        defaultValue={
          selectedKey !== null ? matrixKeycodes[selectedKey] : undefined
        }
        onExit={() => {
          dispatch(enableGlobalHotKeys());
          setShowKeyTextInputModal(false);
        }}
        onConfirm={(keycode) => {
          dispatch(enableGlobalHotKeys());
          updateKey(keycode);
          setShowKeyTextInputModal(false);
        }}
      />
    );
  };

  const updateKey = (value: number) => {
    if (selectedKey !== null) {
      const nextKey =
        disableFastRemap || !selectedKeyDefinitions
          ? null
          : getNextKey(selectedKey, selectedKeyDefinitions);
      const where = describePosition(positions[selectedKey]);
      const assigned = nameOfByte(value);
      const nextMessage =
        nextKey === null
          ? ''
          : ` Next, ${describePosition(positions[nextKey])}: ${nameOfKey(
              nextKey,
            )}.`;
      const written = dispatch(updateKeyAction(selectedKey, value));
      dispatch(updateSelectedKey(nextKey));
      const Where = where.charAt(0).toUpperCase() + where.slice(1);
      // Say which layer: with a Mac and a Windows layout, it matters.
      const onLayer = layerRoles[selectedLayer]
        ? ` on the ${layerRoles[selectedLayer].name}`
        : '';
      Promise.resolve(written).then(
        () => announce(`${Where}${onLayer} set to ${assigned}.${nextMessage}`),
        () => announce(`Could not change ${where}. The keyboard did not accept it.`),
      );
    } else {
      announce('No key is selected. Choose a key on the keyboard first.');
    }
  };

  const handleClick = (code: string, i: number) => {
    if (code == 'text') {
      setShowKeyTextInputModal(true);
    } else {
      return (
        keycodeInMaster(code, basicKeyToByte) &&
        updateKey(getByteForCode(code, basicKeyToByte))
      );
    }
  };

  const describeForMouse = (keycode: IKeycode) => {
    if (keycode.code === 'text') {
      return t('Enter any QMK Keycode');
    }
    const layerKey = describeLayerCode(keycode.code, layerContext, keycodeLUT);
    if (layerKey) {
      return `${keycode.code}: ${layerKey.summary}`;
    }
    const lutEntry =
      keycodeLUT && keycode.code ? keycodeLUT[keycode.code] : undefined;
    const title = lutEntry?.title ?? keycode.title;
    return title ? `${keycode.code}: ${title}` : keycode.code;
  };

  const withLUT = (keycode: IKeycode): IKeycode => {
    const lutEntry =
      keycodeLUT && keycode.code ? keycodeLUT[keycode.code] : undefined;
    return lutEntry
      ? {...keycode, name: lutEntry.name, title: lutEntry.title ?? keycode.title}
      : keycode;
  };

  const isEnabled = (keycode: IKeycode) =>
    keycode.code === 'text' || keycodeInMaster(keycode.code, basicKeyToByte);

  // Which keycode in `items` holds the list's single tab stop.
  const getRovingCode = (items: IKeycode[]): string | null => {
    const enabled = items.filter(isEnabled);
    const has = (code: string | null | undefined): code is string =>
      !!code && enabled.some((k) => k.code === code);
    if (has(activeCode)) {
      return activeCode;
    }
    const current =
      selectedKey !== null
        ? getCodeForByte(matrixKeycodes[selectedKey], basicKeyToByte, byteToKey)
        : null;
    if (has(current)) {
      return current;
    }
    return enabled[0]?.code ?? null;
  };

  function focusRovingKeycode() {
    const target =
      listRef.current?.querySelector<HTMLElement>('[tabindex="0"]') ??
      listRef.current?.querySelector<HTMLElement>('button:not([disabled])');
    target?.focus();
  }

  const moveToKeycode = (code: string | undefined) => {
    if (code === undefined) {
      return;
    }
    setActiveCode(code);
    keycodeButtons.current[code]?.focus();
  };

  const onKeycodeKeyDown = (
    evt: React.KeyboardEvent,
    items: IKeycode[],
    code: string,
  ) => {
    const enabled = items.filter(isEnabled);
    const index = enabled.findIndex((k) => k.code === code);
    if ((evt.key === 'Enter' || evt.key === ' ') && evt.repeat) {
      // A held Enter auto-repeats, and with fast remap on each repeat would
      // assign this keycode to the next key, and the next. One press, one key.
      evt.preventDefault();
      return;
    }
    switch (evt.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        moveToKeycode(enabled[index + 1]?.code);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        moveToKeycode(enabled[index - 1]?.code);
        break;
      case 'Home':
        moveToKeycode(enabled[0]?.code);
        break;
      case 'End':
        moveToKeycode(enabled[enabled.length - 1]?.code);
        break;
      case 'Escape':
        focusKeyboardGrid();
        break;
      default: {
        // Type-ahead: type the start of a keycode's name to jump to it.
        if (
          evt.key.length !== 1 ||
          evt.ctrlKey ||
          evt.altKey ||
          evt.metaKey ||
          (evt.key === ' ' && !typeAhead.current.text)
        ) {
          return;
        }
        const now = Date.now();
        const buffer =
          now - typeAhead.current.time < TYPE_AHEAD_MS
            ? typeAhead.current.text + evt.key.toLowerCase()
            : evt.key.toLowerCase();
        typeAhead.current = {text: buffer, time: now};
        const ordered =
          buffer.length === 1
            ? [...enabled.slice(index + 1), ...enabled.slice(0, index + 1)]
            : [...enabled.slice(index), ...enabled.slice(0, index)];
        const match = ordered.find((k) =>
          spokenNameForKeycode(withLUT(k), layerContext).toLowerCase().startsWith(buffer),
        );
        moveToKeycode(match?.code);
      }
    }
    evt.preventDefault();
  };

  const renderKeycode = (
    keycode: IKeycode,
    index: number,
    items: IKeycode[],
    rovingCode: string | null,
  ) => {
    const {code} = keycode;
    const isAny = code === 'text';
    const display = withLUT(keycode);
    const spoken = spokenNameForKeycode(display, layerContext);
    const description = describeForMouse(keycode);
    // Rendered as real <button>s (the shared Button style is a <div>), so
    // they can be focused and are announced as buttons.
    const Element: any = isAny ? CustomKeycode : Keycode;
    return (
      <Element
        as="button"
        type="button"
        key={code}
        ref={(el: HTMLElement | null) => {
          keycodeButtons.current[code] = el;
        }}
        disabled={!isEnabled(keycode)}
        tabIndex={code === rovingCode ? 0 : -1}
        aria-label={spoken}
        aria-description={
          isAny ? ANY_KEYCODE.title : describeKeycode(display, spoken, layerContext) || undefined
        }
        aria-haspopup={isAny ? 'dialog' : undefined}
        onClick={() => {
          setActiveCode(code);
          if (isAny) {
            selectedKey !== null
              ? handleClick('text', 0)
              : announce('No key is selected. Choose a key on the keyboard first.');
          } else {
            handleClick(code, index);
          }
        }}
        onKeyDown={(evt: React.KeyboardEvent) =>
          onKeycodeKeyDown(evt, items, code)
        }
        onFocus={() => setMouseOverDesc(description)}
        onBlur={() => setMouseOverDesc(null)}
        onMouseOver={() => setMouseOverDesc(description)}
        onMouseOut={() => setMouseOverDesc(null)}
      >
        {isAny ? 'Any' : <KeycodeContent>{display.name}</KeycodeContent>}
      </Element>
    );
  };

  const renderKeycodeList = (items: IKeycode[], label: string) => {
    const rovingCode = getRovingCode(items);
    return (
      <KeycodeList
        id={KEYCODE_LIST_ID}
        ref={listRef}
        role="group"
        aria-label={label}
      >
        {items.map((keycode, i) => renderKeycode(keycode, i, items, rovingCode))}
      </KeycodeList>
    );
  };

  const renderSelectedCategory = (
    keycodes: IKeycode[],
    selectedCategory: string,
  ) => {
    const label =
      t(enabledMenus.find(({id}) => id === selectedCategory)?.label ?? '') +
      ' ' +
      t('keycodes');
    switch (selectedCategory) {
      case 'macro': {
        return !macros.isFeatureSupported
          ? renderMacroError()
          : renderKeycodeList(keycodes, label);
      }
      case 'special': {
        return renderKeycodeList(keycodes.concat(ANY_KEYCODE), label);
      }
      case 'custom': {
        if (
          (!isVIADefinitionV2(selectedDefinition) &&
            !isVIADefinitionV3(selectedDefinition)) ||
          !selectedDefinition.customKeycodes
        ) {
          return null;
        }
        return renderKeycodeList(
          selectedDefinition.customKeycodes.map((keycode, idx) => ({
            ...keycode,
            code: `CUSTOM(${idx})`,
          })),
          label,
        );
      }
      default: {
        return renderKeycodeList(keycodes, label);
      }
    }
  };

  const selectedCategoryKeycodes = KeycodeCategories.find(
    ({id}) => id === selectedCategory,
  )?.keycodes as IKeycode[];

  return (
    <>
      <SubmenuOverflowCell>
        <VisuallyHidden as="h2">{t('Keycodes')}</VisuallyHidden>
        {renderCategories()}
      </SubmenuOverflowCell>
      <OverflowCell>
        <KeycodeContainer
          role="tabpanel"
          id="via-keycode-panel"
          aria-labelledby={`via-keycode-tab-${selectedCategory}`}
        >
          {renderSelectedCategory(selectedCategoryKeycodes, selectedCategory)}
        </KeycodeContainer>
        <KeycodeDesc aria-hidden="true">{mouseOverDesc}</KeycodeDesc>
        {showKeyTextInputModal && renderKeyInputModal()}
      </OverflowCell>
    </>
  );
};

export const Icon = component;
export const Title = title;
