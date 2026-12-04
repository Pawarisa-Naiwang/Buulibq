
// ============================================================
// BUU LIBRARY QUEST API
// Version 2.0.0
// Google Authentication Only
// Compatible with Apps Script API.gs
// ============================================================

// ============================================================
// 1. API CONFIGURATION
// ============================================================

const API_URL =
  "https://script.google.com/macros/s/AKfycbwRRZOMVou7HbyuM-RfkAD1RIlvJ-f-dXflnupKeVbBd4sh5wJQF7stZ-Fi0TV71uODnQ/exec";

const API_TIMEOUT = 30000;

const PUBLIC_API_ACTIONS = new Set([
  "health",
  "getStages",
  "getQuestions",
  "getLeaderboard"
]);

const PLAYER_API_ACTIONS = new Set([
  "playerAccount",
  "checkRoomPin",
  "joinRoom",
  "registerFreePlayer",
  "getPlayerStatus",
  "updateHeartbeat",
  "reconnectPlayer",
  "getPlayerProgress",
  "getSessionStatus",
  "getActiveSession",
  "getStageData",
  "getQuestions",
  "submitAnswer",
  "saveCheckpoint",
  "completeGame",
  "saveGameResult",
  "startFreeGame",
  "submitFreeAnswer",
  "finishFreeGame",
  "getPlayerHistory",
  "submitReview"
]);

// ============================================================
// 2. API ERROR
// ============================================================

class QuestAPIError extends Error {

  constructor(
    message,
    code = "API_ERROR",
    details = null
  ) {

    super(message);

    this.name = "QuestAPIError";
    this.code = code;
    this.details = details;
  }
}

// ============================================================
// 3. REQUEST TIMEOUT
// ============================================================

async function fetchWithTimeout(
  url,
  options = {}
) {

  const controller =
    new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    API_TIMEOUT
  );

  try {

    const response = await fetch(
      url,
      {
        ...options,
        signal: controller.signal,
        redirect: "follow",
        credentials: "omit",
        cache: "no-store"
      }
    );

    if (!response.ok) {

      throw new QuestAPIError(
        "เซิร์ฟเวอร์ตอบกลับ HTTP " +
        response.status,
        "HTTP_ERROR"
      );
    }

    return await response.text();

  } catch (error) {

    if (error.name === "AbortError") {

      throw new QuestAPIError(
        "เซิร์ฟเวอร์ใช้เวลาตอบกลับนานเกินไป " +
        "กรุณาตรวจสอบผลก่อนลองใหม่",
        "REQUEST_TIMEOUT"
      );
    }

    if (error instanceof TypeError) {

      throw new QuestAPIError(
        "ไม่สามารถเชื่อมต่อ Apps Script ได้ " +
        "กรุณาตรวจสอบอินเทอร์เน็ตและการ Deploy",
        "NETWORK_ERROR"
      );
    }

    throw error;

  } finally {

    clearTimeout(timeout);
  }
}

// ============================================================
// 4. PARSE API RESPONSE
// ============================================================

function parseAPIResponse(
  rawText,
  action
) {

  let result;

  try {

    result = JSON.parse(rawText);

  } catch (_) {

    throw new QuestAPIError(
      "Apps Script ไม่ได้ส่งข้อมูลกลับมาในรูปแบบ JSON " +
      "กรุณาตรวจสอบ URL และสิทธิ์ Web App",
      "INVALID_JSON"
    );
  }

  if (
    !result ||
    typeof result !== "object" ||
    Array.isArray(result)
  ) {

    throw new QuestAPIError(
      "ข้อมูลตอบกลับจาก API ไม่ถูกต้อง",
      "INVALID_RESPONSE"
    );
  }

  if (result.success !== true) {

    const message =
      result.message ||
      result.error?.message ||
      (
        typeof result.error === "string"
          ? result.error
          : ""
      ) ||
      "Backend ปฏิเสธคำขอ " + action;

    throw new QuestAPIError(
      message,
      result.code ||
      result.error?.code ||
      "BACKEND_ERROR"
    );
  }

  return result;
}

// ============================================================
// 5. CLEAN PLAYER PARAMETERS
// ============================================================

