import {useMemo, useState} from 'react';
import styled from 'styled-components';
import {OverflowCell, SubmenuCell, SubmenuRow} from '../grid';
import {CenterPane} from '../pane';
import {title, component} from '../../icons/lightbulb';
import {GeneralPane} from './submenus/lighting/general';
import {
  LayoutConfigValues,
  Pane as LayoutPane,
} from './submenus/lighting/layout';
import {
  AdvancedLightingValues,
  AdvancedPane,
} from './submenus/lighting/advanced';
import {getLightingDefinition, isVIADefinitionV2} from '@the-via/reader';
import {useAppSelector} from 'src/store/hooks';
import {getSelectedDefinition} from 'src/store/definitionsSlice';
import type {FC} from 'react';
import {useTranslation} from 'react-i18next';
import {VisuallyHidden} from 'src/components/a11y/visually-hidden';
import {
  LightingKeysList,
  scopeLightingKeys,
  useLightingKeys,
} from 'src/components/a11y/lighting-keys';
import {lightingScopeForV2} from 'src/utils/lighting-keys';
import {
  submenuTabListProps,
  submenuTabPanelProps,
  submenuTabProps,
} from 'src/components/a11y/submenu-tabs';

export const Category = {
  General: {label: 'General', Menu: GeneralPane},
  Layout: {label: 'Layout', Menu: LayoutPane},
  Advanced: {label: 'Advanced', Menu: AdvancedPane},
};

const LightingPane = styled(CenterPane)`
  height: 100%;
  background: var(--color_dark_grey);
`;

const Container = styled.div`
  display: flex;
  align-items: center;
  flex-direction: column;
  padding: 0 12px;
`;

const MenuContainer = styled.div`
  padding: 15px 20px 20px 10px;
`;

export const Pane: FC = () => {
  const {t} = useTranslation();
  const selectedDefinition = useAppSelector(getSelectedDefinition);

  const [selectedCategory, setSelectedCategory] = useState(Category.General);
  const allLighting = useLightingKeys();
  const lighting = useMemo(
    () =>
      scopeLightingKeys(
        allLighting,
        lightingScopeForV2((selectedDefinition as any)?.lighting),
      ),
    [allLighting, selectedDefinition],
  );

  const getMenus = () => {
    if (!isVIADefinitionV2(selectedDefinition)) {
      throw new Error(
        t('This lighting component is only compatible with v2 definitions'),
      );
    }

    const hasLayouts = LayoutConfigValues.some(
      (value) =>
        getLightingDefinition(
          selectedDefinition.lighting,
        ).supportedLightingValues.indexOf(value) !== -1,
    );
    const hasAdvanced = AdvancedLightingValues.some(
      (value) =>
        getLightingDefinition(
          selectedDefinition.lighting,
        ).supportedLightingValues.indexOf(value) !== -1,
    );

    return [
      Category.General,
      ...(hasLayouts ? [Category.Layout] : []),
      ...(hasAdvanced ? [Category.Advanced] : []),
    ].filter(({Menu}) => !!Menu);
  };

  const menus = getMenus();
  const selectedIdx = Math.max(0, menus.indexOf(selectedCategory));

  return (
    <>
      <SubmenuCell>
        <MenuContainer {...submenuTabListProps(t('Lighting'))}>
          {menus.map((menu, idx) => (
            <SubmenuRow
              {...submenuTabProps(
                'via-lighting',
                idx,
                menus.length,
                selectedIdx,
                (next) => setSelectedCategory(menus[next]),
              )}
              $selected={selectedCategory === menu}
              key={menu.label}
            >
              {t(menu.label)}
            </SubmenuRow>
          ))}
        </MenuContainer>
      </SubmenuCell>
      <OverflowCell>
        <LightingPane {...submenuTabPanelProps('via-lighting', selectedIdx)}>
          <Container>
            <VisuallyHidden as="h2">
              {`${t('Lighting')}: ${t(selectedCategory.label)}`}
            </VisuallyHidden>
            <selectedCategory.Menu />
            <LightingKeysList lighting={lighting} />
          </Container>
        </LightingPane>
      </OverflowCell>
    </>
  );
};

export const Icon = component;
export const Title = title;
