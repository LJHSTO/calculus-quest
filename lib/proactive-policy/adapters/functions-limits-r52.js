'use strict';

const prior = require('./functions-limits-r50');
const bank = require('../../assessments/functions-limits-checks-r52');

module.exports = prior.withBank(bank, prior, 'r52');
