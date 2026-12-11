
"use strict";

// ============================================================
// BUU LIBRARY QUEST
// File: js/content-source.js
// Content source switcher: Google Sheet vs local JSON
// For Free Play experiment only (Room still uses Sheet)
// ============================================================

const CONTENT_SOURCE_KEY =
  "buu_content_source";

const CONTENT_JSON_PATH =
  "data/content.json";

const CONTENT_SOURCES = Object.freeze({
  SHEET: "sheet",
  JSON: "json"
});

const ContentSource = (() => {

  let cache = null;
  let cachePromise = null;
  let localAttempts = new Map();

  function normalizeSource(value) {

    return String(value || "")
      .trim()
      .toLowerCase() === CONTENT_SOURCES.JSON

      ? CONTENT_SOURCES.JSON

      : CONTENT_SOURCES.SHEET;
  }

  function getSource() {

    try {

      return normalizeSource(
        localStorage.getItem(
          CONTENT_SOURCE_KEY
        )
      );

    } catch (_) {

      return CONTENT_SOURCES.SHEET;
    }
  }

  function setSource(value) {

    const source =
      normalizeSource(value);

    try {

      localStorage.setItem(
        CONTENT_SOURCE_KEY,
        source
      );

    } catch (_) {}

    window.dispatchEvent(

      new CustomEvent(
        "buu-content-source-changed",
        {
          detail: {
            source
          }
        }
      )
    );

    return source;
  }

  function isJson() {

    return getSource() ===
      CONTENT_SOURCES.JSON;
  }

  function isSheet() {

    return !isJson();
  }

  async function load(force = false) {

    if (cache && !force) {
      return cache;
    }

    if (cachePromise && !force) {
      return cachePromise;
    }

    cachePromise = (async () => {

      const response = await fetch(
        CONTENT_JSON_PATH,
        {
          cache: "no-store"
        }
      );

      if (!response.ok) {

        throw new Error(
          "โหลดไฟล์ JSON ไม่สำเร็จ (" +
          response.status +
          ")"
        );
      }

      const data =
        await response.json();

      const stages =
        Array.isArray(data?.stages)
          ? data.stages
          : [];

      const questions =
        Array.isArray(data?.questions)
          ? data.questions
          : [];

      if (!stages.length || !questions.length) {

        throw new Error(
          "ไฟล์ data/content.json ไม่มีด่านหรือคำถาม"
        );
      }

      cache = {
        version: data.version || "",
        source: data.source || "",
        updated_at: data.updated_at || "",
        stages,
        questions,
        path: CONTENT_JSON_PATH
      };

      return cache;

    })();

    try {

      return await cachePromise;

    } finally {

      cachePromise = null;
    }
  }

  async function getStages() {

    const data = await load();

    return data.stages
      .filter(stage =>

        stage &&
        stage.stage_id &&
        (
          !stage.status ||
          String(stage.status)
            .toUpperCase() === "ACTIVE"
        )
      )
      .map(stage => ({
        ...stage
      }));
  }

  async function getAdminStages() {

    const data = await load();

    const counts = {};

    data.questions.forEach(q => {

      const id =
        String(q.stage_id || "");

      counts[id] =
        (counts[id] || 0) + 1;
    });

    return data.stages.map(stage => ({

      ...stage,

      question_count:
        counts[String(stage.stage_id)] || 0

    }));
  }

  async function getStageData(stageId) {

    const id = String(stageId || "");

    const stages = await getStages();

    const stage = stages.find(item =>

      String(item.stage_id) === id
    );

    if (!stage) {

      throw new Error(
        "ไม่พบข้อมูลด่านใน JSON"
      );
    }

    return {
      ...stage
    };
  }

  async function getQuestions(stageId) {

    const data = await load();

    const id = String(stageId || "");

    return data.questions

      .filter(q =>

        q &&
        String(q.stage_id) === id &&
        (
          q.is_active === true ||
          q.is_active === "TRUE" ||
          q.is_active === 1 ||
          q.is_active == null
        )
      )

      .sort((a, b) =>

        Number(a.sort_order || 0) -
        Number(b.sort_order || 0)
      )

      .map(q => ({
        ...q
      }));
  }

  function letterFromIndex(index) {

    return ["A", "B", "C", "D"][
      Number(index)
    ] || "";
  }

  async function startFreeGame(stageId) {

    const stage =
      await getStageData(stageId);

    const questions =
      await getQuestions(stageId);

    const limit =
      Number(stage.question_limit) ||
      questions.length;

    const selected =
      questions.slice(0, limit);

    if (!selected.length) {

      throw new Error(
        "ไม่พบคำถามใน JSON สำหรับด่านนี้"
      );
    }

    const attemptId =
      "JSON_" +
      Date.now() +
      "_" +
      Math.random()
        .toString(36)
        .slice(2, 8)
        .toUpperCase();

    const participantId =
      "JSON_PLAYER";

    const attempt = {

      attempt_id: attemptId,

      participant_id: participantId,

      account_id: "JSON_LOCAL",

      room_id: "FREE_PLAY",

      session_id: "",

      session_type: "FREE",

      stage_id: stage.stage_id,

      attempt_status: "IN_PROGRESS",

      source: "json"
    };

    localAttempts.set(attemptId, {

      attempt,

      questions: selected,

      answers: [],

      score: 0

    });

    return {

      attempt,

      stage,

      questions: selected.map(q => ({

        question_id: q.question_id,

        stage_id: q.stage_id,

        question_text: q.question_text,

        option_a: q.option_a,

        option_b: q.option_b,

        option_c: q.option_c,

        option_d: q.option_d,

        score: Number(q.score) || 100,

        image_url: q.image_url || ""

        // ไม่ส่ง correct_answer ไปฝั่งเกม
        // เกรดที่ submitFreeAnswer แทน

      }))
    };
  }

  async function submitFreeAnswer(params) {

    const attemptId =
      String(params?.attempt_id || "");

    const state =
      localAttempts.get(attemptId);

    if (!state) {

      throw new Error(
        "ไม่พบรอบเล่น JSON"
      );
    }

    const questionId =
      String(params?.question_id || "");

    const question =
      state.questions.find(q =>

        String(q.question_id) === questionId
      );

    if (!question) {

      throw new Error(
        "ไม่พบคำถามในรอบเล่น JSON"
      );
    }

    // เกมส่ง selected_answer เป็น A/B/C/D
    // รองรับ selected_index ไว้เผื่อเรียกทดสอบเอง

    const selected = String(

      params?.selected_answer ||

      letterFromIndex(
        params?.selected_index
      ) ||

      ""

    )
      .trim()
      .toUpperCase();

    if (!["A", "B", "C", "D"].includes(selected)) {

      throw new Error(
        "ตัวเลือกคำตอบไม่ถูกต้อง"
      );
    }

    const correct =
      String(question.correct_answer || "")
        .trim()
        .toUpperCase();

    const isCorrect =
      selected === correct;

    const gained =
      isCorrect
        ? Number(question.score) || 100
        : 0;

    state.score += gained;

    const heartsRemaining =
      params?.hearts_remaining === undefined

        ? null

        : Number(params.hearts_remaining);

    state.answers.push({

      question_id: questionId,

      selected,

      correct,

      is_correct: isCorrect,

      score: gained
    });

    return {

      is_correct: isCorrect,

      correct_answer: correct,

      explanation:
        question.explanation || "",

      // ชื่อฟิลด์ต้องตรงกับ quiz.js
      score_earned: gained,

      total_score: state.score,

      hearts_remaining: heartsRemaining
    };
  }

  async function finishFreeGame(params) {

    const attemptId =
      String(params?.attempt_id || "");

    const state =
      localAttempts.get(attemptId);

    if (!state) {

      throw new Error(
        "ไม่พบรอบเล่น JSON"
      );
    }

    state.attempt.attempt_status =
      String(
        params?.attempt_status ||
        "COMPLETED"
      );

    return {

      attempt: {
        ...state.attempt
      },

      total_score: state.score,

      answered: state.answers.length,

      source: "json",

      message:
        "บันทึกผลโหมด JSON ในเครื่องแล้ว (ไม่เขียนลง Sheet)"
    };
  }

  async function handlePlayerAction(
    action,
    params
  ) {

    switch (action) {

      case "getStageData":
        return getStageData(
          params?.stage_id
        );

      case "startFreeGame":
        return startFreeGame(
          params?.stage_id
        );

      case "submitFreeAnswer":
        return submitFreeAnswer(params);

      case "finishFreeGame":
        return finishFreeGame(params);

      case "getQuestions":
        return {
          questions: await getQuestions(
            params?.stage_id
          )
        };

      default:
        return null;
    }
  }

  function getStatus() {

    return {

      source: getSource(),

      path: CONTENT_JSON_PATH,

      loaded: Boolean(cache),

      stages: cache?.stages?.length || 0,

      questions: cache?.questions?.length || 0,

      updated_at: cache?.updated_at || ""
    };
  }

  return Object.freeze({

    SOURCES: CONTENT_SOURCES,

    getSource,

    setSource,

    isJson,

    isSheet,

    load,

    getStages,

    getAdminStages,

    getQuestions,

    getStageData,

    startFreeGame,

    handlePlayerAction,

    getStatus,

    clearCache() {
      cache = null;
      localAttempts = new Map();
    }

  });

})();

