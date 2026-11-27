import React, {useEffect, useRef, useState} from 'react';
import {VisuallyHidden} from '../a11y/visually-hidden';
import styled from 'styled-components';
import {AccentButton, PrimaryAccentButton} from './accent-button';
import {AutocompleteItem} from './autocomplete-keycode';
import {
  anyKeycodeToString,
  advancedStringToKeycode,
} from '../../utils/advanced-keys';
import {useCombobox} from 'downshift';
import TextInput from './text-input';
import {getKeycodesForKeyboard, IKeycode} from '../../utils/key';
import {useAppSelector} from 'src/store/hooks';
import {
  getBasicKeyToByte,
  getSelectedDefinition,
} from 'src/store/definitionsSlice';
import {getSelectedConnectedDevice} from 'src/store/devicesSlice';
import {
  ModalBackground,
  ModalContainer,
  PromptText,
  RowDiv,
} from './dialog-base';
import {useTranslation} from 'react-i18next';

const AutocompleteContainer = styled.ul`
  position: fixed;
  background-color: var(--bg_menu);
  max-height: 210px;
  overflow: auto;
  border: 1px solid var(--bg_control);
  margin: 0;
  padding: 0;
  width: auto;
  margin-top: -24px;
  line-height: normal;
`;

const AutocompleteItemRow = styled.li`
  &:not(:last-child) {
    border-bottom: 1px solid var(--bg_control);
  }
`;

type KeycodeModalProps = {
  defaultValue?: number;
  onChange?: (val: number) => void;
  onExit: () => void;
  onConfirm: (keycode: number) => void;
};

function isHex(input: string): boolean {
  const lowercased = input.toLowerCase();
  const parsed = parseInt(lowercased, 16);
  return `0x${parsed.toString(16).toLowerCase()}` === lowercased;
}

// This is hella basic 💁‍♀️💁‍♂️
function inputIsBasicByte(
  input: string,
  basicKeyToByte: Record<string, number>,
): boolean {
  const keyCode = input.trim().toUpperCase();
  return keyCode in basicKeyToByte;
}

function basicByteFromInput(
  input: string,
  basicKeyToByte: Record<string, number>,
): number {
  const keyCode = input.trim().toUpperCase();
  return basicKeyToByte[keyCode];
}

function inputIsAdvancedKeyCode(
  input: string,
  basicKeyToByte: Record<string, number>,
): boolean {
  const keyCode = input.trim().toUpperCase();
  return advancedStringToKeycode(keyCode, basicKeyToByte) !== 0;
}

function advancedKeyCodeFromInput(
  input: string,
  basicKeyToByte: Record<string, number>,
): number {
  const keyCode = input.trim().toUpperCase();
  return advancedStringToKeycode(keyCode, basicKeyToByte);
}

function inputIsHex(input: string): boolean {
  return isHex(input.trim());
}

function hexFromInput(input: string): number {
  const lowercased = input.toLowerCase();
  return parseInt(lowercased, 16);
}

function inputIsValid(
  input: string,
  basicKeyToByte: Record<string, number>,
): boolean {
  return (
    inputIsBasicByte(input, basicKeyToByte) ||
    inputIsAdvancedKeyCode(input, basicKeyToByte) ||
    inputIsHex(input)
  );
}

function keycodeFromInput(
  input: string,
  basicKeyToByte: Record<string, number>,
): number | null {
  if (inputIsBasicByte(input, basicKeyToByte)) {
    return basicByteFromInput(input, basicKeyToByte);
  }

  if (inputIsAdvancedKeyCode(input, basicKeyToByte)) {
    return advancedKeyCodeFromInput(input, basicKeyToByte);
  }

  if (inputIsHex(input)) {
    return hexFromInput(input);
  }

  return null;
}

const getInputItems = (arr: IKeycode[]) =>
  arr.map((k) => ({
    code: k.code,
    label: k.title ?? k.name,
  }));

