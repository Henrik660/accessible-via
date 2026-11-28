import type React from 'react';

// The submenu lists on the left of a pane ("Backlight" in a custom Lighting
// menu, General/Layout/Advanced in standard lighting, M0, M1… in Macros) were
// <div>s with a click handler, so Tab skipped them and a screen reader saw
// plain text. This makes them a tab list like the section tabs: one tab stop,
// arrows move and select, Home/End go to the ends.
//
//   <MenuContainer {...submenuTabListProps(t('Lighting'))}>
//     {items.map((item, idx) => (
//       <SubmenuRow {...submenuTabProps('via-light', idx, items.length,
//                                       selectedIdx, select)} />
//     ))}
//   </MenuContainer>
//   <Pane {...submenuTabPanelProps('via-light', selectedIdx)} />

export const submenuTabListProps = (label: string) => ({
  role: 'tablist',
  'aria-orientation': 'vertical' as const,
  'aria-label': label,
});

export const submenuTabId = (prefix: string, idx: number) =>
  `${prefix}-tab-${idx}`;

export const submenuTabProps = (
  prefix: string,
  idx: number,
  count: number,
  selectedIdx: number,
  select: (idx: number) => void,
  isDisabled?: (idx: number) => boolean,
) => ({
  role: 'tab',
  id: submenuTabId(prefix, idx),
  'aria-selected': idx === selectedIdx,
  'aria-controls': `${prefix}-panel`,
  'aria-disabled': isDisabled?.(idx) || undefined,
  tabIndex: idx === selectedIdx ? 0 : -1,
  // Focus the tab as well: a screen reader in browse mode clicks without
  // moving focus, and if focus was in the panel being replaced it fell to
  // the top of the page.
  onClick: (evt: React.MouseEvent<HTMLElement>) => {
    if (!isDisabled?.(idx)) {
      select(idx);
    }
    evt.currentTarget.focus();
  },
  onKeyDown: (evt: React.KeyboardEvent) => {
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
      if (!isDisabled?.(next)) {
        select(next);
      }
      document.getElementById(submenuTabId(prefix, next))?.focus();
    } else if (evt.key === 'Enter' || evt.key === ' ') {
      evt.preventDefault();
      if (!isDisabled?.(idx)) {
        select(idx);
      }
    }
  },
});

export const submenuTabPanelProps = (prefix: string, selectedIdx: number) => ({
  role: 'tabpanel',
  id: `${prefix}-panel`,
  'aria-labelledby': submenuTabId(prefix, selectedIdx),
});
