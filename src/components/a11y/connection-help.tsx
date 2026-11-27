import {useEffect, useRef, useState} from 'react';
import styled from 'styled-components';
import type {AppThunk} from 'src/store';
import {
  ensureSupportedIds,
  getConnectedDevices,
  getInvalidProtocolDeviceWarning,
  getUnresolvedDefinitionDeviceWarning,
  setForceAuthorize,
} from 'src/store/devicesSlice';
import {reloadConnectedDevices} from 'src/store/devicesThunks';
import {
  getSelectedDefinition,
  loadCustomDefinitions,
  storeCustomDefinitions,
} from 'src/store/definitionsSlice';
import {useAppDispatch, useAppSelector} from 'src/store/hooks';
import type {AuthorizedDevice, Device} from 'src/types/types';
import {readDefinitionFile} from 'src/utils/definition-file';
import {formatNumberAsHex} from 'src/utils/format';
import {announce} from './announcer';

// Shown on the Configure page until a keyboard is ready. Before this, what
// happened after "Authorize device" was mostly silent: a keyboard VIA has no
// definition for got a modal with no accessible text, its permission was
// revoked, and the fix -- loading a .json in the Design tab -- sat behind a
// setting that is off by default. This says which situation you are in and
// puts the file button right here.

// Remembered across remounts: the warning dialogs clear these from the store
// as soon as they are dismissed, but the advice is still needed after that.
let lastUnresolved: AuthorizedDevice | null = null;
let lastInvalid: Device | null = null;

const ids = (d: {vendorId: number; productId: number}) =>
  `vendor ID ${formatNumberAsHex(d.vendorId, 4)}, product ID ${formatNumberAsHex(
    d.productId,
    4,
  )}`;

const idsOf = (vendorProductId: number) =>
  ids({vendorId: vendorProductId >> 16, productId: vendorProductId & 0xffff});

type LoadOutcome = {kind: 'error' | 'info'; text: string; details?: string[]};

// A wireless receiver plugged in next to the keyboard shows up in the
// browser's list too, and does not answer VIA unless a keyboard is paired
// over it: the Keychron Link, for one.
const RECEIVER_HINT =
  'If the list also has a wireless receiver, such as Keychron Link, choose ' +
  'the keyboard itself, connected by its USB cable.';

const loadDefinitionFile =
  (
    file: File,
    waitingFor: AuthorizedDevice | null,
  ): AppThunk<Promise<LoadOutcome>> =>
  async (dispatch, getState) => {
    const result = await readDefinitionFile(file);
    if (!result.ok) {
      return {
        kind: 'error',
        text: `Could not use ${file.name}. It is not a keyboard definition VIA can read.`,
        details: result.errors,
      };
    }
    const {definition, version} = result;
    dispatch(loadCustomDefinitions({definitions: [definition], version}));
    dispatch(storeCustomDefinitions({definitions: [definition], version}));
    dispatch(
      ensureSupportedIds({productIds: [definition.vendorProductId], version}),
    );

    if (waitingFor && waitingFor.vendorProductId !== definition.vendorProductId) {
      return {
        kind: 'error',
        text:
          `${file.name} is the definition for ${definition.name} ` +
          `(${idsOf(definition.vendorProductId)}), but your keyboard is ` +
          `${ids(waitingFor)}. Check you have the file for this exact keyboard.`,
      };
    }
    if (waitingFor && waitingFor.requiredDefinitionVersion !== version) {
      return {
        kind: 'error',
        text:
          `${file.name} is a ${version.toUpperCase()} definition, but this ` +
          `keyboard's firmware needs a ${waitingFor.requiredDefinitionVersion.toUpperCase()} ` +
          `one. Look for a newer VIA file for it.`,
      };
    }

    // Look again with the new definition, using the permission the browser
    // already gave rather than opening the device chooser again.
    dispatch(setForceAuthorize(false));
    await dispatch(reloadConnectedDevices());
    if (Object.keys(getConnectedDevices(getState())).length) {
      return {
        kind: 'info',
        text: `Loaded the definition for ${definition.name}. Connecting to the keyboard now.`,
      };
    }
    return {
      kind: 'info',
      text:
        `Loaded the definition for ${definition.name}. VIA will remember it. ` +
        `Now press Authorize device and choose the keyboard in the browser's ` +
        `list. ${RECEIVER_HINT}`,
    };
  };

const Panel = styled.section`
  max-width: 560px;
  box-sizing: border-box;
  margin: 0 auto;
  padding: 12px 16px;
  border: 1px solid var(--border_color_cell);
  border-radius: 8px;
  background: var(--bg_menu);
  color: var(--color_label-highlighted);
  font-size: 15px;
  line-height: 1.4;
  text-align: left;

  h2 {
    margin: 0 0 6px;
    font-size: 17px;
  }
  p {
    margin: 0 0 8px;
  }
  ul {
    margin: 0 0 8px;
    padding-left: 20px;
    font-size: 13px;
  }
`;

