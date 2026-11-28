import React from 'react';
import {AccentSlider} from '../../../../inputs/accent-slider';
import {AccentSelect} from '../../../../inputs/accent-select';
import {AccentRange} from '../../../../inputs/accent-range';
import {ControlRow, Label, Detail} from '../../../grid';
import type {
  VIADefinitionV2,
  VIADefinitionV3,
  LightingValue,
} from '@the-via/reader';
import {ArrayColorPicker} from '../../../../inputs/color-picker';
import {
  getSelectedLightingData,
  updateBacklightValue,
} from 'src/store/lightingSlice';
import {useAppSelector} from 'src/store/hooks';
import {getSelectedDefinition} from 'src/store/definitionsSlice';
import {useAppDispatch} from 'src/store/hooks';
import {useTranslation} from 'react-i18next';
import type {TFunction} from 'i18next';

export type ControlMeta = [
  LightingValue,
  string | ((props: AdvancedControlProps & {t: TFunction}) => React.ReactNode),
  {type: string} & Partial<{
    min: number;
    max: number;
    getOptions: (d: VIADefinitionV2 | VIADefinitionV3) => string[];
  }>,
];
type AdvancedControlProps = {meta: ControlMeta};
export const LightingControl = (props: AdvancedControlProps) => {
  const {t} = useTranslation();
  const dispatch = useAppDispatch();
  const lightingData = useAppSelector(getSelectedLightingData);
  const definition = useAppSelector(getSelectedDefinition);
  const [command, label, meta] = props.meta;
  const valArr = lightingData && lightingData[command];
  if (!valArr || !definition) {
    return null;
  }

  const labelContent =
    typeof label === 'string' ? t(label) : label({...props, t});
  const ariaLabel = typeof labelContent === 'string' ? labelContent : undefined;
  // Ties the visible label to the control, which also names the controls
  // whose label is built from a component ("LED Sleep Timeout: Never").
  const controlId = `via-lighting-${command}`;
  switch (meta.type) {
    case 'slider':
      return (
        <ControlRow>
          <Label htmlFor={controlId}>{labelContent}</Label>
          <Detail>
            <AccentSlider
              id={controlId}
              label={ariaLabel}
              isChecked={!!valArr[0]}
              onChange={(val: boolean) =>
                dispatch(updateBacklightValue(command, +val))
              }
            />
          </Detail>
        </ControlRow>
      );

    case 'range':
      return (
        <ControlRow>
          <Label htmlFor={controlId}>{labelContent}</Label>
          <Detail>
            <AccentRange
              id={controlId}
              aria-label={ariaLabel}
              max={meta.max}
              min={meta.min}
              defaultValue={valArr[0]}
              onChange={(val) => dispatch(updateBacklightValue(command, val))}
            />
          </Detail>
        </ControlRow>
      );
    case 'color':
      return (
        <ControlRow>
          <Label htmlFor={controlId}>{labelContent}</Label>
          <Detail>
            <ArrayColorPicker
              id={controlId}
              label={ariaLabel}
              color={valArr as [number, number]}
              setColor={(hue, sat) =>
                dispatch(updateBacklightValue(command, hue, sat))
              }
            />
          </Detail>
        </ControlRow>
      );
    case 'select': {
      const options = ((meta as any).getOptions(definition) as string[]).map(
        (label, value) => ({
          value,
          label: t(label),
        }),
      );
      return (
        <ControlRow>
          <Label htmlFor={controlId}>{labelContent}</Label>
          <Detail>
            <AccentSelect
              id={controlId}
              aria-label={ariaLabel}
              /*width={250}*/
              onChange={(option: any) => {
                if (option) {
                  dispatch(updateBacklightValue(command, +option.value));
                }
              }}
              options={options as any}
              value={(options as any).find(
                (p: any) => valArr[0] === p.value,
              )}
            />
          </Detail>
        </ControlRow>
      );
    }
    case 'row_col':
      return (
        <ControlRow>
          <Label htmlFor={controlId}>{labelContent}</Label>
          <Detail>
            <AccentSlider
              id={controlId}
              label={ariaLabel}
              isChecked={valArr[0] !== 255}
              onChange={(val) => {
                const args = val ? [254, 254] : [255, 255];
                dispatch(updateBacklightValue(command, ...args));
              }}
            />
          </Detail>
        </ControlRow>
      );
  }
  return null;
};
