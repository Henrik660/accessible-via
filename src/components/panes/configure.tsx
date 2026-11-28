import React, {useState, useEffect, useRef} from 'react';
import {ConnectionHelp} from '../a11y/connection-help';
import {announce} from '../a11y/announcer';
import {focusKeyboardGrid} from 'src/utils/a11y-keyboard';
import {faPlus} from '@fortawesome/free-solid-svg-icons';
import styled from 'styled-components';
import ChippyLoader from '../chippy-loader';
import LoadingText from '../loading-text';
import {CenterPane, ConfigureBasePane} from './pane';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import {
  CustomFeaturesV2,
  getLightingDefinition,
  isVIADefinitionV2,
  isVIADefinitionV3,
  VIADefinitionV2,
  VIADefinitionV3,
} from '@the-via/reader';
import {Grid, Row, IconContainer, MenuCell, ConfigureFlexCell} from './grid';
import * as Keycode from './configure-panes/keycode';
import * as Lighting from './configure-panes/lighting';
import * as Macros from './configure-panes/macros';
import * as SaveLoad from './configure-panes/save-load';
import * as Layouts from './configure-panes/layouts';
import * as RotaryEncoder from './configure-panes/custom/satisfaction75';
import {makeCustomMenus} from './configure-panes/custom/menu-generator';
import {LayerControl} from './configure-panes/layer-control';
import {Badge} from './configure-panes/badge';
import {HostKeyboardLayoutBadge} from './configure-panes/host-keyboard-layout-badge';
import {AccentButtonLarge} from '../inputs/accent-button';
import {useAppSelector} from 'src/store/hooks';
import {getSelectedDefinition} from 'src/store/definitionsSlice';
import {
  clearSelectedKey,
  getLoadProgress,
  getNumberOfLayers,
  setConfigureKeyboardIsSelectable,
} from 'src/store/keymapSlice';
import {useDispatch} from 'react-redux';
import {reloadConnectedDevices} from 'src/store/devicesThunks';
import {getV3MenuComponents} from 'src/store/menusSlice';
import {getIsMacroFeatureSupported} from 'src/store/macrosSlice';
import {getConnectedDevices, getSupportedIds} from 'src/store/devicesSlice';
import {isElectron} from 'src/utils/running-context';
import {useAppDispatch} from 'src/store/hooks';
import {MenuTooltip} from '../inputs/tooltip';
import {getRenderMode, getSelectedTheme} from 'src/store/settingsSlice';
import {useTranslation} from 'react-i18next';

const MenuContainer = styled.div`
  padding: 15px 10px 20px 10px;
`;

const BadgeRow = styled.div`
  position: absolute;
  top: 0;
  right: 15px;

  display: flex;
  flex-direction: row;
  align-items: flex-start;

  /*
   * Constant distance between the host-layout selector
   * and the connected keyboard name.
   */
  gap: 10px;

  pointer-events: none;
  white-space: nowrap;
`;

const Rows = [
  Keycode,
  Macros,
  Layouts,
  Lighting,
  SaveLoad,
  RotaryEncoder,
  ...makeCustomMenus([]),
];

function getCustomPanes(customFeatures: CustomFeaturesV2[]) {
  if (
    customFeatures.find((feature) => feature === CustomFeaturesV2.RotaryEncoder)
  ) {
    return [RotaryEncoder];
  }

  return [];
}

const getRowsForKeyboard = (): typeof Rows => {
  const showMacros = useAppSelector(getIsMacroFeatureSupported);
  const v3Menus = useAppSelector(getV3MenuComponents);
  const selectedDefinition = useAppSelector(getSelectedDefinition);
  const numberOfLayers = useAppSelector(getNumberOfLayers);

  if (!selectedDefinition) {
    return [];
  } else if (isVIADefinitionV2(selectedDefinition)) {
    return getRowsForKeyboardV2(selectedDefinition, showMacros, numberOfLayers);
  } else if (isVIADefinitionV3(selectedDefinition)) {
    return [
      ...filterInferredRows(selectedDefinition, showMacros, numberOfLayers, [
        Keycode,
        Layouts,
        Macros,
        SaveLoad,
      ]),
      ...v3Menus,
    ];
  } else {
    return [];
  }
};

