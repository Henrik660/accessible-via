import React, {Component} from 'react';
import styled from 'styled-components';
import {AccentSelect} from './accent-select';
import {announce} from '../a11y/announcer';
import {
  COLOR_PRESETS,
  describeColor,
  findPreset,
  hueDegrees,
  hueName,
  satPercent,
} from '../../utils/color-names';

import {
  toDegrees,
  calcRadialHue,
  calcRadialMagnitude,
  getHSV,
  getRGB,
  getHex,
} from '../../utils/color-math';

type Color = {
  hue: number;
  sat: number;
};

type Props = {
  id?: string;
  // What the colour is for ("Color", "Underglow Color"): the visible text in
  // the row is a separate element and does not name the button.
  label?: string;
  // Id of an element with more to say, read after the button's name.
  describedBy?: string;
  isSelected?: boolean;
  color: Color;
  setColor: (hue: number, sat: number) => void;
  onOpen?: () => void;
  onMouseUp?: (hue: number, sat: number) => void;
  onClose?: (hue: number, sat: number) => void;
};

type State = {
  lensTransform: string;
  showPicker: boolean;
  offset: [number, number];
  hexColorCode: string;
};

const ColorPickerContainer = styled.div`
  display: flex;
  align-items: center;
`;

const ColorLens = styled.div`
  position: absolute;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid black;
  opacity: 0.7;
  background: rgba(255, 255, 255, 0.2);
  pointer-events: none;
  box-sizing: border-box;
  transform: translate3d(195px, 195px, 0);
`;
const ColorInner = styled.div`
  width: 100%;
  height: 100%;
  background: linear-gradient(to top, white, rgba(0, 0, 0, 0));
`;

const ColorOuter = styled.div`
  width: 100%;
  height: 100%;
  background: linear-gradient(
    to right,
    red,
    yellow,
    lime,
    aqua,
    blue,
    magenta,
    red
  );
`;

// A button, so Tab reaches it and Enter or Space opens the picker. It was a
// <div> with a click handler, which only a mouse could use.
const ColorThumbnail = styled.button`
  display: inline-block;
  box-sizing: content-box;
  height: 25px;
  width: 25px;
  padding: 0;
  border-radius: 50%;
  border: 4px solid var(--border_color_cell);
  cursor: pointer;
  &:hover {
    opacity: 0.8;
  }
`;

const Container = styled.div`
  border: 4px solid var(--border_color_cell);
  width: 180px;
  height: 180px;
  position: relative;
`;

const PickerContainer = styled.div`
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  z-index: 1;
  box-shadow: rgba(0, 0, 0, 0.11) 0 1px 1px 1px;
  position: absolute;
  transform: translate3d(-205px, 50px, 0);

  &::after {
    content: '';
    position: absolute;
    width: 0px;
    height: 0px;
    border: 11px solid var(--border_color_cell);
    border-top-color: transparent;
    border-bottom-color: transparent;
    border-right-color: transparent;
    right: -22px;
    top: 66px;
  }
`;

const ColorPreview = styled.div`
  width: 180px;
  height: 24px;
  border: 4px solid var(--border_color_cell);
  border-bottom: none;
`;

const ColorHexContainer = styled.div`
  border: 4px solid var(--border_color_cell);
  border-bottom: none;
  width: 180px;
  height: 32px;
  line-height: 32px;
  text-align: center;
  background: var(--bg_menu);
`;

// Keyboard controls under the gradient square, which only a mouse can use.
// Each one sets the colour as it changes, so the keyboard lights up with it.
const KeyboardControls = styled.div`
  box-sizing: border-box;
  width: 188px;
  padding: 8px;
  border: 4px solid var(--border_color_cell);
  border-top: none;
  background: var(--bg_menu);
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 14px;
  line-height: 1.3;
  color: var(--color_label);

  label {
    color: var(--color_label);
  }

  input[type='range'] {
    width: 100%;
    margin: 0 0 4px 0;
    accent-color: var(--color_accent);
  }
`;

const DoneButton = styled.button`
  margin-top: 4px;
  padding: 4px 8px;
  border: 1px solid var(--color_accent);
  border-radius: 4px;
  background: transparent;
  color: var(--color_accent);
  font-size: 14px;
  cursor: pointer;
  &:hover {
    background: var(--color_accent);
    color: var(--color_inside-accent);
  }
`;

let pickerCount = 0;

