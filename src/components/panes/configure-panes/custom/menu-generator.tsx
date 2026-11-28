import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import {
  faDisplay,
  faHeadphones,
  faLightbulb,
  faMicrochip,
} from '@fortawesome/free-solid-svg-icons';
import React, {useMemo, useState} from 'react';
import styled from 'styled-components';
import {
  OverflowCell,
  SubmenuOverflowCell,
  SubmenuCell,
  SubmenuRow,
} from '../../grid';
import {CenterPane} from '../../pane';
import {title, component} from '../../../icons/lightbulb';
import {VIACustomItem} from './custom-control';
import {evalExpr} from '@the-via/pelpi';
import type {
  VIAMenu,
  VIASubmenu,
  VIASubmenuSlice,
  VIAItem,
  VIAItemSlice,
} from '@the-via/reader';
import {useAppDispatch, useAppSelector} from 'src/store/hooks';
import {getSelectedDefinition} from 'src/store/definitionsSlice';
import {
  getSelectedCustomMenuData,
  getCustomRangeControls,
  updateCustomMenuValue,
  updateCustomMenuRangeValue,
} from 'src/store/menusSlice';
import {useTranslation} from 'react-i18next';
import {isCustomMenuCommandContent} from 'src/utils/custom-menu';
import {VisuallyHidden} from 'src/components/a11y/visually-hidden';
import {announce} from 'src/components/a11y/announcer';
import {
  describeLightingKeys,
  LightingKeys,
  LightingKeysList,
  LightingPowerToggle,
  scopeLightingKeys,
  useCustomMenuPolling,
  useLightingKeys,
} from 'src/components/a11y/lighting-keys';
import {getSelectedDevicePath} from 'src/store/devicesSlice';
import {
  isLightingCommand,
  lightingControlFor,
  lightingScopeForIds,
} from 'src/utils/lighting-keys';
import {describeColor} from 'src/utils/color-names';
import {shiftTo16Bit} from 'src/utils/keyboard-api';
import {
  submenuTabListProps,
  submenuTabPanelProps,
  submenuTabProps,
} from 'src/components/a11y/submenu-tabs';

type Category = {
  label: string;
  Menu: React.FC<any>;
  isHidden?: boolean;
};

const CustomPane = styled(CenterPane)`
  height: 100%;
  background: var(--color_dark_grey);
`;

const Container = styled.div`
  display: flex;
  align-items: center;
  flex-direction: column;
  padding: 0 12px;
`;

type Props = {
  viaMenu: VIAMenu;
};

function isItem(
  elem: VIAMenu | VIAItem | VIAItemSlice | VIASubmenu | VIASubmenuSlice,
): boolean {
  return 'type' in elem;
}

function isSlice(
  elem: VIAMenu | VIAItem | VIAItemSlice | VIASubmenu | VIASubmenuSlice,
): boolean {
  return !('label' in elem);
}

function categoryGenerator(props: any, t: (key: string) => string): Category[] {
  // Safety check:  return empty if data not loaded yet
  if (!props.selectedCustomMenuData) {
    return [];
  }

  // Check if the entire menu has a showIf condition
  if (
    'showIf' in props.viaMenu &&
    !evalExpr(props.viaMenu.showIf as string, props.selectedCustomMenuData)
  ) {
    return [];
  }

  return props.viaMenu.content.flatMap((menu: any) =>
    submenuGenerator(menu, props, t),
  );
}

function itemGenerator(
  elem: TagWithId<VIAItem, VIAItemSlice>,
  props: any,
): any {
  // Safety check:  return empty if data not loaded yet
  if (!props.selectedCustomMenuData) {
    return [];
  }

  if (
    'showIf' in elem &&
    !evalExpr(elem.showIf as string, props.selectedCustomMenuData)
  ) {
    return [];
  }
  if ('label' in elem) {
    return {...elem, key: elem._id};
  } else {
    return elem.content.flatMap((e) =>
      itemGenerator(e as TagWithId<VIAItem, VIAItemSlice>, props),
    );
  }
}

// Dropdown options as [label, value], the way custom-control reads them.
const optionPairs = (options: any[] = []): [string, number][] =>
  options.map((option: [string, number] | string, idx: number) =>
    typeof option === 'string' ? [option, idx] : [option[0], option[1] || idx],
  );

