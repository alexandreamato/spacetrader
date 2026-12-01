const Module = require('module');
const path = require('path');
const stub = path.join(__dirname, 'stub-cjs.cjs');
const orig = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request === '@react-native-async-storage/async-storage') return stub;
  return orig.call(this, request, ...rest);
};