const ColorHexInput = styled.input`
  text-align: center;
  border: none;
  color: var(--color_accent);
  background: var(--bg_menu);
  font-size: 20px;
  font-weight: 300;
  padding: 0;
  width: 100%;
  &:focus {
    outline: none;
    color: var(--color_accent);
    border-color: var(--color_accent);
  }
`;

export class ColorPicker extends Component<Props, State> {
  ref: HTMLDivElement | null = null;
  refWidth: number = 0;
  refHeight: number = 0;
  mouseDown: boolean = false;
  idPrefix = `via-color-picker-${++pickerCount}`;
  // Set when the keyboard controls changed the colour. Callers that only
  // commit on mouse up (the per-key paint palette) are told on close.
  keyboardChanged = false;

  state = {
    lensTransform: '',
    showPicker: false,
    offset: [5, 5] as [number, number],
    hexColorCode: getHex(this.props.color),
  };

  componentWillUnmount() {
    document.removeEventListener('mousedown', this.onDocumentClick);
    document.removeEventListener('click', this.onDocumentClick);
    document.removeEventListener('focusin', this.onDocumentFocusIn);
  }

  componentDidUpdate({color}: {color: Color}, state: State) {
    if (this.state.showPicker && !state.showPicker) {
      // Opening moves focus into the picker, to the preset list.
      document.getElementById(`${this.idPrefix}-preset`)?.focus();
    }
    if (
      color !== this.props.color &&
      (color.hue !== this.props.color.hue ||
        color.sat !== this.props.color.sat) &&
      document.activeElement?.id !== `${this.idPrefix}-hex`
    ) {
      // Keep the hex field in step with the sliders, unless it is being typed in.
      const hexColorCode = getHex(this.props.color);
      if (hexColorCode !== this.state.hexColorCode) {
        this.setState({hexColorCode});
      }
    }
    if (
      this.ref &&
      this.state.showPicker &&
      (!state.showPicker || color !== this.props.color)
    ) {
      const {width, height} = this.ref.getBoundingClientRect();
      this.refWidth = width;
      this.refHeight = height;
      const {hue, sat} = this.props.color;
      const offsetX = (width * hue) / 255;
      const offsetY = height * (1 - sat / 255);
      const lensTransform = `translate3d(${offsetX - 5}px, ${
        offsetY - 5
      }px, 0)`;
      this.setState({lensTransform, offset: [offsetX, offsetY]});
    }
  }
  componentDidMount() {
    document.addEventListener('click', this.onDocumentClick);
    document.addEventListener('mousedown', this.onDocumentClick);
    document.addEventListener('focusin', this.onDocumentFocusIn);
  }

  // For the color picker uses a conical gradient
  getRadialHueSat(evt: React.MouseEvent<Element>) {
    const {offsetX, offsetY} = evt.nativeEvent;
    const hue = toDegrees(calcRadialHue(offsetX, offsetY) ?? 0);
    const sat = Math.min(1, calcRadialMagnitude(offsetX, offsetY) ?? 0);
    return {hue, sat};
  }

  // For standard color picker uses a conical gradient
  getLinearHueSat([offsetX, offsetY]: [number, number]) {
    // calculate later
    const width = this.refWidth;
    const height = this.refHeight;
    const [x, y] = [Math.max(0, offsetX), Math.max(0, offsetY)];
    const hue = 360 * Math.min(1, x / width);
    const sat = 1 - Math.min(1, y / height);
    return {hue, sat};
  }

  onMouseMove: React.MouseEventHandler = (evt) => {
    if (this.mouseDown) {
      const {offsetX, offsetY} = evt.nativeEvent;
      const lensTransform = `translate3d(${offsetX - 5}px, ${
        offsetY - 5
      }px, 0)`;

      const offset = [offsetX, offsetY] as [number, number];
      const {hue, sat} = this.getLinearHueSat(offset);
      const hexColorCode = getHex(this.props.color);
      this.props.setColor(Math.round(255 * (hue / 360)), Math.round(255 * sat));
      this.setState({
        lensTransform,
        offset,
        hexColorCode,
      });
    }
  };

  onMouseDown: React.MouseEventHandler = (evt) => {
    this.mouseDown = true;
    this.onMouseMove(evt);
    if (this.ref) {
      this.ref.style.cursor = 'pointer';
    }
  };

