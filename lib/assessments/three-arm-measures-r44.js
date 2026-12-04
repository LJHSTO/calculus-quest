'use strict';

const instrument = structuredClone(require('./three-arm-measures-r43'));
instrument.version = 'three-arm-measures-functions-r44';

for (const item of instrument.surveys) {
  if (!['B10', 'B11', 'B12'].includes(item.code)) continue;
  delete item.allowNotApplicable;
  delete item.notApplicableLabel;
  delete item.notApplicableValue;
  item.instructions = '请选择认同程度。';
}

module.exports = instrument;
