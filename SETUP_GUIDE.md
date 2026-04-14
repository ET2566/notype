# NoType 安裝與設定指南

> 建立日期：2026-04-14  
> 適用系統：Windows 11  
> 專案來源：https://github.com/mathruffian-dot/notype

---

## 這是什麼？

NoType 是一個 AI 語音輸入桌面工具，類似 Typeless。  
按下 `Alt+Space` 開始錄音，放開後自動將語音轉成整理好的文字並輸入到目前游標位置。

使用的技術：
- **語音辨識（STT）**：Groq Whisper Large V3（免費，效果好）
- **文字整理（LLM）**：Groq Llama（移除贅詞、修正文法，Typeless 風格）

---

## 一、前置需求

在黑色視窗（命令提示字元）確認以下工具已安裝：

```
node --version   # 應顯示 v20 以上
git --version    # 應顯示版本號碼
```

如果沒有安裝：
- Node.js：https://nodejs.org/（下載 LTS 版本）
- Git：https://git-scm.com/

---

## 二、安裝步驟

按 `Win + R`，輸入 `cmd`，按 Enter 開啟黑色視窗，依序執行：

```bash
# 1. 下載專案
git clone https://github.com/mathruffian-dot/notype.git

# 2. 進入資料夾
cd notype

# 3. 安裝套件（等 1-3 分鐘）
npm install

# 4. 啟動程式
npm start
```

> ⚠️ 黃色 warn 警告可以忽略，不影響程式運作。

---

## 三、需要手動修改的程式碼

這個版本做了以下功能升級，需要手動修改 4 個檔案：
1. **Typeless 風格文字整理**（依語言輸出正確格式）
2. **輸出語言選項**（繁體中文為預設，可切換簡體中文或英文）

### 修改方法

用**記事本**開啟各檔案，全選（Ctrl+A）刪除，貼上以下內容，存檔（Ctrl+S）。

---

### 檔案 1：`src\api\llm.js`

```javascript
const { getStore } = require('../store');

function getPolishPrompt(language) {
  if (language === 'zh-CN') {
    return `你是一个专业的语音转文字后处理助手。请将以下语音识别的原始文字，整理成清晰易读的书面文字，风格类似 Typeless。

处理规则：
1. 删除口语赘词：嗯、呃、啊、那个、就是、然后、对对对、这样子、所以说
2. 处理自我修正：说话者若中途改口（"不对我是说…""等等应该是…"），只保留最终版本
3. 消除重复：移除重复词语（"我我我想要"→"我想要"）
4. 加入标点符号：根据语义加逗号、句号、问号
5. 修正语序与语法：调整为自然的书面语
6. 保持原意：不添加新内容，保留说话者的语气
7. 适当分段：内容较长且话题转换时分段

输出要求：
- 输出简体中文
- 只输出处理后的文字，不加任何说明

语音识别原文：`;
  }

  if (language === 'en') {
    return `You are a professional voice-to-text post-processing assistant. Transform the raw speech recognition text below into clean, readable written text — like Typeless does.

Rules:
1. Remove filler words: um, uh, like, you know, basically, literally, right, so, I mean
2. Handle self-corrections: if the speaker corrects themselves ("no wait, I mean..."), keep only the final version
3. Remove repetitions: ("I I I want" → "I want")
4. Add punctuation: commas, periods, question marks where appropriate
5. Fix grammar: convert spoken structures to natural written English
6. Preserve intent: do not add new content, keep the speaker's voice
7. Add paragraph breaks if content is long with topic shifts

Output requirements:
- Output in English only
- Output only the processed text, no explanations

Raw speech text:`;
  }

  // 預設：繁體中文
  return `你是一個專業的語音轉文字後處理助手。請將以下語音辨識的原始文字，整理成清晰易讀的書面文字，風格類似 Typeless。

處理規則：
1. 刪除口語贅詞：嗯、呃、啊、那個、就是、然後、對對對、這樣子、所以說
2. 處理自我修正：說話者若中途改口（「不對我是說⋯」「等等應該是⋯」），只保留最終版本
3. 消除重複：移除重複詞語（「我我我想要」→「我想要」）
4. 加入標點符號：根據語意加逗號、句號、問號
5. 修正語序與文法：調整為自然的書面語
6. 保持原意：不添加新內容，保留說話者的語氣
7. 適當分段：內容較長且話題轉換時分段

輸出要求：
- 輸出繁體中文
- 只輸出處理後的文字，不加任何說明

語音辨識原文：`;
}

async function polishWithOpenAI(rawText) {
  const store = getStore();
  const apiKey = store.get('openaiApiKey');
  if (!apiKey) throw new Error('未設定 OpenAI API Key');

  const outputLanguage = store.get('outputLanguage') || 'zh-TW';
  const prompt = getPolishPrompt(outputLanguage);

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: rawText },
      ],
      temperature: 0.3,
      max_tokens: 2000,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenAI LLM 錯誤 (${res.status}): ${err}`);
  }

  const data = await res.json();
  return data.choices[0].message.content.trim();
}

