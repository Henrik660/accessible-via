import React, {useEffect, useMemo, useRef, useState} from 'react';
import styled from 'styled-components';
import {useTranslation} from 'react-i18next';
import {
  getBasicKeyToByte,
  getSelectedDefinition,
  getSelectedKeyDefinitions,
} from 'src/store/definitionsSlice';
import {
  getSelectedConnectedDevice,
  getSelectedKeyboardAPI,
} from 'src/store/devicesSlice';
import {useAppDispatch, useAppSelector} from 'src/store/hooks';
import {getSelectedKeymaps} from 'src/store/keymapSlice';
import {getExpressions} from 'src/store/macrosSlice';
import {
  CustomMenuChanges,
  pollCustomMenuValues,
} from 'src/store/menusSlice';
import {getHostKeyboardLayout} from 'src/store/settingsSlice';
import {
  getCodeForByte,
  getCustomKeycodeIndex,
  isCustomKeycodeByte,
} from 'src/utils/key';
import {keymapExtras} from 'src/utils/keymap-extras';
import type {LayerRole} from 'src/utils/layer-roles';
import {
  customLightingFunction,
  describeEntryFor,
  describeHotkey,
  findLightingKeys,
  LightingFunction,
  LightingGroup,
  LightingKeyEntry,
  lightingFunctionForCode,
  LightingScope,
  LightingSystem,
  scopeLightingEntries,
} from 'src/utils/lighting-keys';
import {describeByte} from 'src/utils/spoken-keycode';
import {ControlRow, Detail, Label} from '../panes/grid';
import {useActiveDefaultLayer, useLayerRoles} from './use-layer-info';

export type LightingKeys = {
  entries: LightingKeyEntry[];
  roles: LayerRole[];
  activeLayout: number | null;
};

// The keyboard's lighting keys, from the keymap and, for knobs, the encoder
// settings (read once when the pane opens).
export const useLightingKeys = (enabled = true): LightingKeys => {
  const keymaps = useAppSelector(getSelectedKeymaps);
  const keys = useAppSelector(getSelectedKeyDefinitions);
  const definition = useAppSelector(getSelectedDefinition);
  const {basicKeyToByte, byteToKey} = useAppSelector(getBasicKeyToByte);
  const macroExpressions = useAppSelector(getExpressions);
  const hostKeyboardLayout = useAppSelector(getHostKeyboardLayout);
  const keycodeLUT = keymapExtras[hostKeyboardLayout]?.keycodeLUT;
  const api = useAppSelector(getSelectedKeyboardAPI);
  const roles = useLayerRoles();
  const activeLayout = useActiveDefaultLayer();

  const encoderIds = useMemo(
    () =>
      Array.from(
        new Set(
          (keys || [])
            .filter((k) => k.ei !== undefined)
            .map((k) => k.ei as number),
        ),
      ),
    [keys],
  );
  const [encoders, setEncoders] = useState<
    Record<number, Record<number, [number, number]>>
  >({});
  const layerCount = keymaps?.length ?? 0;
  useEffect(() => {
    if (!enabled || !api || !encoderIds.length || !layerCount) {
      return;
    }
    let stopped = false;
    (async () => {
      const read: Record<number, Record<number, [number, number]>> = {};
      try {
        for (let layer = 0; layer < layerCount; layer++) {
          read[layer] = {};
          for (const ei of encoderIds) {
            const cw = await api.getEncoderValue(layer, ei, true);
            const ccw = await api.getEncoderValue(layer, ei, false);
            read[layer][ei] = [cw, ccw];
          }
        }
      } catch {
        // Firmware without encoder support in VIA: keys only.
        return;
      }
      if (!stopped) {
        setEncoders(read);
      }
    })();
    return () => {
      stopped = true;
    };
  }, [enabled, api, encoderIds, layerCount]);

  const entries = useMemo(() => {
    if (!enabled) {
      return [];
    }
    const codeFor = (byte: number) =>
      getCodeForByte(byte, basicKeyToByte, byteToKey) ?? '';
    const nameFor = (byte: number) =>
      describeByte(
        byte,
        basicKeyToByte,
        byteToKey,
        definition,
        macroExpressions,
        keycodeLUT,
      ).name;
    // The keyboard's own keycodes, judged by name, one function each.
    const custom = new Map<number, LightingFunction | undefined>();
    const lightingFor = (byte: number) => {
      const standard = lightingFunctionForCode(codeFor(byte));
      if (standard || !isCustomKeycodeByte(byte, basicKeyToByte)) {
        return standard;
      }
      const index = getCustomKeycodeIndex(byte, basicKeyToByte);
      if (!custom.has(index)) {
        const keycode = definition?.customKeycodes?.[index];
        custom.set(
          index,
          keycode
            ? customLightingFunction(index, keycode, nameFor(byte))
            : undefined,
        );
      }
      return custom.get(index);
    };
    return findLightingKeys({
      keymaps,
      keys: keys || [],
      roles,
      encoders,
      codeFor,
      nameFor,
      lightingFor,
    });
  },
    [
      enabled,
      keymaps,
      keys,
      roles,
      encoders,
      basicKeyToByte,
      byteToKey,
      definition,
      macroExpressions,
      keycodeLUT,
    ],
  );
  return {entries, roles, activeLayout};
};

export const scopeLightingKeys = (
  lighting: LightingKeys,
  scope: LightingScope,
): LightingKeys => ({
  ...lighting,
  entries: scopeLightingEntries(lighting.entries, scope),
});