function sanitizePlayerParams(
  params = {}
) {

  if (
    !params ||
    typeof params !== "object" ||
    Array.isArray(params)
  ) {

    throw new QuestAPIError(
      "รูปแบบข้อมูลคำขอไม่ถูกต้อง",
      "INVALID_PARAMS"
    );
  }

  const clean = {
    ...params
  };

  // ไม่อนุญาตให้ Frontend กำหนด
  // ตัวตนของผู้เล่นเอง

  delete clean.action;
  delete clean.player_token;
  delete clean.firebase_uid;
  delete clean.account_id;

  // ยกเลิกระบบระบุตัวตนแบบเดิม

  delete clean.device_id;
  delete clean.deviceId;
  delete clean.ip_address;
  delete clean.ipAddress;
  delete clean.ip;

  // ป้องกันการส่งข้อมูลสิทธิ์ Admin
  // ผ่าน Player API

  delete clean.admin_id;
  delete clean.admin_token;
  delete clean.admin_session;
  delete clean.session_token;
  delete clean.role;
  delete clean.token;
  delete clean.payload;

  // participant_id, attempt_id,
  // room_id และ session_id
  // ต้องคงไว้สำหรับตรวจสอบเจ้าของเกม

  return clean;
}

// ============================================================
// 6. PUBLIC GET API
// ============================================================

async function callAPI(
  action,
  params = {}
) {

  if (!PUBLIC_API_ACTIONS.has(action)) {

    throw new QuestAPIError(
      "Action นี้ต้องใช้ Authenticated API: " +
      action,
      "AUTH_REQUIRED"
    );
  }

  const url = new URL(API_URL);

  url.searchParams.set(
    "action",
    action
  );

  Object.entries(params || {}).forEach(
    ([key, value]) => {

      const blockedKeys = [
        "action",
        "player_token",
        "token",
        "admin_token",
        "session_token",
        "firebase_uid",
        "account_id",
        "device_id",
        "ip_address"
      ];

      if (blockedKeys.includes(key)) {
        return;
      }

      if (
        value !== undefined &&
        value !== null
      ) {

        url.searchParams.set(
          key,
          String(value)
        );
      }
    }
  );

  const rawText =
    await fetchWithTimeout(
      url.toString(),
      {
        method: "GET"
      }
    );

  return parseAPIResponse(
    rawText,
    action
  );
}

// ============================================================
// 7. CHECK BACKEND
// ============================================================

async function checkBackend() {

  return await callAPI(
    "health"
  );
}

// ============================================================
// 8. GET ACTIVE STAGES
// ============================================================

async function fetchStages() {

  const result = await callAPI(
    "getStages"
  );

  return result.data;
}

// ============================================================
// 9. GET PUBLIC QUESTIONS
// ============================================================

async function fetchQuestions(
  stageId = ""
) {

  const result = await callAPI(
    "getQuestions",
    {
      stage_id: stageId
    }
  );

  // Backend จะไม่ส่งเฉลยคำตอบ
  // สำหรับ Public API

  return result.data;
}

// ============================================================
// 10. GET FIREBASE TOKEN
// ============================================================

async function requirePlayerToken(
  forceRefresh = false
) {

  if (
    typeof window.getPlayerToken !==
    "function"
  ) {

    throw new QuestAPIError(
      "Firebase Authentication ยังไม่พร้อม",
      "AUTH_NOT_READY"
    );
  }

  const token =
    await window.getPlayerToken(
      forceRefresh
    );

  if (
    !token ||
    typeof token !== "string"
  ) {

    throw new QuestAPIError(
      "ไม่พบ Firebase ID Token " +
      "กรุณาเข้าสู่ระบบด้วย Google",
      "LOGIN_REQUIRED"
    );
  }

  return token;
}

// ============================================================
// 11. AUTHENTICATED POST API
// ============================================================

