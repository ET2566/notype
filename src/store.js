const Store = require('electron-store');

let store = null;

const defaults = {
  // API 設定
  sttProvider: 'openai',
  openaiApiKey: '',
  groqApiKey: '',

  // 語音辨識語言
  language: 'zh-TW',

  // 輸出語言
  outputLanguage: 'zh-TW',

  // 輸出風格
  outputStyle: 'normal', // 'normal' | 'condensed' | 'full'

  // 快捷鍵
  shortcut: 'Alt+Space',

  // LLM 潤飾
  enablePolish: true,
  polishProvider: 'openai',

  // 其他
  copyToClipboard: false,
  launchAtStartup: false,
};

function getStore() {
  if (!store) {
    store = new Store({
      name: 'notype-settings',
      defaults,
    });
  }
  return store;
}

module.exports = { getStore, defaults };