const filterInferredRows = (
  selectedDefinition: VIADefinitionV3 | VIADefinitionV2,
  showMacros: boolean,
  numberOfLayers: number,
  rows: typeof Rows,
): typeof Rows => {
  const {layouts} = selectedDefinition;
  let removeList: typeof Rows = [];

  // LAYOUTS IS INFERRED, filter out if doesn't exist
  if (
    !(layouts.optionKeys && Object.entries(layouts.optionKeys).length !== 0)
  ) {
    removeList = [...removeList, Layouts];
  }

  if (numberOfLayers === 0) {
    removeList = [...removeList, Keycode, SaveLoad];
  }

  if (!showMacros) {
    removeList = [...removeList, Macros];
  }

  let filteredRows = rows.filter(
    (row) => !removeList.includes(row),
  ) as typeof Rows;

  return filteredRows;
};

const getRowsForKeyboardV2 = (
  selectedDefinition: VIADefinitionV2,
  showMacros: boolean,
  numberOfLayers: number,
): typeof Rows => {
  let rows: typeof Rows = [Keycode, Layouts, Macros, SaveLoad];

  if (isVIADefinitionV2(selectedDefinition)) {
    const {lighting, customFeatures} = selectedDefinition;
    const {supportedLightingValues} = getLightingDefinition(lighting);

    if (supportedLightingValues.length !== 0) {
      rows = [...rows, Lighting];
    }

    if (customFeatures) {
      rows = [...rows, ...getCustomPanes(customFeatures)];
    }
  }

  return filterInferredRows(
    selectedDefinition,
    showMacros,
    numberOfLayers,
    rows,
  );
};

const Loader: React.FC<{
  loadProgress: number;
  selectedDefinition: VIADefinitionV2 | VIADefinitionV3 | null;
}> = (props) => {
  const {t} = useTranslation();
  const {loadProgress, selectedDefinition} = props;
  const dispatch = useAppDispatch();
  const theme = useAppSelector(getSelectedTheme);

  const connectedDevices = useAppSelector(getConnectedDevices);
  const supportedIds = useAppSelector(getSupportedIds);
  const noSupportedIds = !Object.values(supportedIds).length;
  const noConnectedDevices = !Object.values(connectedDevices).length;
  const [showButton, setShowButton] = useState<boolean>(false);

  useEffect(() => {
    // TODO: Remove the timeout because it is funky
    const timeout = setTimeout(() => {
      if (!selectedDefinition) {
        setShowButton(true);
      }
    }, 3000);

    return () => clearTimeout(timeout);
  }, [selectedDefinition]);

  return (
    <LoaderPane>
      {<ChippyLoader theme={theme} progress={loadProgress || null} />}

      {(showButton || noConnectedDevices) && !noSupportedIds && !isElectron ? (
        <AccentButtonLarge onClick={() => dispatch(reloadConnectedDevices())}>
          {t('Authorize device')}
          <FontAwesomeIcon style={{marginLeft: '10px'}} icon={faPlus} />
        </AccentButtonLarge>
      ) : (
        <LoadingText isSearching={!selectedDefinition} />
      )}
      <ConnectionHelp />
    </LoaderPane>
  );
};

// In 3D mode the Authorize button lives inside the 3D scene, so the help
// panel gets a place of its own along the bottom.
const ConnectionHelpPane = styled.div`
  position: absolute;
  bottom: 40px;
  left: 20px;
  right: 20px;
  z-index: 4;
`;

const LoaderPane = styled(CenterPane)`
  display: flex;
  align-items: center;
  justify-content: center;
  row-gap: 50px;
  position: absolute;
  bottom: 50px;
  top: 50px;
  left: 0;
  right: 0;
  z-index: 4;
`;

