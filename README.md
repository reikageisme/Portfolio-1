<div align="center">
  <img src="public/img/avata.jpg" alt="Pham Tuan Anh Profile" width="150" style="border-radius: 50%; border: 3px solid #3b82f6; box-shadow: 0 0 20px #3b82f6;">

  # 🛡️ ReiKage (Phạm Tuấn Anh) — InfoSec Portfolio

  **Trang cá nhân của mình tại [taunahn.id.vn](https://taunahn.id.vn): Security Researcher · Founder @ [ACE Cyber Security](https://acecyber.id.vn).**

  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
  [![Node.js](https://img.shields.io/badge/Backend-Node.js_Express-339933.svg?logo=nodedotjs)](https://nodejs.org/)
  [![Frontend](https://img.shields.io/badge/Frontend-Vanilla_JS_%7C_CSS3-f7df1e.svg?logo=javascript)]()
  [![Audio](https://img.shields.io/badge/Music-Web_Audio_API-8b5cf6.svg)]()
</div>

<hr>

## ✨ Tính năng

### 🎬 Hình nền động mượt 60 FPS
- Hình nền xe drift và màn intro ban đầu là GIF (14–76 MB, tổng ~152 MB). GIF lưu thời gian mỗi frame theo đơn vị 1/100 giây, nên GIF 60 FPS bị trình duyệt làm tròn: các frame có delay 0.01s bị Chrome kéo thành 0.1s, đó là lý do nền bị giật.
- Đã chuyển sang **MP4 H.264 60 FPS** (cùng hình, ~4.8–6 MB mỗi file, tổng ~13.7 MB), phát bằng `<video autoplay muted loop playsinline>`, có ảnh poster để hiện ngay khi đang tải.
- Chỉ tải video của theme đang dùng (sáng/tối), tạm dừng khi tab bị ẩn, server trả `Cache-Control` 7 ngày và hỗ trợ Range request.
- GIF gốc được giữ lại trong `_old/background/` (không deploy).

### 🎵 Nhạc nền
- Màn intro "Nhấn để vào": cú click này cho phép trình duyệt phát âm thanh.
- 3 track có sẵn được **tổng hợp trực tiếp bằng Web Audio API** (tự soạn, không dùng file nên không dính bản quyền và không tốn dung lượng):
  - `Shibuya Drift` — EDM drift kiểu Tokyo, 136 BPM: intro đàn koto (Karplus-Strong) thang âm Nhật → build-up trống dồn + riser → drop supersaw, 808 méo, sidechain → break → drop 2 thêm cowbell phonk.
  - `Tunnel Run` — drift phonk 144 BPM, cowbell + 808 distortion.
  - `Neon Drift` — synthwave chill.
- Nền video, viền avatar và thanh player **nhún theo từng nhịp kick** (synth báo đúng thời điểm kick; với file nhạc thì đoán theo năng lượng bass).
- **Muốn dùng nhạc riêng:** thả file `.mp3/.ogg/.m4a/...` vào `public/music/`. Server tự liệt kê qua `GET /api/music` và các file này được phát trước. Chỉ dùng nhạc bạn có quyền phát.
- Thanh player có play/pause, next, volume, visualizer; hỗ trợ Media Session (phím media, màn hình khoá trên điện thoại). Lựa chọn tắt/bật và âm lượng được nhớ lại.

### 💻 Terminal tương tác
Gõ lệnh thật trong khối terminal: `help`, `whoami`, `neofetch`, `projects`, `ctf`, `certs`, `socials`, `music play|pause|next`, `theme`, `lang`, `clear`… và vài easter egg (`cat flag.txt`, `sudo`, `rm -rf /`). Có lịch sử (↑/↓) và tự hoàn thành bằng Tab.

### 🎨 Giao diện
Bento grid + glassmorphism, chữ glitch, viền avatar xoay, dòng vai trò tự gõ, hiệu ứng spotlight theo chuột trên từng card, hiện dần khi cuộn, con trỏ mạng nhện (Canvas 2D, scale theo DPR, tự dừng khi tab ẩn), song ngữ VI/EN, theme sáng/tối không bị nháy khi tải, responsive tới 375px. Font Be Vietnam Pro + JetBrains Mono (có đủ dấu tiếng Việt).

### 🛡️ Bảo mật
- **Backend:** chặn các User-Agent tự động (`curl`, `wget`, `python`, `axios`…) ở `/api/*` (trả 403), thêm các header `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, tắt `X-Powered-By`, Docker chạy bằng user không phải root.
- **Frontend:** chặn DevTools/phím tắt/chuột phải (`disable-devtool` đã ghim cố định bản 0.3.9). Lớp này **tự tắt trên localhost** để dev cho dễ. Vẫn cho phép bôi đen và copy, kèm nút copy email/STK.

---

## 🏗️ Cấu trúc thư mục

```text
📦 porfolio
 ┣ 📂 data
 ┃ ┗ 📜 profile.json        # TOÀN BỘ nội dung hồ sơ (song ngữ) — sửa ở đây
 ┣ 📂 public
 ┃ ┣ 📂 background          # bg-dark/bg-light/intro .mp4 + poster .jpg
 ┃ ┣ 📂 img                 # avatar, logo
 ┃ ┣ 📂 music               # thả nhạc của bạn vào đây (tuỳ chọn)
 ┃ ┣ 📜 index.html
 ┃ ┣ 📜 style.css
 ┃ ┣ 📜 app-core.js         # render, theme, i18n, terminal, cursor, intro
 ┃ ┣ 📜 music.js            # synth Web Audio + playlist + player UI
 ┃ ┗ 📜 security.js         # lớp chống inspect (tắt trên localhost)
 ┣ 📂 _old                  # GIF gốc + SQLite cũ (không deploy, có thể xoá)
 ┣ 📜 server.js             # Express: static, /api/profile, /api/music, headers
 ┣ 📜 Dockerfile / docker-compose.yml
 ┗ 📜 package.json
```

Không còn SQLite: bản cũ xoá rồi seed lại database mỗi lần chạy (`database.js` còn bị chạy 2 lần: một lần bởi `npm start`, một lần khi `server.js` require nó). Giờ dữ liệu nằm trong `data/profile.json`, sửa xong chỉ cần F5, không cần restart.

---

## 🚀 Chạy

### Docker (server / homelab)
```bash
docker compose up -d --build
```
Web chạy ở cổng `8080` trên host (map vào `3000` trong container).

### Node.js
```bash
npm install
npm start
```
Mở `http://localhost:3000`.

---

## 🎨 Tuỳ chỉnh

| Muốn đổi | Sửa ở đâu |
| :--- | :--- |
| Giới thiệu, kỹ năng, dự án, CTF, chứng chỉ, donate | `data/profile.json` (mỗi chuỗi có `vi` / `en`) |
| Avatar | `public/img/avata.jpg` (ảnh vuông) |
| Hình nền | thay `public/background/bg-dark.mp4` / `bg-light.mp4` (+ `.jpg` poster) |
| Nhạc | thả file vào `public/music/`, hoặc sửa track trong `public/music.js` |
| Lệnh terminal | object `COMMANDS` trong `public/app-core.js` |

Chuyển GIF khác sang MP4 (cần ffmpeg):
```bash
ffmpeg -i input.gif -vf "fps=60,format=yuv420p" -c:v libx264 -crf 22 -movflags +faststart -an output.mp4
```

---

## 📞 Liên hệ
- **Tác giả:** Phạm Tuấn Anh (ReiKage / Таник)
- **GitHub:** [reikageisme](https://github.com/reikageisme) · **CTFtime:** [6h4T 9pT pR0](https://ctftime.org/team/412747)
- **Web:** [taunahn.id.vn](https://taunahn.id.vn)

## ⚖️ License
[MIT License](LICENSE).
