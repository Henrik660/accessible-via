import {PropsWithChildren, useCallback, useEffect, useId, useRef} from 'react';
import styled from 'styled-components';
import {AccentButton} from './accent-button';
import {ModalContainer, PromptText} from './dialog-base';
import {useTranslation} from 'react-i18next';

const MessageDialogContainer = styled.dialog`
  padding: 0;
  border-width: 0;

  background: transparent;
  &::backdrop {
    background: rgba(0, 0, 0, 0.75);
  }

  & > div {
    transition: transform 0.2s ease-out;
    transform: translateY(-20px);
  }

  &[open] > div {
    transform: translateY(0px);
  }
`;
const Controls = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
`;
export const MessageDialog: React.FC<
  PropsWithChildren<{
    isOpen: boolean;
    onConfirm?(): void;
    onCancel?(): void;
    confirmLabel?: string;
    // Spoken as the dialog's name when it opens.
    title?: string;
  }>
> = (props) => {
  const {t} = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  // The message is the dialog's description, so a screen reader reads it when
  // focus lands on the button; without this only "OK, button" was announced.
  const messageId = useId();
  const closeModal = useCallback(() => {
    if (ref.current) {
      ref.current.close();
    }
  }, [ref.current]);
  useEffect(() => {
    if (ref.current) {
      if (props.isOpen) {
        ref.current.showModal();
      } else {
        ref.current.close();
      }
    }
    return () => {
      closeModal();
    };
  }, [props.isOpen]);
  return (
    <MessageDialogContainer
      ref={ref}
      aria-label={props.title ? t(props.title) : undefined}
      aria-describedby={messageId}
      onCancel={(evt) => {
        evt.preventDefault();
        props.onCancel?.();
      }}
    >
      <ModalContainer>
        <PromptText id={messageId}>{props.children}</PromptText>
        <Controls>
          <AccentButton
            onClick={() => {
              props.onConfirm?.();
              closeModal();
            }}
          >
            {t(props.confirmLabel || 'Confirm')}
          </AccentButton>
        </Controls>
      </ModalContainer>
    </MessageDialogContainer>
  );
};