async function polishWithGroq(rawText) {
  const store = getStore();
  const apiKey = store.get('groqApiKey');
  if (!apiKey) throw new Error('未設定 Groq API Key');

  const outputLanguage = store.get('outputLanguage') || 'zh-TW';
  const prompt = getPolishPrompt(outputLanguage);

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: rawText },
      ],
      temperature: 0.3,
      max_tokens: 2000,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Groq LLM 錯誤 (${res.status}): ${err}`);
  }

  const data = await res.json();
  return data.choices[0].message.content.trim();
}

async function polishText(rawText) {
  const store = getStore();
  const enabled = store.get('enablePolish');
  if (!enabled) return rawText;

  const provider = store.get('polishProvider') || 'openai';
  if (provider === 'groq') {
    return polishWithGroq(rawText);
  }
  return polishWithOpenAI(rawText);
}

module.exports = { polishText, polishWithOpenAI, polishWithGroq };
```

---

### 檔案 2：`src\store.js`

```javascript
const Store = require('electron-store');

let store = null;

const defaults = {
  // API 設定
  sttProvider: 'openai', // 'openai' | 'groq'
  openaiApiKey: '',
  groqApiKey: '',

  // 語音辨識語言
  language: 'zh-TW',

  // 輸出語言（LLM 整理後的文字語言）
  outputLanguage: 'zh-TW',

  // 快捷鍵
  shortcut: 'Alt+Space',

  // LLM 潤飾
  enablePolish: true,
  polishProvider: 'openai', // 'openai' | 'groq'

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
```

---

### 檔案 3：`src\settings\settings.js`

```javascript
const FIELDS = [
  'sttProvider', 'openaiApiKey', 'groqApiKey',
  'language', 'outputLanguage', 'shortcut', 'enablePolish', 'polishProvider',
  'copyToClipboard', 'launchAtStartup',
];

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
}

function collectSettings() {
  const settings = {};
  for (const id of FIELDS) {
    const el = document.getElementById(id);
    if (!el) continue;
    settings[id] = el.type === 'checkbox' ? el.checked : el.value;
  }
  return settings;
}

async function saveSettings() {
  const settings = collectSettings();
  await window.noTypeAPI.saveSettings(settings);

  const status = document.getElementById('saveStatus');
  status.textContent = '✓ 已儲存';
  status.classList.add('show');
  setTimeout(() => status.classList.remove('show'), 2000);
}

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

function setupShortcutCapture() {
  const input = document.getElementById('shortcut');
  let capturing = false;

  input.addEventListener('focus', () => {
    capturing = true;
    input.value = '請按下組合鍵...';
  });

  input.addEventListener('blur', () => {
    capturing = false;
    if (input.value === '請按下組合鍵...') {
      loadSettings();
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

    const modKeys = ['Control', 'Alt', 'Shift', 'Meta'];
    if (!modKeys.includes(e.key)) {
      parts.push(e.key === ' ' ? 'Space' : e.key);
      input.value = parts.join('+');
      capturing = false;
      input.blur();
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  setupShortcutCapture();

  document.getElementById('saveBtn').addEventListener('click', saveSettings);

  document.querySelectorAll('.btn-test').forEach((btn) => {
    btn.addEventListener('click', () => testApiKey(btn.dataset.provider));
  });
});
```

---

### 檔案 4：`src\settings\index.html`

```html
<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>NoType 設定</title>
  <link rel="stylesheet" href="settings.css">
</head>
<body>
  <div class="container">
    <header>
      <h1>🎙️ NoType 設定</h1>
      <p class="subtitle">AI 語音輸入工具</p>
    </header>

    <!-- STT 引擎選擇 -->
    <section class="card">
      <h2>語音辨識引擎</h2>
      <div class="form-group">
        <label for="sttProvider">STT 服務</label>
        <select id="sttProvider">
          <option value="openai">OpenAI Whisper</option>
          <option value="groq">Groq</option>
        </select>
      </div>
    </section>

    <!-- API Key -->
    <section class="card">
      <h2>API Key</h2>
      <div class="form-group">
        <label for="openaiApiKey">OpenAI API Key</label>
        <div class="input-row">
          <input type="password" id="openaiApiKey" placeholder="sk-...">
          <button class="btn-test" data-provider="openai">測試</button>
        </div>
      </div>
      <div class="form-group">
        <label for="groqApiKey">Groq API Key</label>
        <div class="input-row">
          <input type="password" id="groqApiKey" placeholder="gsk_...">
          <button class="btn-test" data-provider="groq">測試</button>
        </div>
      </div>
    </section>

    <!-- 語言設定 -->
    <section class="card">
      <h2>語言設定</h2>
      <div class="form-group">
        <label for="language">語音辨識語言（說話的語言）</label>
        <select id="language">
          <option value="zh-TW">繁體中文</option>
          <option value="zh-CN">簡體中文</option>
          <option value="en">English</option>
          <option value="ja">日本語</option>
          <option value="ko">한국어</option>
        </select>
      </div>
      <div class="form-group">
        <label for="outputLanguage">輸出語言（整理後的文字語言）</label>
        <select id="outputLanguage">
          <option value="zh-TW">繁體中文（預設）</option>
          <option value="zh-CN">簡體中文</option>
          <option value="en">English</option>
        </select>
      </div>
    </section>

    <!-- 快捷鍵 -->
    <section class="card">
      <h2>快捷鍵</h2>
      <div class="form-group">
        <label for="shortcut">錄音快捷鍵</label>
        <input type="text" id="shortcut" readonly placeholder="點擊後按下快捷鍵...">
        <span class="hint">點擊輸入框後，按下想要的組合鍵</span>
      </div>
    </section>

    <!-- LLM 潤飾 -->
    <section class="card">
      <h2>文字整理（Typeless 風格）</h2>
      <div class="form-group checkbox-group">
        <input type="checkbox" id="enablePolish">
        <label for="enablePolish">啟用 AI 文字整理（移除贅詞、修正文法、整理句子）</label>
      </div>
      <div class="form-group">
        <label for="polishProvider">整理引擎</label>
        <select id="polishProvider">
          <option value="openai">OpenAI GPT</option>
          <option value="groq">Groq</option>
        </select>
      </div>
    </section>

    <!-- 其他 -->
    <section class="card">
      <h2>其他</h2>
      <div class="form-group checkbox-group">
        <input type="checkbox" id="copyToClipboard">
        <label for="copyToClipboard">同時複製到剪貼簿</label>
      </div>
      <div class="form-group checkbox-group">
        <input type="checkbox" id="launchAtStartup">
        <label for="launchAtStartup">開機自動啟動</label>
      </div>
    </section>

    <div class="actions">
      <button id="saveBtn" class="btn-primary">儲存設定</button>
      <span id="saveStatus" class="save-status"></span>
    </div>
  </div>

  <script src="settings.js"></script>
</body>
</html>
```

