//#region Imports

import { PRESETS, PRESET_NAMES, gradient } from 'grfti';


//#region Gradients Command

const SWATCH = '█'.repeat(24);

export const gradientsCommand = (): void => {
  console.log('Available gradient presets:\n');

  PRESET_NAMES.forEach((name) => {
    console.log(`  ${name.padEnd(11)} ${gradient(name)(SWATCH)}  ${PRESETS[name].colors.join(' ')}`);
  });

  console.log(`\nTotal: ${PRESET_NAMES.length} presets`);
  console.log('\nUsage: --background "gradient(<preset>)"');
  console.log('Example: dvd render demo.cd --background "gradient(sunset:diagonal)"');
};
