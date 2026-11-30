'use strict';

const { execFileSync } = require('node:child_process');
const path = require('node:path');

for (const filename of ['app.js', 'api-client.js']) {
  execFileSync(process.execPath, ['--check', path.resolve(__dirname, '..', filename)], { stdio: 'inherit' });
}
console.log('Syntax checked app.js and api-client.js.');
