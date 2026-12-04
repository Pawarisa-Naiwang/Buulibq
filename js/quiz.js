"use strict";
// BUU Library Quest — quiz

  /* =========================================================================
     9. QUIZ MODAL LOGIC
     ========================================================================= */
  function openQuizModal(bookItem, isPreview = false) {
    Game.activeQuizBook = bookItem;
    Game.isPreviewQuiz = isPreview;
    if (!isPreview) {
      Game.state = "QUIZ";
      sound.bookOpen();
    }

    const q = bookItem.questionData;
    const total = Game.level ? Game.level.totalQuestions : 10;
    document.getElementById("quizBadge").textContent = isPreview
      ? "📖 ตัวอย่างคำถาม"
      : `📖 คำถามข้อที่ bookItem.index+1/{total}`;

    const previewTag = document.getElementById("quizPreviewTag");
    if (isPreview) previewTag.classList.remove("hidden");
    else previewTag.classList.add("hidden");

    document.getElementById("quizStarReward").textContent = `+${q.stars || 10}`;
    document.getElementById("quizQuestionText").textContent = q.question;

    const imgBox = document.getElementById("quizImageContainer");
    const imgEl = document.getElementById("quizImage");
    if (q.image && q.image.trim()) {
      imgEl.src = q.image.trim();
      imgEl.onerror = () => imgBox.classList.add("hidden");
      imgBox.classList.remove("hidden");
    } else {
      imgBox.classList.add("hidden");
    }

    const optContainer = document.getElementById("quizOptionsContainer");
    optContainer.innerHTML = "";
    const labels = ["ก.", "ข.", "ค.", "ง."];

    q.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "btn-3d w-full text-left px-4 py-3 rounded-2xl bg-white hover:bg-purple-50 border-2 border-purple-300 font-bold text-sm sm:text-base text-purple-950 shadow-sm flex items-center gap-3 transition";
      btn.innerHTML = `
        <span class="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 font-extrabold flex items-center justify-center shrink-0">${labels[idx]}</span>
        <span class="flex-1">${optText}</span>
      `;
      btn.addEventListener("click", () => handleQuizAnswer(idx));
      optContainer.appendChild(btn);
    });

    document.getElementById("quizResultBox").classList.add("hidden");
    document.getElementById("quizModal").classList.remove("hidden");
  }

  async function handleQuizAnswer(selectedIndex) {
    const book = Game.activeQuizBook;
    if (!book) return;
    const q = book.questionData;
    if (book.collected || book.sending) return;
    let isCorrect = selectedIndex === Number(q.correctIndex);
    if (!Game.isPreviewQuiz && Game.remoteAttemptId) {
      book.sending = true;
      const buttons = document.querySelectorAll("#quizOptionsContainer button");
      buttons.forEach(b => b.disabled = true);
      try {
        const result = await postGameAPI("submitFreeAnswer",{attempt_id:Game.remoteAttemptId,question_id:q.id,selected_answer:["A","B","C","D"][selectedIndex]});
        isCorrect = result.is_correct;
        q.correctIndex = ["A","B","C","D"].indexOf(result.correct_answer);
        q.explanation = result.explanation;
      } catch (err) {
        console.error(err);
        alert("ส่งคำตอบไม่สำเร็จ: " + err.message);
        buttons.forEach(b => b.disabled = false);
        return;
      } finally { book.sending = false; }
    }
    const labels = ["ก.", "ข.", "ค.", "ง."];
    const correctLabel = `${labels[q.correctIndex]} ${q.options[q.correctIndex]}`;

    if (Game.isPreviewQuiz) {
      const optButtons = document.querySelectorAll(
        "#quizOptionsContainer button",
      );
      optButtons.forEach((btn, idx) => {
        btn.disabled = true;
        if (idx === Number(q.correctIndex)) {
          btn.classList.add(
            "border-emerald-500",
            "bg-emerald-100",
            "text-emerald-950",
          );
        } else if (idx === selectedIndex && !isCorrect) {
          btn.classList.add("border-rose-500", "bg-rose-100", "text-rose-950");
        }
      });
      const resultBox = document.getElementById("quizResultBox");
      resultBox.classList.remove(
        "hidden",
        "bg-emerald-50",
        "border-emerald-400",
        "bg-rose-50",
        "border-rose-400",
      );
      resultBox.classList.add(
        isCorrect ? "bg-emerald-50" : "bg-rose-50",
        isCorrect ? "border-emerald-400" : "border-rose-400",
      );
      document.getElementById("quizResultIcon").textContent = isCorrect
        ? "🎉"
        : "😢";
      document.getElementById("quizResultTitle").textContent = isCorrect
        ? "ตัวอย่าง: ตอบถูกต้อง!"
        : "ตัวอย่าง: ตอบผิด";
      document.getElementById("quizExplanationText").innerHTML =
        `<strong>เฉลย:</strong> correctLabel<br/>{q.explanation || ""}`;
      return;
    }

    book.collected = true;
    book.answeredCorrectly = isCorrect;

    if (isCorrect) {
      sound.correct();
      Game.stars += Number(q.stars || 10);
      Game.player.emotion = "happy";
      Game.player.emotionTimer = 2.6;
      Game.player.anim = "happy";
      spawnFireworks(Game.player.x + Game.player.w / 2, Game.player.y - 20, 48);

      const optButtons = document.querySelectorAll(
        "#quizOptionsContainer button",
      );
      optButtons.forEach((btn, idx) => {
        btn.disabled = true;
        if (idx === Number(q.correctIndex)) {
          btn.classList.add(
            "border-emerald-500",
            "bg-emerald-100",
            "text-emerald-950",
          );
        } else {
          btn.classList.add("opacity-55");
        }
      });
      const resultBox = document.getElementById("quizResultBox");
      resultBox.classList.remove(
        "hidden",
        "bg-rose-50",
        "border-rose-400",
        "text-rose-950",
      );
      resultBox.classList.add(
        "bg-emerald-50",
        "border-emerald-400",
        "text-emerald-950",
      );
      document.getElementById("quizResultIcon").textContent = "🎉";
      document.getElementById("quizResultTitle").textContent =
        `ถูกต้อง! รับไปเลย +${q.stars || 10} ⭐`;
      document.getElementById("quizExplanationText").textContent =
        q.explanation || "ยอดเยี่ยมมาก!";
      updateHUD();
    } else {
      document.getElementById("quizModal").classList.add("hidden");
      Game.activeQuizBook = null;
      sound.wrong();
      Game.hearts = Math.max(0, Game.hearts - 1);
      Game.screenShake = 0.42;
      Game.player.emotion = "sad";
      Game.player.emotionTimer = 2.8;
      Game.player.anim = "hurt";
      updateHUD();

      if (Game.hearts <= 0) {
        Game.state = "GAMEOVER";
        void finishFreeSync("GAME_OVER");
        sound.gameOver();
        document.getElementById("gameOverModal").classList.remove("hidden");
        updateTouchControlsVisibility();
        return;
      }

      Game.state = "PLAYING";
      const shortExp = q.explanation ? ` — ${q.explanation}` : "";
      showGameToast(
        `😢 ตอบผิด (-1 ❤️) เฉลย: correctLabel{shortExp}`,
        "hurt",
        4200,
      );
    }
  }

  document.getElementById("btnQuizContinue").addEventListener("click", () => {
    document.getElementById("quizModal").classList.add("hidden");
    if (Game.isPreviewQuiz) {
      Game.isPreviewQuiz = false;
      Game.activeQuizBook = null;
      return;
    }
    Game.activeQuizBook = null;
    Game.state = "PLAYING";
  });