---

## 四、設定 API Key

### 取得 Groq API Key（免費）

1. 前往 https://console.groq.com
2. 登入或註冊帳號
3. 點左側「**API Keys**」→「**Create API Key**」
4. 複製 `gsk_` 開頭的金鑰

### 在 NoType 設定中填入

1. 右鍵點右下角工具列的 NoType 圖示 → 設定
2. 填入 Groq API Key
3. STT 服務選「**Groq**」
4. 文字整理引擎選「**Groq**」
5. 語音辨識語言選「**繁體中文**」
6. 輸出語言選「**繁體中文（預設）**」
7. 勾選「**啟用 AI 文字整理**」
8. 按「**儲存設定**」

---

## 五、常見問題排除

### 問題 1：`file is empty` 錯誤（麥克風沒錄到聲音）

**症狀**：黑色視窗出現 `Groq API 錯誤 (400): {"message":"file is empty"}`

**解法**：
1. 完全關閉 NoType（右鍵工具列圖示 → 結束）
2. 重新執行 `npm start`
3. 確認 Windows 麥克風隱私權設定：
   - `Win + I` → 隱私權與安全性 → 麥克風
   - 確認「允許應用程式存取您的麥克風」**開啟**
   - 確認「允許傳統型應用程式存取您的麥克風」**開啟**
   - 確認 **Electron** 在清單中且為開啟狀態

### 問題 2：辨識結果亂碼或完全錯誤

**可能原因**：API Key 未設定或選錯 STT 服務

**解法**：
1. 開啟設定，確認 STT 服務選的是「Groq」
2. 點 Groq API Key 旁邊的「測試」按鈕，確認顯示「✓ 成功」
3. 確認語音辨識語言設定正確

### 問題 3：輸出簡體中文

**解法**：
1. 開啟設定
2. 將「輸出語言」改為「繁體中文（預設）」
3. 按「儲存設定」

### 問題 4：npm install 出現錯誤

**解法**：確認 Node.js 版本是 v20 以上（`node --version`）

---

## 六、使用方式

| 動作 | 說明 |
|------|------|
| `Alt + Space` | 開始/停止錄音 |
| 說話 | 錄音中，說你想輸入的內容 |
| 放開/再按 | 停止錄音，AI 自動整理並輸入文字 |

> 💡 文字會自動輸入到你目前游標所在的位置（如 Word、Email、瀏覽器等）

---

## 七、重新安裝到新電腦的完整清單

- [ ] 安裝 Node.js（LTS）
- [ ] 安裝 Git
- [ ] `git clone https://github.com/mathruffian-dot/notype.git`
- [ ] `cd notype && npm install`
- [ ] 修改 `src\api\llm.js`（Typeless 風格整理 + 語言切換）
- [ ] 修改 `src\store.js`（新增 outputLanguage 設定）
- [ ] 修改 `src\settings\settings.js`（新增 outputLanguage 欄位）
- [ ] 修改 `src\settings\index.html`（新增輸出語言下拉選單）
- [ ] `npm start` 啟動程式
- [ ] 開啟設定，填入 Groq API Key
- [ ] 設定 STT：Groq，語言：繁體中文，輸出：繁體中文，整理引擎：Groq
- [ ] 勾選「啟用 AI 文字整理」
- [ ] 儲存設定，測試 API Key

---

*本指南由 Claude 協助整理，2026-04-14*
