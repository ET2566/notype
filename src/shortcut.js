const { globalShortcut, BrowserWindow } = require('electron');
const path = require('path');
const koffi = require('koffi');
const { getStore } = require('./store');
const { showOverlay, hideOverlay, saveAudioBuffer, cleanupTempAudio } = require('./recorder');
const { transcribeWithWhisper } = require('./api/whisper');
const { transcribeWithGroq } = require('./api/groq');
const { polishText, smartFormatText, editTextWithCommand } = require('./api/llm');
const { typeText, copyToClipboard, deleteChars } = require('./typer');

let recorderWindow = null;
let isRecording = false;
let keyPollTimer = null;

// 後製編輯狀態
let isEditMode = false;
let postEditState = null; // { text: string, charCount: number }
let postEditTimer = null;

// Windows API: GetAsyncKeyState
const user32 = koffi.load('user32.dll');
const GetAsyncKeyState = user32.func('short __stdcall GetAsyncKeyState(int vKey)');

// Virtual Key Codes
const VK_LMENU = 0xA4;  // Left Alt
const VK_SPACE = 0x20;  // Space

function isKeyDown(vk) {
  // 高位元組被設定 = 鍵正被按住
  return (GetAsyncKeyState(vk) & 0x8000) !== 0;
}

// 建立隱藏的錄音視窗
function createRecorderWindow() {
  if (recorderWindow) return recorderWindow;

  recorderWindow = new BrowserWindow({
    show: false,
    width: 1,
    height: 1,
    webPreferences: {
      preload: path.join(__dirname, 'recorder-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  recorderWindow.loadFile(path.join(__dirname, 'recorder-page.html'));

  recorderWindow.on('closed', () => {
    recorderWindow = null;
  });

  return recorderWindow;
}

// 註冊全域快捷鍵
function registerShortcut() {
  globalShortcut.unregisterAll();

  const success = globalShortcut.register('Alt+Space', () => {
    if (!isRecording) {
      startRecording();
    }
  });

  if (success) {
    console.log('快捷鍵已註冊：按住 Left Alt + Space 錄音，放開停止');
  } else {
    console.error('快捷鍵 Alt+Space 註冊失敗');
  }

  return success;
}

// 開始錄音
function startRecording() {
  if (isRecording) return;

  // 若在後製等待期，進入編輯錄音模式
  if (postEditState) {
    clearTimeout(postEditTimer);
    postEditTimer = null;
    isEditMode = true;
    isRecording = true;
    showOverlay('recording-edit');
    const win = createRecorderWindow();
    win.webContents.send('start-recording');
    console.log('開始錄音（後製編輯指令）');
    keyPollTimer = setInterval(() => {
      if (!isKeyDown(VK_LMENU) || !isKeyDown(VK_SPACE)) {
        stopRecordingAndProcess();
      }
    }, 80);
    return;
  }

  isEditMode = false;
  isRecording = true;
  showOverlay('recording');

  const win = createRecorderWindow();
  win.webContents.send('start-recording');
  console.log('開始錄音');

  keyPollTimer = setInterval(() => {
    const altDown = isKeyDown(VK_LMENU);
    const spaceDown = isKeyDown(VK_SPACE);
    if (!altDown || !spaceDown) {
      stopRecordingAndProcess();
    }
  }, 80);
}

// 停止錄音並處理
function stopRecordingAndProcess() {
  if (!isRecording) return;
  isRecording = false;

  // 停止輪詢
  if (keyPollTimer) {
    clearInterval(keyPollTimer);
    keyPollTimer = null;
  }

  const win = createRecorderWindow();
  win.webContents.send('stop-recording');
  console.log('停止錄音，開始處理');
}

// 處理錄音完成的音訊資料
async function handleAudioData(audioBuffer) {
  if (isEditMode) {
    await handleEditAudio(audioBuffer);
  } else {
    await handleNormalAudio(audioBuffer);
  }
}

async function handleNormalAudio(audioBuffer) {
  const store = getStore();

  try {
    const audioPath = saveAudioBuffer(audioBuffer);

    // STT 辨識
    showOverlay('processing');
    const provider = store.get('sttProvider') || 'openai';
    let rawText;

    if (provider === 'groq') {
      rawText = await transcribeWithGroq(audioPath);
    } else {
      rawText = await transcribeWithWhisper(audioPath);
    }

    console.log('STT 結果:', rawText);

    if (!rawText || rawText.trim() === '') {
      showOverlay('done');
      setTimeout(hideOverlay, 1500);
      cleanupTempAudio();
      return;
    }

    // LLM 潤飾 / 智慧彙整
    showOverlay('polishing');
    const polishedText = store.get('enableSmartFormat')
      ? await smartFormatText(rawText)
      : await polishText(rawText);
    console.log('潤飾結果:', polishedText);

    // 輸入文字
    const copyOnly = store.get('copyToClipboard');
    if (copyOnly) {
      copyToClipboard(polishedText);
    } else {
      await typeText(polishedText);
    }

    // 後製編輯：若啟用，進入等待期
    if (store.get('enablePostEdit')) {
      postEditState = { text: polishedText, charCount: Array.from(polishedText).length };
      showOverlay('post-edit');
      postEditTimer = setTimeout(() => {
        postEditState = null;
        postEditTimer = null;
        hideOverlay();
      }, 8000);
    } else {
      showOverlay('done');
      setTimeout(hideOverlay, 1500);
    }
  } catch (err) {
    console.error('處理錄音失敗:', err);
    showOverlay('error');
    setTimeout(hideOverlay, 3000);
  } finally {
    cleanupTempAudio();
  }
}

async function handleEditAudio(audioBuffer) {
  const store = getStore();
  const savedState = postEditState;
  postEditState = null;
  isEditMode = false;

  try {
    const audioPath = saveAudioBuffer(audioBuffer);

    // 辨識編輯指令
    showOverlay('processing');
    const provider = store.get('sttProvider') || 'openai';
    let command;
    if (provider === 'groq') {
      command = await transcribeWithGroq(audioPath);
    } else {
      command = await transcribeWithWhisper(audioPath);
    }

    console.log('編輯指令:', command);
    if (!command || command.trim() === '') {
      showOverlay('done');
      setTimeout(hideOverlay, 1500);
      cleanupTempAudio();
      return;
    }

    // 用 LLM 執行編輯
    showOverlay('editing');
    const editedText = await editTextWithCommand(savedState.text, command);
    console.log('編輯結果:', editedText);

    // 刪除原文並輸入新文字
    await deleteChars(savedState.charCount);
    const copyOnly = store.get('copyToClipboard');
    if (copyOnly) {
      copyToClipboard(editedText);
    } else {
      await typeText(editedText);
    }

    showOverlay('done');
    setTimeout(hideOverlay, 1500);
  } catch (err) {
    console.error('後製編輯失敗:', err);
    showOverlay('error');
    setTimeout(hideOverlay, 3000);
  } finally {
    cleanupTempAudio();
  }
}

function unregisterShortcut() {
  if (keyPollTimer) {
    clearInterval(keyPollTimer);
    keyPollTimer = null;
  }
  globalShortcut.unregisterAll();
}

module.exports = { registerShortcut, unregisterShortcut, handleAudioData, createRecorderWindow };
