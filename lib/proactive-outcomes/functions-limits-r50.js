'use strict';

module.exports = require('./compact-outcome-adapter')(
  require('../assessments/functions-limits-delayed-r50'), require('./functions-limits-r34'), { allowBlank: true }
);