// A lighting effect dropdown whose value 0 turns the lights off ("None",
// "All Off"): QMK's standard RGB matrix, RGB light and LED matrix menus.
// Not the backlight's: its "Backlight Effect" list is Off/Breathing, and 0
// only stops the breathing.
const isPowerEffect = (item: any) =>
  item.type === 'dropdown' &&
  isCustomMenuCommandContent(item.content) &&
  lightingControlFor(item.content[0])?.group === 'effect' &&
  lightingControlFor(item.content[0])?.system === 'rgb' &&
  optionPairs(item.options).some(
    ([label, value]) =>
      value === 0 && /^(none|off|all off|disabled?)$/i.test(label.trim()),
  );

const powerLabel = (item: any) =>
  /rgblight/.test(item.content[0]) ? 'Underglow' : 'Lighting';

// Every control in a menu, whatever its submenu or showIf.
const flattenItems = (elem: any): any[] =>
  'type' in elem
    ? [elem]
    : Array.isArray(elem.content)
    ? elem.content.flatMap(flattenItems)
    : [];

const lightingDescription = (item: any, lighting?: LightingKeys) => {
  const control = isCustomMenuCommandContent(item.content)
    ? lightingControlFor(item.content[0])
    : null;
  return control
    ? describeLightingKeys(lighting, control.system, [control.group])
    : undefined;
};

const MenuComponent = React.memo((props: any) => {
  const {t} = useTranslation();
  const items = props.elem.content.flatMap((elem: any) =>
    itemGenerator(elem, props),
  );
  const power = items.find(isPowerEffect);
  return (
    <>
      {power && (
        <LightingPowerToggle
          id={`${power._id}-power`}
          label={t(powerLabel(power))}
          effect={props.selectedCustomMenuData[power.content[0]]?.[0]}
          devicePath={props.devicePath}
          commandId={power.content[0]}
          setEffect={(value) =>
            props.updateCustomMenuValue(
              power.content[0],
              ...power.content.slice(1),
              value,
            )
          }
          description={describeLightingKeys(
            props.lighting,
            lightingControlFor(power.content[0])!.system,
            ['power'],
          )}
        />
      )}
      {items.map((itemProps: any) => (
        <VIACustomItem
          {...itemProps}
          description={lightingDescription(itemProps, props.lighting)}
          updateValue={props.updateCustomMenuValue}
          updateRangeValue={props.updateCustomMenuRangeValue}
          rangeControls={props.rangeControls}
          menuData={props.selectedCustomMenuData}
          value={
            isCustomMenuCommandContent(itemProps.content)
              ? props.selectedCustomMenuData[itemProps.content[0]]
              : undefined
          }
        />
      ))}
    </>
  );
});

const MenuBuilder = (elem: any) => (props: any) => (
  <MenuComponent {...props} key={elem._id} elem={elem} />
);

function submenuGenerator(
  elem: TagWithId<VIASubmenu, VIASubmenuSlice>,
  props: any,
  t: (key: string) => string,
): any {
  // Safety check: return empty if data not loaded yet
  if (!props.selectedCustomMenuData) {
    return [];
  }

  const isHidden =
    'showIf' in elem &&
    !evalExpr(elem.showIf as string, props.selectedCustomMenuData);

  if ('label' in elem) {
    return {
      label: elem.label,
      Menu: isHidden
        ? () => (
            <div
              style={{
                padding: '20px',
                textAlign: 'center',
                color: 'var(--color_label)',
              }}
            >
              {t('This feature is not available for this firmware version.')}
            </div>
          )
        : MenuBuilder(elem),
      isHidden,
    };
  } else {
    // For slices, filter out if hidden
    if (isHidden) {
      return [];
    }
    return elem.content.flatMap((e) =>
      submenuGenerator(e as TagWithId<VIASubmenu, VIASubmenuSlice>, props, t),
    );
  }
}