// ------------------------------------------------------------
 // Wrap public/player loaders
 // ------------------------------------------------------------

(function wireContentSourceHooks() {

  const originalFetchStages =
    typeof fetchStages === "function"
      ? fetchStages
      : null;

  const originalFetchQuestions =
    typeof fetchQuestions === "function"
      ? fetchQuestions
      : null;

  const originalCallAPI =
    typeof callAPI === "function"
      ? callAPI
      : null;

  const originalPostGameAPI =
    typeof postGameAPI === "function"
      ? postGameAPI
      : null;

  if (originalFetchStages) {

    window.fetchStages =
    fetchStages =
    async function fetchStagesWrapped() {

      if (ContentSource.isJson()) {

        return ContentSource.getStages();
      }

      return originalFetchStages();
    };
  }

  if (originalFetchQuestions) {

    window.fetchQuestions =
    fetchQuestions =
    async function fetchQuestionsWrapped(
      stageId
    ) {

      if (ContentSource.isJson()) {

        return ContentSource.getQuestions(
          stageId
        );
      }

      return originalFetchQuestions(
        stageId
      );
    };
  }

  if (originalCallAPI) {

    window.callAPI =
    callAPI =
    async function callAPIWrapped(
      action,
      params
    ) {

      if (

        ContentSource.isJson() &&
        action === "getStages"
      ) {

        return {
          success: true,
          data: await ContentSource.getStages()
        };
      }

      if (

        ContentSource.isJson() &&
        action === "getQuestions"
      ) {

        return {
          success: true,
          data: await ContentSource.getQuestions(
            params?.stage_id
          )
        };
      }

      return originalCallAPI(
        action,
        params || {}
      );
    };
  }

  if (originalPostGameAPI) {

    window.postGameAPI =
    postGameAPI =
    async function postGameAPIWrapped(
      action,
      params
    ) {

      if (

        ContentSource.isJson() &&

        [
          "getStageData",
          "startFreeGame",
          "submitFreeAnswer",
          "finishFreeGame",
          "getQuestions"
        ].includes(String(action || ""))

      ) {

        const data =
          await ContentSource.handlePlayerAction(
            action,
            params || {}
          );

        if (data != null) {
          return data;
        }
      }

      return originalPostGameAPI(
        action,
        params
      );
    };
  }

  window.ContentSource =
    ContentSource;

})();
