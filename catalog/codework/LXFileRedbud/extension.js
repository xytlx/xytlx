'use strict';
const vscode = require('vscode');
const { start } = require('./host');
let session;
exports.activate = async context => { session=await start(vscode,context); };
exports.deactivate = () => session?.dispose();