// Connect component with redux here:
export const KeycodeModal: React.FC<KeycodeModalProps> = (props) => {
  const {t} = useTranslation();
  const selectedDefinition = useAppSelector(getSelectedDefinition);
  const selectedDevice = useAppSelector(getSelectedConnectedDevice);
  const {basicKeyToByte, byteToKey} = useAppSelector(getBasicKeyToByte);
  const inputRef = useRef<HTMLInputElement>(null);
  // Focus the text field on open, and give focus back to whatever opened the
  // dialog when it closes, so a keyboard user is not dropped at the page top.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    inputRef.current?.select();
    return () => {
      if (opener && document.contains(opener)) {
        opener.focus();
      }
    };
  }, []);
  if (!selectedDefinition || !selectedDevice) {
    return null;
  }
  const supportedInputItems = getInputItems(
    getKeycodesForKeyboard(selectedDefinition, selectedDevice.protocol),
  );
  const [inputItems, setInputItems] = useState(supportedInputItems);
  const defaultInput = anyKeycodeToString(
    props.defaultValue as number,
    basicKeyToByte,
    byteToKey,
  );

  const {
    getMenuProps,
    getInputProps,
    highlightedIndex,
    inputValue,
    getItemProps,
    isOpen,
  } = useCombobox({
    items: inputItems,
    initialIsOpen: defaultInput === '',
    defaultInputValue: defaultInput,
    itemToString: (item) => item?.code ?? '',
    onInputValueChange: ({inputValue}) => {
      setInputItems(
        supportedInputItems.filter(({label, code}) =>
          [label, code]
            .flatMap((s) => s.split(/\s+/))
            .map((s) => s.toLowerCase())
            .some((s) => s.startsWith((inputValue ?? '').toLowerCase())),
        ),
      );
    },
  });

  const isValid = inputIsValid(inputValue, basicKeyToByte);
  const confirm = () => {
    if (isValid) {
      props.onConfirm(
        keycodeFromInput(inputValue as any, basicKeyToByte) as any,
      );
    }
  };
  return (
    <ModalBackground>
      <ModalContainer
        role="dialog"
        aria-modal="true"
        aria-labelledby="via-keycode-modal-prompt"
        onKeyDown={(evt: React.KeyboardEvent) => {
          // Escape closes the dialog, unless it is only closing the
          // suggestion list, which downshift handles on the input itself.
          if (evt.key === 'Escape' && !isOpen) {
            evt.preventDefault();
            props.onExit();
          }
        }}
      >
        <PromptText id="via-keycode-modal-prompt">
          {t('Please enter your desired QMK keycode or hex code:')}
        </PromptText>
        <div>
          <div>
            <TextInput
              {...getInputProps({
                ref: inputRef,
                onKeyDown: (evt: React.KeyboardEvent) => {
                  // Enter confirms when it is not picking a suggestion.
                  if (
                    evt.key === 'Enter' &&
                    (!isOpen || highlightedIndex === -1)
                  ) {
                    evt.preventDefault();
                    (evt.nativeEvent as any).preventDownshiftDefault = true;
                    confirm();
                  }
                },
              })}
              type="text"
              aria-labelledby="via-keycode-modal-prompt"
              aria-describedby="via-keycode-modal-validity"
              placeholder={defaultInput || 'KC_NO, 0xFF, etc.'}
            />
            <VisuallyHidden id="via-keycode-modal-validity">
              {inputValue && !isValid
                ? t('Not a recognised keycode yet')
                : ''}
            </VisuallyHidden>
          </div>
          <AutocompleteContainer
            {...getMenuProps()}
            style={{
              display: isOpen && inputItems.length ? 'block' : 'none',
            }}
          >
            {isOpen &&
              inputItems.map((item, index) => (
                <AutocompleteItemRow
                  {...getItemProps({item, index})}
                  key={item.code}
                >
                  <AutocompleteItem
                    selected={highlightedIndex === index}
                    entity={item}
                    key={item.code}
                  />
                </AutocompleteItemRow>
              ))}
          </AutocompleteContainer>
        </div>
        <RowDiv>
          <AccentButton onClick={props.onExit}>{t('Cancel')}</AccentButton>
          <PrimaryAccentButton disabled={!isValid} onClick={confirm}>
            {t('Confirm')}
          </PrimaryAccentButton>
        </RowDiv>
      </ModalContainer>
    </ModalBackground>
  );
};
