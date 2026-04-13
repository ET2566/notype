// 設定欄位 ID 對應
const FIELDS = [
  'sttProvider', 'openaiApiKey', 'groqApiKey',
  'language', 'shortcut', 'enablePolish', 'polishProvider',
  'copyToClipboard', 'launchAtStartup', 'enablePostEdit', 'enableSmartFormat',
];

// 載入設定
async function loadSettings() {
  const settings = await window.noTypeAPI.getSettings();
  for (const id of FIELDS) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.type === 'checkbox') {
      el.checked = settings[id] ?? false;
    } else {
      el.value = settings[id] ?? '';
    }
  }
  renderDictList(settings.dictionary || []);
}

// 渲染字典清單
function renderDictList(words) {
  const list = document.getElementById('dictList');
  list.innerHTML = '';
  words.forEach((word, i) => {
    const li = document.createElement('li');
    li.className = 'dict-item';
    li.innerHTML = `<span>${word}</span><button class="btn-dict-remove" data-index="${i}">刪除</button>`;
    list.appendChild(li);
  });
  list.querySelectorAll('.btn-dict-remove').forEach((btn) => {
    btn.addEventListener('click', () => removeWord(parseInt(btn.dataset.index)));
  });
}

// 取得目前字典
async function getDictionary() {
  const settings = await window.noTypeAPI.getSettings();
  return settings.dictionary || [];
}

// 新增詞彙
async function addWord() {
  const input = document.getElementById('dictInput');
  const word = input.value.trim();
  if (!word) return;
  const dict = await getDictionary();
  if (dict.includes(word)) { input.value = ''; return; }
  dict.push(word);
  await window.noTypeAPI.saveSettings({ dictionary: dict });
  input.value = '';
  renderDictList(dict);
}

// 刪除詞彙
async function removeWord(index) {
  const dict = await getDictionary();
  dict.splice(index, 1);
  await window.noTypeAPI.saveSettings({ dictionary: dict });
  renderDictList(dict);
}

// 收集設定
function collectSettings() {
  const settings = {};
  for (const id of FIELDS) {
    const el = document.getElementById(id);
    if (!el) continue;
    settings[id] = el.type === 'checkbox' ? el.checked : el.value;
  }
  return settings;
}

// 儲存設定
async function saveSettings() {
  const settings = collectSettings();
  await window.noTypeAPI.saveSettings(settings);

  const status = document.getElementById('saveStatus');
  status.textContent = '✓ 已儲存';
  status.classList.add('show');
  setTimeout(() => status.classList.remove('show'), 2000);
}

// 測試 API Key
async function testApiKey(provider) {
  const keyField = provider === 'openai' ? 'openaiApiKey' : 'groqApiKey';
  const apiKey = document.getElementById(keyField).value;
  const btn = document.querySelector(`[data-provider="${provider}"]`);

  if (!apiKey) {
    btn.textContent = '請輸入 Key';
    btn.className = 'btn-test error';
    setTimeout(() => { btn.textContent = '測試'; btn.className = 'btn-test'; }, 2000);
    return;
  }

  btn.textContent = '測試中...';
  btn.disabled = true;

  try {
    const result = await window.noTypeAPI.testApiKey(provider, apiKey);
    btn.textContent = result ? '✓ 成功' : '✗ 失敗';
    btn.className = `btn-test ${result ? 'success' : 'error'}`;
  } catch {
    btn.textContent = '✗ 錯誤';
    btn.className = 'btn-test error';
  }

  btn.disabled = false;
  setTimeout(() => { btn.textContent = '測試'; btn.className = 'btn-test'; }, 3000);
}

// 快捷鍵錄製
function setupShortcutCapture() {
  const input = document.getElementById('shortcut');
  let capturing = false;

  input.addEventListener('focus', () => {
    capturing = true;
    input.value = '請按下組合鍵...';
  });

  input.addEventListener('blur', () => {
    capturing = false;
    // 如果沒有錄到鍵，恢復原值
    if (input.value === '請按下組合鍵...') {
      loadSettings(); // 重新載入
    }
  });

  input.addEventListener('keydown', (e) => {
    if (!capturing) return;
    e.preventDefault();

    const parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    if (e.metaKey) parts.push('Super');

    // 排除單獨的修飾鍵
    const modKeys = ['Control', 'Alt', 'Shift', 'Meta'];
    if (!modKeys.includes(e.key)) {
      parts.push(e.key === ' ' ? 'Space' : e.key);
      input.value = parts.join('+');
      capturing = false;
      input.blur();
    }
  });
}

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  setupShortcutCapture();

  document.getElementById('saveBtn').addEventListener('click', saveSettings);

  // 字典庫
  document.getElementById('dictAddBtn').addEventListener('click', addWord);
  document.getElementById('dictInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addWord();
  });

  // 測試按鈕
  document.querySelectorAll('.btn-test').forEach((btn) => {
    btn.addEventListener('click', () => testApiKey(btn.dataset.provider));
  });
});