async function postGameAPI(
  action,
  params = {}
) {

  if (!PLAYER_API_ACTIONS.has(action)) {

    throw new QuestAPIError(
      "ไม่รองรับ Player Action: " +
      action,
      "INVALID_ACTION"
    );
  }

  const cleanParams =
    sanitizePlayerParams(params);

  const token =
    await requirePlayerToken();

  // ใช้ text/plain เพื่อให้เข้ากันได้
  // กับ Google Apps Script Web App

  const rawText =
    await fetchWithTimeout(
      API_URL,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "text/plain;charset=UTF-8"
        },

        body: JSON.stringify({
          ...cleanParams,
          action,
          player_token: token
        })
      }
    );

  const result =
    parseAPIResponse(
      rawText,
      action
    );

  // ตรวจสอบข้อมูลบัญชีที่ Backend ส่งกลับ

  if (action === "playerAccount") {

    if (
      !result.data ||
      typeof result.data.account_id !== "string" ||
      !result.data.account_id ||
      typeof result.data.player_name !== "string"
    ) {

      throw new QuestAPIError(
        "API playerAccount ส่งข้อมูลบัญชีไม่ครบถ้วน",
        "INVALID_ACCOUNT_RESPONSE"
      );
    }
  }

  return result.data;
}

// ============================================================
// 12. PLAYER ACCOUNT API
// ============================================================

async function savePlayerAccount(
  nickname
) {

  return await postGameAPI(
    "playerAccount",
    {
      player_name: nickname
    }
  );
}

// ============================================================
// 13. FREE PLAY API
// ============================================================

async function startFreePlay(
  stageId
) {

  if (!stageId) {

    throw new QuestAPIError(
      "กรุณาเลือกด่าน",
      "STAGE_REQUIRED"
    );
  }

  return await postGameAPI(
    "startFreeGame",
    {
      stage_id: stageId
    }
  );
}

async function submitFreePlayAnswer(
  params = {}
) {

  return await postGameAPI(
    "submitFreeAnswer",
    params
  );
}

async function finishFreePlay(
  params = {}
) {

  return await postGameAPI(
    "finishFreeGame",
    params
  );
}

// ============================================================
// 14. ROOM CODE API
// ============================================================

function normalizeRoomPin(
  roomPin
) {

  const pin = String(
    roomPin || ""
  )
    .normalize("NFKC")
    .trim();

  if (!pin) {

    throw new QuestAPIError(
      "กรุณากรอกรหัสห้อง",
      "ROOM_PIN_REQUIRED"
    );
  }

  return pin;
}

async function checkRoomCode(
  roomPin
) {

  return await postGameAPI(
    "checkRoomPin",
    {
      room_pin:
        normalizeRoomPin(roomPin)
    }
  );
}

async function joinGameRoom(
  roomPin,
  params = {}
) {

  return await postGameAPI(
    "joinRoom",
    {
      ...params,
      room_pin:
        normalizeRoomPin(roomPin)
    }
  );
}

async function fetchPlayerStatus(
  params = {}
) {

  return await postGameAPI(
    "getPlayerStatus",
    params
  );
}

async function sendPlayerHeartbeat(
  params = {}
) {

  return await postGameAPI(
    "updateHeartbeat",
    params
  );
}

async function reconnectGamePlayer(
  params = {}
) {

  return await postGameAPI(
    "reconnectPlayer",
    params
  );
}

async function fetchPlayerProgress(
  params = {}
) {

  return await postGameAPI(
    "getPlayerProgress",
    params
  );
}

async function fetchRoomSessionStatus(
  params = {}
) {

  return await postGameAPI(
    "getSessionStatus",
    params
  );
}

async function fetchActiveRoomSession(
  params = {}
) {

  return await postGameAPI(
    "getActiveSession",
    params
  );
}

// ============================================================
// 15. GAME SESSION API
// ============================================================

async function fetchGameStageData(
  params = {}
) {

  return await postGameAPI(
    "getStageData",
    params
  );
}

async function fetchGameQuestions(
  params = {}
) {

  return await postGameAPI(
    "getQuestions",
    params
  );
}

async function submitGameAnswer(
  params = {}
) {

  return await postGameAPI(
    "submitAnswer",
    params
  );
}

async function saveGameCheckpoint(
  params = {}
) {

  return await postGameAPI(
    "saveCheckpoint",
    params
  );
}

async function finishGameSession(
  params = {}
) {

  return await postGameAPI(
    "completeGame",
    params
  );
}

// ============================================================
// 16. LEADERBOARD API
// ============================================================

async function fetchLeaderboard(
  params = {}
) {

  const result = await callAPI(
    "getLeaderboard",
    params
  );

  return result.data;
}

// ============================================================
// 17. PLAYER HISTORY API
// ============================================================

