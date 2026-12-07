// SPDX-License-Identifier: MIT
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const Module = require('node:module');
const path = require('node:path');

function loadLinuxWithMockElectron(t) {
  const linuxPath = path.join(__dirname, 'linux.cjs');
  const origLoad = Module._load;

  const appEmitter = new EventEmitter();
  appEmitter.setDesktopName = () => {};
  appEmitter.commandLine = {
    getSwitchValue: () => '',
    appendSwitch: () => {},
    hasSwitch: () => false,
  };
  appEmitter.setPath = () => {};
  appEmitter.getPath = () => '/tmp';

  const mockElectron = {
    app: appEmitter,
    BaseWindow: {getAllWindows: () => []},
    Menu: {buildFromTemplate: () => ({popup() {}})},
    Tray: class {},
    desktopCapturer: {getSources: async () => []},
    globalShortcut: {register: () => true, unregister() {}, unregisterAll() {}, isRegistered: () => false},
    nativeImage: {createFromPath: () => ({resize: () => ({})})},
    screen: {getAllDisplays: () => []},
    shell: {},
    dialog: {},
    webContents: {getAllWebContents: () => []},
  };

  delete require.cache[linuxPath];
  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === 'electron') return mockElectron;
    return origLoad.call(this, request, parent, isMain);
  };

  let mod;
  try {
    mod = require(linuxPath);
  } finally {
    Module._load = origLoad;
  }

  t.after(() => {
    delete require.cache[linuxPath];
  });

  return mod;
}

test('isTrustedSigninHost accepts Google country domains', t => {
  const linux = loadLinuxWithMockElectron(t);
  const trusted = [
    'accounts.google.com',
    'accounts.google.co.in',
    'accounts.google.co.uk',
    'accounts.google.com.au',
    'accounts.google.de',
    'accounts.google.ca',
    'www.google.co.in',
    'www.google.com',
    'google.com',
    'google.co.in',
  ];
  for (const host of trusted) {
    assert.equal(linux.isTrustedSigninHost(host), true, host);
  }
});

test('isTrustedSigninHost rejects lookalike hosts', t => {
  const linux = loadLinuxWithMockElectron(t);
  const untrusted = [
    '',
    'accounts.google.co.in.evil.com',
    'accounts.google.evil',
    'accounts.google.com.br.evil.net',
    'google.co.in.evil.com',
    'notgoogle.co.in',
    'evilaccounts.google.co.in',
  ];
  for (const host of untrusted) {
    assert.equal(linux.isTrustedSigninHost(host), false, host);
  }
});
