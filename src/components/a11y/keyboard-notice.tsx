import {useState} from 'react';
import styled from 'styled-components';

// Why a second keyboard: VIA writes every change to the keyboard the moment it
// is made. Remap a key you are navigating with -- Tab, an arrow, Enter, or a
// layer key -- or assign Reset/Bootloader, and the keyboard you are using to
// drive the app stops doing what you expect halfway through. The Test tab and
// the macro recorder also capture key presses, from every keyboard.

const STORAGE_KEY = 'via-a11y-second-keyboard-notice-dismissed';

const isDismissed = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

const Notice = styled.section`
  position: fixed;
  right: 20px;
  bottom: 40px;
  z-index: 10;
  max-width: 360px;
  box-sizing: border-box;
  padding: 10px 14px;
  border: 2px solid var(--color_accent);
  border-radius: 8px;
  background: var(--bg_menu);
  color: var(--color_label-highlighted);
  font-size: 13px;
  line-height: 1.35;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);

  h2 {
    margin: 0 0 6px;
    font-size: 15px;
  }
  p {
    margin: 0 0 6px;
  }
`;

const DismissButton = styled.button`
  font: inherit;
  margin-top: 4px;
  padding: 4px 14px;
  border-radius: 5px;
  border: 1px solid var(--color_accent);
  background: var(--bg_outside-accent);
  color: var(--color_accent);
  cursor: pointer;
`;

export const SecondKeyboardNotice = () => {
  const [dismissed, setDismissed] = useState(isDismissed);
  if (dismissed) {
    return null;
  }
  const dismiss = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, 'true');
    } catch {
      // Private browsing or storage disabled: hide it for this visit only.
    }
    setDismissed(true);
  };
  return (
    <Notice aria-labelledby="via-a11y-notice-heading">
      <h2 id="via-a11y-notice-heading">Tip: navigate with a second keyboard</h2>
      <p>
        VIA writes each change to your keyboard immediately. If you navigate
        with the keyboard you are configuring, remapping a key you rely on
        (Tab, Enter, an arrow, a layer key) or assigning Reset can stop it
        navigating partway through.
      </p>
      <p>
        The Test tab and the macro recorder capture keys from every keyboard.
        In the Test tab, Tab and Enter still work on links and buttons, so you
        can leave it.
      </p>
      <DismissButton type="button" onClick={dismiss}>
        Dismiss
      </DismissButton>
    </Notice>
  );
};
