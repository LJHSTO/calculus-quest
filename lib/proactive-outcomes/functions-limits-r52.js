'use strict';

module.exports = require('./compact-outcome-adapter')(
  require('../assessments/functions-limits-delayed-r52'), require('./functions-limits-r50'), { allowBlank: true }
);