  onMouseUp = () => {
    this.mouseDown = false;
    if (this.ref) {
      this.ref.style.cursor = 'auto';
    }
    if (this.props.onMouseUp) {
      const {hue, sat} = this.getLinearHueSat(this.state.offset);
      this.props.onMouseUp(hue, sat);
    }
  };

  onThumbnailClick = () => {
    if (this.state.showPicker) {
      this.closePicker(false);
      return;
    }
    if (this.props.onOpen) {
      this.props.onOpen();
    }
    this.keyboardChanged = false;
    this.setState({showPicker: true});
  };

  closePicker = (returnFocus: boolean) => {
    if (this.props.onClose) {
      const {hue, sat} = this.getLinearHueSat(this.state.offset);
      this.props.onClose(hue, sat);
    }
    if (this.keyboardChanged && this.props.onMouseUp) {
      this.props.onMouseUp(this.props.color.hue, this.props.color.sat);
    }
    this.keyboardChanged = false;
    this.mouseDown = false;
    this.setState({
      showPicker: false,
      hexColorCode: getHex(this.props.color),
    });
    if (returnFocus) {
      this.colorThumbnail.current?.focus();
    }
  };

  setColorFromKeyboard = (hue: number, sat: number) => {
    this.keyboardChanged = true;
    this.props.setColor(hue, sat);
  };

  onPickerKeyDown: React.KeyboardEventHandler<HTMLDivElement> = (evt) => {
    if (evt.key === 'Escape') {
      evt.preventDefault();
      evt.stopPropagation();
      this.closePicker(true);
    }
  };

  // Moving focus out of the picker closes it, like clicking outside does.
  // This listens for focus arriving elsewhere rather than for the picker's
  // blur: tabbing past the last control on the page leaves the document
  // first, so the blur has no target, and focus then reappears at the top.
  onDocumentFocusIn = (evt: FocusEvent) => {
    const target = evt.target as Node | null;
    if (
      this.state.showPicker &&
      target &&
      !this.pickerContainer.current?.contains(target) &&
      !this.colorThumbnail.current?.contains(target)
    ) {
      this.closePicker(false);
    }
  };

  pickerContainer = React.createRef<HTMLDivElement>();
  colorThumbnail = React.createRef<HTMLButtonElement>();

  onDocumentClick = (evt: MouseEvent) => {
    if (
      this.state.showPicker &&
      this.pickerContainer.current &&
      !this.pickerContainer.current.contains(evt.target as HTMLDivElement) &&
      this.colorThumbnail.current &&
      !this.colorThumbnail.current.contains(evt.target as HTMLDivElement) &&
      !this.mouseDown
    ) {
      if (this.props.onClose) {
        const {hue, sat} = this.getLinearHueSat(this.state.offset);
        this.props.onClose(hue, sat);
      }
      this.mouseDown = false;
      this.setState({
        showPicker: false,
        hexColorCode: getHex(this.props.color),
      });
    } else if (
      this.mouseDown &&
      this.state.showPicker &&
      this.pickerContainer.current &&
      !this.pickerContainer.current.contains(evt.target as HTMLDivElement) &&
      this.colorThumbnail.current &&
      !this.colorThumbnail.current.contains(evt.target as HTMLDivElement)
    ) {
      this.onMouseUp();
    }
  };

