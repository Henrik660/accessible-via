import {useEffect, useMemo} from 'react';
import {useDispatch} from 'react-redux';
import {useAppSelector} from 'src/store/hooks';
import {
  getNumberOfLayers,
  getSelectedLayerIndex,
  setLayer,
} from 'src/store/keymapSlice';
import {getSelectedConnectedDevice} from 'src/store/devicesSlice';
import styled from 'styled-components';
import {useTranslation} from 'react-i18next';
import {announce} from '../../a11y/announcer';
import {
  useActiveDefaultLayer,
  useActiveDefaultLayerPolling,
  useLayerRoles,
} from '../../a11y/use-layer-info';
import type {LayerRole} from 'src/utils/layer-roles';

const Container = styled.div`
  position: absolute;
  left: 15px;
  font-weight: 400;
  top: 10px;
`;
const Label = styled.label`
  font-size: 20px;
  text-transform: uppercase;
  color: var(--color_label-highlighted);
  margin-right: 6px;
`;
const LayerName = styled.span`
  margin-left: 10px;
  font-size: 16px;
  color: var(--color_label);
`;
const LayerButton = styled.button<{$selected?: boolean}>`
  outline: none;
  font-variant-numeric: tabular-nums;
  border: none;
  background: ${(props) =>
    props.$selected ? 'var(--color_accent)' : 'transparent'};
  color: ${(props) =>
    props.$selected
      ? 'var(--color_inside-accent)'
      : 'var(--color_label-highlighted)'};
  cursor: pointer;
  font-size: 20px;
  font-weight: 400;
  &:hover {
    border: none;
    background: ${(props) => (props.$selected ? 'auto' : 'var(--bg_menu)')};
    color: ${(props) =>
      props.$selected ? 'auto' : 'var(--color_label-highlighted)'};
  }
`;

const layerLabel = (roles: LayerRole[], index: number) =>
  roles[index]?.label ?? `Layer ${index}`;

// Which keyboard and default layer the view last followed. Module-level so
// coming back to Configure does not reset the layer you chose to look at.
let followed: {path: string | null; layer: number | null} = {
  path: null,
  layer: null,
};

export const LayerControl = () => {
  const {t} = useTranslation();
  const dispatch = useDispatch();
  const numberOfLayers = useAppSelector(getNumberOfLayers);
  const selectedLayerIndex = useAppSelector(getSelectedLayerIndex);
  const device = useAppSelector(getSelectedConnectedDevice);
  const roles = useLayerRoles();
  useActiveDefaultLayerPolling();
  const activeLayer = useActiveDefaultLayer();

  // Open the layer the keyboard is actually using when it connects, and
  // follow its Mac/Windows switch when it is flipped.
  useEffect(() => {
    if (activeLayer === null || !device) {
      return;
    }
    const label = layerLabel(roles, activeLayer);
    if (followed.path !== device.path) {
      followed = {path: device.path, layer: activeLayer};
      if (selectedLayerIndex !== activeLayer) {
        dispatch(setLayer(activeLayer));
      }
      announce(`Your keyboard is set to ${label}. Showing that layer.`);
    } else if (followed.layer !== activeLayer) {
      const wasShowingOld = selectedLayerIndex === followed.layer;
      followed = {path: device.path, layer: activeLayer};
      if (wasShowingOld) {
        dispatch(setLayer(activeLayer));
      }
      announce(
        `Your keyboard switched to ${label}.${
          wasShowingOld ? ' Now showing that layer.' : ''
        }`,
      );
    }
  }, [activeLayer, device?.path]);

  const Layers = useMemo(
    () =>
      new Array(numberOfLayers)
        .fill(0)
        .map((_, idx) => idx)
        .map((layerIndex) => {
          const label =
            layerLabel(roles, layerIndex) +
            (layerIndex === activeLayer ? ', keyboard is set to this' : '');
          return (
            <LayerButton
              key={layerIndex}
              type="button"
              aria-label={label}
              title={label}
              aria-pressed={layerIndex === selectedLayerIndex}
              $selected={layerIndex === selectedLayerIndex}
              onClick={() => dispatch(setLayer(layerIndex))}
            >
              {layerIndex}
            </LayerButton>
          );
        }),
    [numberOfLayers, selectedLayerIndex, roles, activeLayer],
  );

  const selectedRole = roles[selectedLayerIndex];
  return (
    <Container role="group" aria-labelledby="via-layer-label">
      <Label id="via-layer-label">{t('Layer')}</Label>
      {Layers}
      {selectedRole && (
        <LayerName aria-hidden="true">
          {selectedRole.name}
          {selectedLayerIndex === activeLayer ? ' (in use)' : ''}
        </LayerName>
      )}
    </Container>
  );
};
