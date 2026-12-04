"use strict";
// BUU Library Quest — leaderboard

  /* =========================================================================
     10. REVIEW SYSTEM & STAGE VICTORY / TOP 10 LEADERBOARD
     ========================================================================= */
  let selectedReviewRating = 5;

  function updateReviewStarsUI(rating) {
    selectedReviewRating = rating;
    const labels = {
      1: "1 ดาว — ควรปรับปรุง",
      2: "2 ดาว — พอใช้",
      3: "3 ดาว — ปานกลาง",
      4: "4 ดาว — ดีมาก",
      5: "5 ดาว — ประทับใจมากที่สุด!",
    };
    document.getElementById("reviewStarLabel").textContent =
      labels[rating] || "";
    document.querySelectorAll(".review-star").forEach((btn) => {
      const val = Number(btn.dataset.star);
      btn.style.opacity = val <= rating ? "1" : "0.3";
      btn.style.transform = val <= rating ? "scale(1.12)" : "scale(0.95)";
    });
  }

  document.querySelectorAll(".review-star").forEach((btn) => {
    btn.addEventListener("click", () => {
      sound.uiClick();
      updateReviewStarsUI(Number(btn.dataset.star));
    });
  });

  function getFilteredTop10({ activityType, stageId, roomId }) {
    let all = Store.getLeaderboard();
    if (activityType) all = all.filter((r) => r.activityType === activityType);
    if (stageId && stageId !== "ALL")
      all = all.filter((r) => r.stageId === stageId);
    if (roomId && roomId !== "ALL")
      all = all.filter((r) => r.roomId === roomId);

    all.sort((a, b) => {
      if (b.stars !== a.stars) return b.stars - a.stars;
      return a.timeSeconds - b.timeSeconds;
    });
    return all.slice(0, 10);
  }

  function renderVictoryLeaderboardRows(tbodyEl, records, highlightName = "") {
    tbodyEl.innerHTML = "";
    if (records.length === 0) {
      tbodyEl.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-slate-400 font-semibold">ยังไม่มีสถิติผู้เล่นในหมวดนี้</td></tr>`;
      return;
    }
    const medals = ["🥇", "🥈", "🥉"];
    records.forEach((rec, idx) => {
      const isMe = highlightName && rec.playerName === highlightName;
      const tr = document.createElement("tr");
      tr.className = isMe
        ? "bg-amber-100/90 text-purple-950 font-extrabold"
        : "text-slate-700";
      tr.innerHTML = `
        <td class="py-2 px-2">${medals[idx] || `#${idx + 1}`}</td>
        <td class="py-2 px-2 truncate max-w-[160px]">${rec.playerName}</td>
        <td class="py-2 px-2 text-right text-amber-600 font-extrabold">⭐ ${rec.stars}</td>
        <td class="py-2 px-2 text-right text-sky-700">${formatSeconds(rec.timeSeconds)}</td>
      `;
      tbodyEl.appendChild(tr);
    });
  }

  function handleStageCleared() {
    void finishFreeSync("COMPLETED");
    Game.level.goalDesk.owlHappy = true;
    Game.player.emotion = "happy";
    Game.player.anim = "happy";
    sound.victory();
    spawnFireworks(Game.player.x + 24, Game.player.y - 40, 75);
    updateTouchControlsVisibility();

    const finalTime = Math.floor(Game.elapsedTime);
    const nowIso = new Date().toISOString();

    if (Game.playMode === "ROOM" && Game.roomId) {
      Store.recordAttempt({
        attempt_id: "att_" + Date.now(),
        room_id: Game.roomId,
        session_id: Game.sessionId || "sess_" + Game.activityType,
        participant_id: Game.participantId,
        playerName: Game.playerName,
        stageId: Game.stage.id,
        stageName: Game.stage.name,
        activityType: Game.activityType,
        stars: Game.stars,
        timeSeconds: finalTime,
        completedAt: nowIso,
      });

      const parts = Store.getParticipants();
      const pRec = parts.find((p) => p.participant_id === Game.participantId);
      if (pRec) {
        pRec.status = `COMPLETED_${Game.activityType}`;
        Store.saveParticipants(parts);
      }
    }

    Store.addLeaderboardEntry({
      id: "lb_" + Date.now(),
      activityType: Game.activityType,
      roomId: Game.roomId || "",
      stageId: Game.stage.id,
      stageName: Game.stage.name,
      playerName: Game.playerName,
      stars: Game.stars,
      timeSeconds: finalTime,
      timestamp: Date.now(),
    });

    const settings = Store.getSettings();
    let shouldReview = false;
    if (Game.playMode === "FREE") {
      shouldReview = settings.requireReviewFreePlay !== false;
    } else if (Game.playMode === "ROOM") {
      if (settings.reviewPolicyTraining === "BOTH") {
        shouldReview = true;
      } else {
        shouldReview = Game.activityType === "POST";
      }
    }

    if (shouldReview) {
      Game.state = "REVIEW";
      updateReviewStarsUI(5);
      document.getElementById("reviewCommentInput").value = "";
      document.getElementById("reviewErrorMsg").classList.add("hidden");
      document.getElementById("reviewModal").classList.remove("hidden");
    } else {
      showVictorySummaryModal(finalTime);
    }
  }

  document.getElementById("btnSubmitReview").addEventListener("click", () => {
    const comment = document.getElementById("reviewCommentInput").value.trim();
    if (!selectedReviewRating || !comment) {
      document.getElementById("reviewErrorMsg").classList.remove("hidden");
      return;
    }
    Store.addReview({
      id: "rev_" + Date.now(),
      playerName: Game.playerName,
      activityType: Game.activityType,
      roomId: Game.roomId || "-",
      stageName: Game.stage ? Game.stage.name : "-",
      rating: selectedReviewRating,
      comment,
      createdAt: new Date().toLocaleString("th-TH"),
    });
    document.getElementById("reviewModal").classList.add("hidden");
    showVictorySummaryModal(Math.floor(Game.elapsedTime));
  });

  function showVictorySummaryModal(finalTime) {
    Game.state = "VICTORY";
    document.getElementById("victoryStageTitle").textContent = Game.stage.name;
    const typeLabel =
      Game.activityType === "FREE"
        ? "โหมดเล่นอิสระ (Free Play)"
        : `ห้องอบรม (${Game.activityType}-TEST)`;
    document.getElementById("victoryPlayerSubtitle").textContent =
      `ผู้พิชิต: ${Game.playerName} • ${typeLabel}`;
    document.getElementById("victoryStars").textContent = Game.stars;
    document.getElementById("victoryTime").textContent =
      formatSeconds(finalTime);

    const top10 = getFilteredTop10({
      activityType: Game.activityType,
      stageId: Game.stage.id,
      roomId: Game.roomId || "ALL",
    });
    renderVictoryLeaderboardRows(
      document.getElementById("victoryLeaderboardBody"),
      top10,
      Game.playerName,
    );

    const stages = Store.getStages();
    const currIdx = stages.findIndex((s) => s.id === Game.stage.id);
    const nextBtn = document.getElementById("btnVictoryNextStage");
    if (
      Game.playMode === "FREE" &&
      currIdx >= 0 &&
      currIdx < stages.length - 1
    ) {
      nextBtn.classList.remove("hidden");
      nextBtn.dataset.nextStageId = stages[currIdx + 1].id;
    } else {
      nextBtn.classList.add("hidden");
    }

    document.getElementById("victoryModal").classList.remove("hidden");
  }

  /* =========================================================================
     14. STANDALONE LEADERBOARD MODAL
     ========================================================================= */
  function refreshStandaloneLeaderboard() {
    const typeVal = document.getElementById("lbFilterType").value;
    const roomWrap = document.getElementById("lbRoomFilterWrap");
    const roomSel = document.getElementById("lbFilterRoom");
    const stageSel = document.getElementById("lbFilterStage");

    if (typeVal === "FREE") {
      roomWrap.classList.add("hidden");
    } else {
      roomWrap.classList.remove("hidden");
    }

    const records = getFilteredTop10({
      activityType: typeVal,
      stageId: stageSel.value,
      roomId: typeVal === "FREE" ? "ALL" : roomSel.value,
    });

    const tbody = document.getElementById("standaloneLbBody");
    tbody.innerHTML = "";
    if (records.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400 font-semibold">ยังไม่มีข้อมูลอันดับในหมวดนี้</td></tr>`;
      return;
    }
    const medals = ["🥇", "🥈", "🥉"];
    records.forEach((rec, idx) => {
      const tr = document.createElement("tr");
      tr.className = "text-slate-700";
      tr.innerHTML = `
        <td class="py-2 px-2">${medals[idx] || `#${idx + 1}`}</td>
        <td class="py-2 px-2 font-bold text-purple-950">${rec.playerName}</td>
        <td class="py-2 px-2 text-xs text-slate-500 truncate max-w-[140px]">${rec.stageName || ""}</td>
        <td class="py-2 px-2 text-right text-amber-600 font-extrabold">⭐ ${rec.stars}</td>
        <td class="py-2 px-2 text-right text-sky-700">${formatSeconds(rec.timeSeconds)}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  document
    .getElementById("btnLeaderboardStart")
    .addEventListener("click", () => {
      const stageSel = document.getElementById("lbFilterStage");
      const stages = Store.getStages();
      stageSel.innerHTML = `<option value="ALL">ทุกด่าน (All Stages)</option>`;
      stages.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = s.name;
        stageSel.appendChild(opt);
      });

      const roomSel = document.getElementById("lbFilterRoom");
      const rooms = Store.getRooms();
      roomSel.innerHTML = `<option value="ALL">ทุกห้องอบรม</option>`;
      rooms.forEach((r) => {
        const opt = document.createElement("option");
        opt.value = r.room_id;
        opt.textContent = `PIN ${r.pin}: ${r.title}`;
        roomSel.appendChild(opt);
      });

      refreshStandaloneLeaderboard();
      document
        .getElementById("standaloneLeaderboardModal")
        .classList.remove("hidden");
    });

  document
    .getElementById("lbFilterType")
    .addEventListener("change", refreshStandaloneLeaderboard);
  document
    .getElementById("lbFilterRoom")
    .addEventListener("change", refreshStandaloneLeaderboard);
  document
    .getElementById("lbFilterStage")
    .addEventListener("change", refreshStandaloneLeaderboard);
  document
    .getElementById("btnCloseStandaloneLb")
    .addEventListener("click", () => {
      document
        .getElementById("standaloneLeaderboardModal")
        .classList.add("hidden");
    });