export const ConfigurePane = () => {
  const selectedDefinition = useAppSelector(getSelectedDefinition);
  const loadProgress = useAppSelector(getLoadProgress);
  const renderMode = useAppSelector(getRenderMode);

  const showLoader = !selectedDefinition || loadProgress !== 1;

  // When the keyboard finishes loading, the loader -- and the Authorize button
  // focus was probably on -- disappears, dropping focus to the page. Say that
  // it is ready, and if focus was lost, put it on the keyboard grid.
  const wasLoading = useRef(showLoader);
  useEffect(() => {
    if (wasLoading.current && !showLoader && selectedDefinition) {
      announce(
        `${selectedDefinition.name} is connected and ready. The keymap is open.`,
      );
      window.setTimeout(() => {
        const active = document.activeElement;
        if (!active || active === document.body) {
          focusKeyboardGrid();
        }
      }, 300);
    }
    wasLoading.current = showLoader;
  }, [showLoader]);

  return showLoader ? (
    renderMode === '2D' ? (
      <Loader
        selectedDefinition={selectedDefinition || null}
        loadProgress={loadProgress}
      />
    ) : (
      <ConnectionHelpPane>
        <ConnectionHelp />
      </ConnectionHelpPane>
    )
  ) : (
    <ConfigureBasePane>
      <ConfigureGrid />
    </ConfigureBasePane>
  );
};

const ConfigureGrid = () => {
  const {t} = useTranslation();
  const dispatch = useDispatch();

  const [selectedRow, setRow] = useState(0);
  const KeyboardRows = getRowsForKeyboard();
  const SelectedPane = KeyboardRows[selectedRow]?.Pane;
  const selectedTitle = KeyboardRows[selectedRow]?.Title;

  useEffect(() => {
    if (selectedTitle !== 'Keymap') {
      dispatch(setConfigureKeyboardIsSelectable(false));
    } else {
      dispatch(setConfigureKeyboardIsSelectable(true));
    }
  }, [selectedTitle]);

  return (
    <>
      <ConfigureFlexCell
        onClick={(evt) => {
          if ((evt.target as any).nodeName !== 'CANVAS')
            dispatch(clearSelectedKey());
        }}
        style={{
          pointerEvents: 'none',
          position: 'absolute',
          top: 50,
          left: 0,
          right: 0,
        }}
      >
        <div style={{pointerEvents: 'all'}}>
          <LayerControl />

          <BadgeRow>
            <HostKeyboardLayoutBadge />
            <Badge />
          </BadgeRow>
        </div>
      </ConfigureFlexCell>

      <Grid style={{pointerEvents: 'none'}}>
        <MenuCell style={{pointerEvents: 'all'}}>
          <MenuContainer
            role="tablist"
            aria-orientation="vertical"
            aria-label={t('Configure sections')}
          >
            {(KeyboardRows || []).map(
              ({Icon, Title}: {Icon: any; Title: string}, idx: number) => (
                <Row
                  key={idx}
                  role="tab"
                  id={`via-configure-tab-${idx}`}
                  aria-selected={selectedRow === idx}
                  aria-label={t(Title)}
                  tabIndex={selectedRow === idx ? 0 : -1}
                  // A screen reader in browse mode activates a tab with a
                  // click and leaves focus where it was. If that was inside
                  // the pane being replaced, focus fell to the top of the
                  // page, so the next Tab started from the very first link.
                  onClick={(evt: React.MouseEvent<HTMLElement>) => {
                    setRow(idx);
                    evt.currentTarget.focus();
                  }}
                  onKeyDown={(evt: React.KeyboardEvent) => {
                    const count = KeyboardRows.length;
                    const next =
                      evt.key === 'ArrowDown' || evt.key === 'ArrowRight'
                        ? (idx + 1) % count
                        : evt.key === 'ArrowUp' || evt.key === 'ArrowLeft'
                        ? (idx - 1 + count) % count
                        : evt.key === 'Home'
                        ? 0
                        : evt.key === 'End'
                        ? count - 1
                        : null;
                    if (next !== null) {
                      evt.preventDefault();
                      setRow(next);
                      document
                        .getElementById(`via-configure-tab-${next}`)
                        ?.focus();
                    } else if (evt.key === 'Enter' || evt.key === ' ') {
                      evt.preventDefault();
                      setRow(idx);
                    }
                  }}
                  $selected={selectedRow === idx}
                >
                  <IconContainer aria-hidden="true">
                    <Icon />
                    <MenuTooltip>{t(Title)}</MenuTooltip>
                  </IconContainer>
                </Row>
              ),
            )}
          </MenuContainer>
        </MenuCell>

        {SelectedPane && <SelectedPane />}
      </Grid>
    </>
  );
};