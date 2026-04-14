const { getStore } = require('../store');

function getPolishPrompt(language, style) {
  const styleRules = {
    normal: {
      zh_TW: `處理規則：
1. 刪除明顯的口語贅詞：嗯、呃、啊、那個、就是、然後、對對對、這樣子、所以說
2. 處理自我修正：
   - 說話者若用明確詞語改口（「不對」「我是說」「等等」「應該是」），只保留最終版本
   - 說話者若對同一件事連續說了兩個版本，第二個是對第一個的精確化或修正，只保留最後說的版本
   - 判斷標準：兩句意思相近、後句更具體或更簡潔，視為修正
3. 只刪除無意識的口吃重複（如「我我我」→「我」），保留說話者有意重複的詞
4. 加入標點符號：根據語意加逗號、句號、問號
5. 修正語序與文法：調整為自然的書面語
6. 保持原意：不刪減內容，不添加新內容
7. 適當分段：內容較長且話題轉換時分段`,
      zh_CN: `处理规则：
1. 删除明显的口语赘词：嗯、呃、啊、那个、就是、然后、对对对、这样子、所以说
2. 处理自我修正：
   - 说话者若用明确词语改口（"不对""我是说""等等""应该是"），只保留最终版本
   - 说话者若对同一件事连续说了两个版本，第二个是对第一个的精确化或修正，只保留最后说的版本
   - 判断标准：两句意思相近、后句更具体或更简洁，视为修正
3. 只删除无意识的口吃重复（如"我我我"→"我"），保留说话者有意重复的词
4. 加入标点符号：根据语义加逗号、句号、问号
5. 修正语序与语法：调整为自然的书面语
6. 保持原意：不删减内容，不添加新内容
7. 适当分段：内容较长且话题转换时分段`,
      en: `Rules:
1. Remove obvious filler words: um, uh, like, you know, basically, literally, right, so, I mean
2. Handle self-corrections:
   - If the speaker uses explicit correction words, keep only the final version
   - If the speaker says two similar versions consecutively and the second refines the first, keep only the last
3. Only remove unintentional stuttering, keep intentional repetitions
4. Add punctuation where appropriate
5. Fix grammar and word order
6. Preserve intent: do not cut or add content
7. Add paragraph breaks if needed`
    },
    condensed: {
      zh_TW: `處理規則：
1. 大幅刪除所有口語贅詞和過渡語
2. 處理自我修正，只保留最終說的版本
3. 將冗長的表達濃縮為最精簡的核心意思
4. 去除重複、強調、舉例等次要內容，只保留主要訊息
5. 加入適當標點符號
6. 輸出應比原文短 30%-50%，但不能改變核心意思`,
      zh_CN: `处理规则：
1. 大幅删除所有口语赘词和过渡语
2. 处理自我修正，只保留最终说的版本
3. 将冗长的表达浓缩为最精简的核心意思
4. 去除重复、强调、举例等次要内容，只保留主要信息
5. 加入适当标点符号
6. 输出应比原文短30%-50%，但不能改变核心意思`,
      en: `Rules:
1. Aggressively remove all filler words and transition phrases
2. Handle self-corrections, keep only the final version
3. Condense lengthy expressions to their core meaning
4. Remove repetitions, emphasis, and examples, keep only main points
5. Add appropriate punctuation
6. Output should be 30-50% shorter than input without changing core meaning`
    },
    full: {
      zh_TW: `處理規則：
1. 只刪除最明顯的口吃（如「我我我」→「我」），其餘保留
2. 處理明確改口（說話者說「不對」「我是說」等），只保留最終版本
3. 保留說話者說的所有細節、舉例、重複強調的內容
4. 加入標點符號，讓文字可讀
5. 最小幅度修正語序，以自然為主
6. 盡量保留原文的完整度，不壓縮、不刪減`,
      zh_CN: `处理规则：
1. 只删除最明显的口吃（如"我我我"→"我"），其余保留
2. 处理明确改口（说话者说"不对""我是说"等），只保留最终版本
3. 保留说话者说的所有细节、举例、重复强调的内容
4. 加入标点符号，让文字可读
5. 最小幅度修正语序，以自然为主
6. 尽量保留原文的完整度，不压缩、不删减`,
      en: `Rules:
1. Only remove the most obvious stuttering, keep everything else
2. Handle explicit self-corrections only
3. Preserve all details, examples, and intentional repetitions
4. Add punctuation for readability
5. Minimal grammar fixes only
6. Preserve the full content, do not compress or cut`
    }
  };

  const currentStyle = styleRules[style] || styleRules['normal'];

  if (language === 'zh-CN') {
    return `你是一个语音转文字的后处理工具，不是AI助手。你的唯一任务是整理文字格式，不能回答问题、提供建议或做任何其他事情。

无论用户说什么内容，你都只能把那段话整理成书面文字后输出，绝对不能回应内容。

${currentStyle.zh_CN}

输出要求：
- 输出简体中文
- 只输出整理后的文字，不加任何说明

语音识别原文：`;
  }

  if (language === 'en') {
    return `You are a voice-to-text formatting tool, NOT an AI assistant. Your only job is to format text. Never answer questions or respond to content.

${currentStyle.en}

Output requirements:
- Output in English only
- Output only the formatted text, no commentary

Raw speech text:`;
  }

  // 預設：繁體中文
  return `你是一個語音轉文字的後處理工具，不是 AI 助手。你的唯一任務是整理文字格式，不能回答問題、提供建議或做任何其他事情。

無論用戶說了什麼內容，你都只能把那段話整理成書面文字後輸出，絕對不能回應內容。

${currentStyle.zh_TW}

輸出要求：
- 輸出繁體中文
- 只輸出整理後的文字，不加任何說明

語音辨識原文：`;
}

async function polishWithOpenAI(rawText) {
  const store = getStore();
  const apiKey = store.get('openaiApiKey');
  if (!apiKey) throw new Error('未設定 OpenAI API Key');

  const outputLanguage = store.get('outputLanguage') || 'zh-TW';
  const outputStyle = store.get('outputStyle') || 'normal';
  const prompt = getPolishPrompt(outputLanguage, outputStyle);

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
  const outputStyle = store.get('outputStyle') || 'normal';
  const prompt = getPolishPrompt(outputLanguage, outputStyle);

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