export const Pane: React.FC<Props> = (props: any) => {
  const {t} = useTranslation();
  const dispatch = useAppDispatch();
  const selectedDefinition = useAppSelector(getSelectedDefinition);
  const selectedCustomMenuData = useAppSelector(getSelectedCustomMenuData);
  const rangeControls = useAppSelector(getCustomRangeControls);
  const devicePath = useAppSelector(getSelectedDevicePath);

  // A lighting menu also lists the keyboard's lighting keys, and follows
  // what they do: the keyboard is asked for these values every second.
  const allItems = useMemo(
    () => props.viaMenu.content.flatMap(flattenItems),
    [props.viaMenu],
  );
  // It is a lighting menu if its controls use QMK's lighting ids, or, for a
  // keyboard's own lighting menu (Wilba's, RAMA's), if it is called that.
  // Buttons are not read back: they have no value to ask for.
  const {pollIds, isLighting, scope} = useMemo(() => {
    const valueIds = allItems
      .filter(
        (item: any) =>
          isCustomMenuCommandContent(item.content) &&
          ['range', 'dropdown', 'toggle', 'color'].includes(item.type),
      )
      .map((item: any) => item.content[0] as string);
    const standard = valueIds.filter(isLightingCommand);
    const isLighting =
      standard.length > 0 ||
      /\b(light|lighting|rgb|leds?|underglow|backlight)\b/i.test(
        props.viaMenu.label,
      );
    return {
      isLighting,
      pollIds: !isLighting ? [] : standard.length ? standard : valueIds,
      scope: lightingScopeForIds(standard),
    };
  }, [allItems, props.viaMenu.label]);
  const allLighting = useLightingKeys(isLighting);
  const lighting = useMemo(
    () => scopeLightingKeys(allLighting, scope),
    [allLighting, scope],
  );

  const describeChange = (id: string, from: number[] | undefined, to: number[]) => {
    const item = allItems.find((i: any) => i.content?.[0] === id);
    if (!item) {
      return null;
    }
    const label = t(item.label);
    switch (item.type) {
      case 'dropdown': {
        const pairs = optionPairs(item.options);
        const name = (value: number) =>
          t(pairs.find(([, v]) => v === value)?.[0] ?? String(value));
        if (isPowerEffect(item)) {
          const power = t(powerLabel(item));
          if (to[0] === 0) {
            return `${power} ${t('off')}`;
          }
          if (from && from[0] === 0) {
            return `${power} ${t('on')}, ${name(to[0])}`;
          }
        }
        return `${label}: ${name(to[0])}`;
      }
      case 'range': {
        const max = item.options?.[1] ?? 255;
        return `${label} ${max > 255 ? shiftTo16Bit([to[0], to[1]]) : to[0]}`;
      }
      case 'color':
        return `${label}: ${describeColor(to[0], to[1])}`;
      case 'toggle': {
        const on = (item.options || [0, 1])[1];
        const isOn = (Array.isArray(on) ? on : [on]).every(
          (v: number, i: number) => v == to[i],
        );
        return `${label} ${isOn ? t('on') : t('off')}`;
      }
    }
    return null;
  };

  // The control that has focus is left out: the screen reader already reads
  // its new value or state.
  const isFocused = (id: string) => {
    const item = allItems.find((i: any) => i.content?.[0] === id);
    const focused = document.activeElement?.id;
    return (
      !!item &&
      !!focused &&
      (focused === `${item._id}-control` || focused === `${item._id}-power`) &&
      item.type !== 'color'
    );
  };

  useCustomMenuPolling(pollIds, (changes) => {
    const message = Object.entries(changes)
      .filter(([id]) => !isFocused(id))
      // Lights on or off first: it matters most.
      .sort(([a], [b]) => Number(/_effect$/.test(b)) - Number(/_effect$/.test(a)))
      .map(([id, {from, to}]) => describeChange(id, from, to))
      .filter(Boolean)
      .join('. ');
    if (message) {
      announce(message);
    }
  });

  const childProps = {
    ...props,
    selectedDefinition,
    selectedCustomMenuData,
    rangeControls,
    devicePath,
    lighting: isLighting ? lighting : undefined,
    updateCustomMenuValue: (command: string, ...rest: number[]) =>
      dispatch(updateCustomMenuValue(command, ...rest)),
    updateCustomMenuRangeValue: (command: string, value: number) =>
      dispatch(updateCustomMenuRangeValue(command, value)),
  };

  const menus = categoryGenerator(childProps, t);

  const [selectedCategory, setSelectedCategory] = useState(
    menus[0] || {label: '', Menu: () => <div />},
  );
  const SelectedMenu = selectedCategory.Menu;

  if (!selectedDefinition || !selectedCustomMenuData) {
    return null;
  }

  // Handle case where all menus are hidden
  if (menus.length === 0) {
    return (
      <OverflowCell>
        <CustomPane>
          <Container>
            <div
              style={{
                padding: '20px',
                textAlign: 'center',
                color: 'var(--color_label)',
              }}
            >
              {t('No features available for this firmware version.')}
            </div>
          </Container>
        </CustomPane>
      </OverflowCell>
    );
  }

  const tabPrefix = `via-custom-menu-${props.viaMenu.label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}`;
  const selectedIdx = Math.max(
    0,
    menus.findIndex((menu) => menu.label === selectedCategory.label),
  );

  return (
    <>
      <SubmenuOverflowCell>
        <MenuContainer {...submenuTabListProps(t(props.viaMenu.label))}>
          {menus.map((menu, idx) => (
            <SubmenuRow
              {...submenuTabProps(
                tabPrefix,
                idx,
                menus.length,
                selectedIdx,
                (next) => setSelectedCategory(menus[next]),
                (i) => !!menus[i].isHidden,
              )}
              $selected={selectedCategory.label === menu.label}
              key={menu.label}
              style={{
                opacity: menu.isHidden ? 0.5 : 1,
                cursor: menu.isHidden ? 'not-allowed' : 'pointer',
              }}
            >
              {t(menu.label)}
            </SubmenuRow>
          ))}
        </MenuContainer>
      </SubmenuOverflowCell>
      <OverflowCell>
        <CustomPane {...submenuTabPanelProps(tabPrefix, selectedIdx)}>
          <Container>
            {/* For browse-mode heading navigation (H), like the Keyboard
                heading in the Keymap pane. */}
            <VisuallyHidden as="h2">
              {`${t(props.viaMenu.label)}: ${t(selectedCategory.label)}`}
            </VisuallyHidden>
            {SelectedMenu(childProps)}
            {isLighting && <LightingKeysList lighting={lighting} />}
          </Container>
        </CustomPane>
      </OverflowCell>
    </>
  );
};