// What a control's description says: the keys that change what it controls.
export const describeLightingKeys = (
  lighting: LightingKeys | undefined,
  system: LightingSystem,
  groups: LightingGroup[],
): string | undefined => {
  if (!lighting) {
    return undefined;
  }
  const parts = lighting.entries
    .filter((e) => e.system === system && groups.includes(e.group))
    .map((e) => describeEntryFor(e, lighting.roles, lighting.activeLayout))
    .filter(Boolean);
  return parts.length ? `Keys on the keyboard: ${parts.join('. ')}.` : undefined;
};

const Section = styled.section`
  width: 100%;
  max-width: 960px;
  box-sizing: border-box;
  padding: 10px 5px 20px;
  color: var(--color_label);
  font-size: 18px;

  h3 {
    font-size: 20px;
    font-weight: 400;
    margin: 10px 0;
    color: var(--color_label-highlighted);
  }
  p {
    font-size: 18px;
    margin: 0 0 8px;
    color: var(--color_label);
  }
  ul {
    margin: 0;
    padding-left: 20px;
  }
  li {
    font-size: 18px;
    margin: 4px 0;
    line-height: 1.4;
    color: var(--color_label-highlighted);
  }
`;

// "Lighting keys" list, visible to everyone and readable in browse mode.
export const LightingKeysList: React.FC<{lighting: LightingKeys}> = ({
  lighting,
}) => {
  const {t} = useTranslation();
  const {entries, roles, activeLayout} = lighting;
  const activeName =
    activeLayout !== null && roles[activeLayout]?.kind === 'base'
      ? roles[activeLayout].name
      : null;
  return (
    <Section aria-labelledby="via-lighting-keys-heading">
      <h3 id="via-lighting-keys-heading">{t('Lighting keys')}</h3>
      {entries.length ? (
        <>
          {activeName && (
            <p>
              {t('The keyboard is set to the {{layout}}.', {layout: activeName})}
            </p>
          )}
          <ul>
            {entries.map((entry) => (
              <li key={entry.id}>
                {`${t(entry.label)}: ${entry.hotkeys
                  .map((h) => describeHotkey(h, roles))
                  .join('; ')}`}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>{t('No keys in the keymap are set to lighting functions.')}</p>
      )}
    </Section>
  );
};

const ToggleButton = styled.button<{$on: boolean}>`
  position: relative;
  width: 60px;
  height: 34px;
  border: none;
  padding: 0;
  margin: 0;
  cursor: pointer;
  border-radius: 4px;
  vertical-align: middle;
  background-color: ${(props) =>
    props.$on ? 'var(--color_accent)' : 'var(--bg_control)'};
  transition: 0.4s;
  &:before {
    position: absolute;
    content: '';
    height: 26px;
    width: 26px;
    left: 4px;
    bottom: 4px;
    border-radius: 4px;
    background-color: ${(props) =>
      props.$on ? 'var(--color_inside-accent)' : 'var(--bg_icon)'};
    transition: 0.4s;
    ${(props) => (props.$on ? 'transform: translateX(26px);' : '')}
  }
`;

const StateText = styled.span`
  margin-right: 12px;
  color: var(--color_label);
`;

// The effect a lighting system was last seen running, per keyboard, so
// turning it back on restores it. Reading the effect while the lights are
// off gives 0, so it has to be remembered while they are on.
const lastEffect: Record<string, number> = {};

// Lighting on/off as a toggle button: NVDA says "pressed" when the lights
// are on. QMK reports effect 0 while the lights are off and turns them off
// when it is set to 0, which is exactly what its own on/off key does.
export const LightingPowerToggle: React.FC<{
  id: string;
  label: string;
  effect: number | undefined;
  devicePath: string | undefined;
  commandId: string;
  setEffect: (value: number) => void;
  description?: string;
}> = ({id, label, effect, devicePath, commandId, setEffect, description}) => {
  const {t} = useTranslation();
  const key = `${devicePath}:${commandId}`;
  if (effect) {
    lastEffect[key] = effect;
  }
  const on = !!effect;
  const descriptionId = `${id}-keys`;
  return (
    <ControlRow>
      <Label htmlFor={id}>{label}</Label>
      <Detail>
        <StateText aria-hidden="true">{on ? t('On') : t('Off')}</StateText>
        <ToggleButton
          type="button"
          id={id}
          $on={on}
          aria-pressed={on}
          aria-describedby={description ? descriptionId : undefined}
          disabled={effect === undefined}
          onClick={() => setEffect(on ? 0 : lastEffect[key] || 1)}
        />
        {description && (
          <span id={descriptionId} hidden>
            {description}
          </span>
        )}
      </Detail>
    </ControlRow>
  );
};

const POLL_MS = 1000;

// While a lighting pane is open, ask the keyboard for these values every
// second, so the pane follows the lighting keys on the keyboard itself and
// says what they did. The first answer after opening is not announced: it
// would talk over the screen reader reading the pane.
export const useCustomMenuPolling = (
  ids: string[],
  onChanges: (changes: CustomMenuChanges) => void,
) => {
  const dispatch = useAppDispatch();
  const api = useAppSelector(getSelectedKeyboardAPI);
  const device = useAppSelector(getSelectedConnectedDevice);
  const callback = useRef(onChanges);
  callback.current = onChanges;
  const idList = ids.join(',');
  useEffect(() => {
    if (!api || !device || !idList) {
      return;
    }
    let stopped = false;
    let first = true;
    let timer: number | undefined;
    const poll = async () => {
      try {
        const changes = await dispatch(pollCustomMenuValues(idList.split(',')));
        if (!stopped && changes && !first) {
          callback.current(changes);
        }
      } catch {
        // A read that failed (keyboard unplugged): try again next time.
      }
      first = false;
      if (!stopped) {
        timer = window.setTimeout(poll, POLL_MS);
      }
    };
    timer = window.setTimeout(poll, POLL_MS);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [api, device?.path, idList]);
};
