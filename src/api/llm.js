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