  handleHexChange: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    let value = e.target.value;
    value = value.replace(/[^A-Fa-f0-9]/g, '');
    if (value.length > 0 && value[0] !== '#') {
      value = `#${value}`;
    }
    if (value.length > 7) {
      value = value.substring(0, 7);
    }
    this.setState({hexColorCode: value});
  };

  handleHexBlur: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    this.setState({hexColorCode: getHex(this.props.color)});
  };

  handleHexSubmit: React.KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === 'Enter') {
      const hexColorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
      if (hexColorRegex.test(this.state.hexColorCode)) {
        var hexString = this.state.hexColorCode.replace('#', '');
        if (hexString.length == 3) {
          hexString = `${hexString
            .split('')
            .map((char) => char + char)
            .join('')}`;
        }
        const [h, s] = getHSV(hexString);
        const [hue, sat] = [Math.round(255 * (h / 360)), Math.round(255 * s)];
        this.setColorFromKeyboard(hue, sat);
        announce(describeColor(hue, sat));
        // The new colour, not this.props.color: the parent has not re-rendered
        // with it yet.
        this.setState({hexColorCode: getHex({hue, sat})});
        return;
      }
      this.setState({hexColorCode: getHex(this.props.color)});
    }
  };

  render() {
    const color = getRGB(this.props.color);
    const {isSelected = false} = this.props;
    const {offset} = this.state;

    const lensTransform = `translate3d(${offset[0] - 5}px, ${
      offset[1] - 5
    }px, 0)`;
    const {hue, sat} = this.props.color;
    const {label} = this.props;
    const description = describeColor(hue, sat);
    const presetOptions = COLOR_PRESETS.map((preset, idx) => ({
      value: idx,
      label: preset.name,
    }));
    const preset = findPreset(hue, sat);
    const presetValue = preset
      ? presetOptions[COLOR_PRESETS.indexOf(preset)]
      : null;
    const id = this.idPrefix;
    return (
      <>
        <ColorPickerContainer>
          <ColorThumbnail
            type="button"
            id={this.props.id}
            ref={this.colorThumbnail}
            onClick={this.onThumbnailClick}
            aria-label={label ? `${label}: ${description}` : description}
            aria-haspopup="dialog"
            aria-describedby={this.props.describedBy}
            aria-expanded={this.state.showPicker}
            aria-controls={this.state.showPicker ? `${id}-dialog` : undefined}
            style={{
              background: color,
              borderColor: !isSelected
                ? 'var(--border_color_cell)'
                : 'var(--color_accent)',
            }}
          />
          {this.state.showPicker && (
            <PickerContainer
              ref={this.pickerContainer}
              id={`${id}-dialog`}
              role="dialog"
              aria-label={label || 'Color'}
              onMouseUp={this.onMouseUp}
              onKeyDown={this.onPickerKeyDown}
            >
              <ColorHexContainer>
                <ColorHexInput
                  type="text"
                  id={`${id}-hex`}
                  aria-label="Hex color code, Enter to apply"
                  value={this.state.hexColorCode}
                  onChange={this.handleHexChange}
                  onBlur={this.handleHexBlur}
                  onKeyDown={this.handleHexSubmit}
                />
              </ColorHexContainer>
              <ColorPreview
                aria-hidden="true"
                style={{background: getRGB(this.props.color)}}
              />
              <Container aria-hidden="true">
                <ColorOuter
                  onMouseDown={this.onMouseDown}
                  onMouseMove={this.onMouseMove}
                  ref={(ref) => (this.ref = ref)}
                >
                  <ColorInner>
                    <ColorLens style={{transform: lensTransform}} />
                  </ColorInner>
                </ColorOuter>
              </Container>
              <KeyboardControls>
                <label htmlFor={`${id}-preset`}>Preset</label>
                <AccentSelect
                  id={`${id}-preset`}
                  width={170}
                  options={presetOptions}
                  value={presetValue}
                  placeholder={`Custom: ${description.split(',')[0]}`}
                  onChange={(option) => {
                    if (option) {
                      const {hue, sat} = COLOR_PRESETS[option.value];
                      this.setColorFromKeyboard(hue, sat);
                    }
                  }}
                />
                <label htmlFor={`${id}-hue`}>Hue</label>
                <input
                  type="range"
                  id={`${id}-hue`}
                  min={0}
                  max={255}
                  value={hue}
                  aria-valuetext={`${hueName(hue)}, ${hueDegrees(hue)} degrees`}
                  onChange={(evt) =>
                    this.setColorFromKeyboard(+evt.target.value, sat)
                  }
                />
                <label htmlFor={`${id}-sat`}>Saturation</label>
                <input
                  type="range"
                  id={`${id}-sat`}
                  min={0}
                  max={255}
                  value={sat}
                  aria-valuetext={`${satPercent(sat)} percent${
                    sat === 0 ? ', white' : ''
                  }`}
                  onChange={(evt) =>
                    this.setColorFromKeyboard(hue, +evt.target.value)
                  }
                />
                <DoneButton type="button" onClick={() => this.closePicker(true)}>
                  Done
                </DoneButton>
              </KeyboardControls>
            </PickerContainer>
          )}
        </ColorPickerContainer>
      </>
    );
  }
}

export const ArrayColorPicker: React.FC<{
  color: [number, number];
  setColor: Props['setColor'];
  label?: string;
  id?: string;
  describedBy?: string;
}> = (props) => {
  const {color, setColor, label, id, describedBy} = props;
  return (
    <ColorPicker
      id={id}
      label={label}
      describedBy={describedBy}
      color={{hue: color[0], sat: color[1]}}
      setColor={setColor}
    />
  );
};
