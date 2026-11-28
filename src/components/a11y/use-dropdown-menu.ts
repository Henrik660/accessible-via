import type React from 'react';
import {useEffect, useRef} from 'react';

// The two pill-shaped menus at the top of the Configure page (host keyboard
// layout, connected keyboard) were a <label> that toggled a list which was
// only faded out when closed. Every item stayed in the tab order and in a
// screen reader's browse view, so 62 "English (US)", "Belgian"… buttons sat
// between the layer buttons and the Configure tabs on every pane, and Tab
// took 80 presses to reach the Lighting controls.
//
// This gives such a menu a real toggle button (expanded or collapsed), keeps
// the closed list out of the tab order and the accessibility tree, moves focus
// to the current item on opening, and supports Up/Down/Home/End and Escape.

export const dropdownListStyle = (show: boolean) => `
  visibility: ${show ? 'visible' : 'hidden'};
  transition: opacity 0.2s ease-out, transform 0.2s ease-out,
    visibility 0s linear ${show ? '0s' : '0.2s'};
`;

export const useDropdownMenu = (
  id: string,
  label: string,
  show: boolean,
  setShow: (show: boolean) => void,
) => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const wasShown = useRef(show);

  const items = () =>
    Array.from(
      listRef.current?.querySelectorAll<HTMLElement>('button') ?? [],
    );

  useEffect(() => {
    if (show && !wasShown.current) {
      const all = items();
      const current =
        all.find((item) => item.getAttribute('aria-current') === 'true') ??
        all[0];
      current?.focus();
    }
    wasShown.current = show;
  }, [show]);

  // Focus moving anywhere else, by Tab or a screen reader, closes it.
  useEffect(() => {
    if (!show) {
      return;
    }
    const onFocusIn = (evt: FocusEvent) => {
      const target = evt.target as Node;
      if (
        !listRef.current?.contains(target) &&
        !buttonRef.current?.contains(target)
      ) {
        setShow(false);
      }
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, [show]);

  const close = () => {
    setShow(false);
    buttonRef.current?.focus();
  };

  return {
    // Spread on the element that opens the menu: a <button>.
    buttonProps: {
      ref: buttonRef,
      type: 'button' as const,
      id: `${id}-button`,
      'aria-label': label,
      'aria-expanded': show,
      'aria-controls': `${id}-list`,
      onClick: () => setShow(!show),
      onKeyDown: (evt: React.KeyboardEvent) => {
        if (evt.key === 'ArrowDown' && !show) {
          evt.preventDefault();
          setShow(true);
        }
      },
    },
    // Spread on the list. Items are the <button>s inside it; mark the current
    // one with aria-current="true".
    listProps: {
      ref: listRef,
      id: `${id}-list`,
      'aria-labelledby': `${id}-button`,
      'aria-hidden': !show || undefined,
      onKeyDown: (evt: React.KeyboardEvent) => {
        const all = items();
        const idx = all.indexOf(document.activeElement as HTMLElement);
        const next =
          evt.key === 'ArrowDown'
            ? Math.min(idx + 1, all.length - 1)
            : evt.key === 'ArrowUp'
            ? Math.max(idx - 1, 0)
            : evt.key === 'Home'
            ? 0
            : evt.key === 'End'
            ? all.length - 1
            : null;
        if (next !== null) {
          evt.preventDefault();
          all[next]?.focus();
        } else if (evt.key === 'Escape') {
          evt.preventDefault();
          evt.stopPropagation();
          close();
        }
      },
    },
    // Call after an item is chosen, so focus returns to the menu button
    // instead of falling to the top of the page with the closing list.
    close,
  };
};
