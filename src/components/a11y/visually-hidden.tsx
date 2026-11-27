import styled from 'styled-components';

// Present to screen readers, invisible on screen. The standard "sr-only"
// recipe: display:none or visibility:hidden would hide it from assistive
// technology as well.
export const VisuallyHidden = styled.div`
  position: absolute !important;
  width: 1px !important;
  height: 1px !important;
  padding: 0 !important;
  margin: -1px !important;
  overflow: hidden !important;
  clip: rect(0, 0, 0, 0) !important;
  white-space: nowrap !important;
  border: 0 !important;
`;