export const Icon = component;
export const Title = title;

export type IdTag = {_id: string};
export type MapIntoArr<A, C> = A extends (infer B)[] ? (C & B)[] : any;
export type IntersectKey<A, B extends keyof A, C> = A & {
  [K in B]: MapIntoArr<A[B], C>;
};
export type TagWithId<A, B extends {content: any}> =
  (IdTag & A) | IntersectKey<B, 'content', IdTag>;

export const MenuContainer = styled.div`
  padding: 15px 10px 20px 10px;
`;

export type LabelProps = {
  _type?: 'slice' | 'submenu' | 'menu';
  _id?: string;
  _renderIf?: (props: any) => boolean;
  content: any;
};

export function elemLabeler(elem: any, prefix: string = ''): any {
  if (isItem(elem)) {
    return {
      ...elem,
      ...(elem.showIf
        ? {_renderIf: (props: any) => evalExpr(elem.showIf, props)}
        : {}),
      _id: prefix,
      _type: 'item',
    };
  } else if (isSlice(elem)) {
    return {
      ...elem,
      ...(elem.showIf
        ? {_renderIf: (props: any) => evalExpr(elem.showIf, props)}
        : {}),
      _id: prefix,
      _type: 'slice',
      content: menuLabeler(elem.content, prefix),
    };
  } else {
    return {
      ...elem,
      ...(elem.showIf
        ? {_renderIf: (props: any) => evalExpr(elem.showIf, props)}
        : {}),
      _id: prefix,
      _type: 'menu',
      content: menuLabeler(elem.content, prefix),
    };
  }
}

export function menuLabeler(menus: any, prefix: string = ''): any {
  return menus.map((menu: any, idx: number) =>
    elemLabeler(menu, `${prefix}-${idx}`),
  );
}

const iconKeywords = [
  {
    icon: faLightbulb,
    keywords: ['light', 'rgb'],
  },
  {
    icon: faHeadphones,
    keywords: ['audio', 'sound'],
  },
  {
    icon: faDisplay,
    keywords: ['display', 'oled', 'lcd'],
  },
];

const getIconFromLabel = (menu: VIAMenu) => {
  const label = menu.label.toLowerCase();
  const defaultIcon = {icon: faMicrochip};
  return (
    iconKeywords.find((icon) =>
      icon.keywords.some((keyword) => label.includes(keyword)),
    ) || defaultIcon
  ).icon;
};

export const makeCustomMenu = (menu: VIAMenu, idx: number) => {
  return {
    Title: menu.label,
    // Allow icon to be configurable
    Icon: () => <FontAwesomeIcon icon={getIconFromLabel(menu)} />,
    Pane: (props: any) => (
      <Pane {...props} key={`${menu.label}-${idx}`} viaMenu={menu} />
    ),
  };
};
export const makeCustomMenus = (menus: VIAMenu[]) => menus.map(makeCustomMenu);