async function fetchPlayerHistory(
  params = {}
) {

  return await postGameAPI(
    "getPlayerHistory",
    params
  );
}

// ============================================================
// 18. PLAYER REVIEW API
// ============================================================

async function submitPlayerReview(
  params = {}
) {

  return await postGameAPI(
    "submitReview",
    params
  );
}

// ============================================================
// 19. PLAYER GUARD
// ============================================================

(function (window) {

  "use strict";

  let currentAccount = null;

  let accountOwnerUid = "";

  let claimInProgress = false;

  const initializedInputs =
    new WeakSet();

  // ========================================================
  // 19.1 NORMALIZE NICKNAME
  // ========================================================

  function normalize(rawName) {

    return String(rawName || "")
      .normalize("NFKC")
      .trim();
  }

  // ========================================================
  // 19.2 VALIDATE NICKNAME
  // ========================================================

  function validate(rawName) {

    const name = normalize(rawName);

    if (
      name.length < 2 ||
      name.length > 40
    ) {

      return {
        allowed: false,
        message:
          "ชื่อเล่นต้องมี 2–40 ตัวอักษร"
      };
    }

    // ใช้เงื่อนไขเดียวกับ
    // normalizePlayerName_ ใน API.gs

    if (
      /^[=+@-]/.test(name) ||
      /[<>&"'`\u0000-\u001F\u007F]/.test(name)
    ) {

      return {
        allowed: false,
        message:
          "ชื่อเล่นมีอักขระที่ไม่อนุญาต"
      };
    }

    return {
      allowed: true,
      message: "",
      player_name: name
    };
  }

  // ========================================================
  // 19.3 CLAIM OR CHANGE NICKNAME
  // ========================================================

  async function claim(rawName) {

    const valid = validate(rawName);

    if (!valid.allowed) {
      return valid;
    }

    if (claimInProgress) {

      return {
        allowed: false,
        message:
          "กำลังตรวจสอบชื่อเล่น กรุณารอสักครู่"
      };
    }

    if (
      typeof window.getCurrentPlayer !==
      "function"
    ) {

      throw new QuestAPIError(
        "Firebase ยังไม่พร้อม",
        "AUTH_NOT_READY"
      );
    }

    claimInProgress = true;

    try {

      const user =
        await window.getCurrentPlayer();

      if (!user || !user.uid) {

        throw new QuestAPIError(
          "กรุณาเข้าสู่ระบบด้วย Google ก่อน",
          "LOGIN_REQUIRED"
        );
      }

      const originalUid = user.uid;

      // Backend จะตรวจสอบว่า
      // ชื่อเล่นซ้ำกับบัญชีอื่นหรือไม่
      //
      // หากเป็นบัญชีเดิม
      // สามารถเปลี่ยนชื่อเล่นได้

      const account =
        await savePlayerAccount(
          valid.player_name
        );

      if (
        !account ||
        typeof account.account_id !== "string" ||
        !account.account_id ||
        typeof account.player_name !== "string"
      ) {

        throw new QuestAPIError(
          "ไม่ได้รับข้อมูลบัญชีจากเซิร์ฟเวอร์",
          "INVALID_ACCOUNT_RESPONSE"
        );
      }

      // ตรวจสอบว่าผู้เล่นไม่ได้
      // เปลี่ยนบัญชีระหว่างส่งคำขอ

      const latestUser =
        await window.getCurrentPlayer();

      if (
        !latestUser ||
        latestUser.uid !== originalUid
      ) {

        throw new QuestAPIError(
          "บัญชีมีการเปลี่ยนแปลง กรุณาลองใหม่",
          "ACCOUNT_CHANGED"
        );
      }

      const registeredName =
        normalize(account.player_name);

      // ใช้ชื่อที่ Backend ยืนยัน
      // ไม่บังคับให้กลับไปใช้ชื่อเดิม

      currentAccount = {

        account_id:
          account.account_id,

        firebase_uid:
          originalUid,

        player_name:
          registeredName

      };

      accountOwnerUid =
        originalUid;

      // บันทึกชื่อเล่นในหน่วยความจำ
      // ผ่าน auth.js ฉบับใหม่
      //
      // ไม่แก้ไข Google Display Name

      if (
        typeof window.savePlayerNickname ===
        "function"
      ) {

        try {

          await window.savePlayerNickname(
            registeredName
          );

        } catch (_) {

          console.warn(
            "[PlayerGuard] Nickname cache unavailable"
          );
        }
      }

      return {

        allowed: true,

        message:
          "ยืนยันชื่อเล่นสำเร็จ",

        account_id:
          currentAccount.account_id,

        firebase_uid:
          currentAccount.firebase_uid,

        player_name:
          currentAccount.player_name

      };

    } finally {

      claimInProgress = false;
    }
  }

  // ========================================================
  // 19.4 GET CURRENT ACCOUNT
  // ========================================================

  function getAccount() {

    if (!currentAccount) {
      return null;
    }

    return {
      ...currentAccount
    };
  }

  // ========================================================
  // 19.5 GET ACCOUNT ID
  // ========================================================

  function getAccountId() {

    return currentAccount?.account_id || "";
  }

  // ========================================================
  // 19.6 GET PLAYER NAME
  // ========================================================

  function getPlayerName() {

    return currentAccount?.player_name || "";
  }

  // ========================================================
  // 19.7 CLEAR ACCOUNT CACHE
  // ========================================================

  function clear() {

    currentAccount = null;

    accountOwnerUid = "";
  }

  // ========================================================
  // 19.8 INITIALIZE NICKNAME INPUT
  // ========================================================

  function init({
    inputSelector,
    statusSelector
  } = {}) {

    if (
      !inputSelector ||
      !statusSelector
    ) {

      return;
    }

    const input =
      document.querySelector(
        inputSelector
      );

    const status =
      document.querySelector(
        statusSelector
      );

    if (!input || !status) {
      return;
    }

    // ป้องกันการเพิ่ม Event Listener ซ้ำ

    if (initializedInputs.has(input)) {
      return;
    }

    initializedInputs.add(input);

    function updateStatus() {

      const result =
        validate(input.value);

      if (!input.value.trim()) {

        status.textContent =
          "กรุณาตั้งชื่อเล่น 2–40 ตัวอักษร";

        status.className =
          "text-xs font-bold mt-1 text-gray-500";

        return;
      }

      status.textContent =
        result.allowed

          ? "รูปแบบชื่อเล่นถูกต้อง " +
            "ระบบจะตรวจสอบชื่อซ้ำเมื่อยืนยัน"

          : result.message;

      status.className =
        "text-xs font-bold mt-1 " +
        (
          result.allowed
            ? "text-purple-600"
            : "text-rose-600"
        );
    }

    input.addEventListener(
      "input",
      updateStatus
    );

    updateStatus();
  }

  // ========================================================
  // 19.9 AUTHENTICATION STATE CHANGED
  // ========================================================

  window.addEventListener(
    "player-auth-changed",
    event => {

      const detail =
        event.detail || {};

      if (
        !detail.loggedIn ||
        detail.uid !== accountOwnerUid
      ) {

        clear();
      }
    }
  );

  // ========================================================
  // 19.10 EXPORT PLAYER GUARD
  // ========================================================

  window.PlayerGuard = {

    normalize,

    validate,

    claim,

    init,

    getAccount,

    getAccountId,

    getPlayerName,

    clear

  };

})(window);

// ============================================================
// 20. EXPORT API FUNCTIONS
// ============================================================

Object.assign(window, {

  callAPI,

  checkBackend,

  fetchStages,

  fetchQuestions,

  postGameAPI,

  savePlayerAccount,

  startFreePlay,

  submitFreePlayAnswer,

  finishFreePlay,

  checkRoomCode,

  joinGameRoom,

  fetchPlayerStatus,

  sendPlayerHeartbeat,

  reconnectGamePlayer,

  fetchPlayerProgress,

  fetchRoomSessionStatus,

  fetchActiveRoomSession,

  fetchGameStageData,

  fetchGameQuestions,

  submitGameAnswer,

  saveGameCheckpoint,

  finishGameSession,

  fetchLeaderboard,

  fetchPlayerHistory,

  submitPlayerReview

});

// ============================================================
// 21. API READY
// ============================================================

window.questAPIReady = true;

window.dispatchEvent(
  new Event("quest-api-ready")
);

console.info(
  "[BUU Library Quest] API v2.0.0 Ready"
);

// ============================================================
// END OF API.JS
// ============================================================
