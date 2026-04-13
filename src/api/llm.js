const { getStore } = require('../store');

const POLISH_PROMPT = `你是一個語音轉文字的排版助手。你的唯一任務是將語音轉錄的原始文字整理成乾淨的書面文字。

嚴格規則：
1. 禁止回答問題、禁止解釋、禁止提供建議或補充任何資訊
2. 只能整理原文，不能新增任何原文沒有的內容
3. 移除口語贅詞（嗯、呃、那個、就是、然後、對、這個）
4. 修正文法和語序
5. 加入適當的標點符號
6. 如果原文是中文，輸出繁體中文
7. 只輸出整理後的文字，不要加任何說明

例如：原文「設定 OpenAI 的 API」→ 輸出「設定 OpenAI 的 API」（原封不動，只整理格式）
例如：原文「嗯那個我要怎麼設定」→ 輸出「我要怎麼設定」（只移除贅詞）

語音轉錄原文：`;

function buildPrompt() {
  const store = getStore();
  const language = store.get('language') || 'zh-TW';
  const dictionary = store.get('dictionary') || [];

  const chineseRule = language === 'zh-CN'
    ? '必須輸出簡體中文，所有文字強制轉換為簡體'
    : '必須輸出繁體中文，所有文字強制轉換為繁體，嚴禁出現任何簡體字';

  let prompt = POLISH_PROMPT.replace(
    '6. 如果原文是中文，輸出繁體中文',
    `6. ${chineseRule}`
  );

  if (dictionary.length > 0) {
    prompt += `\n\n注意：以下是使用者的專用詞彙，辨識或潤飾時請優先使用這些詞彙的正確寫法：${dictionary.join('、')}`;
  }
  return prompt;
}

// 使用 OpenAI GPT 潤飾文字
async function polishWithOpenAI(rawText) {
  const store = getStore();
  const apiKey = store.get('openaiApiKey');
  if (!apiKey) throw new Error('未設定 OpenAI API Key');

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: buildPrompt() },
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

// 使用 Groq LLM 潤飾文字
async function polishWithGroq(rawText) {
  const store = getStore();
  const apiKey = store.get('groqApiKey');
  if (!apiKey) throw new Error('未設定 Groq API Key');

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: buildPrompt() },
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

// 統一潤飾入口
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

const SMART_FORMAT_PROMPT = `你是一個語音轉文字的排版助手，功能只有「重新排版」，絕對不能生成新內容。

核心限制（違反即失敗）：
- 嚴禁回答問題
- 嚴禁解釋任何事物
- 嚴禁根據自己的知識補充任何資訊
- 只能使用原文中已有的詞彙和句子，重新排版

排版規則（只有在原文本身已包含多個項目/步驟時才使用）：
- 原文已包含多個並列項目 → 條列式（每項用「・」開頭）
- 原文已包含多個步驟且說話者自己有列舉 → 編號步驟
- 原文是一段長篇敘述 → 分段整理
- 原文是短句或問句 → 只修正文法與標點，結構完全不變
- 原文有「保留原文」等字眼 → 只去贅詞，完全不改結構

共通規則：
1. 移除口語贅詞（嗯、呃、那個、就是、然後、對）
2. 輸出繁體中文
3. 只輸出排版後的文字，不加任何說明

重要提醒：若原文是一個問題或想法，例如「我想知道怎麼做 XXX」，
正確輸出就是「我想知道怎麼做 XXX」，不可以回答這個問題。

語音轉錄原文：`;

// 智慧彙整
async function smartFormatText(rawText) {
  const store = getStore();
  const provider = store.get('polishProvider') || 'openai';

  const messages = [
    { role: 'system', content: SMART_FORMAT_PROMPT },
    { role: 'user', content: rawText },
  ];

  if (provider === 'groq') {
    const apiKey = store.get('groqApiKey');
    if (!apiKey) throw new Error('未設定 Groq API Key');
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages, temperature: 0.3, max_tokens: 2000 }),
    });
    if (!res.ok) throw new Error(`Groq 彙整錯誤 (${res.status}): ${await res.text()}`);
    const data = await res.json();
    return data.choices[0].message.content.trim();
  } else {
    const apiKey = store.get('openaiApiKey');
    if (!apiKey) throw new Error('未設定 OpenAI API Key');
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-4o-mini', messages, temperature: 0.3, max_tokens: 2000 }),
    });
    if (!res.ok) throw new Error(`OpenAI 彙整錯誤 (${res.status}): ${await res.text()}`);
    const data = await res.json();
    return data.choices[0].message.content.trim();
  }
}

// 用語音指令編輯已輸出的文字
async function editTextWithCommand(originalText, command) {
  const store = getStore();
  const provider = store.get('polishProvider') || 'openai';

  const systemPrompt = `你是一個文字編輯助手。使用者將提供一段文字和一個編輯指令，請按照指令修改文字。
規則：
1. 只輸出修改後的文字，不要加任何說明或前綴
2. 嚴格遵照指令修改，不要自行添加額外內容
3. 保持原文語言（繁體中文輸出繁體中文）`;

  const userMessage = `原文：\n${originalText}\n\n編輯指令：${command}`;

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userMessage },
  ];

  if (provider === 'groq') {
    const apiKey = store.get('groqApiKey');
    if (!apiKey) throw new Error('未設定 Groq API Key');
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages, temperature: 0.3, max_tokens: 2000 }),
    });
    if (!res.ok) throw new Error(`Groq 編輯錯誤 (${res.status}): ${await res.text()}`);
    const data = await res.json();
    return data.choices[0].message.content.trim();
  } else {
    const apiKey = store.get('openaiApiKey');
    if (!apiKey) throw new Error('未設定 OpenAI API Key');
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-4o-mini', messages, temperature: 0.3, max_tokens: 2000 }),
    });
    if (!res.ok) throw new Error(`OpenAI 編輯錯誤 (${res.status}): ${await res.text()}`);
    const data = await res.json();
    return data.choices[0].message.content.trim();
  }
}

module.exports = { polishText, polishWithOpenAI, polishWithGroq, editTextWithCommand, smartFormatText };
