const Store = require('electron-store');

let store = null;

const defaults = {
  // API 設定
  sttProvider: 'openai', // 'openai' | 'groq'
  openaiApiKey: '',
  groqApiKey: '',

  // 語言設定
  language: 'zh-TW',

  // 快捷鍵
  shortcut: 'Alt+Space',

  // LLM 潤飾
  enablePolish: true,
  polishProvider: 'openai', // 'openai' | 'groq'

  // 其他
  copyToClipboard: false,
  launchAtStartup: false,

  // 字典庫
  dictionary: [],

  // 語音後製編輯
  enablePostEdit: false,

  // 智慧彙整
  enableSmartFormat: false,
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
