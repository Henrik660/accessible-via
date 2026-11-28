// Spoken names for keyboard lighting colours. QMK and VIA keep colour as hue
// and saturation, each 0-255. Brightness is a separate setting.

// QMK's named colours (quantum/color.h) that differ in hue or saturation,
// at full brightness. These are the presets in the colour picker.
export const COLOR_PRESETS: {name: string; hue: number; sat: number}[] = [
  {name: 'Red', hue: 0, sat: 255},
  {name: 'Coral', hue: 11, sat: 176},
  {name: 'Orange', hue: 28, sat: 255},
  {name: 'Gold', hue: 36, sat: 255},
  {name: 'Yellow', hue: 43, sat: 255},
  {name: 'Chartreuse', hue: 64, sat: 255},
  {name: 'Green', hue: 85, sat: 255},
  {name: 'Spring green', hue: 106, sat: 255},
  {name: 'Turquoise', hue: 123, sat: 90},
  {name: 'Cyan', hue: 128, sat: 255},
  {name: 'Azure', hue: 132, sat: 102},
  {name: 'Blue', hue: 170, sat: 255},
  {name: 'Purple', hue: 191, sat: 255},
  {name: 'Magenta', hue: 213, sat: 255},
  {name: 'Pink', hue: 234, sat: 128},
  {name: 'White', hue: 0, sat: 0},
];

// Twelve names round the colour wheel, 30 degrees apart.
const HUE_NAMES = [
  'Red',
  'Orange',
  'Yellow',
  'Yellow-green',
  'Green',
  'Spring green',
  'Cyan',
  'Azure',
  'Blue',
  'Violet',
  'Magenta',
  'Rose',
];

export const hueDegrees = (hue: number) => Math.round((hue * 360) / 255) % 360;
export const satPercent = (sat: number) => Math.round((sat * 100) / 255);

export const hueName = (hue: number) =>
  HUE_NAMES[Math.round(hueDegrees(hue) / 30) % 12];

export const findPreset = (hue: number, sat: number) =>
  COLOR_PRESETS.find(
    (preset) =>
      preset.sat === sat && (preset.sat === 0 || preset.hue === hue),
  );

// "Green", "Pale blue", "White"; a preset's own name when it is one.
export const colorName = (hue: number, sat: number) => {
  const preset = findPreset(hue, sat);
  if (preset) {
    return preset.name;
  }
  if (sat <= 12) {
    return 'White';
  }
  const name = hueName(hue);
  return sat < 128 ? `Pale ${name.toLowerCase()}` : name;
};

// "Green, hue 120 degrees, saturation 100 percent"
export const describeColor = (hue: number, sat: number) =>
  `${colorName(hue, sat)}, hue ${hueDegrees(hue)} degrees, saturation ${satPercent(
    sat,
  )} percent`;
