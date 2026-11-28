import React from 'react';
import {getBasicKeyToByte} from 'src/store/definitionsSlice';
import {useAppSelector} from 'src/store/hooks';
import {anyKeycodeToString} from '../../../utils/advanced-keys';
import {AccentButton} from '../accent-button';
import {KeycodeModal} from '../custom-keycode-modal';
import type {PelpiInput} from './input';

export const PelpiKeycodeInput: React.FC<
  PelpiInput<{}> & {
    // What the keycode is for ("Rotate Clockwise"), so the button is not
    // announced as a bare keycode.
    label?: string;
    id?: string;
  }
> = (props) => {
  const [showModal, setShowModal] = React.useState(false);
  const {basicKeyToByte, byteToKey} = useAppSelector(getBasicKeyToByte);
  const current = anyKeycodeToString(props.value, basicKeyToByte, byteToKey);

  return (
    <>
      <AccentButton
        id={props.id}
        onClick={() => setShowModal(true)}
        aria-label={props.label ? `${props.label}: ${current}` : undefined}
        aria-haspopup="dialog"
      >
        {current}
      </AccentButton>
      {showModal && (
        <KeycodeModal
          defaultValue={props.value}
          onChange={props.setValue}
          onConfirm={(keycode) => {
            props.setValue(keycode);
            setShowModal(false);
          }}
          onExit={() => setShowModal(false)}
        />
      )}
    </>
  );
};