const LoadButton = styled.button`
  font: inherit;
  padding: 6px 14px;
  border-radius: 5px;
  border: 1px solid var(--color_accent);
  background: var(--bg_outside-accent);
  color: var(--color_accent);
  cursor: pointer;
  &:disabled {
    cursor: progress;
    opacity: 0.6;
  }
`;

const Outcome = styled.div<{$error: boolean}>`
  margin-top: 8px;
  color: ${(p) => (p.$error ? '#d15e5e' : 'inherit')};
`;

export const ConnectionHelp = () => {
  const dispatch = useAppDispatch();
  const selectedDefinition = useAppSelector(getSelectedDefinition);
  const connectedCount = Object.keys(useAppSelector(getConnectedDevices)).length;
  const unresolvedNow = useAppSelector(getUnresolvedDefinitionDeviceWarning);
  const invalidNow = useAppSelector(getInvalidProtocolDeviceWarning);
  const [unresolved, setUnresolved] = useState(lastUnresolved);
  const [invalid, setInvalid] = useState(lastInvalid);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<LoadOutcome | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (unresolvedNow) {
      lastUnresolved = unresolvedNow;
      setUnresolved(unresolvedNow);
      setOutcome(null);
    }
  }, [unresolvedNow]);
  useEffect(() => {
    if (invalidNow) {
      lastInvalid = invalidNow;
      setInvalid(invalidNow);
    }
  }, [invalidNow]);
  useEffect(() => {
    if (connectedCount) {
      lastUnresolved = lastInvalid = null;
      setUnresolved(null);
      setInvalid(null);
    }
  }, [connectedCount]);

  const onFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setBusy(true);
    setOutcome(null);
    let result: LoadOutcome;
    try {
      result = await dispatch(loadDefinitionFile(file, unresolved));
    } catch (err: any) {
      result = {
        kind: 'error',
        text: `Something went wrong loading ${file.name}: ${err?.message ?? err}`,
      };
    }
    setBusy(false);
    setOutcome(result);
    announce(result.text);
  };

  let status: string;
  if (selectedDefinition) {
    status = `Found ${selectedDefinition.name}. Loading its keymap, this takes a few seconds.`;
  } else if (unresolved && unresolved.vendorId === 0xfeed) {
    const name = unresolved.productName || 'Your keyboard';
    status =
      `${name} uses vendor ID 0xFEED, the placeholder QMK gives new ` +
      `keyboards. VIA refuses definition files for that ID, so a normal ` +
      `definition file will not load. The keyboard's firmware needs to be rebuilt with its ` +
      `own vendor ID (the VID setting in its QMK configuration), and its ` +
      `definition file updated to match.`;
  } else if (unresolved) {
    const name = unresolved.productName || 'your keyboard';
    status =
      `VIA found ${name} (${ids(unresolved)}), but it has no layout ` +
      `definition for it, so it cannot show the keys. Load the keyboard's ` +
      `VIA definition file to fix this. VIA remembers the file, so you only ` +
      `do this once.`;
  } else if (invalid) {
    const name = invalid.productName || 'The device';
    status =
      `VIA can see ${name} (${ids(invalid)}), but it does not answer like a ` +
      `VIA keyboard. If it is a wireless receiver, press Authorize device ` +
      `again and choose the keyboard itself, connected by its USB cable. ` +
      `Otherwise make sure it is running firmware with VIA enabled, then ` +
      `unplug it, plug it back in and press Authorize device again.`;
  } else {
    status =
      `No keyboard is connected. Press Authorize device and choose your ` +
      `keyboard in the browser's list. ${RECEIVER_HINT} If your keyboard is ` +
      `not in the list, its firmware probably does not have VIA enabled. If ` +
      `VIA does not recognise your keyboard, load its definition file below.`;
  }

  return (
    <Panel aria-labelledby="via-connect-heading">
      <h2 id="via-connect-heading">Connecting a keyboard</h2>
      <p role="status" aria-live="polite">
        {status}
      </p>
      {!selectedDefinition && (
        <>
          <p id="via-definition-hint">
            A definition file is a .json file describing the keyboard's
            layout. Keyboard makers usually offer it on their website as the
            VIA file or VIA JSON.
          </p>
          <LoadButton
            type="button"
            disabled={busy}
            aria-describedby="via-definition-hint"
            onClick={() => fileInput.current?.click()}
          >
            {busy ? 'Loading definition…' : 'Load definition file…'}
          </LoadButton>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            tabIndex={-1}
            aria-hidden="true"
            style={{display: 'none'}}
            onChange={(evt) => {
              onFile(evt.target.files?.[0]);
              evt.target.value = '';
            }}
          />
          {outcome && (
            <Outcome $error={outcome.kind === 'error'}>
              <p>{outcome.text}</p>
              {outcome.details && outcome.details.length > 0 && (
                <ul aria-label="Problems found in the file">
                  {outcome.details.slice(0, 8).map((detail, i) => (
                    <li key={i}>{detail}</li>
                  ))}
                </ul>
              )}
            </Outcome>
          )}
        </>
      )}
    </Panel>
  );
};
