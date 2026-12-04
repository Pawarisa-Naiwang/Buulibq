"use strict";
// BUU Library Quest — admin

/**
 * admin-enhancements.js
 * 1. ส่วนที่ 6 Question Bank: รองรับการอัปโหลดไฟล์รูปภาพจากเครื่อง + แสดงตัวอย่าง
 * 2. ส่วนที่ 9 Leaderboard Management: แยกแท็บดูอันดับคะแนนตามแต่ละด่าน/หมวดหมู่
 */
(function (window) {
  'use strict';


  // ==================== ส่วนที่ 6: อัปโหลดรูปภาพใน Question Bank ====================
  function compressImageToDataURL(file, maxWidth = 800, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;


          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }


          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = event.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }


  function setupQuestionImageUploader({ urlInputSelector, containerSelector }) {
    const urlInput = document.querySelector(urlInputSelector);
    const targetParent = containerSelector
      ? document.querySelector(containerSelector)
      : urlInput?.parentElement;


    if (!urlInput || !targetParent) return;
    if (targetParent.querySelector('#qbImageUploadWrapper')) return;


    const wrapper = document.createElement('div');
    wrapper.id = 'qbImageUploadWrapper';
    wrapper.className = 'mt-2 flex flex-col gap-2';
    wrapper.innerHTML = `
      <div class="flex flex-wrap items-center gap-2">
        <label class="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm transition">
          <span>📁 อัปโหลดรูปภาพจากเครื่อง</span>
          <input type="file" id="qbImageFileInput" accept="image/*" class="hidden" />
        </label>
        <button type="button" id="qbClearImageBtn" class="hidden px-2.5 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-bold">
          🗑️ ลบรูปภาพ
        </button>
      </div>
      <div id="qbImagePreviewBox" class="hidden mt-1 p-2 border-2 border-dashed border-purple-300 rounded-xl bg-purple-50/50 max-w-xs">
        <img id="qbImagePreviewImg" src="" alt="Preview" class="max-h-36 rounded-lg mx-auto object-contain" />
      </div>
    `;


    targetParent.appendChild(wrapper);


    const fileInput = wrapper.querySelector('#qbImageFileInput');
    const clearBtn = wrapper.querySelector('#qbClearImageBtn');
    const previewBox = wrapper.querySelector('#qbImagePreviewBox');
    const previewImg = wrapper.querySelector('#qbImagePreviewImg');


    const updatePreview = (src) => {
      const cleanSrc = (src || '').trim();
      if (cleanSrc) {
        previewImg.src = cleanSrc;
        previewBox.classList.remove('hidden');
        clearBtn.classList.remove('hidden');
      } else {
        previewImg.src = '';
        previewBox.classList.add('hidden');
        clearBtn.classList.add('hidden');
      }
    };


    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageToDataURL(file);
        urlInput.value = dataUrl;
        urlInput.dispatchEvent(new Event('input', { bubbles: true }));
        updatePreview(dataUrl);
      } catch (err) {
        alert('ไม่สามารถอัปโหลดรูปภาพได้ กรุณาลองใหม่อีกครั้ง');
      }
    });


    urlInput.addEventListener('input', () => updatePreview(urlInput.value));


    clearBtn.addEventListener('click', () => {
      urlInput.value = '';
      fileInput.value = '';
      urlInput.dispatchEvent(new Event('input', { bubbles: true }));
      updatePreview('');
    });


    updatePreview(urlInput.value);
  }


  // ==================== ส่วนที่ 9: แยกหมวดหมู่ Leaderboard ตามแต่ละด่าน ====================
  function renderCategorizedLeaderboard({
    containerSelector,
    storageKey = 'buu_quest_leaderboard',
    stages = [
      { id: 'ALL', label: '🏆 รวมทุกด่าน' },
      { id: '1', label: 'ด่านที่ 1: OPAC Detective' },
      { id: '2', label: 'ด่านที่ 2: Call Number' },
      { id: '3', label: 'ด่านที่ 3: E-Resources' },
      { id: '4', label: 'ด่านที่ 4: Library Services' }
    ]
  }) {
    const container = document.querySelector(containerSelector);
    if (!container) return;


    let selectedStage = 'ALL';
    let selectedMode = 'ALL';


    async function getRecords() {
      const response = await callAPI("getLeaderboard", {limit: 500});
      const escapeHtml = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
      return response.data.map(r => ({
        id: escapeHtml(r.leaderboard_id), playerName: escapeHtml(r.player_name),
        stage: escapeHtml(String(r.stage_id).replace(/^STG_0?/, "")),
        mode: escapeHtml(r.activity_type), score: Number(r.score), time: Number(r.duration)
      }));
    }
    async function render() {
      let allRecords;
      try { allRecords = await getRecords(); }
      catch (err) { container.textContent = "โหลดอันดับจากฐานข้อมูลไม่สำเร็จ: " + err.message; return; }


      // กรองตามด่านและโหมด
      const filtered = allRecords
        .filter((item) => {
          const itemStage = String(item.stage || item.stageId || '1');
          const itemMode = String(item.mode || 'FREE');
          const matchStage = selectedStage === 'ALL' || itemStage === selectedStage;
          const matchMode = selectedMode === 'ALL' || itemMode === selectedMode;
          return matchStage && matchMode;
        })
        .sort((a, b) => (b.score || 0) - (a.score || 0) || (a.time || 9999) - (b.time || 9999));


      container.innerHTML = `
        <div class="flex flex-col gap-3">
          <!-- แถบเลือกหมวดหมู่ด่าน -->
          <div class="flex flex-wrap items-center gap-1.5">
            ${stages.map((st) => `
              <button type="button" data-stage="${st.id}"
                class="lb-stage-tab px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  selectedStage === st.id
                    ? 'bg-purple-700 text-white border-purple-800 shadow-sm'
                    : 'bg-white text-purple-900 border-purple-200 hover:bg-purple-50'
                }">
                ${st.label}
              </button>
            `).join('')}
          </div>


          <!-- ตัวกรองโหมด + ปุ่มจัดการเฉพาะหมวด -->
          <div class="flex flex-wrap items-center justify-between gap-2 bg-purple-50 p-2.5 rounded-xl border border-purple-200">
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-purple-900">โหมด:</span>
              <select id="lbModeFilter" class="text-xs font-semibold rounded-lg border border-purple-300 px-2.5 py-1 bg-white">
                <option value="ALL" ${selectedMode === 'ALL' ? 'selected' : ''}>ทั้งหมด</option>
                <option value="FREE" ${selectedMode === 'FREE' ? 'selected' : ''}>Free Play</option>
                <option value="PRE" ${selectedMode === 'PRE' ? 'selected' : ''}>PRE-TEST</option>
                <option value="POST" ${selectedMode === 'POST' ? 'selected' : ''}>POST-TEST</option>
              </select>
              <span class="text-xs text-slate-600 font-semibold">(${filtered.length} รายการ)</span>
            </div>


            <button type="button" id="lbClearCategoryBtn"
              class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm">
              🗑️ ล้างอันดับเฉพาะหมวดที่เลือก
            </button>
          </div>


          <!-- ตารางแสดงผล -->
          <div class="overflow-x-auto border border-purple-200 rounded-xl bg-white">
            <table class="w-full text-left text-xs">
              <thead class="bg-purple-100 text-purple-950 font-bold">
                <tr>
                  <th class="p-2.5">อันดับ</th>
                  <th class="p-2.5">ชื่อผู้เล่น</th>
                  <th class="p-2.5">ด่าน</th>
                  <th class="p-2.5">โหมด</th>
                  <th class="p-2.5">คะแนน</th>
                  <th class="p-2.5">เวลา</th>
                  <th class="p-2.5 text-center">จัดการ</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-purple-100">
                ${filtered.length === 0
                  ? `<tr><td colspan="7" class="p-4 text-center text-slate-400 font-semibold">ยังไม่มีข้อมูลอันดับคะแนนในหมวดนี้</td></tr>`
                  : filtered.map((row, idx) => `
                    <tr class="hover:bg-purple-50/50">
                      <td class="p-2.5 font-extrabold text-purple-800">#${idx + 1}</td>
                      <td class="p-2.5 font-bold">${row.playerName || row.name || '-'}</td>
                      <td class="p-2.5">ด่าน ${row.stage || row.stageId || 1}</td>
                      <td class="p-2.5"><span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">${row.mode || 'FREE'}</span></td>
                      <td class="p-2.5 font-extrabold text-emerald-700">⭐ ${row.score ?? 0}</td>
                      <td class="p-2.5">${row.timeText || row.time || '-'}</td>
                      <td class="p-2.5 text-center">
                        <button type="button" data-del-id="${row.id || ''}" data-del-name="${row.playerName || row.name || ''}"
                          class="lb-del-row px-2 py-1 rounded bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold">
                          ลบ
                        </button>
                      </td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;


      // Event: เปลี่ยนแท็บด่าน
      container.querySelectorAll('.lb-stage-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedStage = btn.dataset.stage;
          render();
        });
      });


      // Event: เปลี่ยนโหมด
      container.querySelector('#lbModeFilter')?.addEventListener('change', (e) => {
        selectedMode = e.target.value;
        render();
      });


      // Public read-only view until authenticated admin mutation routes are connected.
      container.querySelector('#lbClearCategoryBtn')?.remove();
      container.querySelectorAll('.lb-del-row').forEach(btn => btn.remove());
    }


    render();
    return { refresh: render };
  }


  window.AdminEnhancements = {
    setupQuestionImageUploader,
    renderCategorizedLeaderboard
  };
})(window);




  /* =========================================================================
     16. ADMIN DASHBOARD SYSTEM — ALL 10 REQUIRED MENUS
     ========================================================================= */
  let adminLeaderboardStage = "ALL";
  let activeAdminTab = "overview";
  let adminSelectedRoomId = Store.getRooms()[0]?.room_id || null;
  let adminSelectedStageId = Store.getStages()[0]?.id || "stage_1";

  document.getElementById("btnOpenAdmin").addEventListener("click", () => {
    document.getElementById("adminPasswordInput").value = "";
    document.getElementById("adminLoginError").classList.add("hidden");
    document.getElementById("adminLoginModal").classList.remove("hidden");
    setTimeout(() => document.getElementById("adminPasswordInput").focus(), 50);
  });

  document
    .getElementById("btnCancelAdminLogin")
    .addEventListener("click", () => {
      document.getElementById("adminLoginModal").classList.add("hidden");
    });

  function attemptAdminLogin() {
    const pwd = document.getElementById("adminPasswordInput").value;
    if (pwd === "Libbuu70") {
      document.getElementById("adminLoginModal").classList.add("hidden");
      openAdminDashboard("overview");
    } else {
      document.getElementById("adminLoginError").classList.remove("hidden");
    }
  }

  document
    .getElementById("btnSubmitAdminLogin")
    .addEventListener("click", attemptAdminLogin);
  document
    .getElementById("adminPasswordInput")
    .addEventListener("keydown", (e) => {
      if (e.key === "Enter") attemptAdminLogin();
    });

  function openAdminDashboard(tab = "overview") {
    activeAdminTab = tab;
    updateAdminNavStyles();
    renderAdminTabContent();
    document.getElementById("adminDashboardModal").classList.remove("hidden");
  }

  document
    .getElementById("btnCloseAdminDashboard")
    .addEventListener("click", () => {
      document.getElementById("adminDashboardModal").classList.add("hidden");
      populateStartStageDropdown();
      validateStartInputs();
      refreshLobbyUI();
    });

  document.querySelectorAll(".admin-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeAdminTab = btn.dataset.adminTab;
      updateAdminNavStyles();
      renderAdminTabContent();
    });
  });

  function updateAdminNavStyles() {
    document.querySelectorAll(".admin-nav-btn").forEach((btn) => {
      if (btn.dataset.adminTab === activeAdminTab) {
        btn.className =
          "admin-nav-btn text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-purple-700 text-white shadow whitespace-nowrap";
      } else {
        btn.className =
          "admin-nav-btn text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-slate-700 hover:bg-purple-50 whitespace-nowrap";
      }
    });
  }

  function renderAdminTabContent() {
    const container = document.getElementById("adminTabContent");
    const rooms = Store.getRooms();
    const participants = Store.getParticipants();
    const attempts = Store.getAttempts();
    const stages = Store.getStages();
    const reviews = Store.getReviews();

    if (!adminSelectedRoomId && rooms.length > 0)
      adminSelectedRoomId = rooms[0].room_id;
    if (!adminSelectedStageId && stages.length > 0)
      adminSelectedStageId = stages[0].id;

    /* -------------------- MENU 1: DASHBOARD OVERVIEW -------------------- */
    if (activeAdminTab === "overview") {
      const preAttempts = attempts.filter((a) => a.activityType === "PRE");
      const postAttempts = attempts.filter((a) => a.activityType === "POST");
      const allScores = [...attempts, ...Store.getLeaderboard()];
      const avgScore = allScores.length
        ? (
            allScores.reduce((sum, x) => sum + Number(x.stars || 0), 0) /
            allScores.length
          ).toFixed(1)
        : "0.0";

      container.innerHTML = `
        <h3 class="text-xl font-extrabold text-purple-950 mb-4">📊 ภาพรวมระบบ (Dashboard Overview)</h3>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          <div class="bg-white border-2 border-purple-200 rounded-2xl p-4 shadow-sm">
            <div class="text-xs font-bold text-slate-500">จำนวนห้องอบรมทั้งหมด</div>
            <div class="text-3xl font-extrabold text-purple-800 mt-1">${rooms.length}</div>
          </div>
          <div class="bg-white border-2 border-sky-200 rounded-2xl p-4 shadow-sm">
            <div class="text-xs font-bold text-slate-500">ผู้เข้าร่วมในห้องอบรม</div>
            <div class="text-3xl font-extrabold text-sky-700 mt-1">${participants.length}</div>
          </div>
          <div class="bg-white border-2 border-amber-200 rounded-2xl p-4 shadow-sm">
            <div class="text-xs font-bold text-slate-500">คะแนนเฉลี่ยรวม</div>
            <div class="text-3xl font-extrabold text-amber-600 mt-1">⭐ ${avgScore}</div>
          </div>
          <div class="bg-white border-2 border-indigo-200 rounded-2xl p-4 shadow-sm">
            <div class="text-xs font-bold text-slate-500">ทำ PRE-TEST แล้ว</div>
            <div class="text-3xl font-extrabold text-indigo-700 mt-1">${preAttempts.length} คน</div>
          </div>
          <div class="bg-white border-2 border-emerald-200 rounded-2xl p-4 shadow-sm">
            <div class="text-xs font-bold text-slate-500">ทำ POST-TEST แล้ว</div>
            <div class="text-3xl font-extrabold text-emerald-700 mt-1">${postAttempts.length} คน</div>
          </div>
          <div class="bg-white border-2 border-pink-200 rounded-2xl p-4 shadow-sm">
            <div class="text-xs font-bold text-slate-500">จำนวนรีวิวความพึงพอใจ</div>
            <div class="text-3xl font-extrabold text-pink-600 mt-1">${reviews.length} รายการ</div>
          </div>
        </div>

        <div class="mt-6 bg-white border-2 border-purple-200 rounded-2xl p-4">
          <h4 class="font-extrabold text-purple-950 mb-2">🚀 ทางลัดการเริ่มกิจกรรมอบรม</h4>
          <p class="text-xs text-slate-600 mb-3">
            คุณสามารถใช้ห้องทดสอบเริ่มต้น <strong>PIN: 1234</strong> หรือสร้างห้องใหม่ในเมนู <strong>Game Room Management</strong> จากนั้นไปที่เมนู <strong>Activity Control</strong> เพื่อกดเริ่มรอบ PRE-TEST หรือ POST-TEST
          </p>
          <div class="flex flex-wrap gap-2">
            <button id="ovGoRooms" class="px-4 py-2 rounded-xl bg-purple-700 text-white text-xs font-extrabold">+ สร้าง / จัดการห้องอบรม</button>
            <button id="ovGoActivity" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold">🎮 ไปที่แผงควบคุมเริ่มกิจกรรม</button>
          </div>
        </div>
      `;
      document.getElementById("ovGoRooms").onclick = () => {
        activeAdminTab = "rooms";
        updateAdminNavStyles();
        renderAdminTabContent();
      };
      document.getElementById("ovGoActivity").onclick = () => {
        activeAdminTab = "activity";
        updateAdminNavStyles();
        renderAdminTabContent();
      };
    } else if (activeAdminTab === "rooms") {

    /* -------------------- MENU 2: GAME ROOM MANAGEMENT -------------------- */
      container.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 class="text-xl font-extrabold text-purple-950">🏫 จัดการห้องอบรม (Game Room Management)</h3>
        </div>

        <div class="bg-white border-2 border-purple-300 rounded-2xl p-4 mb-5 shadow-sm">
          <h4 class="font-extrabold text-sm text-purple-900 mb-3">+ สร้างห้องอบรมใหม่</h4>
          <div class="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div class="sm:col-span-3">
              <label class="text-xs font-bold text-slate-700">รหัสห้อง (4-6 หลัก)</label>
              <div class="flex gap-1 mt-1">
                <input id="newRoomPin" type="text" inputmode="numeric" maxlength="6" placeholder="เช่น 2569" class="w-full px-3 py-2 rounded-xl border border-purple-300 text-sm font-extrabold" />
                <button id="btnGenRandomPin" type="button" class="px-2.5 py-2 rounded-xl bg-amber-300 text-purple-950 text-xs font-extrabold" title="สุ่มรหัสอัตโนมัติ">🎲</button>
              </div>
            </div>
            <div class="sm:col-span-5">
              <label class="text-xs font-bold text-slate-700">ชื่อกิจกรรมอบรม</label>
              <input id="newRoomTitle" type="text" placeholder="เช่น อบรมการสืบค้นฐานข้อมูลวิจัย" class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-sm font-bold" />
            </div>
            <div class="sm:col-span-4">
              <label class="text-xs font-bold text-slate-700">เลือกด่านที่ใช้</label>
              <select id="newRoomStage" class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-sm font-bold bg-white">
                ${stages.map((s) => `<option value="${s.id}">${s.name}</option>`).join("")}
              </select>
            </div>
            <div class="sm:col-span-8">
              <label class="text-xs font-bold text-slate-700">รายละเอียดกิจกรรม</label>
              <input id="newRoomDesc" type="text" placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)" class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-sm" />
            </div>
            <div class="sm:col-span-4">
              <label class="text-xs font-bold text-slate-700">วันที่จัดกิจกรรม</label>
              <input id="newRoomDate" type="date" value="${new Date().toISOString().slice(0, 10)}" class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-sm font-bold" />
            </div>
          </div>
          <p id="roomCreateError" class="hidden text-xs font-bold text-rose-600 mt-2"></p>
          <div class="mt-3 flex justify-end">
            <button id="btnCreateRoom" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow">
              สร้างห้องอบรม
            </button>
          </div>
        </div>

        <div class="flex flex-col gap-3">
          ${rooms
            .map((r) => {
              const st = stages.find((s) => s.id === r.stageId);
              const rParts = participants.filter(
                (p) => p.room_id === r.room_id,
              );
              return `
              <div class="bg-white border-2 ${r.isOpen ? "border-purple-200" : "border-slate-300 opacity-75"} rounded-2xl p-4 shadow-sm">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="px-3 py-0.5 rounded-full bg-purple-800 text-white text-xs font-extrabold tracking-wider">PIN: ${r.pin}</span>
                      <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${r.isOpen ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}">
                        ${r.isOpen ? "เปิดห้องอยู่" : "ปิดห้องแล้ว"}
                      </span>
                      <span class="text-xs font-bold text-slate-500">👥 ${rParts.length} คน</span>
                    </div>
                    <h4 class="font-extrabold text-base text-purple-950 mt-1">${r.title}</h4>
                    <p class="text-xs text-slate-600">ด่าน: <strong>${st ? st.name : r.stageId}</strong> • วันที่จัด: ${r.eventDate || r.createdAt}</p>
                    <div class="mt-1.5 flex gap-2 text-[11px] font-bold">
                      <span class="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">PRE-TEST: ${r.preStatus}</span>
                      <span class="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">POST-TEST: ${r.postStatus}</span>
                    </div>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    <button data-room-act="control" data-id="${r.room_id}" class="px-3 py-1.5 rounded-xl bg-purple-700 text-white text-xs font-bold">🎮 ควบคุมรอบ</button>
                    <button data-room-act="toggle" data-id="r.roomid"class="px-3py-1.5rounded-xlbg-amber-200text-amber-950text-xsfont-bold">{r.isOpen ? "ปิดห้อง" : "เปิดห้อง"}</button>
                    <button data-room-act="delete" data-id="${r.room_id}" class="px-3 py-1.5 rounded-xl bg-rose-100 text-rose-800 text-xs font-bold">ลบ</button>
                  </div>
                </div>
              </div>
            `;
            })
            .join("")}
        </div>
      `;

      document.getElementById("btnGenRandomPin").onclick = () => {
        let pin;
        do {
          pin = String(Math.floor(1000 + Math.random() * 9000));
        } while (Store.findRoomByPin(pin));
        document.getElementById("newRoomPin").value = pin;
      };

      document.getElementById("btnCreateRoom").onclick = () => {
        const pin = document.getElementById("newRoomPin").value.trim();
        const title = document.getElementById("newRoomTitle").value.trim();
        const stageId = document.getElementById("newRoomStage").value;
        const description = document.getElementById("newRoomDesc").value.trim();
        const eventDate = document.getElementById("newRoomDate").value;
        const errEl = document.getElementById("roomCreateError");

        if (!/^\d{4,6}$/.test(pin)) {
          errEl.textContent = "รหัสห้องต้องเป็นตัวเลข 4-6 หลักเท่านั้น";
          errEl.classList.remove("hidden");
          return;
        }
        if (Store.findRoomByPin(pin)) {
          errEl.textContent =
            "รหัสห้องนี้ซ้ำกับห้องที่มีอยู่แล้ว กรุณาใช้รหัสอื่น";
          errEl.classList.remove("hidden");
          return;
        }
        if (!title) {
          errEl.textContent = "กรุณากรอกชื่อกิจกรรมอบรม";
          errEl.classList.remove("hidden");
          return;
        }

        const updated = Store.getRooms();
        const newRoom = {
          room_id: "room_" + Date.now(),
          pin,
          title,
          description,
          stageId,
          isOpen: true,
          preStatus: "READY",
          postStatus: "LOCKED",
          createdAt: new Date().toISOString().slice(0, 10),
          eventDate,
        };
        updated.unshift(newRoom);
        Store.saveRooms(updated);
        adminSelectedRoomId = newRoom.room_id;
        renderAdminTabContent();
      };

      container.querySelectorAll("[data-room-act]").forEach((btn) => {
        btn.onclick = () => {
          const id = btn.dataset.id;
          const act = btn.dataset.roomAct;
          const list = Store.getRooms();
          const idx = list.findIndex((x) => x.room_id === id);
          if (idx < 0) return;

          if (act === "control") {
            adminSelectedRoomId = id;
            activeAdminTab = "activity";
            updateAdminNavStyles();
            renderAdminTabContent();
          } else if (act === "toggle") {
            list[idx].isOpen = !list[idx].isOpen;
            Store.saveRooms(list);
            renderAdminTabContent();
          } else if (act === "delete") {
            showCustomConfirm({
              title: "ยืนยันการลบห้องอบรม",
              message: `ต้องการลบห้อง PIN list[idx].pin({list[idx].title}) ใช่หรือไม่?`,
              onConfirm: () => {
                list.splice(idx, 1);
                Store.saveRooms(list);
                renderAdminTabContent();
              },
            });
          }
        };
      });
    } else if (activeAdminTab === "activity") {

    /* -------------------- MENU 3: ACTIVITY CONTROL -------------------- */
      const room =
        rooms.find((r) => r.room_id === adminSelectedRoomId) || rooms[0];
      if (!room) {
        container.innerHTML = `<p class="text-sm font-bold text-slate-600">ยังไม่มีห้องอบรม กรุณาสร้างห้องก่อน</p>`;
        return;
      }
      adminSelectedRoomId = room.room_id;
      const roomParts = participants.filter((p) => p.room_id === room.room_id);
      const preCount = attempts.filter(
        (a) => a.room_id === room.room_id && a.activityType === "PRE",
      ).length;
      const postCount = attempts.filter(
        (a) => a.room_id === room.room_id && a.activityType === "POST",
      ).length;

      container.innerHTML = `
        <h3 class="text-xl font-extrabold text-purple-950 mb-4">🎮 ควบคุมกิจกรรมอบรม (Activity Control)</h3>

        <div class="bg-white border-2 border-purple-200 rounded-2xl p-4 mb-4">
          <label class="text-xs font-bold text-purple-900">เลือกห้องอบรมที่ต้องการควบคุม:</label>
          <select id="actRoomSelect" class="mt-1 w-full px-3.5 py-2.5 rounded-xl border-2 border-purple-300 font-extrabold text-sm text-purple-950 bg-white">
            ${rooms.map((r) => `<option value="${r.room_id}" ${r.room_id === room.room_id ? "selected" : ""}>PIN ${r.pin} — ${r.title}</option>`).join("")}
          </select>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <!-- PRE-TEST CARD -->
          <div class="bg-indigo-50 border-2 border-indigo-300 rounded-2xl p-4 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between">
                <span class="px-3 py-1 rounded-full bg-indigo-700 text-white text-xs font-extrabold">ช่วงที่ 1: PRE-TEST</span>
                <span class="text-xs font-extrabold text-indigo-900">สถานะ: ${room.preStatus}</span>
              </div>
              <p class="text-xs text-slate-700 mt-2">
                แบบทดสอบก่อนเข้ารับการอบรม ผู้เข้าร่วม 1 คนทำได้ 1 ครั้งต่อห้อง (ทำแล้ว preCount/{roomParts.length} คน)
              </p>
            </div>
            <div class="mt-4 flex flex-wrap gap-2">
              <button id="btnStartPre" class="btn-3d flex-1 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow">
                🚀 เริ่มรอบ PRE-TEST
              </button>
              <button id="btnCompletePre" class="py-2.5 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                ✓ ปิดรอบ PRE / ปลดล็อก POST
              </button>
              <button id="btnCancelPre" class="py-2.5 px-3 rounded-xl bg-rose-200 text-rose-900 text-xs font-bold">
                ยกเลิกรอบ
              </button>
            </div>
          </div>

          <!-- POST-TEST CARD -->
          <div class="bg-amber-50 border-2 border-amber-400 rounded-2xl p-4 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between">
                <span class="px-3 py-1 rounded-full bg-amber-500 text-purple-950 text-xs font-extrabold">ช่วงที่ 2: POST-TEST</span>
                <span class="text-xs font-extrabold text-amber-900">สถานะ: ${room.postStatus}</span>
              </div>
              <p class="text-xs text-slate-700 mt-2">
                แบบทดสอบหลังเข้ารับการอบรม (เริ่มได้หลังจากมีผล PRE-TEST แล้วเท่านั้น • ทำแล้ว postCount/{roomParts.length} คน)
              </p>
            </div>
            <div class="mt-4 flex flex-wrap gap-2">
              <button id="btnStartPost" ${preCount === 0 ? "disabled" : ""} class="btn-3d flex-1 py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-purple-950 text-xs font-extrabold shadow disabled:opacity-45 disabled:cursor-not-allowed">
                🎓 เริ่มรอบ POST-TEST
              </button>
              <button id="btnCancelPost" class="py-2.5 px-3 rounded-xl bg-rose-200 text-rose-900 text-xs font-bold">
                ยกเลิกรอบ
              </button>
            </div>
          </div>
        </div>

        <div class="bg-white border-2 border-purple-200 rounded-2xl p-4">
          <div class="flex items-center justify-between mb-3">
            <h4 class="font-extrabold text-sm text-purple-950">👥 สถานะผู้เข้าร่วมในห้อง PIN room.pin({roomParts.length} คน)</h4>
            <span class="text-xs font-bold text-emerald-700">ผู้เล่นใน Lobby จะเริ่มเกมทันทีเมื่อกดปุ่มเริ่ม</span>
          </div>
          ${
            roomParts.length === 0
              ? `<p class="text-xs text-slate-400 py-4 text-center">ยังไม่มีผู้เล่นเข้าห้องนี้ (สามารถเปิดหน้าแรก เลือกโหมด Room Code กรอกชื่อ และรหัส ${room.pin} เพื่อทดสอบได้)</p>`
              : `<div class="overflow-x-auto">
                <table class="w-full text-left text-xs">
                  <thead>
                    <tr class="border-b border-slate-200 text-slate-600">
                      <th class="py-2 px-2">ชื่อผู้เล่น</th>
                      <th class="py-2 px-2">สถานะปัจจุบัน</th>
                      <th class="py-2 px-2 text-right">PRE-TEST</th>
                      <th class="py-2 px-2 text-right">POST-TEST</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 font-semibold">
                    ${roomParts
                      .map((pt) => {
                        const preRec = attempts.find(
                          (a) =>
                            a.room_id === room.room_id &&
                            a.participant_id === pt.participant_id &&
                            a.activityType === "PRE",
                        );
                        const postRec = attempts.find(
                          (a) =>
                            a.room_id === room.room_id &&
                            a.participant_id === pt.participant_id &&
                            a.activityType === "POST",
                        );
                        return `
                        <tr>
                          <td class="py-2 px-2 font-bold text-purple-950">${pt.name}</td>
                          <td class="py-2 px-2"><span class="px-2 py-0.5 rounded bg-purple-100 text-purple-800">${pt.status}</span></td>
                          <td class="py-2 px-2 text-right font-bold ${preRec ? "text-indigo-700" : "text-slate-400"}">${preRec ? `⭐ ${preRec.stars}` : "ยังไม่ทำ"}</td>
                          <td class="py-2 px-2 text-right font-bold ${postRec ? "text-emerald-700" : "text-slate-400"}">${postRec ? `⭐ ${postRec.stars}` : "ยังไม่ทำ"}</td>
                        </tr>
                      `;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>`
          }
        </div>
      `;

      document.getElementById("actRoomSelect").onchange = (e) => {
        adminSelectedRoomId = e.target.value;
        renderAdminTabContent();
      };

      document.getElementById("btnStartPre").onclick = () => {
        showCustomConfirm({
          icon: "🚀",
          title: "ยืนยันการเริ่มรอบ PRE-TEST",
          message: `ต้องการสร้าง Session และส่งคำสั่งเริ่ม PRE-TEST ไปยังผู้เล่นในห้อง PIN ${room.pin} พร้อมกันใช่หรือไม่?`,
          onConfirm: () => {
            const list = Store.getRooms();
            const target = list.find((r) => r.room_id === room.room_id);
            const newSessionId = "sess_pre_" + Date.now();
            target.preStatus = "ACTIVE";
            Store.saveRooms(list);

            const sessions = Store.getSessions();
            sessions.push({
              session_id: newSessionId,
              room_id: room.room_id,
              activityType: "PRE",
              status: "ACTIVE",
              startedAt: new Date().toISOString(),
            });
            Store.saveSessions(sessions);

            if (Game.state === "LOBBY" && currentLobbyRoomId === room.room_id) {
              if (
                !Store.hasCompletedSessionType(
                  room.room_id,
                  currentLobbyParticipantId,
                  "PRE",
                )
              ) {
                startSynchronizedCountdown(room.stageId, {
                  activityType: "PRE",
                  roomId: room.room_id,
                  sessionId: newSessionId,
                  participantId: currentLobbyParticipantId,
                });
                return;
              }
            }
            renderAdminTabContent();
          },
        });
      };

      document.getElementById("btnCompletePre").onclick = () => {
        const list = Store.getRooms();
        const target = list.find((r) => r.room_id === room.room_id);
        target.preStatus = "COMPLETED";
        target.postStatus = "READY";
        Store.saveRooms(list);
        renderAdminTabContent();
      };

      document.getElementById("btnCancelPre").onclick = () => {
        const list = Store.getRooms();
        const target = list.find((r) => r.room_id === room.room_id);
        target.preStatus = "CANCELLED";
        Store.saveRooms(list);
        renderAdminTabContent();
      };

      document.getElementById("btnStartPost").onclick = () => {
        showCustomConfirm({
          icon: "🎓",
          title: "ยืนยันการเริ่มรอบ POST-TEST",
          message: `ต้องการส่งคำสั่งเริ่ม POST-TEST ให้ผู้เข้าร่วมห้อง PIN ${room.pin} ใช่หรือไม่?`,
          onConfirm: () => {
            const list = Store.getRooms();
            const target = list.find((r) => r.room_id === room.room_id);
            const newSessionId = "sess_post_" + Date.now();
            target.preStatus = "COMPLETED";
            target.postStatus = "ACTIVE";
            Store.saveRooms(list);

            const sessions = Store.getSessions();
            sessions.push({
              session_id: newSessionId,
              room_id: room.room_id,
              activityType: "POST",
              status: "ACTIVE",
              startedAt: new Date().toISOString(),
            });
            Store.saveSessions(sessions);

            if (Game.state === "LOBBY" && currentLobbyRoomId === room.room_id) {
              const donePre = Store.hasCompletedSessionType(
                room.room_id,
                currentLobbyParticipantId,
                "PRE",
              );
              const donePost = Store.hasCompletedSessionType(
                room.room_id,
                currentLobbyParticipantId,
                "POST",
              );
              if (donePre && !donePost) {
                startSynchronizedCountdown(room.stageId, {
                  activityType: "POST",
                  roomId: room.room_id,
                  sessionId: newSessionId,
                  participantId: currentLobbyParticipantId,
                });
                return;
              }
            }
            renderAdminTabContent();
          },
        });
      };

      document.getElementById("btnCancelPost").onclick = () => {
        const list = Store.getRooms();
        const target = list.find((r) => r.room_id === room.room_id);
        target.postStatus = "CANCELLED";
        Store.saveRooms(list);
        renderAdminTabContent();
      };
    } else if (activeAdminTab === "players") {

    /* -------------------- MENU 4: PLAYER MANAGEMENT -------------------- */
      container.innerHTML = `
        <h3 class="text-xl font-extrabold text-purple-950 mb-4">👥 จัดการรายชื่อผู้เข้าร่วม (Player Management)</h3>
        <div class="bg-white border-2 border-purple-200 rounded-2xl p-4 overflow-x-auto">
          <table class="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr class="border-b-2 border-purple-100 text-purple-800">
                <th class="py-2 px-2">ชื่อผู้เล่น</th>
                <th class="py-2 px-2">ห้องอบรม</th>
                <th class="py-2 px-2">สถานะ</th>
                <th class="py-2 px-2 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 font-semibold">
              ${
                participants.length === 0
                  ? `<tr><td colspan="4" class="py-6 text-center text-slate-400">ยังไม่มีรายชื่อผู้เล่นในห้องอบรม</td></tr>`
                  : participants
                      .map((pt) => {
                        const rm = rooms.find((r) => r.room_id === pt.room_id);
                        return `
                      <tr>
                        <td class="py-2 px-2 font-bold text-purple-950">${pt.name}</td>
                        <td class="py-2 px-2 text-xs text-slate-600">${rm ? `PIN ${rm.pin}: ${rm.title}` : pt.room_id}</td>
                        <td class="py-2 px-2"><span class="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-xs">${pt.status}</span></td>
                        <td class="py-2 px-2 text-right">
                          <button data-del-part="${pt.participant_id}" class="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 text-xs font-bold hover:bg-rose-200">ลบชื่อ</button>
                        </td>
                      </tr>
                    `;
                      })
                      .join("")
              }
            </tbody>
          </table>
        </div>
      `;
      container.querySelectorAll("[data-del-part]").forEach((btn) => {
        btn.onclick = () => {
          const pid = btn.dataset.delPart;
          showCustomConfirm({
            title: "ลบรายชื่อผู้เข้าร่วม",
            message: "ต้องการลบผู้เข้าร่วมคนนี้ออกจากรายการห้องอบรมใช่หรือไม่?",
            onConfirm: () => {
              Store.saveParticipants(
                Store.getParticipants().filter((x) => x.participant_id !== pid),
              );
              renderAdminTabContent();
            },
          });
        };
      });
    } else if (activeAdminTab === "stages") {

    /* -------------------- MENU 5: STAGE MANAGEMENT -------------------- */
      const themeNames = {
        opac: "🔍 OPAC Detective (สืบสวนลึกลับ + แว่นขยาย)",
        explorer: "📚 Library Explorer (ห้องสมุดพาสเทลอบอุ่น)",
        haunted: "👻 Smart Study Challenge (ห้องสมุดผีสิงยามค่ำคืน)",
        master: "👑 The Library Master (ห้องสมุดแฟนตาซีสีทอง)",
      };

      container.innerHTML = `
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-xl font-extrabold text-purple-950">🗺️ จัดการด่านผจญภัย (Stage Management)</h3>
          <button id="btnAdminNewStage" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold shadow">+ เพิ่มด่านใหม่</button>
        </div>

        <div id="stageEditorBox" class="hidden bg-white border-2 border-purple-400 rounded-2xl p-4 mb-4">
          <h4 id="stageEditorTitle" class="font-extrabold text-purple-950 mb-2">เพิ่มด่านใหม่</h4>
          <input type="hidden" id="stEditId" />
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="text-xs font-bold text-slate-700">ชื่อด่าน</label>
              <input id="stEditName" type="text" placeholder="เช่น Digital Research นักวิจัยยุคดิจิทัล" class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-sm font-bold" />
            </div>
            <div>
              <label class="text-xs font-bold text-slate-700">เลือกธีมฉากหลัง 3D</label>
              <select id="stEditTheme" class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-sm font-bold bg-white">
                <option value="opac">ธีม 1: OPAC Detective (สืบสวนลึกลับ + แว่นขยาย)</option>
                <option value="explorer">ธีม 2: Library Explorer (ห้องสมุดพาสเทลอบอุ่น)</option>
                <option value="haunted">ธีม 3: Smart Study Challenge (ห้องสมุดผีสิงยามค่ำคืน)</option>
                <option value="master">ธีม 4: The Library Master (ห้องสมุดแฟนตาซีสีทอง)</option>
              </select>
            </div>
          </div>
          <label class="mt-3 inline-flex items-center gap-2 text-xs font-bold text-purple-900 cursor-pointer">
            <input id="stEditRandom" type="checkbox" class="w-4 h-4 accent-purple-700" />
            สุ่มลำดับคำถามเมื่อเริ่มเล่นด่านนี้
          </label>
          <div class="mt-3 flex justify-end gap-2">
            <button id="btnCancelStEdit" class="px-3 py-1.5 rounded-xl bg-slate-200 text-xs font-bold">ยกเลิก</button>
            <button id="btnSaveStEdit" class="px-4 py-1.5 rounded-xl bg-purple-700 text-white text-xs font-extrabold">บันทึกด่าน</button>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3">
          ${stages
            .map((st, idx) => {
              const qCount = Store.getStageQuestions(st.id).filter(
                (q) => q.active !== false,
              ).length;
              return `
              <div class="bg-white border-2 border-purple-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 text-xs font-extrabold">ด่านที่ ${idx + 1}</span>
                    <span class="text-xs font-bold text-amber-700">📖 คำถามที่เปิดใช้: ${qCount} ข้อ</span>
                    ${st.randomize ? `<span class="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[11px] font-bold">🔀 สุ่มข้อ</span>` : ""}
                  </div>
                  <h4 class="font-extrabold text-base text-purple-950 mt-1">${st.name}</h4>
                  <p class="text-xs text-slate-500">ธีม: ${themeNames[st.theme] || st.theme}</p>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <button data-st-act="questions" data-id="${st.id}" class="px-3 py-1.5 rounded-xl bg-purple-700 text-white text-xs font-bold">📚 คลังข้อสอบ</button>
                  <button data-st-act="edit" data-id="${st.id}" class="px-3 py-1.5 rounded-xl bg-amber-200 text-amber-950 text-xs font-bold">✏️ แก้ไข</button>
                  <button data-st-act="up" data-idx="${idx}" ${idx === 0 ? "disabled" : ""} class="px-2.5 py-1.5 rounded-xl bg-slate-200 text-xs font-bold disabled:opacity-40">▲</button>
                  <button data-st-act="down" data-idx="${idx}" ${idx === stages.length - 1 ? "disabled" : ""} class="px-2.5 py-1.5 rounded-xl bg-slate-200 text-xs font-bold disabled:opacity-40">▼</button>
                  ${stages.length > 1 ? `<button data-st-act="delete" data-id="${st.id}" class="px-2.5 py-1.5 rounded-xl bg-rose-100 text-rose-700 text-xs font-bold">ลบ</button>` : ""}
                </div>
              </div>
            `;
            })
            .join("")}
        </div>
      `;

      const edBox = document.getElementById("stageEditorBox");
      document.getElementById("btnAdminNewStage").onclick = () => {
        document.getElementById("stageEditorTitle").textContent =
          "เพิ่มด่านใหม่";
        document.getElementById("stEditId").value = "";
        document.getElementById("stEditName").value = "";
        document.getElementById("stEditTheme").value = "explorer";
        document.getElementById("stEditRandom").checked = false;
        edBox.classList.remove("hidden");
      };
      document.getElementById("btnCancelStEdit").onclick = () =>
        edBox.classList.add("hidden");
      document.getElementById("btnSaveStEdit").onclick = () => {
        const id = document.getElementById("stEditId").value;
        const name = document.getElementById("stEditName").value.trim();
        const theme = document.getElementById("stEditTheme").value;
        const randomize = document.getElementById("stEditRandom").checked;
        if (!name) return;

        const list = Store.getStages();
        if (id) {
          const item = list.find((s) => s.id === id);
          if (item) {
            item.name = name;
            item.theme = theme;
            item.randomize = randomize;
          }
        } else {
          const newId = "stage_" + Date.now();
          list.push({ id: newId, name, theme, randomize });
          Store.saveStageQuestions(newId, [
            {
              id: "q_init_" + Date.now(),
              active: true,
              stars: 10,
              image: "",
              question: `คำถามเริ่มต้นสำหรับด่าน "${name}" — สำนักหอสมุด ม.บูรพา ตั้งอยู่ที่วิทยาเขตหลักใด?`,
              options: [
                "วิทยาเขตบางแสน จ.ชลบุรี",
                "วิทยาเขตเชียงใหม่",
                "วิทยาเขตหาดใหญ่",
                "วิทยาเขตขอนแก่น",
              ],
              correctIndex: 0,
              explanation:
                "สำนักหอสมุด มหาวิทยาลัยบูรพา ตั้งอยู่ที่วิทยาเขตบางแสน จังหวัดชลบุรี",
            },
          ]);
        }
        Store.saveStages(list);
        edBox.classList.add("hidden");
        renderAdminTabContent();
      };

      container.querySelectorAll("[data-st-act]").forEach((btn) => {
        btn.onclick = () => {
          const act = btn.dataset.stAct;
          const id = btn.dataset.id;
          const idx = Number(btn.dataset.idx);
          const list = Store.getStages();

          if (act === "questions") {
            adminSelectedStageId = id;
            activeAdminTab = "questions";
            updateAdminNavStyles();
            renderAdminTabContent();
          } else if (act === "edit") {
            const target = list.find((s) => s.id === id);
            if (!target) return;
            document.getElementById("stageEditorTitle").textContent =
              "แก้ไขข้อมูลด่าน";
            document.getElementById("stEditId").value = target.id;
            document.getElementById("stEditName").value = target.name;
            document.getElementById("stEditTheme").value = target.theme;
            document.getElementById("stEditRandom").checked =
              !!target.randomize;
            edBox.classList.remove("hidden");
          } else if (act === "up" && idx > 0) {
            [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
            Store.saveStages(list);
            renderAdminTabContent();
          } else if (act === "down" && idx < list.length - 1) {
            [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
            Store.saveStages(list);
            renderAdminTabContent();
          } else if (act === "delete") {
            showCustomConfirm({
              title: "ยืนยันการลบด่าน",
              message: "ต้องการลบด่านนี้ออกจากระบบใช่หรือไม่?",
              onConfirm: () => {
                Store.saveStages(list.filter((s) => s.id !== id));
                renderAdminTabContent();
              },
            });
          }
        };
      });
    } else if (activeAdminTab === "questions") {

    /* -------------------- MENU 6: QUESTION BANK -------------------- */
      const currentSt =
        stages.find((s) => s.id === adminSelectedStageId) || stages[0];
      adminSelectedStageId = currentSt.id;
      const qList = Store.getStageQuestions(currentSt.id);

      container.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 class="text-xl font-extrabold text-purple-950">📚 คลังข้อสอบ (Question Bank)</h3>
          <div class="flex flex-wrap gap-2">
            <button id="btnAddQuestion" class="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold shadow">+ เพิ่มคำถามใหม่</button>
            <button id="btnExportQJson" class="px-3 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold">📤 Export JSON</button>
            <label class="px-3 py-2 rounded-xl bg-amber-400 text-purple-950 text-xs font-extrabold cursor-pointer">
              📥 Import JSON
              <input id="inputImportQJson" type="file" accept=".json" class="hidden" />
            </label>
          </div>
        </div>

        <div class="bg-white border-2 border-purple-200 rounded-2xl p-3.5 mb-4">
          <label class="text-xs font-bold text-purple-900">เลือกด่านที่ต้องการจัดการคำถาม:</label>
          <select id="qbStageSelect" class="mt-1 w-full px-3.5 py-2 rounded-xl border-2 border-purple-300 font-extrabold text-sm text-purple-950 bg-white">
            ${stages.map((s) => `<option value="${s.id}" s.id===currentSt.id?"selected":"">{s.name}</option>`).join("")}
          </select>
        </div>

        <!-- Question Editor Form -->
        <div id="questionFormModal" class="hidden bg-white border-2 border-purple-500 rounded-2xl p-4 mb-4 shadow-md">
          <h4 id="qfTitle" class="font-extrabold text-purple-950 mb-3">เพิ่มคำถามใหม่</h4>
          <input type="hidden" id="qfId" />
          <div class="flex flex-col gap-2.5">
            <div>
              <label class="text-xs font-bold text-slate-700">โจทย์คำถาม</label>
              <textarea id="qfQuestion" rows="2" class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-sm font-bold"></textarea>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label class="text-xs font-bold text-slate-700">ตัวเลือก ก. (0)</label>
                <input id="qfOpt0" type="text" class="mt-1 w-full px-3 py-1.5 rounded-xl border border-purple-300 text-sm" />
              </div>
              <div>
                <label class="text-xs font-bold text-slate-700">ตัวเลือก ข. (1)</label>
                <input id="qfOpt1" type="text" class="mt-1 w-full px-3 py-1.5 rounded-xl border border-purple-300 text-sm" />
              </div>
              <div>
                <label class="text-xs font-bold text-slate-700">ตัวเลือก ค. (2)</label>
                <input id="qfOpt2" type="text" class="mt-1 w-full px-3 py-1.5 rounded-xl border border-purple-300 text-sm" />
              </div>
              <div>
                <label class="text-xs font-bold text-slate-700">ตัวเลือก ง. (3)</label>
                <input id="qfOpt3" type="text" class="mt-1 w-full px-3 py-1.5 rounded-xl border border-purple-300 text-sm" />
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label class="text-xs font-bold text-slate-700">คำตอบที่ถูกต้อง</label>
                <select id="qfCorrect" class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-sm font-bold bg-white">
                  <option value="0">ก. (ตัวเลือกที่ 1)</option>
                  <option value="1">ข. (ตัวเลือกที่ 2)</option>
                  <option value="2">ค. (ตัวเลือกที่ 3)</option>
                  <option value="3">ง. (ตัวเลือกที่ 4)</option>
                </select>
              </div>
              <div>
                <label class="text-xs font-bold text-slate-700">คะแนนดาว (Stars)</label>
                <input id="qfStars" type="number" min="1" max="100" value="10" class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-sm font-bold" />
              </div>
              <div>
                <label class="text-xs font-bold text-slate-700">URL รูปประกอบ (ถ้ามี)</label>
                <input id="qfImage" type="text" placeholder="https://..." class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-sm" />
              </div>
            </div>
            <div>
              <label class="text-xs font-bold text-slate-700">คำอธิบายเฉลย (Explanation)</label>
              <textarea id="qfExplanation" rows="2" class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-sm"></textarea>
            </div>
          </div>
          <div class="mt-3 flex justify-end gap-2">
            <button id="btnCancelQf" class="px-4 py-2 rounded-xl bg-slate-200 text-xs font-bold">ยกเลิก</button>
            <button id="btnSaveQf" class="px-5 py-2 rounded-xl bg-purple-700 text-white text-xs font-extrabold">บันทึกคำถาม</button>
          </div>
        </div>

        <div class="flex flex-col gap-2.5">
          ${qList
            .map(
              (q, idx) => `
            <div class="bg-white border-2 ${q.active !== false ? "border-purple-200" : "border-slate-300 opacity-60"} rounded-2xl p-3.5">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div class="flex-1">
                  <div class="flex items-center gap-2">
                    <span class="px-2 py-0.5 rounded bg-purple-100 text-purple-900 text-xs font-extrabold">ข้อที่ ${idx + 1}</span>
                    <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-bold">⭐ ${q.stars}</span>
                    <span class="px-2 py-0.5 rounded text-[11px] font-bold ${q.active !== false ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}">
                      ${q.active !== false ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                    </span>
                  </div>
                  <p class="font-bold text-sm text-slate-900 mt-1.5">${q.question}</p>
                  <p class="text-xs text-emerald-700 font-bold mt-1">✓ เฉลย: ${["ก.", "ข.", "ค.", "ง."][q.correctIndex]} ${q.options[q.correctIndex]}</p>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <button data-q-act="preview" data-idx="${idx}" class="px-2.5 py-1.5 rounded-xl bg-sky-100 text-sky-900 text-xs font-bold">👁️ ทดสอบแสดงผล</button>
                  <button data-q-act="edit" data-idx="${idx}" class="px-2.5 py-1.5 rounded-xl bg-amber-200 text-amber-950 text-xs font-bold">✏️ แก้ไข</button>
                  <button data-q-act="toggle" data-idx="idx"class="px-2.5py-1.5rounded-xlbg-slate-200text-slate-800text-xsfont-bold">{q.active !== false ? "ปิดใช้" : "เปิดใช้"}</button>
                  <button data-q-act="delete" data-idx="${idx}" class="px-2.5 py-1.5 rounded-xl bg-rose-100 text-rose-700 text-xs font-bold">ลบ</button>
                </div>
              </div>
            </div>
          `,
            )
            .join("")}
        </div>
      `;

      document.getElementById("qbStageSelect").onchange = (e) => {
        adminSelectedStageId = e.target.value;
        renderAdminTabContent();
      };

      const qfBox = document.getElementById("questionFormModal");
      AdminEnhancements.setupQuestionImageUploader({ urlInputSelector: "#qfImage" });
      document.getElementById("btnAddQuestion").onclick = () => {
        document.getElementById("qfTitle").textContent = "เพิ่มคำถามใหม่";
        document.getElementById("qfId").value = "";
        document.getElementById("qfQuestion").value = "";
        document.getElementById("qfOpt0").value = "";
        document.getElementById("qfOpt1").value = "";
        document.getElementById("qfOpt2").value = "";
        document.getElementById("qfOpt3").value = "";
        document.getElementById("qfCorrect").value = "0";
        document.getElementById("qfStars").value = "10";
        document.getElementById("qfImage").value = "";
        document.getElementById("qfImage").dispatchEvent(new Event("input", { bubbles: true }));
        document.getElementById("qfExplanation").value = "";
        qfBox.classList.remove("hidden");
      };
      document.getElementById("btnCancelQf").onclick = () =>
        qfBox.classList.add("hidden");
      document.getElementById("btnSaveQf").onclick = () => {
        const qText = document.getElementById("qfQuestion").value.trim();
        const opts = [
          document.getElementById("qfOpt0").value.trim(),
          document.getElementById("qfOpt1").value.trim(),
          document.getElementById("qfOpt2").value.trim(),
          document.getElementById("qfOpt3").value.trim(),
        ];
        if (!qText || opts.some((o) => !o)) return;

        const qId = document.getElementById("qfId").value;
        const list = Store.getStageQuestions(currentSt.id);
        const payload = {
          id: qId || "q_" + Date.now(),
          active: true,
          question: qText,
          options: opts,
          correctIndex: Number(document.getElementById("qfCorrect").value),
          stars: Number(document.getElementById("qfStars").value) || 10,
          image: document.getElementById("qfImage").value.trim(),
          explanation: document.getElementById("qfExplanation").value.trim(),
        };

        if (qId) {
          const i = list.findIndex((x) => x.id === qId);
          if (i >= 0) {
            payload.active = list[i].active;
            list[i] = payload;
          }
        } else {
          list.push(payload);
        }
        Store.saveStageQuestions(currentSt.id, list);
        qfBox.classList.add("hidden");
        renderAdminTabContent();
      };

      container.querySelectorAll("[data-q-act]").forEach((btn) => {
        btn.onclick = () => {
          const act = btn.dataset.qAct;
          const idx = Number(btn.dataset.idx);
          const list = Store.getStageQuestions(currentSt.id);
          const item = list[idx];
          if (!item) return;

          if (act === "preview") {
            openQuizModal({ index: idx, questionData: item }, true);
          } else if (act === "edit") {
            document.getElementById("qfTitle").textContent =
              `แก้ไขคำถามข้อที่ ${idx + 1}`;
            document.getElementById("qfId").value = item.id;
            document.getElementById("qfQuestion").value = item.question;
            document.getElementById("qfOpt0").value = item.options[0] || "";
            document.getElementById("qfOpt1").value = item.options[1] || "";
            document.getElementById("qfOpt2").value = item.options[2] || "";
            document.getElementById("qfOpt3").value = item.options[3] || "";
            document.getElementById("qfCorrect").value = String(
              item.correctIndex,
            );
            document.getElementById("qfStars").value = String(item.stars || 10);
            document.getElementById("qfImage").value = item.image || "";
        document.getElementById("qfImage").dispatchEvent(new Event("input", { bubbles: true }));
            document.getElementById("qfExplanation").value =
              item.explanation || "";
            qfBox.classList.remove("hidden");
          } else if (act === "toggle") {
            item.active = item.active === false ? true : false;
            Store.saveStageQuestions(currentSt.id, list);
            renderAdminTabContent();
          } else if (act === "delete") {
            showCustomConfirm({
              title: "ยืนยันการลบคำถาม",
              message: `ต้องการลบคำถามข้อที่ ${idx + 1} ใช่หรือไม่?`,
              onConfirm: () => {
                list.splice(idx, 1);
                Store.saveStageQuestions(currentSt.id, list);
                renderAdminTabContent();
              },
            });
          }
        };
      });

      document.getElementById("btnExportQJson").onclick = () => {
        const blob = new Blob([JSON.stringify(qList, null, 2)], {
          type: "application/json",
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `questions_${currentSt.id}.json`;
        a.click();
      };

      document.getElementById("inputImportQJson").onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            if (Array.isArray(parsed)) {
              Store.saveStageQuestions(currentSt.id, parsed);
              renderAdminTabContent();
            }
          } catch (_) {}
        };
        reader.readAsText(file);
      };
    } else if (activeAdminTab === "reports") {

    /* -------------------- MENU 7: PRE-TEST / POST-TEST REPORTS -------------------- */
      const selRoomId = adminSelectedRoomId || rooms[0]?.room_id || "";
      const room = rooms.find((r) => r.room_id === selRoomId);
      const roomParts = participants.filter((p) => p.room_id === selRoomId);

      const rows = roomParts.map((pt) => {
        const pre = attempts.find(
          (a) =>
            a.room_id === selRoomId &&
            a.participant_id === pt.participant_id &&
            a.activityType === "PRE",
        );
        const post = attempts.find(
          (a) =>
            a.room_id === selRoomId &&
            a.participant_id === pt.participant_id &&
            a.activityType === "POST",
        );
        const preScore = pre ? Number(pre.stars) : null;
        const postScore = post ? Number(post.stars) : null;
        const diff =
          preScore !== null && postScore !== null ? postScore - preScore : null;
        const pct =
          preScore !== null && postScore !== null && preScore > 0
            ? (((postScore - preScore) / preScore) * 100).toFixed(1) + "%"
            : preScore === 0 && postScore !== null
              ? "+100%"
              : "-";

        return {
          name: pt.name,
          preScore,
          postScore,
          diff,
          pct,
          preTime: pre ? formatSeconds(pre.timeSeconds) : "-",
          postTime: post ? formatSeconds(post.timeSeconds) : "-",
        };
      });

      const validPre = rows.filter((r) => r.preScore !== null);
      const validPost = rows.filter((r) => r.postScore !== null);
      const avgPre = validPre.length
        ? (
            validPre.reduce((s, r) => s + r.preScore, 0) / validPre.length
          ).toFixed(1)
        : "0.0";
      const avgPost = validPost.length
        ? (
            validPost.reduce((s, r) => s + r.postScore, 0) / validPost.length
          ).toFixed(1)
        : "0.0";

      container.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 class="text-xl font-extrabold text-purple-950">📈 รายงานผล Pre-test / Post-test</h3>
          <button id="btnExportReportCsv" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold shadow">📥 Export CSV (Excel)</button>
        </div>

        <div class="bg-white border-2 border-purple-200 rounded-2xl p-4 mb-4">
          <label class="text-xs font-bold text-purple-900">เลือกห้องอบรม:</label>
          <select id="repRoomSelect" class="mt-1 w-full px-3.5 py-2 rounded-xl border-2 border-purple-300 font-extrabold text-sm bg-white">
            ${rooms.map((r) => `<option value="${r.room_id}" ${r.room_id === selRoomId ? "selected" : ""}>PIN ${r.pin} — ${r.title}</option>`).join("")}
          </select>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
            <div class="bg-indigo-50 border border-indigo-200 rounded-xl p-3 text-center">
              <div class="text-xs font-bold text-indigo-800">ค่าเฉลี่ย PRE-TEST</div>
              <div class="text-2xl font-extrabold text-indigo-950 mt-0.5">⭐ ${avgPre}</div>
            </div>
            <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
              <div class="text-xs font-bold text-emerald-800">ค่าเฉลี่ย POST-TEST</div>
              <div class="text-2xl font-extrabold text-emerald-950 mt-0.5">⭐ ${avgPost}</div>
            </div>
            <div class="col-span-2 sm:col-span-1 bg-amber-50 border border-amber-300 rounded-xl p-3 text-center">
              <div class="text-xs font-bold text-amber-800">พัฒนาการเฉลี่ย</div>
              <div class="text-2xl font-extrabold text-amber-700 mt-0.5">${(Number(avgPost) - Number(avgPre) >= 0 ? "+" : "") + (Number(avgPost) - Number(avgPre)).toFixed(1)} ⭐</div>
            </div>
          </div>
        </div>

        <div class="bg-white border-2 border-purple-200 rounded-2xl p-4 overflow-x-auto">
          <table class="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr class="border-b-2 border-purple-100 text-purple-900">
                <th class="py-2 px-2">ชื่อผู้เข้าร่วม</th>
                <th class="py-2 px-2 text-right">PRE-TEST</th>
                <th class="py-2 px-2 text-right">POST-TEST</th>
                <th class="py-2 px-2 text-right">ผลต่าง</th>
                <th class="py-2 px-2 text-right">% พัฒนาการ</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 font-semibold">
              ${
                rows.length === 0
                  ? `<tr><td colspan="5" class="py-6 text-center text-slate-400">ยังไม่มีข้อมูลผู้เข้าร่วมในห้องนี้</td></tr>`
                  : rows
                      .map(
                        (r) => `
                    <tr>
                      <td class="py-2 px-2 font-bold text-purple-950">${r.name}</td>
                      <td class="py-2 px-2 text-right">${r.preScore !== null ? `⭐ r.preScore({r.preTime})` : "-"}</td>
                      <td class="py-2 px-2 text-right">${r.postScore !== null ? `⭐ r.postScore({r.postTime})` : "-"}</td>
                      <td class="py-2 px-2 text-right font-extrabold ${r.diff > 0 ? "text-emerald-600" : r.diff < 0 ? "text-rose-600" : "text-slate-600"}">
                        ${r.diff !== null ? (r.diff > 0 ? `+${r.diff}` : r.diff) : "-"}
                      </td>
                      <td class="py-2 px-2 text-right font-bold text-indigo-700">${r.pct}</td>
                    </tr>
                  `,
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      `;

      document.getElementById("repRoomSelect").onchange = (e) => {
        adminSelectedRoomId = e.target.value;
        renderAdminTabContent();
      };

      document.getElementById("btnExportReportCsv").onclick = () => {
        const header = [
          "Player Name",
          "Pre-Test Stars",
          "Pre-Test Time",
          "Post-Test Stars",
          "Post-Test Time",
          "Difference",
          "Improvement %",
        ];
        const csvLines = [header.join(",")];
        rows.forEach((r) => {
          csvLines.push(
            [
              `"${r.name.replace(/"/g, '""')}"`,
              r.preScore !== null ? r.preScore : "",
              r.preTime,
              r.postScore !== null ? r.postScore : "",
              r.postTime,
              r.diff !== null ? r.diff : "",
              r.pct,
            ].join(","),
          );
        });
        const bom = "\uFEFF";
        const blob = new Blob([bom + csvLines.join("\n")], {
          type: "text/csv;charset=utf-8;",
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `report_room_${room ? room.pin : "all"}.csv`;
        a.click();
      };
    } else if (activeAdminTab === "reviews") {

    /* -------------------- MENU 8: REVIEW MANAGEMENT -------------------- */
      const avgRating = reviews.length
        ? (
            reviews.reduce((s, r) => s + Number(r.rating || 0), 0) /
            reviews.length
          ).toFixed(2)
        : "0.00";

      container.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 class="text-xl font-extrabold text-purple-950">⭐ จัดการรีวิวความพึงพอใจ (Review Management)</h3>
          <button id="btnExportReviewsCsv" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold shadow">📥 Export Reviews CSV</button>
        </div>

        <div class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 mb-4 flex items-center justify-between">
          <div>
            <div class="text-xs font-bold text-amber-800">คะแนนความพึงพอใจเฉลี่ยรวม</div>
            <div class="text-3xl font-extrabold text-amber-600 mt-0.5">⭐ ${avgRating} / 5.00</div>
          </div>
          <div class="text-right">
            <div class="text-xs font-bold text-slate-600">จำนวนผู้ประเมินทั้งหมด</div>
            <div class="text-2xl font-extrabold text-purple-950">${reviews.length} รายการ</div>
          </div>
        </div>

        <div class="flex flex-col gap-2.5">
          ${
            reviews.length === 0
              ? `<div class="bg-white border-2 border-purple-200 rounded-2xl p-6 text-center text-slate-400 text-sm font-bold">ยังไม่มีรีวิวความพึงพอใจจากผู้เล่น</div>`
              : reviews
                  .slice()
                  .reverse()
                  .map((rv, revIdx) => {
                    const realIdx = reviews.length - 1 - revIdx;
                    return `
                  <div class="bg-white border-2 border-purple-200 rounded-2xl p-4 flex items-start justify-between gap-3">
                    <div>
                      <div class="flex items-center gap-2">
                        <span class="font-extrabold text-purple-950">${rv.playerName}</span>
                        <span class="text-amber-500 text-sm">${"⭐".repeat(rv.rating)}</span>
                        <span class="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-[11px] font-bold">${rv.activityType}</span>
                      </div>
                      <p class="text-sm text-slate-700 mt-1">${rv.comment}</p>
                      <p class="text-[11px] text-slate-400 mt-1">ด่าน: ${rv.stageName} • ${rv.createdAt}</p>
                    </div>
                    <button data-del-rev="${realIdx}" class="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 text-xs font-bold shrink-0">ลบ</button>
                  </div>
                `;
                  })
                  .join("")
          }
        </div>
      `;

      container.querySelectorAll("[data-del-rev]").forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.dataset.delRev);
          showCustomConfirm({
            title: "ยืนยันการลบรีวิว",
            message: "ต้องการลบข้อความรีวิวนี้ใช่หรือไม่?",
            onConfirm: () => {
              const list = Store.getReviews();
              list.splice(idx, 1);
              Store.saveReviews(list);
              renderAdminTabContent();
            },
          });
        };
      });

      document.getElementById("btnExportReviewsCsv").onclick = () => {
        const bom = "\uFEFF";
        const lines = ["Player Name,Activity Type,Stage,Rating,Comment,Date"];
        reviews.forEach((rv) => {
          lines.push(
            [
              `"${(rv.playerName || "").replace(/"/g, '""')}"`,
              rv.activityType,
              `"${(rv.stageName || "").replace(/"/g, '""')}"`,
              rv.rating,
              `"${(rv.comment || "").replace(/"/g, '""')}"`,
              `"${rv.createdAt || ""}"`,
            ].join(","),
          );
        });
        const blob = new Blob([bom + lines.join("\n")], {
          type: "text/csv;charset=utf-8;",
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "buu_library_reviews.csv";
        a.click();
      };
    } else if (activeAdminTab === "leaderboard") {

    /* -------------------- MENU 9: LEADERBOARD MANAGEMENT -------------------- */
      const lbAll = Store.getLeaderboard();
      const stageKeys = [...new Set([...Store.getStages().map(s => String(s.id)), ...lbAll.map(x => String(x.stageId || ""))])];
      const selected = adminLeaderboardStage;
      const visibleRows = lbAll.map((item, idx) => ({ item, idx })).filter(({item}) => selected === "ALL" || String(item.stageId || "") === selected).sort((a,b) => Number(b.item.stars)-Number(a.item.stars) || Number(a.item.timeSeconds)-Number(b.item.timeSeconds));
      container.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 class="text-xl font-extrabold text-purple-950">🏆 จัดการตารางอันดับคะแนน (Leaderboard Management)</h3>
          <button id="btnResetFreeLb" class="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold shadow">🗑️ รีเซ็ตคะแนน Free Play ทั้งหมด</button>
        </div>

        <label class="text-sm font-bold">เลือกด่าน <select id="adminLbStage" class="border rounded-xl p-2"></select></label>
        <div class="bg-white border-2 border-purple-200 rounded-2xl p-4 overflow-x-auto">
          <table class="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr class="border-b-2 border-purple-100 text-purple-900">
                <th class="py-2 px-2">ชื่อผู้เล่น</th>
                <th class="py-2 px-2">ประเภท</th>
                <th class="py-2 px-2">ด่าน</th>
                <th class="py-2 px-2 text-right">คะแนน</th>
                <th class="py-2 px-2 text-right">เวลา</th>
                <th class="py-2 px-2 text-right">ลบ</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 font-semibold">
              ${
                visibleRows.length === 0
                  ? `<tr><td colspan="6" class="py-6 text-center text-slate-400">ยังไม่มีคะแนนในหมวดนี้</td></tr>`
                  : visibleRows.map(({item, idx}) => `
                    <tr>
                      <td class="py-2 px-2 font-bold text-purple-950">${item.playerName}</td>
                      <td class="py-2 px-2"><span class="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-xs">${item.activityType}</span></td>
                      <td class="py-2 px-2 text-xs text-slate-600">${item.stageName || item.stageId}</td>
                      <td class="py-2 px-2 text-right text-amber-600 font-extrabold">⭐ ${item.stars}</td>
                      <td class="py-2 px-2 text-right text-sky-700">${formatSeconds(item.timeSeconds)}</td>
                      <td class="py-2 px-2 text-right">
                        <button data-del-lb="${idx}" class="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 text-xs font-bold">ลบ</button>
                      </td>
                    </tr>
                  `,
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      `;

      const stageFilter = document.getElementById("adminLbStage");
      stageFilter.add(new Option("ทุกด่าน", "ALL"));
      stageKeys.forEach(key => stageFilter.add(new Option(Store.getStages().find(s => String(s.id) === key)?.name || key || "ไม่ระบุด่าน", key)));
      stageFilter.value = selected;
      stageFilter.onchange = () => { adminLeaderboardStage = stageFilter.value; renderAdminTabContent(); };
      document.getElementById("btnResetFreeLb").onclick = () => {
        showCustomConfirm({
          title: "ยืนยันการรีเซ็ตตารางคะแนน Free Play",
          message:
            "ข้อมูลคะแนนโหมด Free Play ทั้งหมดจะถูกลบออกอย่างถาวร ดำเนินการต่อหรือไม่?",
          onConfirm: () => {
            Store.saveLeaderboard(
              Store.getLeaderboard().filter((x) => x.activityType !== "FREE"),
            );
            renderAdminTabContent();
          },
        });
      };

      container.querySelectorAll("[data-del-lb]").forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.dataset.delLb);
          const list = Store.getLeaderboard();
          list.splice(idx, 1);
          Store.saveLeaderboard(list);
          renderAdminTabContent();
        };
      });
    } else if (activeAdminTab === "settings") {

    /* -------------------- MENU 10: SYSTEM SETTINGS & BACKUP -------------------- */
      const settings = Store.getSettings();
      container.innerHTML = `
        <h3 class="text-xl font-extrabold text-purple-950 mb-4">⚙️ ตั้งค่าระบบและสำรองข้อมูล (System Settings & Backup)</h3>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <!-- Character PNG Sprite Uploader -->
          <div class="bg-white border-2 border-purple-200 rounded-2xl p-4">
            <h4 class="font-extrabold text-purple-950 mb-1">👾 ปรับแต่งตัวละครหลัก (MEEDEE PNG)</h4>
            <p class="text-xs text-slate-500 mb-3">อัปโหลดไฟล์ PNG พื้นหลังโปร่งใส เพื่อใช้แทนตัวละครเริ่มต้นในเกม (หากไม่ระบุ ระบบจะใช้ตัวละคร MEEDEE 3D มาตรฐาน)</p>
            <input id="inputUploadCharPng" type="file" accept="image/png,image/webp" class="text-xs font-bold text-purple-900" />
            <div class="mt-3 flex items-center gap-3">
              <div class="w-16 h-16 rounded-2xl bg-purple-100 border border-purple-300 flex items-center justify-center overflow-hidden">
                ${
                  settings.customCharacterPng
                    ? `<img src="${settings.customCharacterPng}" class="w-full h-full object-contain" />`
                    : `<span class="text-xs font-bold text-purple-700">Default 3D</span>`
                }
              </div>
              ${
                settings.customCharacterPng
                  ? `<button id="btnResetCharPng" class="px-3 py-1.5 rounded-xl bg-rose-100 text-rose-700 text-xs font-bold">คืนค่าตัวละครเริ่มต้น</button>`
                  : ""
              }
            </div>
          </div>

          <!-- Review & Validation Rules -->
          <div class="bg-white border-2 border-purple-200 rounded-2xl p-4">
            <h4 class="font-extrabold text-purple-950 mb-2">📝 ตั้งค่าเงื่อนไขรีวิวและชื่อผู้เล่น</h4>
            <label class="flex items-center gap-2 text-xs font-bold text-slate-800 mb-2.5 cursor-pointer">
              <input id="setReqReviewFree" type="checkbox" ${settings.requireReviewFreePlay !== false ? "checked" : ""} class="w-4 h-4 accent-purple-700" />
              บังคับประเมินความพึงพอใจหลังจบด่าน Free Play
            </label>
            <div class="mb-2.5">
              <label class="text-xs font-bold text-slate-700">เงื่อนไขรีวิวในห้องอบรม (Training Room):</label>
              <select id="setReviewPolicyRoom" class="mt-1 w-full px-3 py-2 rounded-xl border border-purple-300 text-xs font-bold bg-white">
                <option value="POST_ONLY" ${settings.reviewPolicyTraining === "POST_ONLY" ? "selected" : ""}>แสดงฟอร์มรีวิวหลังจบ POST-TEST เท่านั้น</option>
                <option value="BOTH" ${settings.reviewPolicyTraining === "BOTH" ? "selected" : ""}>แสดงทั้งหลัง PRE-TEST และ POST-TEST</option>
              </select>
            </div>
            <label class="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
              <input id="setAllowDupName" type="checkbox" ${settings.allowDuplicateFreePlayName ? "checked" : ""} class="w-4 h-4 accent-purple-700" />
              อนุญาตให้ใช้ชื่อซ้ำในโหมด Free Play ได้
            </label>
            <button id="btnSaveSysSettings" class="mt-3 px-4 py-2 rounded-xl bg-purple-700 text-white text-xs font-extrabold">บันทึกการตั้งค่า</button>
          </div>
        </div>

        <!-- Backup & Restore JSON -->
        <div class="mt-4 bg-white border-2 border-amber-300 rounded-2xl p-4">
          <h4 class="font-extrabold text-purple-950 mb-1">💾 สำรองข้อมูลทั้งหมดและกู้คืนระบบ (Backup & Restore)</h4>
          <p class="text-xs text-slate-600 mb-3">ส่งออกข้อมูลห้องอบรม ด่าน คลังข้อสอบ คะแนน และรีวิวทั้งหมดเป็นไฟล์ JSON หรือนำเข้าไฟล์สำรองเพื่อกู้คืนข้อมูล</p>
          <div class="flex flex-wrap gap-2.5">
            <button id="btnBackupAllJson" class="px-4 py-2.5 rounded-xl bg-sky-600 text-white text-xs font-extrabold shadow">📤 ดาวน์โหลดไฟล์สำรองข้อมูล (.json)</button>
            <label class="px-4 py-2.5 rounded-xl bg-amber-400 text-purple-950 text-xs font-extrabold cursor-pointer shadow">
              📥 กู้คืนข้อมูลจากไฟล์ (.json)
              <input id="inputRestoreAllJson" type="file" accept=".json" class="hidden" />
            </label>
          </div>
        </div>
      `;

      document.getElementById("inputUploadCharPng").onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const s = Store.getSettings();
          s.customCharacterPng = reader.result;
          Store.saveSettings(s);
          renderAdminTabContent();
        };
        reader.readAsDataURL(file);
      };

      const resetPngBtn = document.getElementById("btnResetCharPng");
      if (resetPngBtn) {
        resetPngBtn.onclick = () => {
          const s = Store.getSettings();
          s.customCharacterPng = "";
          Store.saveSettings(s);
          renderAdminTabContent();
        };
      }

      document.getElementById("btnSaveSysSettings").onclick = () => {
        const s = Store.getSettings();
        s.requireReviewFreePlay =
          document.getElementById("setReqReviewFree").checked;
        s.reviewPolicyTraining = document.getElementById(
          "setReviewPolicyRoom",
        ).value;
        s.allowDuplicateFreePlayName =
          document.getElementById("setAllowDupName").checked;
        Store.saveSettings(s);
        showGameToast("บันทึกการตั้งค่าระบบเรียบร้อยแล้ว", "checkpoint");
      };

      document.getElementById("btnBackupAllJson").onclick = () => {
        const dump = {
          stages: Store.getStages(),
          questions: Store.getAllQuestions(),
          rooms: Store.getRooms(),
          participants: Store.getParticipants(),
          sessions: Store.getSessions(),
          attempts: Store.getAttempts(),
          leaderboard: Store.getLeaderboard(),
          reviews: Store.getReviews(),
          settings: Store.getSettings(),
        };
        const blob = new Blob([JSON.stringify(dump, null, 2)], {
          type: "application/json",
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `buu_library_quest_backup_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
      };

      document.getElementById("inputRestoreAllJson").onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const data = JSON.parse(reader.result);
            if (data.stages) Store.saveStages(data.stages);
            if (data.questions) Store.saveAllQuestions(data.questions);
            if (data.rooms) Store.saveRooms(data.rooms);
            if (data.participants) Store.saveParticipants(data.participants);
            if (data.sessions) Store.saveSessions(data.sessions);
            if (data.attempts) Store.saveAttempts(data.attempts);
            if (data.leaderboard) Store.saveLeaderboard(data.leaderboard);
            if (data.reviews) Store.saveReviews(data.reviews);
            if (data.settings) Store.saveSettings(data.settings);
            renderAdminTabContent();
          } catch (_) {}
        };
        reader.readAsText(file);
      };
    }
  }

