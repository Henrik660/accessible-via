import {useEffect, useState} from 'react';
import {VisuallyHidden} from './visually-hidden';

// A single polite live region for the whole app. Anything that changes the
// keyboard without moving focus (assigning a keycode, fast-remap moving on to
// the next key) calls announce() so a screen reader user hears the result.

let deliver: ((message: string) => void) | null = null;

export const announce = (message: string) => {
  if (deliver) {
    deliver(message);
  }
};

export const Announcer = () => {
  const [message, setMessage] = useState('');
  useEffect(() => {
    let timer: number | undefined;
    let pending = '';
    deliver = (next: string) => {
      // A message not yet shown is kept, not replaced: two announcements in
      // the same moment ("connected and ready", "showing the Windows
      // layout") are read as one instead of the second erasing the first.
      pending = pending ? `${pending} ${next}` : next;
      // Clear first so that the same text twice in a row is still announced.
      setMessage('');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setMessage(pending);
        pending = '';
      }, 60);
    };
    return () => {
      deliver = null;
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <VisuallyHidden role="status" aria-live="polite" aria-atomic="true">
      {message}
    </VisuallyHidden>
  );
};
