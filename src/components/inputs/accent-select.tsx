import React, {useState} from 'react';
import styled from 'styled-components';

// A native <select> behind react-select's props.
//
// VIA used react-select, whose list only commits a choice on Enter: arrowing
// through the Lighting "Effect" list read each name aloud while the keyboard
// stayed on the old effect. A native select behaves like Vial's Qt combo box
// instead. Up/Down on the closed control pick the next option at once, and
// each pick reaches the keyboard as it is made. Alt+Down opens the list. A
// screen reader announces it as a combo box with its value, with no extra
// work.
//
// Every caller used single-value react-select with {value, label} options, so
// that is the whole API kept: options, value or defaultValue, onChange(option),
// isDisabled, placeholder, width and aria-label. Callers get the option object
// back, as before.

export type SelectOption = {value: any; label: string};

type Props = {
  options: SelectOption[] | readonly SelectOption[];
  value?: SelectOption | null;
  defaultValue?: SelectOption | null;
  onChange: (option: SelectOption | null) => void;
  isDisabled?: boolean;
  // react-select's text search: a native select has type-to-select built in.
  isSearchable?: boolean;
  placeholder?: React.ReactNode;
  width?: number;
  id?: string;
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
};

const Wrapper = styled.span<{$width: number}>`
  position: relative;
  display: inline-flex;
  align-items: center;
  flex: 1;
  width: ${(props) => props.$width}px;
  max-width: 100%;
  line-height: initial;

  &::after {
    content: '';
    position: absolute;
    right: 12px;
    top: 50%;
    margin-top: -3px;
    border: 6px solid transparent;
    border-top-color: var(--color_accent);
    border-bottom-width: 0;
    pointer-events: none;
  }
`;

const NativeSelect = styled.select`
  appearance: none;
  -webkit-appearance: none;
  box-sizing: border-box;
  width: 100%;
  min-height: 38px;
  padding: 0 34px 0 10px;
  border: 1px solid hsl(0, 0%, 80%);
  border-radius: 4px;
  background: var(--bg_menu);
  color: var(--color_accent);
  font-family: inherit;
  font-size: 16px;
  cursor: pointer;

  &:hover {
    border-color: var(--color_accent);
  }

  &:disabled {
    cursor: default;
    opacity: 0.5;
  }

  option {
    background: var(--bg_menu);
    color: var(--color_accent);
  }
`;

const sameOption = (a: SelectOption, b: SelectOption | null | undefined) =>
  !!b && (a === b || a.value === b.value);

export const AccentSelect: React.FC<Props> = (props) => {
  const {
    options,
    value,
    defaultValue,
    onChange,
    isDisabled,
    placeholder,
    width = 250,
  } = props;
  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState(
    defaultValue ?? null,
  );
  const current = isControlled ? value : uncontrolledValue;
  const selectedIndex = options.findIndex((option) =>
    sameOption(option, current),
  );

  return (
    <Wrapper $width={width} className={props.className}>
      <NativeSelect
        id={props.id}
        aria-label={props['aria-label']}
        aria-labelledby={props['aria-labelledby']}
        aria-describedby={props['aria-describedby']}
        disabled={isDisabled}
        value={selectedIndex === -1 ? '' : String(selectedIndex)}
        onChange={(evt) => {
          const option = options[+evt.target.value] ?? null;
          if (!isControlled) {
            setUncontrolledValue(option);
          }
          onChange(option);
        }}
      >
        {selectedIndex === -1 && (
          <option value="" disabled>
            {typeof placeholder === 'string' ? placeholder : 'Select…'}
          </option>
        )}
        {options.map((option, idx) => (
          <option key={idx} value={String(idx)}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </Wrapper>
  );
};
