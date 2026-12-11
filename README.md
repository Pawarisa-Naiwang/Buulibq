# BUU Library Quest

Refactored frontend from Buulibq-main.zip (original snapshot f0d46ce956e21472426ea54705d1bee889a7d236).

## เริ่มใช้งาน

1. สำรองโปรเจกต์เดิมก่อน จากนั้นนำไฟล์ในโฟลเดอร์นี้ไปไว้ที่ root ของ repository เดิม
2. เปิดผ่าน HTTP server หรือ GitHub Pages เช่น `python -m http.server 8000` แล้วเปิด `http://localhost:8000/index.html` (ไม่ควรเปิดด้วย file://)
3. เปิด `admin.html` เพื่อแสดงหน้าต่างเข้าสู่ระบบแอดมินโดยอัตโนมัติ หรือใช้ปุ่ม Admin Dashboard จากหน้าเกมตามเดิม
4. Firebase configuration และ Apps Script URL เดิมยังอยู่ใน `js/auth.js` และ `js/api.js` ตามลำดับ ตรวจสอบ authorized domains และการตั้งค่า deployment ก่อนใช้จริง

## โครงสร้าง

- `index.html` — หน้าเกมและ UI เดิม
- `admin.html` — entry point แอดมิน ใช้ DOM เดียวกับหน้าเกมเพื่อรองรับการ preview และระบบเดิม จึงยังมี markup ซ้ำกับ index.html
- `css/common.css` — base, buttons, scrollbar และ animation ที่ใช้ร่วมกัน
- `css/game.css` — canvas, touch controls, game animation
- `css/admin.css` — admin-specific focus styles; UI เดิมส่วนใหญ่ใช้ Tailwind
- `css/responsive.css` — mobile quiz styles
- `js/main.js` — bootstrap, animation loop และการทดสอบการเชื่อมต่อเดิม
- `js/api.js` — Apps Script API และ PlayerGuard (classic script สำหรับ initialization เดิม)
- `js/auth.js` — Firebase Authentication (ES module)
- `js/game-engine.js` — ฟิสิกส์, การสร้างด่าน, state, HUD, controls และ game update
- `js/game-renderer.js` — Canvas, ตัวละคร, ฉากและการวาดเกม
- `js/sound.js` — sound engine และการควบคุมเสียง
- `js/quiz.js` — คำถามและการตรวจคำตอบ
- `js/room.js` — หน้าเริ่มเกม, ห้องอบรม, lobby และ storage listener เดิม
- `js/leaderboard.js` — คะแนน, ผลจบเกม, รีวิว และอันดับ
- `js/admin.js` — เมนูแอดมินทั้ง 10 และ admin enhancements
- `js/store.js` — ข้อมูลเริ่มต้น, runtime cache และ Store
- `js/utils.js` — formatSeconds และ confirmation dialog
- `assets/meedee1.webp` — ภาพเดิมแปลงแบบ lossless; ต้นฉบับไม่ได้อ้างอิงภาพนี้ใน HTML/JS จึงยังไม่เปลี่ยนตัวละครที่แสดง
- `tests/` — การตรวจโครงสร้างและ browser smoke test แบบ mock
- `BUU_Library_Quest_Database_Template.xlsx` — แม่แบบฐานข้อมูลเดิม

## ลำดับโหลด JavaScript

`auth.js` เป็น module โหลดแบบ deferred; classic scripts โหลดตามลำดับ API → sound → store → utils → renderer → engine → quiz → leaderboard → room → admin → main. อย่าสลับลำดับโดยพลการ การแยกครั้งนี้ใช้ shared global lexical scope ของ classic scripts เพื่อรักษาการอ้างอิงเดิม ไม่ใช่การแปลงทั้งหมดเป็น ES modules.

## การทดสอบ

- `node --check js/<file>.js` — ตรวจ syntax ทุกไฟล์ (ผ่านทั้ง 12 ไฟล์)
- `node tests/check-structure.cjs` — ตรวจ local paths, DOM IDs ขณะ initialization และลำดับโหลดด้วย mock (ผ่านทั้ง index และ admin)
- `pip install playwright` แล้ว `python -m playwright install chromium` และ `python tests/smoke_test.py` — browser smoke test แบบ mock; การรันในสภาพแวดล้อมที่จัดทำ ZIP ถูก Chromium policy บล็อก navigation จึงยังไม่ผ่านการทดสอบเบราว์เซอร์จริง

## ข้อจำกัดและงานถัดไป

งานนี้แยกโครงสร้างไฟล์ ไม่ได้ย้ายข้อมูลขึ้นฐานข้อมูลกลางหรือแก้ระบบ authentication/security ของต้นฉบับ รหัสผ่านแอดมินเดิมยังอยู่ใน frontend และไม่ใช่ระบบควบคุมสิทธิ์ที่ปลอดภัย ต้องเปลี่ยนเป็นการตรวจสิทธิ์ฝั่ง backend ก่อนเผยแพร่ใช้งานจริง ทั้งสองหน้าใช้ runtime cache แยกกัน จึงยังไม่แชร์สถานะข้ามหน้า/เครื่อง ใช้ Admin Dashboard ภายในหน้าเกมเมื่อต้องการคงสถานะเดิมไว้ การทดสอบ Firebase, Apps Script, XSS, การเล่นหลายเครื่อง และ bug เดิมยังต้องดำเนินการต่อ ไม่มี backend source ใน ZIP ต้นฉบับ
