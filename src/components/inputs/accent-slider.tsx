import React, {useRef} from 'react';
import styled from 'styled-components';

export const HiddenInput = styled.input`
  opacity: 0;
  width: 0;
  height: 0;
`;

const Switch = styled.label`
  position: relative;
  display: inline-block;
  width: 60px;
  height: 34px;
`;
const Slider = styled.span<{$ischecked?: boolean}>`
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: ${(props) =>
    props.$ischecked ? 'var(--color_accent)' : 'var(--bg_control)'};
  -webkit-transition: 0.4s;
  transition: 0.4s;
  border-radius: 4px;
  &:before {
    position: absolute;
    content: '';
    height: 26px;
    width: 26px;
    left: 4px;
    bottom: 4px;
    border-radius: 4px;
    background-color: ${(props) =>
      !props.$ischecked ? 'var(--bg_icon)' : 'var(--color_inside-accent)'};
    -webkit-transition: 0.4s;
    transition: 0.4s;
    ${(props) => (props.$ischecked ? 'transform: translateX(26px)' : '')};
  }
`;

type Props = {
  isChecked: boolean;
  onChange: (val: boolean) => void;
  // What the switch turns on, for screen readers: the visible text next to it
  // is a separate element and is not tied to the checkbox.
  label?: string;
  id?: string;
};

export function AccentSlider(props: Props) {
  const {isChecked, onChange, label} = props;

  const [isHiddenChecked, setIsHiddenChecked] = React.useState(isChecked);
  const ref = useRef<HTMLInputElement>(null);

  // If the parent isChecked changes, update our local checked state
  React.useEffect(() => {
    setIsHiddenChecked(isChecked);
  }, [isChecked]);

  // This used to blur() the checkbox after each change, which threw keyboard
  // focus back to the top of the page every time Space was pressed on it.
  // The new state comes from the checkbox, not from inverting the isChecked
  // prop: if the keyboard's stored value doesn't match the "on" option, the
  // prop stays false, and inverting it sent "on" every time, so the switch
  // could never be turned off.
  const hiddenOnChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    const newIsChecked = evt.target.checked;
    setIsHiddenChecked(newIsChecked);
    onChange(newIsChecked);
  };

  return (
    <Switch>
      <HiddenInput
        ref={ref}
        type="checkbox"
        id={props.id}
        aria-label={label}
        checked={isHiddenChecked}
        onChange={hiddenOnChange}
      />
      <Slider $ischecked={isHiddenChecked} />
    </Switch>
  );
}
