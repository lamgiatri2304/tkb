/* ===== Popup sinh nhật (dữ liệu tên / ngày sinh lấy từ Greeting trong index.html) ===== */
window.BirthdayFx = (() => {
            const deps = () => Greeting.birthdayDeps();
            const getName = () => deps().getName(), getBirthday = () => deps().getBirthday(), isBirthdayToday = d => deps().isToday(d);
            const lastShown = () => deps().lastShown(), markShown = k => deps().markShown(k);
            const hash = k => deps().hash(k), todayKey = d => deps().todayKey(d);
            const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            let bdayTimer = null, bdayAudio = null, waiting = false, previewTimer = null;
            const BDAY_WISHES = ["Chúc bạn tuổi mới thật nhiều niềm vui, sức khỏe và những cột mốc đáng nhớ.", "Mong năm mới của bạn học được điều mình thích, đạt được điều mình muốn và luôn có người đồng hành.", "Hôm nay hãy gác bớt bài vở và tự thưởng cho mình một điều thật ngọt ngào nhé!", "Cảm ơn bạn vì đã nỗ lực suốt một năm qua. Chúc bạn một năm mới còn rực rỡ hơn nữa!", "Chúc bạn luôn giữ được sự tò mò, lòng kiên trì và nụ cười như hôm nay.", "Mong mọi dự định của bạn trong tuổi mới đều nở hoa. Sinh nhật thật vui nhé!"];
            // Pháo giấy đa sắc, kéo dài suốt lúc popup còn mở: đợt bắn mở màn -> mưa giấy nhẹ liên tục -> thỉnh thoảng nổ thêm / bắn chéo từ hai bên
            const PARTY_COLORS = ['#1d4ed8', '#0ea5e9', '#14b8a6', '#22c55e', '#f59e0b', '#facc15', '#f97316', '#cbd5e1'];
            const PARTY_MAX_MS = 60000;   // tối đa 60 giây nếu người dùng để popup mở
            let partyRun = 0, partyTimer = null, partyShakes = [];
            const rand = (a, b) => a + Math.random() * (b - a);
            const shuffledColors = () => PARTY_COLORS.map(c => [Math.random(), c]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
            function stopBirthdayParty() {
                partyRun++; clearTimeout(partyTimer);
                partyShakes.forEach(a => { try { a.cancel(); } catch (e) {} });
                partyShakes = [];
            }
            // Rung mạnh toàn bộ popup (khung + biểu tượng, nhãn tuổi, tiêu đề, lời chúc, nút) trong lúc pháo mở màn bắn ~3 giây.
            // Dùng thuộc tính translate/rotate riêng (Web Animations API) nên không đụng các hiệu ứng bật lên / lơ lửng đang chạy.
            // Mỗi phần tử rung theo chuỗi ngẫu nhiên riêng; mạnh đều gần hết 3 giây rồi tắt dần để dừng êm.
            function shakeBirthdayPopup(modal) {
                const panel = modal && modal.querySelector('.modal-panel');
                if (!panel || !panel.animate) return;
                const DUR = 3200, N = Math.round(DUR / 45);
                const build = (amp, rot) => {
                    const kf = [];
                    for (let i = 0; i <= N; i++) {
                        const t = i / N;
                        const env = t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
                        const a = amp * env, r = rot * env;
                        kf.push({ offset: t, translate: `${rand(-a, a).toFixed(2)}px ${rand(-a, a).toFixed(2)}px`, rotate: `${rand(-r, r).toFixed(2)}deg` });
                    }
                    kf[0].translate = '0px 0px'; kf[0].rotate = '0deg';
                    kf[N].translate = '0px 0px'; kf[N].rotate = '0deg';
                    return kf;
                };
                const targets = [[panel, 7, 0.7]];
                panel.querySelectorAll('.bday-icon, .bday-chip, #bday-title, #bday-desc, #bday-close').forEach(el => targets.push([el, 3.5, 1.3]));
                targets.forEach(([el, amp, rot]) => {
                    try { partyShakes.push(el.animate(build(amp, rot), { duration: DUR, easing: 'linear' })); } catch (e) {}
                });
            }
            function startBirthdayParty() {
                stopBirthdayParty();
                if (typeof confetti !== 'function' || reducedMotion()) return;
                const id = partyRun, t0 = Date.now();
                // Thư viện chia màu theo thứ tự trong mỗi lần bắn, nên lần bắn ít hạt sẽ chỉ ra vài màu đầu danh sách -> xáo màu cho từng lần bắn
                const B = () => ({ colors: shuffledColors(), zIndex: 120, disableForReducedMotion: true, shapes: ['square', 'circle', 'star'] });
                const modal = document.getElementById('modal-birthday');
                const alive = () => id === partyRun && modal && modal.classList.contains('is-open') && Date.now() - t0 < PARTY_MAX_MS;

                // 1) Mở màn: nổ lớn ở giữa + hai khẩu pháo hai bên trong ~3 giây
                confetti({ ...B(), particleCount: 160, spread: 105, startVelocity: 46, origin: { x: 0.5, y: 0.55 } });
                shakeBirthdayPopup(modal);
                const opening = Date.now() + 3200;
                (function cannons() {
                    if (!alive()) return;
                    confetti({ ...B(), particleCount: 5, angle: 60, spread: 62, origin: { x: 0, y: 0.75 } });
                    confetti({ ...B(), particleCount: 5, angle: 120, spread: 62, origin: { x: 1, y: 0.75 } });
                    if (Date.now() < opening) requestAnimationFrame(cannons);
                })();

                // 2) Sau đó: mưa giấy nhẹ rơi từ trên xuống, thỉnh thoảng một vệt nổ hoặc bắn chéo để không bao giờ "đứng yên"
                let nextBurst = Date.now() + rand(3500, 5000);
                (function tick() {
                    if (!alive()) return;
                    if (!document.hidden) {
                        confetti({ ...B(), particleCount: 2, angle: 90, spread: 75, startVelocity: 14, gravity: 0.55, drift: rand(-0.7, 0.7), ticks: 280, scalar: rand(0.8, 1.25), origin: { x: Math.random(), y: -0.05 } });
                        if (Date.now() >= nextBurst) {
                            nextBurst = Date.now() + rand(3500, 6000);
                            if (Math.random() < 0.55) {   // pháo hoa giấy nổ ngẫu nhiên
                                confetti({ ...B(), particleCount: 55, spread: 360, startVelocity: 24, gravity: 0.8, decay: 0.92, ticks: 100, origin: { x: rand(0.15, 0.85), y: rand(0.18, 0.45) } });
                            } else {                      // hai bên cùng bắn chéo vào giữa
                                confetti({ ...B(), particleCount: 40, angle: 60, spread: 70, startVelocity: 52, origin: { x: 0, y: 0.8 } });
                                confetti({ ...B(), particleCount: 40, angle: 120, spread: 70, startVelocity: 52, origin: { x: 1, y: 0.8 } });
                            }
                        }
                    }
                    partyTimer = setTimeout(tick, 140);
                })();
            }
            // Giấy màu rơi nhẹ và thưa suốt cả ngày sinh nhật (kể cả khi đã tắt popup). Tự dừng khi qua nửa đêm / đổi hoặc xóa ngày sinh,
            // tạm nghỉ khi chuyển tab hoặc khi popup đang mở (lúc đó đã có pháo của popup), tắt hẳn khi bật "giảm chuyển động".
            let ambientTimer = null;
            function syncBirthdayAmbient() {
                if (ambientTimer || !isBirthdayToday(new Date())) return;
                ambientTimer = setTimeout(ambientTick, 1200);
            }
            function ambientTick() {
                ambientTimer = null;
                if (!isBirthdayToday(new Date())) return;   // hết ngày sinh nhật -> dừng hẳn
                const modal = document.getElementById('modal-birthday');
                const busy = document.hidden || (modal && modal.classList.contains('is-open'));
                if (!busy && typeof confetti === 'function' && !reducedMotion()) {
                    confetti({
                        particleCount: Math.random() < 0.2 ? 2 : 1, angle: 90, spread: rand(40, 80), startVelocity: rand(6, 11), gravity: 0.32, drift: rand(-0.5, 0.5),
                        ticks: 700, scalar: rand(0.9, 1.3), origin: { x: Math.random(), y: -0.05 },
                        colors: shuffledColors(), shapes: ['square', 'circle', 'star'], zIndex: 90, disableForReducedMotion: true
                    });
                }
                ambientTimer = setTimeout(ambientTick, rand(800, 1700));
            }
            function playBirthdaySound() {   // dùng chính tiếng ping của thông báo; nếu trình duyệt chặn tự phát thì phát ở lần chạm đầu tiên
                try {
                    if (!bdayAudio) { bdayAudio = new Audio('./ping_sound.mp3'); bdayAudio.volume = 0.7; }
                    bdayAudio.currentTime = 0;
                    const pr = bdayAudio.play();
                    if (pr && pr.catch) pr.catch(() => {
                        const retry = () => {
                            document.removeEventListener('pointerdown', retry, true); document.removeEventListener('keydown', retry, true);
                            const m = document.getElementById('modal-birthday');
                            if (m && m.classList.contains('is-open')) bdayAudio.play().catch(() => {});
                        };
                        document.addEventListener('pointerdown', retry, true); document.addEventListener('keydown', retry, true);
                    });
                } catch (e) { console.warn('[Greeting] Không phát được âm thanh sinh nhật', e); }
            }
            function showBirthday(now, isPreview) {
                waiting = false;
                const name = getName();
                const b = getBirthday();
                const age = b ? now.getFullYear() - +b.slice(0, 4) : 0;
                document.getElementById('bday-title').textContent = `Chúc mừng sinh nhật${name ? ', ' + name : ''}!`;
                document.getElementById('bday-chip').textContent = (age >= 1 && age <= 120) ? `Tuổi ${age} 🎉` : '';
                const wishes = BDAY_WISHES;
                document.getElementById('bday-desc').textContent = wishes[isPreview ? Math.floor(Math.random() * wishes.length) : hash(todayKey(now) + '|wish') % wishes.length];
                document.getElementById('modal-birthday').classList.remove('bday-leaving');
                openModal('modal-birthday');
                clearTimeout(bdayTimer);
                bdayTimer = setTimeout(() => { startBirthdayParty(); playBirthdaySound(); }, 280);   // pháo giấy + âm thanh cùng lúc popup hiện
            }
            // Hiện popup ở lần mở web đầu tiên trong ngày sinh nhật (chờ nếu đang có hộp thoại khác mở hoặc chưa có tên)
            function maybeShowBirthday() {
                if (deps().isPreview()) return;
                const now = new Date();
                if (!isBirthdayToday(now) || !getName()) return;
                const key = todayKey(now);
                if (lastShown() === key) return;
                if (document.querySelector('.modal-backdrop.is-open')) return;
                markShown(key);
                showBirthday(now, false);
            }
            // Đóng popup: panel bay nhẹ lên rồi tan; riêng nút "Cảm ơn nhé!" có thêm một đợt pháo nhỏ bắn từ chính nút đó
            function closeBirthday(withBurst) {
                const m = document.getElementById('modal-birthday');
                if (!m || !m.classList.contains('is-open')) return;
                if (withBurst === true && typeof confetti === 'function' && !reducedMotion()) {
                    const r = document.getElementById('bday-close').getBoundingClientRect();
                    confetti({ particleCount: 46, spread: 72, startVelocity: 28, ticks: 110, gravity: 0.9, scalar: 0.9,
                        origin: { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight },
                        colors: shuffledColors(), shapes: ['square', 'circle', 'star'], zIndex: 120, disableForReducedMotion: true });
                }
                stopBirthdayParty();
                m.classList.add('bday-leaving');
                closeModal('modal-birthday', () => m.classList.remove('bday-leaving'));
                setTimeout(() => window.Seasonal?.refresh(), 250);   // đóng popup -> header chuyển sang chủ đề sinh nhật
            }
            function isOpen() { return !!document.getElementById('modal-birthday')?.classList.contains('is-open'); }
            // popup còn mở hoặc sắp mở -> header chưa đổi chủ đề
            function holding() {
                if (typeof Greeting === 'undefined') return false;
                const now = new Date();
                return waiting || isOpen() || (!deps().isPreview() && isBirthdayToday(now) && !!getName() && lastShown() !== todayKey(now));
            }
            function preview() {
                waiting = true; window.Seasonal?.refresh();
                clearTimeout(previewTimer);
                previewTimer = setTimeout(() => showBirthday(new Date(), true), 380);
                syncBirthdayAmbient();
            }
            function stop() {
                waiting = false; clearTimeout(previewTimer); clearTimeout(bdayTimer);
                clearTimeout(ambientTimer); ambientTimer = null;
                closeBirthday(false); stopBirthdayParty();
            }
            // Trang trí kiểu tiệc mừng, tông xanh lá chủ đạo của web
            function decorate() {
                const m = '#modal-birthday', panel = document.querySelector(m + ' .modal-panel');
                if (!panel) return;
                const flags = Array.from({ length: 13 }, (_, i) => {
                    const x = i * 31 + 2, y = 4 + Math.sin((i + .5) / 13 * Math.PI) * 14;
                    return `<path d="M${x} ${y}h24l-12 22z" fill="${['#059669', '#fbbf24', '#34d399', '#38bdf8'][i % 4]}"/>`;
                }).join('');
                const balloon = (side, top, color, delay) => `<span class="bd-balloon" style="${side};top:${top}px;background:${color};color:${color};animation-delay:${delay}s"></span>`;
                panel.insertAdjacentHTML('afterbegin', `<div class="bd-top" aria-hidden="true">
                    <svg viewBox="0 0 400 46" preserveAspectRatio="none"><path d="M0 2Q200 34 400 2" fill="none" stroke="#047857" stroke-width="1.5"/>${flags}</svg>
                    ${balloon('left:9%', 46, '#10b981', 0)}${balloon('left:21%', 70, '#fbbf24', -1.2)}${balloon('right:21%', 70, '#38bdf8', -.6)}${balloon('right:9%', 46, '#059669', -1.8)}
                </div>`);
                document.getElementById('bday-title').insertAdjacentHTML('beforebegin', '<div class="bd-ribbon bday-stagger" aria-hidden="true">HAPPY BIRTHDAY</div>');
                const style = document.createElement('style');
                style.textContent = `
${m} .modal-panel{position:relative;overflow:hidden;border:2px solid #a7f3d0;border-radius:28px;background-color:#fff;background-image:radial-gradient(#10b98122 2px,transparent 2.5px),radial-gradient(#fbbf2433 2px,transparent 2.5px);background-size:34px 34px,46px 46px;background-position:0 0,17px 23px}
${m} .bd-top{position:absolute;left:0;right:0;top:0;height:150px;background:linear-gradient(#d1fae5,#ecfdf500);pointer-events:none}
${m} .bd-top svg{display:block;width:100%;height:46px}
${m} .bd-balloon{position:absolute;width:26px;height:32px;border-radius:50%;box-shadow:inset -5px -6px 0 #0000001f,inset 6px 6px 0 #ffffff55;animation:bd-bob 3s ease-in-out infinite}
${m} .bd-balloon::after{content:'';position:absolute;left:12px;top:32px;width:1.5px;height:26px;background:currentColor;opacity:.6}
@keyframes bd-bob{50%{transform:translateY(-7px) rotate(5deg)}}
${m} .bday-icon{margin-top:14px;width:84px;height:84px;border-radius:26px;border:3px solid #fff;background:linear-gradient(145deg,#34d399,#047857);box-shadow:0 10px 24px #05966966}
${m} .bday-icon i{color:#fff;font-size:34px}
${m} .bday-icon::after{border-color:#10b981}
${m} .bday-chip{background:#d1fae5;color:#065f46;border:1px dashed #10b981}
${m} .bd-ribbon{display:inline-block;position:relative;margin:2px 0 10px;padding:4px 18px;background:#059669;color:#fff;font-size:11px;font-weight:800;letter-spacing:.22em;clip-path:polygon(0 0,100% 0,calc(100% - 9px) 50%,100% 100%,0 100%,9px 50%)}
${m} #bday-title{color:#064e3b}
${m} #bday-close{position:relative;border-radius:999px;background:linear-gradient(90deg,#059669,#10b981);box-shadow:0 8px 20px #05966955}
${m} #bday-close::before{content:'🎉 '}
${m} #bday-close::after{content:' 🎊'}
@media (prefers-reduced-motion:reduce){${m} .bd-balloon{animation:none}}`;
                document.head.appendChild(style);
            }
            function boot() {
                if (typeof Greeting === 'undefined') return;
                const style = document.createElement('style');
                style.textContent = "        /* ===== Sinh nhật: popup chúc mừng ===== */\n        .bday-icon { width: 68px; height: 68px; display: flex; align-items: center; justify-content: center; border-radius: 22px; font-size: 28px; color: #d97706;\n            background: linear-gradient(145deg, #fffbeb, #fef3c7); border: 1px solid rgba(251, 191, 36, .35); box-shadow: var(--elev-2); }\n        .bday-icon { position: relative; }\n        .is-open .bday-icon { animation: bday-pop .7s var(--ease-spring) .12s backwards, bday-float 3.4s ease-in-out .9s infinite; }\n        @keyframes bday-pop { from { opacity: 0; transform: scale(.4) rotate(-14deg); } }\n        @keyframes bday-float { 0%, 100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-5px) rotate(2.5deg); } }\n        /* vòng sáng lan tỏa quanh biểu tượng, như ánh nến */\n        .bday-icon::after { content: ''; position: absolute; inset: -6px; border-radius: 26px; border: 1.5px solid rgba(251, 191, 36, .5); opacity: 0; pointer-events: none; }\n        .is-open .bday-icon::after { animation: bday-ring 2.6s ease-out 1s infinite; }\n        @keyframes bday-ring { 0% { opacity: .75; transform: scale(.92); } 100% { opacity: 0; transform: scale(1.4); } }\n        /* thoát: panel bay nhẹ lên và phóng to dần rồi tan; biểu tượng nhảy một nhịp */\n        #modal-birthday.bday-leaving .modal-panel { opacity: 0; transform: translateY(-18px) scale(1.05); transition: transform .3s var(--ease-out), opacity .24s ease; }\n        #modal-birthday.bday-leaving .bday-icon { animation: bday-hop .36s var(--ease-out); }\n        @keyframes bday-hop { 0% { transform: none; } 45% { transform: translateY(-12px) rotate(8deg) scale(1.12); } 100% { transform: translateY(-6px) scale(1.04); } }\n        /* nút \"Cảm ơn nhé!\": di chuột thì nảy lên + đổ bóng sâu hơn, nhấn xuống thì co lại rồi bật nảy */\n        #bday-close { transition: transform .6s var(--ease-spring), box-shadow .3s var(--ease-out), background-color .2s ease; }\n        #bday-close:hover { transform: translateY(-3px); box-shadow: var(--elev-3); }\n        #bday-close:active { transform: translateY(0) scale(.95); box-shadow: var(--elev-1); transition-duration: .12s, .12s, .2s; }\n        @media (prefers-reduced-motion: reduce) { #bday-close { transition: none; } #bday-close:hover { transform: none; } }\n        .bday-chip { display: inline-block; margin-bottom: 8px; padding: 3px 12px; border-radius: 99px; font-size: 11px; font-weight: 800; letter-spacing: .04em; color: #92400e; background: #fef3c7; }\n        .bday-chip:empty { display: none; }\n        .is-open .bday-stagger { animation: wr-bump .6s var(--ease-out) backwards; }\n        .is-open .bday-stagger:nth-of-type(1) { animation-delay: .22s; }\n        .is-open .bday-stagger:nth-of-type(2) { animation-delay: .3s; }\n        .bday-link { font-size: 11px; font-weight: 700; color: #64748b; padding: 3px 8px; border-radius: 8px; transition: background-color .2s ease, color .2s ease; }\n        .bday-link:hover { background: #e2e8f0; color: #0f172a; }\n        @media (prefers-reduced-motion: reduce) { .is-open .bday-icon, .is-open .bday-stagger, .is-open .bday-icon::after, #modal-birthday.bday-leaving .bday-icon { animation: none; } #modal-birthday.bday-leaving .modal-panel { transition: none; } }\n\n";
                document.head.appendChild(style);
                document.body.insertAdjacentHTML('beforeend', "<div id=\"modal-birthday\" class=\"modal-backdrop fixed inset-0 bg-slate-900/40 backdrop-blur-sm hidden items-center justify-center z-[65]\">\n        <div class=\"bg-white border border-slate-200 px-7 pt-8 pb-6 rounded-2xl elev-4 w-[90%] max-w-sm modal-panel text-center\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"bday-title\" aria-describedby=\"bday-desc\">\n            <div class=\"bday-icon mx-auto mb-4\" aria-hidden=\"true\"><i class=\"fa-solid fa-cake-candles\"></i></div>\n            <p class=\"bday-chip bday-stagger\" id=\"bday-chip\"></p>\n            <h3 id=\"bday-title\" class=\"bday-stagger text-xl font-extrabold text-slate-900 tracking-tight\">Chúc mừng sinh nhật!</h3>\n            <p id=\"bday-desc\" class=\"bday-stagger text-sm text-slate-500 mt-2 leading-relaxed\"></p>\n            <button type=\"button\" id=\"bday-close\" class=\"mt-5 w-full py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold transition elev-2\">Cảm ơn nhé!</button>\n        </div>\n    </div>");
                decorate();
                const bm = document.getElementById('modal-birthday');
                document.getElementById('bday-close').addEventListener('click', () => closeBirthday(true));
                bm.addEventListener('mousedown', e => { if (e.target === bm) closeBirthday(false); });
                document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) closeBirthday(false); });
                const tick = () => { maybeShowBirthday(); syncBirthdayAmbient(); };
                setTimeout(tick, 900);
                setInterval(tick, 20000);
                document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
            }
            if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
            return { maybeShow: () => maybeShowBirthday(), sync: () => syncBirthdayAmbient(), preview, stop, holding };
})();

/* seasonal.js — hiệu ứng theo mùa/sự kiện trên header.
 * Thêm sự kiện mới: khai báo một object { id, isActive(date), start(ctx) -> stop() } vào EFFECTS.
 * Xem thử tuyết (chạy nhanh, không lưu): index.html?snow=demo
 * Xem thử năm mới (không lưu): index.html?newyear=demo hoặc gõ Seasonal.testNewYear() trong console
 * Xem thử Tết: index.html?tet=demo · Ngày mùng 1 của một năm: Seasonal.tetDate(2028)
 * Bật/tắt từ bên ngoài (Cài đặt): Seasonal.setEnabled(false|true) · Seasonal.enabled · Seasonal.list() (trạng thái từng hiệu ứng)
 */
(() => {
  'use strict';
  const DEMO = new URLSearchParams(location.search).get('snow') === 'demo';
  const NY_DEMO = new URLSearchParams(location.search).get('newyear') === 'demo';
  const TET_DEMO = new URLSearchParams(location.search).get('tet') === 'demo';
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ===== Tuyết 18/12 – 25/12 ===== */
  const SNOW = {
    KEY: 'seasonal.snow.v8',
    FALL: DEMO ? [60e3, 60e3] : [60e3, 5 * 60e3],        // mỗi đợt rơi 1–5 phút
    MELT: DEMO ? [40e3, 40e3] : [2 * 3600e3, 4 * 3600e3], // tan trong 2–4 giờ
    LEFT: [0.2, 0.5],   // còn lại 20–50% thì có đợt mới
    R: [1.6, 3.2],      // bán kính hạt (px)
    MAX_H: 10, // độ dày tối đa phía trên thanh (px)
    RATE: 11,           // số px bề ngang cho mỗi hạt/giây (nhỏ hơn = dày hơn)
    MAX: 1200
  };

  function startSnow({ header, anchor }) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;pointer-events:none;z-index:20;max-width:none';
    anchor.appendChild(canvas); // con của thanh pill nên luôn đi theo nó
    const g = canvas.getContext('2d');
    const layer = document.createElement('canvas'), lg = layer.getContext('2d'); // tuyết đã đọng
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const PAD = 24, SKY = 170; // SKY: khoảng rơi tối đa phía trên thanh
    let W = 0, H = 0, top = 0, navW = 0, radius = 18, dpr = 1;
    let flakes = [], raf = 0, timer = 0, last = 0, spawn = 0, savedAt = 0, dirty = true, dead = false;

    let state = null;
    if (!DEMO) try { state = JSON.parse(localStorage.getItem(SNOW.KEY)); } catch (e) {}
    const today = new Date().toDateString(); // ngày theo giờ máy
    const fresh = () => ({ day: today, phase: 'fall', t0: Date.now(), at: Date.now(), dur: rand(...SNOW.FALL), keep: 1, p: [] });
    const save = () => { savedAt = Date.now(); if (!DEMO) try { localStorage.setItem(SNOW.KEY, JSON.stringify(state)); } catch (e) {} };
    if (!state || !Array.isArray(state.p) || state.day !== today) { state = fresh(); save(); } // lần đầu mở trang trong ngày: rơi ngay

    const makeSprite = paint => {
      const c = document.createElement('canvas'); c.width = c.height = 48;
      paint(c.getContext('2d')); return c;
    };
    // Hạt đang rơi: viên tròn 3D hơi xám, có bóng như trong video
    const flakeImg = makeSprite(c => {
      c.shadowColor = 'rgba(60,70,85,.34)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
      const b = c.createRadialGradient(20, 17, 1, 24, 22, 14);
      b.addColorStop(0, '#fff'); b.addColorStop(.55, '#f1f2f5'); b.addColorStop(1, '#d6dae0');
      c.fillStyle = b; c.beginPath(); c.arc(24, 22, 14, 0, 7); c.fill();
    });
    // Hạt đã đọng: trắng đặc, không bóng riêng nên các hạt kề nhau liền thành khối bông
    const packImg = makeSprite(c => {
      c.fillStyle = '#fff'; c.beginPath(); c.arc(24, 24, 23, 0, 7); c.fill();
    });
    const drawFlake = (x, y, r) => { const d = r * 48 / 14; g.drawImage(flakeImg, x - d / 2, y - d * 22 / 48, d, d); };
    const stamp = (ctx, x, y, r) => { const d = r * 3.3; ctx.drawImage(packImg, x - d / 2, y - d / 2, d, d); };
    // Bóng mềm quanh cả khối
    const shade = () => { g.shadowColor = 'rgba(55,65,81,.27)'; g.shadowBlur = 6 * dpr; g.shadowOffsetY = 2 * dpr; };
    // Dáng đống tuyết: ụ cao thấp, dồn nhiều hơn về bên phải
    const profile = u => SNOW.MAX_H * (.62 + .2 * Math.sin(u * 19 + 1) + .14 * Math.sin(u * 47) + .6 * Math.exp(-(((u - .8) / .08) ** 2)));

    // Mặt trên của thanh (tính cả góc bo), x từ 0..navW
    const surface = x => {
      const d = Math.min(x, navW - x);
      return d >= radius ? top : top + radius - Math.sqrt(Math.max(0, radius * radius - (radius - d) ** 2));
    };
    const sizeOf = k => .5 + .5 * k; // k: phần còn lại sau khi tan

    // Điểm dừng của hạt: chạm mặt thanh hoặc tựa lên hạt đã đọng bên dưới
    function restY(x, r, sink) {
      let y = surface(x) - r * .4 + sink;
      const k = state.k;
      for (const [u, rise, cr] of state.p) {
        const dx = Math.abs(u * navW - x), D = (r + cr * sizeOf(k)) * .88;
        if (dx < D) y = Math.min(y, surface(u * navW) - rise * k - Math.sqrt(D * D - dx * dx));
      }
      return y;
    }
    const isFull = (x, y) => surface(x) - y > profile(x / navW) * Math.max(0, Math.min(1, (Math.min(x, navW - x) + 2) / 20));

    function settle(x, y, r) {
      if (state.p.length >= SNOW.MAX) return false;
      const k = state.k;
      state.p.push([x / navW, (surface(x) - y) / k, r / sizeOf(k)]);
      if (!dirty) stamp(lg, x + PAD, y, r); // đóng dấu đúng chỗ hạt dừng
      return true;
    }

    function update() {
      const now = Date.now();
      for (;;) {
        const end = state.t0 + state.dur, to = Math.min(now, end), dt = Math.max(0, to - state.at);
        if (state.phase === 'melt' && dt) { state.k = Math.max(.02, state.k * Math.pow(state.keep, dt / state.dur)); dirty = true; }
        state.at = to;
        if (now < end) break;
        const melt = state.phase === 'fall';
        if (!melt) state.keep = 1;
        else {
          if (still) for (let n = 400; n > 0; n--) { const x = rand(4, navW - 4), r = rand(...SNOW.R), y = restY(x, r, rand(0, 2)); if (!isFull(x, y)) settle(x, y, r); }
          state.keep = rand(...SNOW.LEFT);
        }
        if (!melt) { // đợt mới: chốt lượng tuyết còn lại rồi rơi tiếp
          const k = state.k;
          state.p = state.p.map(([u, rise, r]) => [u, rise * k, r * sizeOf(k)]).filter(c => c[2] > 1);
          state.k = 1; dirty = true;
        }
        state.phase = melt ? 'melt' : 'fall';
        state.t0 = end;
        state.dur = rand(...(melt ? SNOW.MELT : SNOW.FALL));
        save();
      }
      if (now - savedAt > 5000) save();
    }
    state.k = state.k || 1;

    function place() {
      // offset* là số đo bố cục, không bị sai khi thanh đang co giãn
      let docTop = 0;
      for (let el = anchor; el; el = el.offsetParent) docTop += el.offsetTop;
      const n = anchor.offsetWidth, t = Math.min(SKY, docTop); // không vượt quá mép trên trang
      const w = n + PAD * 2, h = t + anchor.offsetHeight + 6, q = Math.min(devicePixelRatio || 1, 2);
      if (n === navW && t === top && w === W && h === H && q === dpr) return;
      navW = n; top = t; W = w; H = h; dpr = q; dirty = true;
      radius = Math.min(parseFloat(getComputedStyle(anchor).borderTopLeftRadius) || 18, anchor.offsetHeight / 2);
      canvas.style.left = -(PAD + anchor.clientLeft) + 'px';
      canvas.style.top = -(top + anchor.clientTop) + 'px';
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      canvas.width = layer.width = Math.round(w * dpr);
      canvas.height = layer.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); lg.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function redrawLayer() {
      lg.clearRect(0, 0, W, H);
      const k = state.k;
      for (const [u, rise, r] of state.p) stamp(lg, u * navW + PAD, surface(u * navW) - rise * k, r * sizeOf(k));
      dirty = false;
    }

    // Những chỗ sát mặt thanh còn hở (chưa có hạt nào phủ)
    function gaps() {
      const out = [], k = state.k;
      for (let x = 5; x < navW - 4; x += 3)
        if (!state.p.some(([u, rise, r]) => rise * k < 3 && Math.abs(u * navW - x) < r * sizeOf(k) * 1.1)) out.push(x);
      return out;
    }
    const aimFlake = open => {
      const f = newFlake();
      if (open.length && !f.far && Math.random() < .75) { // rơi thẳng vào chỗ hở
        f.x = f.px = open.splice(Math.random() * open.length | 0, 1)[0] + PAD; f.aim = true;
      }
      return f;
    };
    const newFlake = () => ({ x: rand(0, W), y: rand(-20, -4), r: rand(...SNOW.R), v: rand(22, 42), p: rand(0, 6.3), sink: rand(0, 2), fade: 1, far: Math.random() < .3 });

    function frame(now) {
      raf = 0;
      if (dead) return;
      if (now - last < 32) { raf = requestAnimationFrame(frame); return; } // ~30fps
      const dt = Math.min((now - last) / 1000, .05); last = now;
      place(); update();
      const falling = state.phase === 'fall' && !still;
      if (falling && (spawn += dt * navW / SNOW.RATE) >= 1) {
        const taken = flakes.filter(f => f.aim).map(f => f.x - PAD);
        const open = gaps().filter(x => !taken.some(t => Math.abs(t - x) < 3));
        for (; spawn >= 1; spawn--) if (flakes.length < 150) flakes.push(aimFlake(open));
      }

      // 1) di chuyển và cho đọng TRƯỚC, 2) rồi mới vẽ: hạt không bị mất hình khung nào
      flakes = flakes.filter(f => {
        if (f.stopped) return (f.fade -= dt * 1.5) > 0;          // chỗ đã đầy: tan dần tại chỗ
        const x = f.px === undefined ? f.x : f.px;
        const onBar = !f.far && x - PAD > 3 && x - PAD < navW - 3;
        const stop = onBar ? restY(x - PAD, f.r, f.sink) : Infinity;
        const y = f.y + f.v * dt;
        if (y >= stop) {
          f.y = stop; f.px = x;
          if (isFull(x - PAD, stop) || !settle(x - PAD, stop, f.r)) { f.stopped = true; return true; }
          return false;
        }
        f.y = y;
        if (!f.aim && (stop - y > 7 || f.px === undefined)) { f.p += dt * 1.6; f.px = f.x + Math.sin(f.p) * 4; } // gần chạm thì rơi thẳng
        return y < H + 4;
      });

      if (dirty) redrawLayer();
      g.clearRect(0, 0, W, H);
      g.shadowColor = 'transparent';
      for (const f of flakes) {
        g.globalAlpha = Math.max(0, Math.min(1, f.fade, (H - f.y) / 14)) * (f.far ? .5 : 1);
        drawFlake(f.px === undefined ? f.x : f.px, f.y, f.far ? f.r * .7 : f.r);
      }
      g.globalAlpha = 1;
      shade();
      g.drawImage(layer, 0, 0, W, H);
      g.shadowColor = 'rgba(71,85,105,.3)'; g.shadowBlur = 2 * dpr; g.shadowOffsetY = .5 * dpr;
      g.drawImage(layer, 0, 0, W, H);
      g.shadowColor = 'transparent';
      schedule(falling || flakes.length > 0);
    }

    // Đang rơi: chạy hoạt ảnh. Đang tan: chỉ vẽ lại thỉnh thoảng cho nhẹ máy.
    function schedule(animate) {
      clearTimeout(timer);
      if (dead || document.hidden) return;
      if (animate) { if (!raf) raf = requestAnimationFrame(frame); }
      else timer = setTimeout(wake, DEMO ? 300 : 20e3);
    }
    function wake() { if (!raf && !dead && !document.hidden) raf = requestAnimationFrame(frame); }

    const ro = new ResizeObserver(wake);
    ro.observe(anchor); ro.observe(header);
    const events = [[document, 'visibilitychange', wake], [window, 'resize', wake], [window, 'pagehide', save]];
    events.forEach(([t, n, f]) => t.addEventListener(n, f));
    wake();

    return () => {
      save(); dead = true; cancelAnimationFrame(raf); clearTimeout(timer); ro.disconnect();
      events.forEach(([t, n, f]) => t.removeEventListener(n, f)); canvas.remove();
    };
  }

  /* ===== Năm mới 1/1: pháo hoa + lời chúc, đúng một lần mỗi năm, chỉ trong header ===== */
  const NY = { KEY: 'seasonal.newyear.shown', SHOW: 16000, END: 18500,
    COLORS: ['#ffd166', '#ffb020', '#ff5d8f', '#ff7a59', '#4fe3ff', '#5b8cff', '#a78bfa', '#5dfdb0', '#fff1c9'],
    TYPES: ['peony', 'ring', 'double', 'heart', 'star', 'willow', 'rainbow', 'crackle',
      'spiral', 'saturn', 'flower', 'butterfly', 'palm', 'strobe', 'multi'] };

  function startNewYear({ header, demo = NY_DEMO }) {
    const year = String(new Date().getFullYear());
    const shown = () => { try { return localStorage.getItem(NY.KEY) === year; } catch (e) { return false; } };
    let box = null, raf = 0, done = false;

    function stop() {
      done = true; cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', begin);
      if (box) box.remove();
      box = null;
    }

    function begin() {
      if (done || box || document.hidden) return;   // tab đang ẩn: đợi người dùng nhìn thấy mới bắn
      document.removeEventListener('visibilitychange', begin);
      if (!demo) {
        if (shown()) return;
        try { localStorage.setItem(NY.KEY, year); } catch (e) {}
      }
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!document.getElementById('ny-font')) {
        const f = document.createElement('link');
        f.id = 'ny-font'; f.rel = 'stylesheet';
        f.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,600&display=swap';
        document.head.appendChild(f);
      }

      box = document.createElement('div');
      box.title = 'Bấm để đóng';
      box.style.cssText = 'position:absolute;inset:0;overflow:hidden;z-index:30;cursor:pointer;background:radial-gradient(120% 160% at 50% 110%,#232a5c 0%,#0d1233 45%,#050819 100%);transition:opacity .8s';
      box.onclick = stop;
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
      const text = document.createElement('div');
      text.setAttribute('role', 'status');
      text.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:clamp(10px,2vw,22px);white-space:nowrap;background:radial-gradient(ellipse 34% 62% at 50% 50%,rgba(5,8,25,.72),transparent)';
      const word = document.createElement('span');
      word.textContent = 'Happy New Year';
      word.style.cssText = "font-family:'Playfair Display','Times New Roman',serif;font-style:italic;font-weight:600;letter-spacing:.015em;line-height:1.5;padding:0 .12em;font-size:clamp(23px,4vw,38px);background:linear-gradient(100deg,#e9c46a 20%,#fff6d8 40%,#fffdf5 50%,#f4d58d 62%,#d9a441 85%);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 10px rgba(255,200,90,.35))";
      // Icon tia sáng bốn cánh thay cho emoji
      const spark = () => {
        const i = document.createElement('span');
        i.setAttribute('aria-hidden', 'true');
        i.style.cssText = 'display:flex;filter:drop-shadow(0 0 6px rgba(255,209,102,.8))';
        i.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="#f6d98b"><path d="M12 0c.9 7 4.1 10.3 12 12-7.9 1.7-11.1 5-12 12-.9-7-4.1-10.3-12-12C7.9 10.3 11.1 7 12 0Z"/></svg>';
        if (!still && i.animate) i.animate([{ transform: 'scale(.75) rotate(0deg)', opacity: .7 }, { transform: 'scale(1.1) rotate(90deg)', opacity: 1 }], { duration: 1400, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
        return i;
      };
      text.append(spark(), word, spark());
      if (!still && word.animate) word.animate([{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }], { duration: 2600, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
      // Nền đêm: sao nhấp nháy, trăng, đường chân trời thành phố, số năm lớn
      const scene = document.createElement('div');
      scene.setAttribute('aria-hidden', 'true');
      scene.style.cssText = 'position:absolute;inset:0;pointer-events:none';
      let art = `<i style="position:absolute;right:9%;top:12%;width:20px;height:20px;border-radius:50%;box-shadow:-6px 4px 0 0 #ffe9a3;filter:drop-shadow(0 0 6px #ffd166)"></i><b style="position:absolute;left:4%;top:50%;transform:translateY(-50%);font:italic 700 clamp(30px,6vw,60px) 'Playfair Display','Times New Roman',serif;color:transparent;-webkit-text-stroke:1.2px #f6d98b;filter:drop-shadow(0 0 8px rgba(255,209,102,.9))">${year}</b>`;
      for (let i = 0; i < 45; i++) art += `<i data-star style="position:absolute;left:${rand(0, 100)}%;top:${rand(0, 70)}%;width:2px;height:2px;border-radius:2px;background:#fff;opacity:${rand(.3, .9)}"></i>`;
      let city = '';
      for (let x = 0, i = 0; x < 1000; i++) {
        const bw = rand(18, 44), bh = rand(10, 38);
        city += `<rect x="${x}" y="${50 - bh}" width="${bw}" height="${bh}" fill="#02040d"/>`;
        for (let wy = 54 - bh; wy < 46; wy += 7) for (let wx = x + 4; wx < x + bw - 4; wx += 8) if (Math.random() < .35) city += `<rect x="${wx}" y="${wy}" width="2.5" height="3" fill="#ffd166"/>`;
        x += bw + 2;
      }
      scene.innerHTML = art + `<svg viewBox="0 0 1000 50" preserveAspectRatio="none" style="position:absolute;left:0;bottom:0;width:100%;height:42%">${city}</svg>`;
      if (!still) scene.querySelectorAll('[data-star]').forEach(e => e.animate && e.animate([{ opacity: .15 }, { opacity: 1 }], { duration: rand(600, 1800), iterations: Infinity, direction: 'alternate' }));
      box.append(scene, canvas, text);
      header.appendChild(box);
      if (text.animate && !still) text.animate(
        [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
        { duration: 1100, easing: 'cubic-bezier(.2,.8,.2,1)' });
      if (box.animate && !still) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });

      const g = canvas.getContext('2d');
      let rockets = [], sparks = [], bag = [], t = 0, next = 0, last = performance.now();
      const pick = () => NY.COLORS[Math.random() * NY.COLORS.length | 0];
      const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);

      // Mỗi kiểu nổ là một cách xếp vận tốc ban đầu; drag: lực cản, grav: lực rơi
      function burst(x, y, color, type) {
        const second = pick(), k = rand(.55, 1.7); // k: nhịp nhanh/chậm của cả quả
        const add = (vx, vy, c = color, o) => sparks.push({ x, y, vx, vy, color: c, life: 1, decay: rand(.6, .95), drag: 1.6, grav: 40, tail: .07, size: 2, k, hz: rand(7, 16), ph: rand(0, 6.3), blink: Math.random() < .35, ...o });
        const circle = (n, fn) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; fn(a, Math.cos(a), Math.sin(a), i); } };
        if (type === 'ring') circle(36, (a, c, n) => add(c * 100, n * 55));
        else if (type === 'double') {
          circle(32, (a, c, n) => add(c * 115, n * 80));
          circle(18, (a, c, n) => add(c * 55, n * 38, second));
        } else if (type === 'heart') circle(40, a => add(
          16 * Math.sin(a) ** 3 * 5, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 5, color, { grav: 15, tail: .03, size: 3 }));
        else if (type === 'star') circle(50, (a, c, n, i) => {
          const v = 40 + 75 * Math.abs((i % 10) / 5 - 1); // 5 cánh
          add(Math.cos(a - Math.PI / 2) * v, Math.sin(a - Math.PI / 2) * v, color, { grav: 15, tail: .04 });
        });
        else if (type === 'spiral') circle(48, (a, c, n, i) => { const v = 20 + i * 2.2; add(Math.cos(a * 3) * v, Math.sin(a * 3) * v * .7, NY.COLORS[(i / 6 | 0) % NY.COLORS.length], { grav: 12, tail: .05, blink: false }); });
        else if (type === 'saturn') { circle(24, (a, c, n) => add(c * 40, n * 40, color)); circle(34, (a, c, n) => add(c * 130, n * 26 - c * 30, second, { blink: true })); }
        else if (type === 'flower') circle(60, (a, c, n) => { const v = 35 + 75 * Math.abs(Math.cos(3 * a)); add(c * v, n * v * .7, Math.abs(Math.cos(3 * a)) > .6 ? color : second, { grav: 15, tail: .04 }); });
        else if (type === 'butterfly') circle(56, a => { const v = (Math.exp(Math.cos(a)) - 2 * Math.cos(4 * a)) * 26; add(Math.sin(a) * v * 1.4, -Math.cos(a) * v, color, { grav: 12, tail: .03 }); });
        else if (type === 'palm') for (let j = 0; j < 7; j++) { const a = -Math.PI * (.08 + j * .14); for (let i = 1; i <= 6; i++) add(Math.cos(a) * i * 22, Math.sin(a) * i * 18, i === 6 ? second : '#00c853', { grav: 75, tail: .1, size: 3, blink: i === 6 }); }
        else if (type === 'strobe') circle(30, (a, c, n) => { const v = rand(25, 105); add(c * v, n * v * .7, pick(), { blink: true, hz: rand(18, 30), size: 4.5, tail: .01, decay: rand(.35, .55), drag: 2.4, grav: 18 }); });
        else if (type === 'multi') circle(7, (a, c, n) => add(c * 110, n * 70, pick(), { pop: true, decay: 1.9, size: 3.5, blink: false }));
        else if (type === 'willow') circle(32, (a, c, n) => { const v = rand(40, 100); add(c * v, n * v * .7, '#ffab00', { decay: rand(.4, .6), grav: 60, tail: .22, size: 1.8 }); });
        else if (type === 'crackle') circle(46, (a, c, n) => { const v = rand(20, 120); add(c * v, n * v * .7, pick(), { blink: true, hz: rand(20, 34), tail: .02, size: 3.4 }); });
        else circle(44, (a, c, n, i) => { const v = rand(50, 125); add(c * v, n * v * .7, type === 'rainbow' ? NY.COLORS[i % NY.COLORS.length] : i % 3 ? color : second); });
      }
      function launch(w, h) {
        if (!bag.length) bag = shuffle(NY.TYPES); // lần lượt đủ mọi kiểu rồi mới lặp
        rockets.push({ x: rand(.06, .94) * w, y: h, to: rand(.3, .6) * h, color: pick(), type: bag.pop(), v: rand(1.1, 2.6) });
      }
      function frame(now) {
        const dt = Math.min(Math.max(0, now - last) / 1000, .05); last = now; t += dt * 1000;
        if (t >= NY.END) return stop();
        if (t > NY.END - 800) box.style.opacity = 0;

        const w = box.clientWidth, h = box.clientHeight, q = Math.min(devicePixelRatio || 1, 2);
        if (canvas.width !== Math.round(w * q) || canvas.height !== Math.round(h * q)) {
          canvas.width = Math.round(w * q); canvas.height = Math.round(h * q);
        }
        g.setTransform(q, 0, 0, q, 0, 0);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'destination-out'; // làm mờ khung trước để tạo đuôi sáng
        g.fillStyle = `rgba(0,0,0,${1 - Math.pow(.72, dt * 60)})`;
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';

        if (!still && t < NY.SHOW && t >= next) {
          next = t + rand(150, 300);
          launch(w, h);
          if (Math.random() < .55) launch(w, h); // thỉnh thoảng bắn đôi
        }
        rockets = rockets.filter(r => {
          r.y -= h * r.v * dt;
          g.globalAlpha = .8; g.strokeStyle = r.color; g.lineWidth = 2;
          g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x, r.y + 10); g.stroke();
          if (r.y > r.to) return true;
          burst(r.x, r.to, r.color, r.type);
          return false;
        });
        const pops = [];
        sparks = sparks.filter(p => {
          const d = dt * p.k;
          if ((p.life -= p.decay * d) <= 0) { if (p.pop) pops.push(p); return false; }
          p.vx *= 1 - p.drag * d; p.vy = p.vy * (1 - p.drag * d) + p.grav * d;
          p.x += p.vx * d; p.y += p.vy * d;
          if (p.blink && Math.sin(t / 1000 * p.hz * 6.3 / 2 + p.ph) < -.1) return true; // nhấp nháy
          g.globalAlpha = Math.min(1, p.life * 1.8); g.strokeStyle = p.color; g.lineWidth = p.size * (.45 + .55 * p.life);
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * p.tail, p.y - p.vy * p.tail); g.stroke();
          return true;
        });
        pops.forEach(p => { // nổ tầng hai: chùm nhỏ lấp lánh
          const c = pick();
          for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * 55, vy: Math.sin(a) * 40, color: c, life: 1, decay: 1.1, drag: 2, grav: 35, tail: .05, size: 2.4, k: p.k, hz: 14, ph: rand(0, 6.3), blink: true }); }
        });
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
    }

    document.addEventListener('visibilitychange', begin);
    begin();
    return stop;
  }

  let nyNight = null; // null: theo giờ máy (18h–5h là tối)
  function nyBackdrop(header) {
    const style = document.createElement('style');
    style.textContent = 'header.ny-bg.ny-night #greeting-title,header.ny-bg.ny-night #greeting-sub{color:#fff3cf!important;-webkit-text-fill-color:#fff3cf!important;text-shadow:0 1px 5px #000}';
    document.head.appendChild(style);
    const rnd = n => Math.abs(Math.sin(n * 127.1) * 43758.5) % 1;
    let since = null;
    const stop = lunarScene(header, 'ny-bg', '#0f2a4a', 'rgba(255,255,255,.95)', (b, f, w, h, t) => {
      const hour = new Date().getHours(), night = nyNight ?? (hour >= 18 || hour < 5);
      header.classList.toggle('ny-night', night);
      since = night ? since ?? t : null;
      const on = night ? Math.min(.65, (t - since) / 5) : 0; // cửa sổ lần lượt lên đèn
      sky(b, w, h, night ? '#000' : '#8fd0ff', night ? '#05060d' : '#fff0d6');
      if (night) {
        for (let i = 0; i < w / 22; i++) disc(b, rnd(i) * w, rnd(i + 99) * h * .6, .8, .8, `rgba(255,255,255,${.4 + .35 * Math.sin(t * 2 + i)})`);
      } else {
        disc(b, w * .62, h * .28, 22, 22, 'rgba(255,214,90,.35)'); disc(b, w * .62, h * .28, 12, 12, '#ffd34d');
        for (let i = 0; i < w / 220; i++) { const x = (i * 240 + t * 7) % (w + 80) - 40, y = 14 + rnd(i) * 14; [[0, 0, 18], [13, -5, 12], [-14, 2, 11]].forEach(([u, v, r]) => disc(b, x + u, y + v, r, r * .6, 'rgba(255,255,255,.9)')); }
      }
      saigonSkyline(b, header, w, h, t, night, on, rnd);
    });
    return () => { stop(); style.remove(); header.classList.remove('ny-night'); };
  }

  // Đường chân trời trung tâm Sài Gòn: lớp xa -> Bitexco, Landmark 81 -> phố thấp và công trình quen thuộc phía trước
  function saigonSkyline(g, header, w, h, t, night, on, rnd) {
    const pick = (day, dark) => night ? dark : day;
    const poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); };
    const box = (x, y, a, b, c) => { g.fillStyle = c; g.fillRect(x, y, a, b); };
    const windows = (x, y, a, b, seed, dx = 6, dy = 6) => {
      for (let v = y + 3, r = 0; v < y + b - 3; v += dy, r++) for (let u = x + 2.5, c = 0; u < x + a - 3; u += dx, c++) {
        const lit = rnd(seed + r * 7 + c * 13) < on;
        box(u, v, 2.6, 3, lit ? ((r + c) % 4 ? '#ffd166' : '#fff3c4') : pick('rgba(255,255,255,.7)', '#2a3048'));
      }
    };
    const edge = (id, side, d) => { const e = header.querySelector(id); return e ? e.getBoundingClientRect()[side] - header.getBoundingClientRect().left : d; };
    const from = edge('#greeting-block', 'right', w * .25), to = edge('#main-tabs-container', 'left', w), end = edge('#main-tabs-container', 'right', w);
    const gap = Math.max(0, to - from), wide = w - end > 90;
    const L = to < w - 40 ? to + (w - to) * .5 : w * .8; // công trình trải tới giữa thanh tab, sau đó là bờ sông
    let bx = gap > 90 ? from + gap * .28 : Math.min(w * .5, L - 90);
    let lx = gap > 90 ? from + gap * .74 : L - 30;

    // 1) lớp xa: cao ốc mờ, nhiều kiểu đỉnh
    for (let x = -6, i = 0; x < w; i++) {
      const a = 14 + rnd(i + 40) * 20, b = h * (.25 + rnd(i + 51) * .3), y = h - b, c = pick(i % 2 ? '#b4cbe6' : '#c3d4ea', i % 2 ? '#0b0e1b' : '#0e1222');
      box(x, y, a, b, c);
      if (i % 4 === 0) poly(c, x, y, x + a, y - 8, x + a, y);
      else if (i % 4 === 1) { box(x + a * .2, y - 5, a * .6, 5, c); box(x + a / 2, y - 12, 1, 7, c); }
      else if (i % 4 === 2) { g.beginPath(); g.arc(x + a / 2, y, a / 2, Math.PI, 0); g.fill(); }
      windows(x, y, a, b, i * 31, 7, 9);
      x += a + rnd(i + 60) * 8;
    }

    // 2) Bitexco: dáng búp sen, sân đỗ trực thăng chìa ra
    // Toạ độ lấy theo tỷ lệ trên ảnh chụp thật rồi thu nhỏ theo chiều cao header
    const glass = (x0, x1, stops) => { const c = g.createLinearGradient(x0, 0, x1, 0); stops.forEach((v, i) => c.addColorStop(i / (stops.length - 1), v)); return c; };
    const bitexco = () => {
      const u = h * .82 / 1935, X = x => bx + (x - 690) * u, Y = y => h - (2270 - y) * u;
      const M = (x, y) => g.moveTo(X(x), Y(y)), L = (x, y) => g.lineTo(X(x), Y(y));
      const C = (a, b, c, d, e, f) => g.bezierCurveTo(X(a), Y(b), X(c), Y(d), X(e), Y(f));
      const body = () => { // thân: đỉnh vát nghiêng, thắt vào dưới sân đáp
        g.beginPath(); M(532, 2270); C(500, 1900, 500, 1500, 530, 1100); C(548, 800, 560, 550, 572, 335); L(660, 370);
        C(700, 560, 735, 740, 768, 920); L(770, 955); L(875, 1000); C(880, 1180, 855, 1350, 866, 1650); C(875, 1900, 870, 2100, 862, 2270); g.closePath();
      };
      const petal = () => { // mảng kính "cánh sen" ốp ngoài, vạt chéo ở chân
        g.beginPath(); M(572, 345); L(625, 355); C(670, 600, 725, 850, 735, 1000); C(770, 1300, 780, 1600, 778, 1950); C(700, 2040, 620, 2060, 585, 2030);
        C(515, 1950, 505, 1500, 530, 1100); C(548, 800, 560, 550, 572, 345); g.closePath();
      };
      g.fillStyle = glass(X(500), X(880), [pick('#2c5570', '#0f2236'), pick('#5d8296', '#1d3a56'), pick('#35566c', '#10243a')]); body(); g.fill();
      g.fillStyle = glass(X(500), X(780), [pick('#7fa9bd', '#22405c'), pick('#d3e8ee', '#44708f'), pick('#86adbf', '#27475f')]); petal(); g.fill();
      g.save(); body(); g.clip();
      for (let y = Y(335), n = 0; y < h; y += 2.6, n++) {
        box(X(490), y, 400 * u, .5, pick('rgba(20,45,65,.35)', 'rgba(150,200,240,.18)'));
        for (let c = 0; c < 4; c++) if (rnd(900 + n * 7 + c) < on * .55) box(X(525 + c * 90), y + .7, 2, 1.4, '#ffd978');
      }
      g.restore();
      g.strokeStyle = pick('#eef8fb', '#7fc8e8'); g.lineWidth = .7; petal(); g.stroke();
      g.strokeStyle = pick('#24465e', '#4f86aa'); body(); g.stroke();
      poly(pick('#64748b', '#8fa3c7'), X(760), Y(975), X(960), Y(975), X(870), Y(1035)); // giá đỡ
      g.fillStyle = pick('#f1f5f9', '#cbd5f5'); g.beginPath(); g.ellipse(X(868), Y(955), 148 * u, 34 * u, 0, 0, 7); g.fill();
      g.strokeStyle = pick('#64748b', '#475569'); g.stroke();
      box(X(515), h - 4, 380 * u, 4, night ? '#ffcf66' : '#b8cdd6'); // khối đế sáng đèn
    };
    const landmark = () => {
      const u = (h - 3) / 1628, X = x => lx + (x - 626) * u, Y = y => h - (1690 - y) * u;
      // [mép trái, mép phải, đỉnh]: khối cao vẽ trước, khối thấp chồng lên tạo giật cấp
      [[636, 690, 295], [564, 636, 325], [548, 636, 505], [636, 723, 655], [548, 617, 605], [622, 668, 875], [518, 655, 1000],
        [655, 728, 1018], [610, 655, 1055], [503, 690, 1380], [690, 742, 1385], [645, 752, 1470]].forEach(([a, b, y], n) => {
        const x = X(a), wd = (b - a) * u, top = Y(y);
        g.fillStyle = glass(x, x + wd, [pick('#9fd0ee', '#3d6190'), pick('#4f8cbc', '#1f3a62'), pick('#27557f', '#122541')]);
        g.fillRect(x, top, wd, h - top);
        for (let v = top + 2; v < h; v += 2.4) box(x, v, wd, .4, pick('rgba(255,255,255,.38)', 'rgba(150,190,255,.16)'));
        box(x + wd / 2, top, .4, h - top, pick('rgba(15,40,65,.5)', 'rgba(0,0,0,.45)'));
        box(x, top, .6, h - top, pick('#e3f4ff', '#6e9fdd')); box(x, top, wd, .8, pick('#e3f4ff', '#a8ccff'));
        for (let v = top + 3, r = 0; v < h - 2; v += 4.8, r++) if (rnd(1300 + n * 41 + r) < on * .8) box(x + 1 + rnd(n + r * 3) * Math.max(0, wd - 3), v, 1.6, 1.4, '#ffe39a');
      });
      [360, 660, 1000, 1380].forEach(y => box(X(y < 700 ? 564 : y < 1100 ? 548 : 505), Y(y), (y < 700 ? 126 : y < 1100 ? 178 : 235) * u, 1, pick('#1d3d5c', '#0a1526'))); // tầng kỹ thuật
      box(X(607), Y(62), Math.max(1.6, 38 * u), Y(300) - Y(62), pick('#24384f', '#5c7db0')); // chóp cột vuông dài
      if (night) disc(g, X(626), Y(62) + 1, 1.6, 1.6, Math.sin(t * 4) > 0 ? '#ff5252' : '#7a1f1f');
    };

    // Tòa IFC: khối kính thẳng, đai mái vàng nhiều tầng gần đỉnh, hai tháp thấp bên cạnh
    const ifc = () => {
      const u = h * .84 / 410, cx = Math.max(34, Math.min(bx - 70, from * .55));
      const R = (a, y, b, z, c) => box(cx + (a - 261) * u, h - (535 - y) * u, (b - a) * u, (z - y) * u, c);
      const gold = pick('#e2b65a', '#ffd166');
      [[68, 353, 145], [151, 422, 203], [204, 125, 318]].forEach(([a, y, b], n) => {
        R(a, y, b, 535, pick('#3f6488', '#16263f')); R(b - (b - a) * .18, y, b, 535, pick('#2d4a68', '#0e1a2e'));
        for (let v = y + 8, r = 0; v < 530; v += 14, r++) { R(a, v, b, v + 2, pick('rgba(225,240,255,.45)', 'rgba(150,190,240,.18)')); if (rnd(1700 + n * 60 + r) < on * .8) R(a + 6 + rnd(r + n) * (b - a - 30), v + 3, a + 24 + rnd(r + n) * (b - a - 30), v + 11, '#ffe39a'); }
      });
      for (let y = 214; y < 292; y += 15) { R(196, y, 326, y + 6, gold); R(206, y + 6, 316, y + 15, pick('#56748f', '#2a2414')); }
      R(218, 505, 392, 520, gold); R(218, 522, 392, 535, pick('#8a6f45', '#5a431c'));
    };
    ifc();

    // 3) lớp trước: chợ Bến Thành, nhà thờ Đức Bà, trụ sở UBND, xen nhà phố và cây
    const k = Math.min(1.1, h / 74);
    const lamp = pick('#7a4a22', '#ffd166'), trim = pick('#fff7e0', '#d9b977');
    const line = (c, lw, x1, y1, x2, y2) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    const arch = (x, y, a, b, c) => { box(x, y + a / 2, a, b - a / 2, c); disc(g, x + a / 2, y + a / 2, a / 2, a / 2, c); };
    const floodlight = r => { if (!night) return; const c = g.createRadialGradient(0, 0, 0, 0, 0, r); c.addColorStop(0, 'rgba(255,190,90,.45)'); c.addColorStop(1, 'rgba(255,190,90,0)'); disc(g, 0, 0, r, r, c); };
    const market = () => { // theo ảnh: toạ độ điểm ảnh, tâm x = 494, chân y = 470
      floodlight(48);
      const u = .115, X = x => (x - 494) * u, Y = y => (y - 470) * u;
      const R = (a, y, b, z, c) => box(X(a), Y(y), (b - a) * u, (z - y) * u, c);
      const P = (c, ...p) => poly(c, ...p.map((v, i) => i % 2 ? Y(v) : X(v)));
      const wall = pick('#f8e9a8', '#8f7a40'), white = pick('#fffdf0', '#cbbd8a'), roof = pick('#e8682f', '#80351c'), dark = night ? '#ffd166' : '#3b332c';
      for (const d of [-1, 1]) { // hai dãy nhà bên: mái ngói và cửa vòm
        const A = x => 494 + d * (x - 494);
        P(roof, A(750), 345, A(790), 305, A(830), 335, A(880), 305, A(900), 345);
        R(Math.min(A(745), A(900)), 342, Math.max(A(745), A(900)), 470, wall);
        [780, 850].forEach(x => { arch(X(A(x) - 24), Y(370), 48 * u, 100 * u, dark); R(A(x) - 22, 405, A(x) + 22, 445, pick('#d9452b', '#8a2a18')); });
        P(roof, A(590), 290, A(605), 252, A(690), 290);
      }
      R(245, 285, 745, 470, wall); R(245, 283, 745, 292, white);
      R(385, 240, 603, 470, wall); R(385, 237, 603, 246, white);
      [250, 390, 440, 560, 598, 715, 740].forEach(x => R(x, x > 385 && x < 600 ? 242 : 285, x + 6, 470, white)); // trụ nổi
      arch(X(440), Y(310), 112 * u, 160 * u, white); arch(X(448), Y(320), 96 * u, 150 * u, dark);
      [[283, 375], [622, 710]].forEach(([a, b]) => { R(a, 368, b, 392, white); R(a, 395, b, 418, pick('#6cc0c0', '#2c6666')); R(a, 418, b, 470, dark); });
      R(480, 262, 508, 303, pick('#3f8a4a', '#2a5a32'));
      R(408, 92, 580, 240, wall); R(408, 92, 418, 240, white); R(570, 92, 580, 240, white); // tháp đồng hồ
      P(wall, 395, 95, 383, 50, 604, 50, 592, 95); P(roof, 378, 50, 420, 36, 567, 36, 610, 50);
      R(490, 4, 496, 36, pick('#8a7a55', '#d9c98f')); R(445, 70, 543, 80, pick('#7d7560', '#4a442f'));
      disc(g, X(494), Y(170), 33 * u, 33 * u, pick('#3fa9d6', '#7fd8ff')); disc(g, X(494), Y(170), 25 * u, 25 * u, '#fff');
      line('#14435c', .5, X(494), Y(170), X(494), Y(150)); line('#14435c', .5, X(494), Y(170), X(510), Y(180));
      g.fillStyle = pick('#4a3a20', '#fff3c4'); g.font = '700 ' + 25 * u + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.fillText('CHỢ BẾN THÀNH', 0, Y(235), 172 * u);
    };
    const cathedral = () => {
      floodlight(36);
      const brick = pick('#c4583f', '#7a342a'), dark = pick('#5b2a22', '#ffd166');
      box(-13, -25, 26, 25, brick); poly(pick('#9d3f2d', '#55221c'), -10, -25, 0, -35, 10, -25); line(trim, .8, -10, -25, 0, -35); line(trim, .8, 0, -35, 10, -25);
      line(trim, .8, 0, -40, 0, -35); line(trim, .8, -1.8, -38, 1.8, -38);
      [-17, 8].forEach(u => {
        box(u, -37, 9, 37, brick); [-37, -26, -12].forEach(y => box(u - .5, y, 10, 1.2, trim));
        poly(pick('#64748b', '#8793ad'), u, -37, u + 4.5, -55, u + 9, -37); line(trim, .5, u + 4.5, -55, u + 4.5, -37);
        line(trim, .8, u + 4.5, -61, u + 4.5, -55); line(trim, .8, u + 3, -59, u + 6, -59);
        [u + 1.5, u + 5.3].forEach(x => { arch(x, -34, 2.2, 6, dark); arch(x, -23, 2.2, 7, dark); });
        arch(u + 2, -9, 5, 9, dark);
      });
      disc(g, 0, -18, 5, 5, trim); disc(g, 0, -18, 4, 4, night ? '#ffb4d0' : '#6b8fc4');
      for (let n = 0; n < 4; n++) line(trim, .5, -Math.cos(n * .785) * 4, -18 - Math.sin(n * .785) * 4, Math.cos(n * .785) * 4, -18 + Math.sin(n * .785) * 4);
      [-7, -2.5, 2].forEach(u => arch(u, -8, 4.5, 8, dark));
    };
    const cityHall = () => { // theo ảnh: tâm x = 1201, chân y = 1515
      floodlight(48);
      const u = .044, X = x => (x - 1201) * u, Y = y => (y - 1515) * u;
      const R = (a, y, b, z, c) => box(X(a), Y(y), (b - a) * u, (z - y) * u, c);
      const P = (c, ...p) => poly(c, ...p.map((v, i) => i % 2 ? Y(v) : X(v)));
      const wall = pick('#efd3a0', '#8d713c'), white = pick('#fffaf0', '#d3c39a'), roof = pick('#d4592f', '#762d1a'), dark = night ? '#ffd166' : '#4f5a48';
      const A = (x, y, a, b, c) => arch(X(x - a / 2), Y(y), a * u, b * u, c);
      R(230, 1040, 2172, 1515, wall); R(230, 1020, 2172, 1045, white); R(230, 1262, 2172, 1290, white); // hai cánh dài
      for (const x of [290, 420, 2000, 2110]) { A(x, 1145, 70, 105, dark); A(x, 1370, 70, 110, dark); R(x + 50, 1060, x + 72, 1500, white); }
      for (const c of [720, 1682]) { // hai khối mái ngói
        R(c - 170, 850, c + 170, 1515, wall); R(c - 182, 832, c + 182, 858, white);
        P(roof, c - 140, 832, c - 70, 728, c + 70, 728, c + 140, 832); R(c - 72, 700, c + 72, 728, white);
        [-66, 0, 66].forEach(d => R(c + d - 5, 660, c + d + 5, 700, white));
        P(white, c - 120, 1020, c, 945, c + 120, 1020);
        A(c, 1110, 150, 170, white); A(c, 1125, 120, 150, dark);
        R(c - 115, 1085, c - 90, 1262, white); R(c + 90, 1085, c + 115, 1262, white); R(c - 90, 1232, c + 90, 1262, white);
        A(c, 1360, 90, 130, dark);
      }
      P(white, 970, 985, 1085, 912, 1317, 912, 1440, 985); R(970, 985, 1440, 1010, white); // trán tường và phù điêu
      disc(g, X(1201), Y(915), 75 * u, 55 * u, white);
      [-2, -1, 0, 1, 2].forEach(i => { const c = 1201 + i * 130; A(c, 1130, 96, 120, dark); A(c, 1365, 80, 148, dark); R(c - 48, 1250, c + 48, 1278, white); });
      for (let x = 1011; x < 1420; x += 130) R(x - 9, 1095, x + 9, 1272, white); // hàng cột
      R(1118, 660, 1284, 910, wall); R(1100, 828, 1302, 855, white); R(1128, 640, 1274, 662, white); // tháp đồng hồ
      R(1126, 660, 1146, 775, white); R(1256, 660, 1276, 775, white);
      disc(g, X(1201), Y(733), 32 * u, 32 * u, '#3b3b3b'); disc(g, X(1201), Y(733), 25 * u, 25 * u, '#fff');
      R(1140, 560, 1262, 640, wall); R(1125, 535, 1275, 560, white); R(1152, 440, 1242, 535, wall); A(1197, 490, 30, 45, dark); R(1150, 422, 1244, 448, white);
      R(1190, 110, 1200, 422, pick('#8a929c', '#cbd5e1'));
      const wave = Math.sin(t * 4) * 12;
      P('#da251d', 1198, 112, 1245, 95 + wave, 1290, 75, 1285, 165 + wave, 1245, 170, 1198, 205);
      g.fillStyle = '#ffde00'; g.beginPath();
      for (let n = 0; n < 10; n++) { const a = n * .6283 - 1.5708, q = n % 2 ? 11 : 28; g.lineTo(X(1238 + Math.cos(a) * q), Y(137 + wave / 2 + Math.sin(a) * q)); }
      g.fill();
    };
    const postOffice = () => { // theo ảnh, nắn thẳng mặt tiền: tâm x = 335, chân y = 398
      floodlight(50);
      const u = .17, X = x => (x - 335) * u, Y = y => (y - 398) * u;
      const R = (a, y, b, z, c) => box(X(a), Y(y), (b - a) * u, (z - y) * u, c);
      const A = (x, y, a, b, c) => arch(X(x - a / 2), Y(y), a * u, b * u, c);
      const wall = pick('#ffc61a', '#9a7412'), white = pick('#fffaf0', '#d6c79c'), green = night ? '#ffd166' : '#2f7a55';
      R(40, 268, 630, 398, wall); R(40, 260, 630, 270, white); R(40, 320, 630, 327, white); // hai cánh thẳng
      for (let x = 62; x < 215; x += 30) for (const c of [x, 670 - x]) { A(c, 275, 18, 42, green); A(c, 335, 18, 34, green); }
      R(218, 215, 452, 398, wall); R(210, 207, 460, 218, white);
      R(225, 140, 445, 207, wall); R(215, 128, 455, 142, white); R(240, 122, 430, 130, white);
      for (let x = 244; x < 440; x += 27) A(x, 168, 16, 34, green); // tầng mái
      A(335, 232, 122, 166, white); A(335, 243, 104, 155, pick('#2c4a40', '#ffcf66'));
      disc(g, X(335), Y(296), 19 * u, 19 * u, '#fff'); line('#1f2937', .5, X(335), Y(296), X(335), Y(283)); line('#1f2937', .5, X(335), Y(296), X(345), Y(301));
      g.fillStyle = pick('#1d4ed8', '#1e3a8a'); g.font = '700 ' + 19 * u + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('BƯU ĐIỆN', 0, Y(272), 90 * u);
      R(280, 328, 390, 348, white); R(292, 348, 378, 398, pick('#1f4a3a', '#ffd166'));
      [232, 438].forEach(x => { A(x, 245, 16, 40, green); A(x, 330, 16, 36, green); });
      R(334, 45, 336, 122, pick('#64748b', '#cbd5e1')); poly('#da251d', X(336), Y(105), X(356), Y(108), X(356), Y(120), X(336), Y(119));
    };
    const bridge = () => { // cầu Ba Son: trụ cong nghiêng, dây văng; đêm phát sáng xanh
      const u = .066, X = x => (x - 1115) * u, Y = y => -11 + (y - 1225) * u;
      const steel = pick('#f4f6f8', '#2fd4ff'), cable = pick('rgba(90,105,125,.75)', 'rgba(60,160,255,.85)');
      box(-78, -6, 156, 6, pick('#7fa8bd', '#071a3a'));
      for (let i = 0; i < 12; i++) box(-70 + i * 12.5, -3.5 + (i % 3), 6, .7, night ? 'rgba(80,190,255,.6)' : 'rgba(255,255,255,.6)');
      for (let i = 1; i <= 11; i++) { // dây văng hai phía
        const y = 500 + i * 42, x = 1630 - i * 14;
        line(cable, .45, X(x), Y(y), X(1350 - i * 120), Y(1222)); line(cable, .45, X(x), Y(y), X(1500 + i * 64), Y(1232));
      }
      if (night) { g.shadowColor = '#1e90ff'; g.shadowBlur = 8; }
      box(X(0), Y(1215), 2230 * u, 2.4, pick('#e8edf2', '#1f8fff'));
      g.fillStyle = steel; g.beginPath(); g.moveTo(X(1395), Y(1330));
      g.bezierCurveTo(X(1420), Y(1000), X(1480), Y(750), X(1640), Y(420)); g.lineTo(X(1668), Y(432));
      g.bezierCurveTo(X(1560), Y(720), X(1490), Y(1000), X(1495), Y(1330)); g.fill();
      g.shadowBlur = 0;
    };
    const flag = (x, y) => { const v = Math.sin(t * 4 + x) * .8; line(pick('#8a929c', '#cbd5e1'), .5, x, y, x, y + 10); poly('#da251d', x, y, x + 8, y + v, x + 8, y + 5 + v, x, y + 5); disc(g, x + 3.8, y + 2.5 + v / 2, 1.1, 1.1, '#ffde00'); };
    const palace = () => { // Dinh Độc Lập: khối ngang trắng, hàng trụ và lam hoa đá
      floodlight(56);
      const u = .065, X = x => (x - 972) * u, Y = y => (y - 810) * u;
      const R = (a, y, b, z, c) => box(X(a), Y(y), (b - a) * u, (z - y) * u, c);
      const white = pick('#fbfaf4', '#cfc6a8'), shade = pick('#e8e2cc', '#8c835f'), dark = night ? '#ffd166' : '#4a5a68';
      R(92, 684, 1822, 755, pick('#8b8478', '#3d3830')); R(360, 684, 1555, 755, dark); R(92, 755, 1822, 810, pick('#bf9570', '#4a3625'));
      R(92, 400, 1835, 684, shade); R(92, 396, 1850, 425, white); R(85, 652, 1835, 684, white);
      R(105, 430, 1810, 452, dark);
      for (let x = 100; x <= 1830; x += 77) R(x, 425, x + 14, 660, white); // trụ đứng
      for (let x = 365; x < 1550; x += 26) for (const y of [485, 540, 590]) disc(g, X(x), Y(y), .55, 1.6, pick('#5d6b73', '#c99a3c'));
      for (const x of [125, 210, 292, 1590, 1673, 1756]) { R(x, 500, x + 35, 535, dark); R(x, 558, x + 35, 598, dark); }
      R(850, 505, 1062, 620, dark); R(850, 505, 1062, 525, white); R(850, 592, 1062, 620, white);
      R(195, 365, 1722, 396, white); R(750, 303, 1165, 325, white); R(810, 325, 1100, 380, dark); R(900, 325, 915, 380, white); R(1000, 325, 1015, 380, white);
      for (const x of [420, 560, 690, 1210, 1390, 1530]) { line('#6b5a3a', .5, X(x), Y(368), X(x), Y(335)); disc(g, X(x), Y(335), 1.3, .9, pick('#3f8f4a', '#1f4a2c')); }
      flag(X(957), Y(150));
      disc(g, 0, Y(815), 24, 2.4, pick('#3f8f3a', '#163a1c')); // bồn phun nước
      for (let i = -3; i <= 3; i++) line('rgba(190,230,255,.85)', .5, 0, Y(640 + Math.abs(i) * 30), i * 2.6, Y(805));
    };
    const opera = () => { // Nhà hát Thành phố: vòm cong lớn, mái xám, bậc thềm
      floodlight(40);
      const u = .18, X = x => (x - 283) * u, Y = y => (y - 313) * u;
      const R = (a, y, b, z, c) => box(X(a), Y(y), (b - a) * u, (z - y) * u, c);
      const A = (x, y, a, b, c) => arch(X(x - a / 2), Y(y), a * u, b * u, c);
      const wall = pick('#efdccb', '#93765c'), white = pick('#fffaf3', '#d8c8a4'), roof = pick('#8a9099', '#3b4150'), dark = night ? '#ffd166' : '#4a3a34';
      poly(roof, X(105), Y(140), X(130), Y(80), X(436), Y(80), X(462), Y(140));
      R(90, 140, 476, 282, wall); R(86, 132, 480, 146, white); R(90, 272, 476, 290, pick('#c09a80', '#5c4334'));
      A(283, 72, 162, 215, white); A(283, 90, 126, 195, pick('#b98f7c', '#6b4a38')); A(283, 118, 88, 70, night ? '#ffe39a' : '#7fb0b0');
      for (const x of [245, 283, 321]) R(x - 13, 170, x + 13, 200, dark);
      R(228, 201, 338, 217, pick('#22382e', '#0f2018')); for (const x of [247, 318]) R(x - 11, 244, x + 11, 282, dark);
      for (const x of [203, 216, 350, 364]) R(x - 4, 162, x + 4, 272, white);
      for (const x of [136, 430]) { A(x, 185, 28, 55, white); A(x, 190, 22, 48, dark); }
      disc(g, 0, Y(62), 4, 2.6, white); line(white, 1, X(250), Y(60), X(283), Y(40)); line(white, 1, X(283), Y(40), X(316), Y(60));
      for (let i = 0; i < 4; i++) R(175 - i * 11, 282 + i * 8, 391 + i * 11, 290 + i * 8, pick(i % 2 ? '#9a9a98' : '#b5b5b2', i % 2 ? '#3a3a40' : '#4a4a52'));
    };
    const used = [];
    // xếp lần lượt từ trái sang, cầu Ba Son đầu tiên; thiếu chỗ thì thu nhỏ, rồi mới bỏ công trình cuối
    const list = [[63, bridge], [56, palace], [35, opera], [17, bitexco], [47, market], [18, cathedral], [23, landmark], [50, postOffice], [43, cityHall]];
    const total = () => list.reduce((n, [half]) => n + half * 2, 0);
    while (list.length > 1 && total() * .7 > L) list.pop();
    const sc = Math.min(k, L / total()), space = Math.max(0, L - total() * sc) / list.length;
    let next = space / 2, bridgeX = null;
    list.forEach(([half, draw]) => {
      const x = next + half * sc; next = x + half * sc + space;
      used.push([x, half * sc]);
      if (draw === bridge) { bridgeX = x; return; } // vẽ sau con đường
      if (draw === bitexco) { bx = x; return bitexco(); } // hai tháp vẽ theo chiều cao header, có chỗ đứng riêng
      if (draw === landmark) { lx = x; return landmark(); }
      g.save(); g.translate(x, h - 2); g.scale(sc, sc); draw(); g.restore();
    });
    const walls = pick(['#f2a98c', '#f6d58b', '#9fd1c0', '#c9b3e6', '#f3b6c8'], ['#1d1822', '#211d18', '#121f22', '#1a1728', '#22161f']);
    for (let x = 0, i = 0; x < w; i++) {
      const a = 13 + rnd(i + 70) * 14, b = h * (.13 + rnd(i + 81) * .15), y = h - b;
      if (x + a <= L && !used.some(([u, half]) => x < u + half && x + a > u - half)) {
        if (i % 5 === 3 || x < from) { // cây xanh; phía trái chỉ để cây cho công trình nổi bật
          box(x + a / 2 - 1, h - 9, 2, 9, pick('#7c5a3a', '#2b2118'));
          [[0, -13, 7], [-5, -9, 5], [5, -9, 5]].forEach(([u, v, r]) => disc(g, x + a / 2 + u, h + v, r, r, pick('#4f9e6a', '#10301f')));
        } else {
          box(x, y, a, b, walls[i % 5]);
          if (i % 3 === 0) poly(pick('#b45a3c', '#3a1d16'), x - 1, y, x + a / 2, y - 7, x + a + 1, y);
          else box(x - 1, y - 2, a + 2, 2.5, pick('#8b6f63', '#343047'));
          windows(x, y, a, b - 4, i * 17 + 3, 6, 7);
          box(x, h - 5, a, 2, pick(i % 2 ? '#e0524a' : '#2f8f83', i % 2 ? '#ff6b8a' : '#34d3c0')); // mái hiên, bảng hiệu
        }
      }
      x += a + 1;
    }
    box(0, h - 3, L, 3, pick('#8b95a7', '#12141f'));
    for (let x = 4; x < L - 8; x += 18) box(x, h - 1.8, 8, .8, '#f8fafc'); // vạch đường
    for (let x = 30; x < L - 8; x += 95) {
      box(x, h - 17, 1, 14, pick('#475569', '#64748b'));
      if (night) disc(g, x + .5, h - 17, 6, 6, 'rgba(255,209,102,.25)');
      disc(g, x + .5, h - 17, 2, 2, night ? '#ffe9a3' : '#fff');
    }
    if (bridgeX !== null) { g.save(); g.translate(bridgeX, h); g.scale(sc * .85, sc * .85); bridge(); g.restore(); }
    riverside(g, L, w, h, t, night, rnd);
  }

  // Bờ sông sau thanh tab: hàng cây, kè đá và mặt nước gợn sóng nhẹ
  function riverside(g, L, w, h, t, night, rnd) {
    const top = h - Math.min(11, h * .14); // mặt nước thấp, gọn
    for (let x = L + 8, i = 0; x < w + 8; x += 13 + rnd(i + 5) * 7, i++) { // cây
      const r = 6 + rnd(i + 9) * 4, y = top - r - 9;
      g.fillStyle = night ? '#2b2118' : '#7c5a3a'; g.fillRect(x - 1, y, 2, top - 5 - y);
      [[0, -2, 1], [-.7, .25, .72], [.7, .25, .72]].forEach(([u, v, q]) => disc(g, x + u * r, y + v * r, r * q, r * q, night ? (i % 2 ? '#0f2e1f' : '#143a27') : (i % 2 ? '#4f9e6a' : '#69b47c')));
    }
    // bờ kè đá ngay trên mặt nước
    g.fillStyle = night ? '#2a3042' : '#b9b0a0'; g.fillRect(L, top - 6, w - L, 7);
    g.fillStyle = night ? '#3b4360' : '#ded7c8'; g.fillRect(L, top - 6, w - L, 1.4);
    g.fillStyle = night ? '#161b29' : '#8f8676';
    for (let row = 0; row < 2; row++) { g.fillRect(L, top - 2 - row * 2.5, w - L, .5); for (let x = L + row * 5; x < w; x += 10) g.fillRect(x, top - 4.5 + row * 2.5, .6, 2.5); }
    // lan can trên mặt kè
    g.fillStyle = night ? '#9aa6c8' : '#f8fafc';
    for (let x = L + 1; x < w; x += 6) g.fillRect(x, top - 12, 1, 6);
    g.fillRect(L, top - 13, w - L, 1.5); g.fillRect(L, top - 9.5, w - L, .7);
    for (let x = L + 1; x < w; x += 36) { g.fillRect(x - .5, top - 15, 2.4, 9); disc(g, x + .7, top - 15.5, 1.7, 1.7, night ? '#ffe9a3' : '#cbd5e1'); }
    const water = g.createLinearGradient(0, top, 0, h);
    water.addColorStop(0, night ? '#0c2348' : '#8fd3ee'); water.addColorStop(1, night ? '#040d1f' : '#3f93c4');
    g.fillStyle = water; g.fillRect(L, top + 1, w - L, h - top);
    g.lineWidth = .9; g.lineCap = 'round';
    for (let row = 0; row < 3; row++) {
      const y = top + 3 + row * (h - top - 3) / 3;
      g.strokeStyle = night ? `rgba(120,180,255,${.45 - row * .07})` : `rgba(255,255,255,${.85 - row * .12})`;
      g.beginPath();
      for (let x = L; x <= w; x += 4) {
        const wy = y + Math.sin(x * .09 - t * (1.1 + row * .2) + row * 2) * .8;
        if (x === L || Math.sin(x * .021 + row * 1.7 + t * .25) < -.2) g.moveTo(x, wy); else g.lineTo(x, wy); // sóng đứt đoạn
      }
      g.stroke();
    }
    if (night) for (let i = 0; i < (w - L) / 34; i++) { g.fillStyle = `rgba(255,209,102,${.25 + .2 * Math.sin(t * 2 + i)})`; g.fillRect(L + 12 + i * 34, top + 2, 2, 3 + rnd(i) * 5); }
  }

  function startNewYearDay(ctx) {
    const { header } = ctx, stopBg = nyBackdrop(header), stopFx = startNewYear(ctx);
    const stopShow = () => { stopFx(); stopBg(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return stopShow;
    const layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:14';
    const colors = ['#ffd166', '#ff5d8f', '#4fe3ff', '#a78bfa', '#5dfdb0'];
    for (let i = 0; i < 36; i++) {
      const p = document.createElement('i'), h = header.clientHeight + 16;
      p.style.cssText = `position:absolute;top:-10px;left:${Math.random() * 100}%;width:5px;height:8px;background:${colors[i % 5]}`;
      layer.appendChild(p);
      if (p.animate) p.animate([{ transform: 'translate(0,0) rotate(0deg)' }, { transform: `translate(${Math.random() * 60 - 30}px,${h}px) rotate(720deg)` }], { duration: 3500 + Math.random() * 4000, delay: -Math.random() * 7000, iterations: Infinity });
    }
    header.appendChild(layer);
    return () => { stopShow(); layer.remove(); };
  }

  /* ===== Tết Nguyên Đán: từ 7 ngày trước mùng 1 đến hết mùng 5 (tính theo âm lịch Việt Nam, UTC+7) ===== */
  // Thuật toán âm lịch của Hồ Ngọc Đức
  const INT = Math.floor, RAD = Math.PI / 180, TZ = 7;
  function newMoonDay(k) { // số ngày Julius (giờ VN) của điểm sóc thứ k
    const T = k / 1236.85, T2 = T * T, T3 = T2 * T;
    const M = (359.2242 + 29.10535608 * k - .0000333 * T2 - .00000347 * T3) * RAD;
    const P = (306.0253 + 385.81691806 * k + .0107306 * T2 + .00001236 * T3) * RAD;
    const F = (21.2964 + 390.67050646 * k - .0016528 * T2 - .00000239 * T3) * RAD;
    const jd = 2415020.75933 + 29.53058868 * k + .0001178 * T2 - .000000155 * T3 + .00033 * Math.sin((166.56 + 132.87 * T - .009173 * T2) * RAD);
    const c = (.1734 - .000393 * T) * Math.sin(M) + .0021 * Math.sin(2 * M) - .4068 * Math.sin(P) + .0161 * Math.sin(2 * P) - .0004 * Math.sin(3 * P)
      + .0104 * Math.sin(2 * F) - .0051 * Math.sin(M + P) - .0074 * Math.sin(M - P) + .0004 * Math.sin(2 * F + M) - .0004 * Math.sin(2 * F - M)
      - .0006 * Math.sin(2 * F + P) + .001 * Math.sin(2 * F - P) + .0005 * Math.sin(2 * P + M);
    const dt = T < -11 ? .001 + .000839 * T + .0002261 * T2 - .00000845 * T3 - .000000081 * T * T3 : -.000278 + .000265 * T + .000262 * T2;
    return INT(jd + c - dt + .5 + TZ / 24);
  }
  function sunSector(day) { // cung hoàng đạo 30° của mặt trời lúc 0h ngày đó (0..11)
    const T = (day - 2451545.5 - TZ / 24) / 36525, T2 = T * T;
    const M = (357.5291 + 35999.0503 * T - .0001559 * T2 - .00000048 * T * T2) * RAD;
    const L = (280.46645 + 36000.76983 * T + .0003032 * T2
      + (1.9146 - .004817 * T - .000014 * T2) * Math.sin(M) + (.019993 - .000101 * T) * Math.sin(2 * M) + .00029 * Math.sin(3 * M)) * RAD;
    return INT((((L % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / Math.PI * 6);
  }
  const jdn = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5 + 2440588;
  function month11(y) { // ngày đầu tháng 11 âm (tháng chứa Đông chí)
    const k = INT((jdn(y, 12, 31) - 2415021) / 29.530588853), nm = newMoonDay(k);
    return sunSector(nm) >= 9 ? newMoonDay(k - 1) : nm;
  }
  const lunarCache = {};
  function lunarStart(y, month) { // ngày Julius của mùng 1 tháng âm (1..10) trong năm y
    const key = y + '-' + month;
    if (lunarCache[key]) return lunarCache[key];
    const a = month11(y - 1), k = INT(.5 + (a - 2415021.076998695) / 29.530588853);
    let off = month + 1; // đếm từ tháng 11 năm trước
    if (month11(y) - a > 365) { // năm có tháng nhuận: tìm xem có nhuận trước tháng Giêng không
      let i = 1, arc = sunSector(newMoonDay(k + i)), prev;
      do { prev = arc; arc = sunSector(newMoonDay(k + ++i)); } while (arc !== prev && i < 14);
      if (off >= i - 1) off++;
    }
    return (lunarCache[key] = newMoonDay(k + off));
  }
  const tetDay = y => lunarStart(y, 1);
  // số ngày so với mùng 1: -7..4 là trong mùa Tết, ngoài khoảng đó trả về null
  function tetOffset(date) {
    const n = jdn(date.getFullYear(), date.getMonth() + 1, date.getDate()), d = n - tetDay(date.getFullYear());
    return d >= -7 && d <= 4 ? d : null;
  }

  const TET_BEFORE = [
    'Tết sắp đến, học nốt cho trọn năm cũ nhé!',
    'Dọn nhà đón Tết, dọn luôn bài tồn.',
    'Cuối năm chăm chỉ, đầu năm thảnh thơi.',
    'Mai sắp nở, mục tiêu cũng sắp đạt rồi.',
    'Cố thêm chút nữa, Tết đang chờ bạn.',
    'Sắp hết năm âm lịch, gom thêm chút kiến thức nào!',
    'Đào mai đang hé nụ, cố gắng cũng đang nở hoa.',
    'Học xong phần này, sắm Tết cho nhẹ lòng.',
    'Gió xuân gần lắm rồi, giữ vững nhịp học nhé!',
    'Đừng để bài tập ăn Tết cùng bạn.',
    'Lau bàn học, xếp lại sách, đón lộc đầu năm.',
    'Năm cũ còn chút xíu, mục tiêu còn chút nữa thôi.',
    'Mùi bánh chưng sắp đến, bài vở xong chưa nhỉ?',
    'Tất bật cuối năm, đừng quên giữ sức khỏe nhé.',
    'Gói bánh, gói luôn những điều đã học.',
    'Chợ hoa đông rồi, giữ tâm trí tĩnh một chút nào.',
    'Hoàn thành hôm nay, Tết này khỏi lo.',
    'Một năm đã cố gắng nhiều, cán đích thật đẹp nhé!',
    'Nợ bài năm cũ, đừng mang sang năm mới.',
    'Tết gần kề, tập trung thêm một phiên nữa thôi.',
    'Phụ mẹ dọn nhà xong, mình ôn bài một chút nhé.',
    'Ôn gọn hôm nay, du xuân thảnh thơi.',
    'Sắp được nghỉ Tết rồi, cố lên nào!',
    'Nhìn lại năm qua, bạn đã đi xa hơn bạn nghĩ.',
    'Khép sổ năm cũ bằng một việc thật trọn vẹn.',
    'Én đã về, động lực của bạn về chưa?',
    'Quất đã vàng, thành quả cũng đang chín dần.',
    'Cuối năm rồi, tự thưởng một lời khen nhé.',
    'Sắp đoàn viên, làm xong việc để vui trọn vẹn.',
    'Từng trang cuối năm, từng bước vào xuân mới.'
  ];
  const TET_DAYS = [
    'Năm mới, kiến thức mới, mục tiêu mới!',
    'Khai bút đầu xuân, học đâu nhớ đó.',
    'Chúc bạn năm mới học hành tấn tới!',
    'Xuân sang, thêm một trang mới để viết.',
    'Vạn sự như ý, thi đâu đậu đó!',
    'Nghỉ Tết vui vẻ, đừng quên mục tiêu nhé.',
    'Đầu xuân nhẹ nhàng, một trang sách cũng là lộc.',
    'Chúc bạn một năm bình an và nhiều niềm vui!',
    'Lì xì cho bộ não một điều mới nhé.',
    'Năm mới, chúc bạn bền chí hơn năm cũ.',
    'Tết là để nghỉ ngơi, cứ vui cho trọn nhé!',
    'Hái lộc đầu năm, hái luôn thật nhiều điểm cao.',
    'Chúc bạn mã đáo thành công trên mọi chặng đường!',
    'Vui Tết bên gia đình, bài vở đợi được mà.',
    'Đầu năm cười nhiều, cả năm học vui.',
    'An khang thịnh vượng, học hành hanh thông!',
    'Mai vàng khoe sắc, chúc bạn tỏa sáng.',
    'Khai xuân bằng một mục tiêu thật đẹp nào.',
    'Chúc bạn sức khỏe dồi dào, trí nhớ siêu phàm!',
    'Bánh chưng ngon đấy, nhưng nhớ vận động chút nhé.',
    'Du xuân vui vẻ, đi đường cẩn thận nha!',
    'Một câu chúc nhỏ: ước gì được nấy, thi gì đỗ nấy.',
    'Xuân mới, khởi đầu mới, tự tin mới.',
    'Tiền lì xì có thể hết, kiến thức thì còn mãi.',
    'Chúc nhà bạn một mùa xuân sum vầy, ấm áp.',
    'Năm nay, mình lại cùng tiến bộ từng chút nhé!',
    'Đầu năm thong thả, cả năm vững vàng.',
    'Chúc bạn gặp nhiều may mắn và đề trúng tủ!',
    'Hôm nay ưu tiên niềm vui và những người thân yêu.',
    'Lộc đến đầy nhà, điểm mười đầy vở!'
  ];
  let tetOn = false, tetPhase = TET_DEMO ? 0 : null; // khác null: đang xem thử (< 0 là trước Tết)
  function tetSentence(now) {
    if (!tetOn) return '';
    const list = (tetPhase ?? tetOffset(now)) < 0 ? TET_BEFORE : TET_DAYS;
    // mỗi khung 3 giờ một câu, đi lần lượt hết danh sách rồi mới lặp
    return list[(jdn(now.getFullYear(), now.getMonth() + 1, now.getDate()) * 8 + INT(now.getHours() / 3)) % list.length];
  }
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  let tetBurst = null; // bắn một quả pháo hoa trong header (chỉ có khi hiệu ứng Tết đang chạy)
  const tetFireworks = () => tetBurst ? (tetBurst(), true) : false;

  // Nền son + cành đào (trái), cành mai (phải); vẽ tĩnh, chỉ vẽ lại khi header đổi cỡ
  function tetBackdrop(header) {
    const c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-2147483647';
    header.prepend(c);
    const draw = () => {
      const w = header.clientWidth, h = header.clientHeight, q = Math.min(devicePixelRatio || 1, 2);
      c.width = Math.round(w * q); c.height = Math.round(h * q);
      const g = c.getContext('2d'); g.scale(q, q);
      const bg = g.createRadialGradient(w / 2, h * 1.3, 0, w / 2, h * 1.3, w * .65);
      bg.addColorStop(0, '#e8491d'); bg.addColorStop(.45, '#b8121b'); bg.addColorStop(1, '#6d0713');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,205,90,.14)'; g.lineWidth = 1; // hoa văn sóng nước
      for (let x = 0; x < w + 24; x += 24) for (const r of [6, 11, 16]) { g.beginPath(); g.arc(x, h + 2, r, Math.PI, 0); g.stroke(); }
      const len = Math.min(230, w * .3);
      [['#ff9ec0', '#d6336c', 0, 1], ['#ffd633', '#c2410c', w, -1]].forEach(([petal, core, x0, dir]) => {
        g.save(); g.translate(x0, 0); g.scale(dir, 1);
        g.strokeStyle = '#4a1d0b'; g.lineCap = 'round';
        const line = (lw, a, b, cx, cy, x, y) => { g.lineWidth = lw; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(cx, cy, x, y); g.stroke(); };
        line(5, -4, h * .12, len * .4, h * .7, len, h * .45);
        line(3, len * .3, h * .43, len * .45, h * .95, len * .65, h * .86);
        line(2, len * .55, h * .53, len * .65, h * .1, len * .82, h * .14);
        [[.12,.3,8],[.26,.52,6],[.38,.4,9],[.48,.78,7],[.65,.86,8],[.62,.3,6],[.72,.5,8],[.82,.14,7],[1,.45,9],[.9,.55,5]].forEach(([u, v, r]) => {
          g.fillStyle = petal;
          for (let i = 0; i < 5; i++) { const a = i * 1.2566 + u * 9; g.beginPath(); g.arc(u * len + Math.cos(a) * r * .62, v * h + Math.sin(a) * r * .62, r * .55, 0, 7); g.fill(); }
          g.fillStyle = core; g.beginPath(); g.arc(u * len, v * h, r * .3, 0, 7); g.fill();
        });
        g.restore();
      });
      tetItems(g, header, w, h);
    };
    draw();
    setTimeout(draw, 600);
    const ro = new ResizeObserver(draw); ro.observe(header);
    return () => { ro.disconnect(); c.remove(); };
  }

  // Cảnh Tết: nồi bánh chưng -> bánh chưng, bánh tét -> bao lì xì, cùng đứng trên một chiếc chiếu; pháo hoa ở trên
  function tetItems(g, header, w, h) {
    const hr = header.getBoundingClientRect(), edge = (id, side, d) => { const e = header.querySelector(id); return e ? e.getBoundingClientRect()[side] - hr.left : d; };
    const from = edge('#greeting-block', 'right', w * .25), to = edge('#main-tabs-container', 'left', w), end = edge('#main-tabs-container', 'right', w);
    const oval = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    const rect = (x, y, a, b, c, r = 1.5) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, a, b, r); g.fill(); };
    const line = (c, lw, ...p) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    const firework = (x, y, r, c) => { for (let i = 0; i < 16; i++) { const a = i * .3927, l = i % 2 ? .65 : 1; line(c, 1.1, x + Math.cos(a) * r * .35, y + Math.sin(a) * r * .35, x + Math.cos(a) * r * l, y + Math.sin(a) * r * l); oval(x + Math.cos(a) * r * (l + .12), y + Math.sin(a) * r * (l + .12), 1, 1, c); } };
    const pot = () => {
      oval(0, -6, 26, 16, 'rgba(255,150,30,.3)');
      line('#5a2a0c', 4, -20, 0, 8, -6); line('#6b3410', 4, 20, 0, -8, -6); // củi
      [[-9, 9], [0, 13], [9, 8]].forEach(([u, s]) => { oval(u, -4 - s / 3, 4, s / 1.6, '#ff7a1a'); oval(u, -3 - s / 4, 2, s / 3, '#ffe066'); });
      rect(-17, -34, 34, 24, '#4b5563', 6); rect(-19, -37, 38, 5, '#9ca3af', 2.5); rect(-12, -30, 4, 15, 'rgba(255,255,255,.25)');
      oval(0, -38, 9, 3, '#d1d5db'); oval(0, -41, 2.5, 2, '#374151');
      g.lineCap = 'round'; [-8, 6].forEach(u => line('rgba(255,245,230,.55)', 2, u, -43, u + 4, -48, u, -53, u + 3, -58));
    };
    const chung = (x, y, s) => { rect(x, y - s, s, s, '#2f7d32', 2); rect(x + 2, y - s + 2, s - 4, s - 4, '#3f9b41'); [.33, .67].forEach(u => { line('#f3d58a', 1, x + s * u, y - s, x + s * u, y); line('#f3d58a', 1, x, y - s * u, x + s, y - s * u); }); };
    const cakes = () => {
      chung(-24, 0, 17); chung(-7, 0, 17); chung(-16, -17, 17);
      rect(12, -12, 28, 12, '#2e6b2a', 6); [18, 25, 32].forEach(u => line('#f3d58a', 1, u, -12, u, 0));
      oval(40, -6, 5.5, 6, '#2e6b2a'); oval(40, -6, 4.2, 4.7, '#f4f7d8'); oval(40, -6, 2.4, 2.7, '#f2c14e'); oval(40, -6, 1, 1.1, '#9a4a2a'); // khoanh bánh tét
    };
    const lixi = () => [[-.35, -9], [.35, 9], [0, 0]].forEach(([a, u]) => {
      g.save(); g.translate(u, -1); g.rotate(a);
      rect(-8, -26, 16, 26, '#e11d22', 2.5); g.strokeStyle = '#ffd23f'; g.lineWidth = 1; g.strokeRect(-6, -24, 12, 22);
      oval(0, -15, 4.5, 4.5, '#ffd23f'); rect(-2, -17, 4, 4, '#b91c1c', 0); g.restore();
    });
    // đặt một cụm vào khoảng trống [a, b]; khoảng quá hẹp thì bỏ để không đè chữ và nút
    const place = (a, b, width, items) => {
      const k = Math.min(1.1, h / 74, (b - a - 8) / width);
      if (k < .45) return false;
      g.save(); g.translate((a + b - width * k) / 2, h - 4); g.scale(k, k);
      rect(-4, -2, width + 8, 6, '#c9973f', 2); line('#8a5a1c', 1, -2, 1, width + 2, 1); // chiếu
      items.forEach(([x, f]) => { g.save(); g.translate(x, -1); f(); g.restore(); });
      g.restore(); return true;
    };
    const right = place(end, w - 16, 90, [[25, cakes], [74, lixi]]);
    place(from, to, right ? 48 : 138, right ? [[24, pot]] : [[20, pot], [68, cakes], [126, lixi]]);
    [[from + 14, .24, 11, '#ffd75e'], [to - 16, .3, 14, '#7df9c1'], [end + 14, .2, 9, '#ff9ec0'], [w - 40, .34, 13, '#ffd75e']].forEach(([x, y, r, c]) => firework(x, h * y, r, c));
  }

  // Banner chúc Tết: hiện một lần mỗi ngày, tự ẩn sau 8 giây hoặc bấm để đóng
  function tetBanner(header) {
    const now = new Date(), key = 'seasonal.tet.banner', today = now.toDateString();
    const day = tetPhase ?? tetOffset(now), demo = tetPhase !== null;
    try { if (!demo && localStorage.getItem(key) === today) return () => {}; } catch (e) {}
    const y = now.getFullYear() + (now.getMonth() > 5 ? 1 : 0);
    const name = ['Giáp','Ất','Bính','Đinh','Mậu','Kỷ','Canh','Tân','Nhâm','Quý'][(y + 6) % 10] + ' ' + ['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'][(y + 8) % 12];
    const left = tetDay(y) - jdn(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const title = day < 0 ? 'Tết ' + name + ' đang đến' : 'Chúc Mừng Năm Mới';
    const sub = day < 0 ? (demo ? 'Sắp đến giao thừa rồi' : 'Còn ' + left + ' ngày nữa là Tết') : 'Xuân ' + name + ' ' + y + ', vạn sự như ý';
    let box = null, timer = 0;
    const show = () => {
      if (document.hidden || box) return;
      try { if (!demo) localStorage.setItem(key, today); } catch (e) {}
      box = document.createElement('div');
      box.setAttribute('role', 'status'); box.title = 'Bấm để đóng';
      box.style.cssText = 'position:absolute;inset:0;overflow:hidden;z-index:12;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:clamp(8px,3vw,36px);text-align:center;background:radial-gradient(70% 170% at 50% 60%,#ff6a1f 0%,#e0141f 38%,#8c0618 100%);transition:opacity .8s';
      if (!document.getElementById('ny-font')) document.head.insertAdjacentHTML('beforeend', '<link id="ny-font" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,600&display=swap">');
      const bloom = c => `<g id="b">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-5" rx="3.6" ry="5" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="2.4" fill="#c2410c"/></g>`;
      const side = c => `<svg aria-hidden="true" viewBox="0 0 76 60" style="position:relative;flex:none;height:82%;max-width:18%;filter:drop-shadow(0 0 6px rgba(255,200,60,.7))"><path d="M38 0v9M38 44v14M34 46v10M42 46v10" stroke="#ffd75e" stroke-width="2"/><ellipse cx="38" cy="27" rx="19" ry="17" fill="#e11d22" stroke="#ffd75e" stroke-width="1.5"/><ellipse cx="38" cy="27" rx="9" ry="17" fill="none" stroke="#ffd75e"/><path d="M28 9h20v5H28zM28 40h20v5H28z" fill="#fbbf24"/>${[[11, 16, 1], [65, 38, 1], [12, 46, .7], [63, 11, .7]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})">${bloom(c).replace(' id="b"', '')}</g>`).join('')}</svg>`;
      box.innerHTML = `<i style="position:absolute;inset:0;background:repeating-conic-gradient(at 50% 115%,rgba(255,215,90,.16) 0 4deg,transparent 4deg 11deg)"></i><i style="position:absolute;inset:4px;border:1.5px solid #ffd75e;border-radius:10px;box-shadow:0 0 10px #ffb52e inset"></i>`
        + side('#ff9ec0')
        + `<span style="position:relative;line-height:1.3"><b style="display:block;padding:0 .15em;font:italic 600 clamp(21px,4.4vw,40px)/1.3 'Playfair Display','Times New Roman',serif;background:linear-gradient(100deg,#ffc933 20%,#fff 45%,#ffe88a 55%,#ffb000 80%);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 1px #5c0010) drop-shadow(0 0 9px rgba(255,200,60,.8))">${title}</b><span style="color:#fff3c4;font-weight:700;font-size:clamp(11px,1.6vw,14px);text-shadow:0 1px 3px #5c0010">✿ ${sub} ✿</span></span>`
        + side('#ffd633');
      if (!calm() && box.animate) {
        box.querySelector('b').animate([{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }], { duration: 2000, iterations: Infinity, direction: 'alternate' });
        for (let i = 0; i < 22; i++) { // bụi vàng lấp lánh
          const p = document.createElement('i');
          p.style.cssText = `position:absolute;left:${rand(2, 98)}%;top:${rand(8, 88)}%;width:4px;height:4px;background:#fff1a8;transform:rotate(45deg);box-shadow:0 0 8px 2px #ffc933`;
          box.appendChild(p); p.animate([{ opacity: 0, scale: .3 }, { opacity: 1, scale: 1.2 }], { duration: rand(500, 1200), delay: -rand(0, 900), iterations: Infinity, direction: 'alternate' });
        }
      }
      box.onclick = () => box.style.display = 'none';
      header.appendChild(box);
      if (!calm() && box.animate) box.querySelector('b').animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: .7 }, { transform: 'scale(1)' }], { duration: 900, easing: 'ease-out' });
      timer = setTimeout(() => { box.style.opacity = 0; timer = setTimeout(() => box.remove(), 800); }, 8000);
    };
    document.addEventListener('visibilitychange', show); show();
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', show); if (box) box.remove(); };
  }

  function startTet({ header }) {
    tetOn = true;
    const style = document.createElement('style');
    style.textContent = '.tet-lantern{transform-origin:50% 0;animation:tet-sway 3.6s ease-in-out infinite alternate}@keyframes tet-sway{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}@media (prefers-reduced-motion:reduce){.tet-lantern{animation:none}}header.tet-bg #greeting-title,header.tet-bg #greeting-sub{color:#fff3cf!important;-webkit-text-fill-color:#fff3cf!important;background:none!important;text-shadow:0 1px 5px rgba(60,0,8,.8)}.tet-lantern svg{width:24px;height:36px;filter:drop-shadow(0 0 7px rgba(255,170,40,.85))}';
    document.head.appendChild(style);
    header.classList.add('tet-bg');
    const stopBg = tetBackdrop(header), stopBanner = tetBanner(header);

    // Dây đèn lồng: nằm sau chữ và nút của header nên không che, không chặn bấm
    const string = document.createElement('div');
    string.setAttribute('aria-hidden', 'true');
    string.style.cssText = 'position:absolute;left:0;right:0;top:0;height:34px;display:flex;justify-content:space-around;pointer-events:none;z-index:-1';
    const lantern = '<svg width="20" height="30" viewBox="0 0 20 30"><path d="M10 0v5M10 22v7" stroke="#b45309" stroke-width="1.2"/><ellipse cx="10" cy="13.5" rx="9" ry="8" fill="#dc2626"/><ellipse cx="10" cy="13.5" rx="4" ry="8" fill="none" stroke="#fca5a5" stroke-width=".8"/><path d="M6 5h8v2H6zM6 20h8v2H6z" fill="#f59e0b"/><path d="M8 24v5M12 24v5" stroke="#dc2626"/></svg>';
    let count = 0;
    function hang() {
      const n = Math.max(4, INT(header.clientWidth / 96));
      if (n === count) return;
      count = n;
      string.innerHTML = '<span style="position:absolute;left:0;right:0;top:2px;height:1px;background:#b45309;opacity:.5"></span>'
        + Array.from({ length: n }, (_, i) => `<span class="tet-lantern" style="display:flex;margin-top:${i % 2 ? 4 : 2}px;animation-delay:-${(i % 5) * .7}s">${lantern}</span>`).join('');
    }
    header.appendChild(string); hang();
    addEventListener('resize', hang);

    // Cánh hoa mai rơi chậm + pháo hoa mùng 1, mùng 2: chỉ vẽ trong header
    let canvas = null, raf = 0;
    if (!calm()) {
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:15';
      header.appendChild(canvas);
      const g = canvas.getContext('2d');
      const make = y => ({ kind: Math.random(), x: Math.random(), y, r: rand(4, 6), v: rand(9, 18), a: rand(0, 6.3), s: rand(-.6, .6), p: rand(0, 6.3) });
      const h0 = header.clientHeight;
      const petals = Array.from({ length: Math.max(16, INT(header.clientWidth / 34)) }, () => make(rand(-h0, h0)));
      let sparks = [], next = 0, last = performance.now();
      const COLORS = ['#ffd23f', '#ff8c42', '#ff6fae', '#7df9c1'];
      tetBurst = () => {
        const x = rand(.05, .95) * header.clientWidth, y = rand(.25, .7) * header.clientHeight;
        const color = COLORS[Math.random() * COLORS.length | 0];
        for (let i = 0; i < 60; i++) { // hai vòng: ngoài màu, trong vàng
          const a = i / 40 * Math.PI * 2, v = i < 40 ? rand(65, 95) : rand(28, 40);
          sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color: i < 40 ? color : '#fff1a8' });
        }
      };
      const frame = now => {
        const dt = Math.min(Math.max(0, now - last) / 1000, .05); last = now;
        const w = header.clientWidth, h = header.clientHeight, q = Math.min(devicePixelRatio || 1, 2);
        if (canvas.width !== Math.round(w * q) || canvas.height !== Math.round(h * q)) { canvas.width = Math.round(w * q); canvas.height = Math.round(h * q); }
        g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h);
        petals.forEach(f => {
          f.y += f.v * dt; f.a += f.s * dt; f.p += dt;
          if (f.y > h + 10) Object.assign(f, make(-10));
          g.save();
          g.translate(f.x * w + Math.sin(f.p) * 12, f.y); g.rotate(f.a); g.scale(1, .55 + .45 * Math.abs(Math.cos(f.p * 1.3)));
          g.globalAlpha = .95; g.lineWidth = .7;
          const r = f.r;
          if (f.kind < .18) { // bao lì xì
            g.fillStyle = '#e1161f'; g.strokeStyle = '#ffd23f'; g.fillRect(-r, -r * 1.4, r * 2, r * 2.8); g.strokeRect(-r, -r * 1.4, r * 2, r * 2.8);
            g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, -r * .2, r * .45, 0, 7); g.fill(); g.restore(); return;
          }
          g.fillStyle = f.kind < .6 ? '#ffd633' : '#ff9ec0'; g.strokeStyle = f.kind < .6 ? '#d99a06' : '#e05585';
          g.beginPath(); g.moveTo(0, r * .8); g.bezierCurveTo(-r, r * .3, -r * .8, -r * .8, 0, -r * .55); g.bezierCurveTo(r * .8, -r * .8, r, r * .3, 0, r * .8); g.fill(); g.stroke();
          g.restore();
        });
        const day = tetPhase ?? tetOffset(new Date());
        if (day >= 0 && now >= next) { next = now + (day < 2 ? rand(450, 1200) : rand(1800, 4000)); tetBurst(); }
        g.lineCap = 'round'; g.lineWidth = 2;
        sparks = sparks.filter(p => {
          if ((p.life -= dt * .9) <= 0) return false;
          p.vx *= 1 - 1.6 * dt; p.vy = p.vy * (1 - 1.6 * dt) + 30 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          g.globalAlpha = p.life; g.strokeStyle = p.color;
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .08, p.y - p.vy * .08); g.stroke();
          return true;
        });
        g.globalAlpha = 1;
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }
    document.dispatchEvent(new Event('seasonal:change'));

    return () => {
      stopBg(); stopBanner(); header.classList.remove('tet-bg');
      tetOn = false; tetBurst = null; cancelAnimationFrame(raf); removeEventListener('resize', hang);
      string.remove(); style.remove(); if (canvas) canvas.remove();
      document.dispatchEvent(new Event('seasonal:change'));
    };
  }

  /* ===== 30/4 – 1/5: nền đỏ sao vàng, confetti đỏ vàng, chim cầm cờ, banner chào mừng (chỉ trong header) ===== */
  const HOL_DEMO = new URLSearchParams(location.search).get('holiday') === 'demo';
  const HOL_KEY = 'seasonal.holiday.banner';
  let holTest = HOL_DEMO;
  const isHoliday = d => (d.getMonth() === 3 && d.getDate() === 30) || (d.getMonth() === 4 && d.getDate() === 1);

  // Bồ câu trắng bay sang phải
  function drawBird(g, x, y, t, k) {
    const flap = Math.sin(t * 8);
    g.save(); g.translate(x, y + flap * 1.5); g.scale(k, k);
    g.lineJoin = g.lineCap = 'round'; g.lineWidth = .9; g.strokeStyle = '#8595ad';
    const paint = (top, bottom, path) => {
      const c = g.createLinearGradient(0, -20, 0, 12);
      c.addColorStop(0, top); c.addColorStop(1, bottom);
      g.fillStyle = c; g.beginPath(); path(); g.closePath(); g.fill(); g.stroke();
    };
    const wing = (dx, dy, top, bottom, beat) => {
      const tip = -5 - beat * 19; // đầu cánh đi từ trên cao xuống dưới thân
      paint(top, bottom, () => {
        g.moveTo(dx + 7, dy - 2);
        g.bezierCurveTo(dx + 6, dy + tip * .55, dx - 1, dy + tip * .95, dx - 14, dy + tip);
        g.quadraticCurveTo(dx - 8, dy + tip * .78, dx - 13, dy + tip * .68); // ba lớp lông vũ
        g.quadraticCurveTo(dx - 7, dy + tip * .55, dx - 11, dy + tip * .4);
        g.quadraticCurveTo(dx - 5, dy + tip * .28, dx - 7, dy);
        g.quadraticCurveTo(dx, dy + 3, dx + 7, dy - 2);
      });
    };
    wing(4, -2, '#cbd5e1', '#e2e8f0', flap * .85); // cánh xa
    g.shadowColor = 'rgba(51,65,85,.25)'; g.shadowBlur = 5; g.shadowOffsetY = 2;
    paint('#fff', '#dbe4f0', () => { // đuôi xoè
      g.moveTo(-8, -1); g.quadraticCurveTo(-18, -3, -27, -8); g.quadraticCurveTo(-22, -2, -28, 0);
      g.quadraticCurveTo(-22, 2, -26, 7); g.quadraticCurveTo(-17, 6, -8, 5);
    });
    paint('#fff', '#d5deeb', () => { // thân liền đầu
      g.moveTo(-12, 0); g.bezierCurveTo(-4, -6, 3, -3, 7, -9); g.bezierCurveTo(10, -14, 18, -13, 19, -7);
      g.bezierCurveTo(17, -3, 16, -1, 14, 2); g.bezierCurveTo(9, 10, -4, 9, -12, 4);
    });
    g.shadowColor = 'transparent';
    wing(0, 0, '#fff', '#e8eef7', flap);
    g.fillStyle = '#f59e0b'; g.beginPath(); g.moveTo(18.5, -8.5); g.quadraticCurveTo(22, -8, 24, -5.5); g.lineTo(18.5, -5); g.fill();
    g.fillStyle = '#1e293b'; g.beginPath(); g.arc(14.5, -8.5, 1.1, 0, 7); g.fill();
    g.restore();
  }

  function startHoliday({ header }) {
    const still = calm();
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:15';
    header.appendChild(canvas);
    const g = canvas.getContext('2d');
    // Nền đỏ với ngôi sao vàng giữa header: lớp sau cùng để nhân vật và nội dung luôn nằm trên
    const bg = document.createElement('div');
    bg.setAttribute('aria-hidden', 'true');
    bg.style.cssText = 'position:absolute;inset:0;z-index:-2147483647;pointer-events:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(60% 160% at 50% 50%,#e8332a 0%,#da251d 55%,#b91c17 100%)';
    bg.innerHTML = '<svg style="height:76%;aspect-ratio:1;filter:drop-shadow(0 0 10px rgba(255,222,0,.45))" viewBox="0 0 24 23" fill="#ffde00"><path d="M12 0l2.7 8.3h8.72l-7.05 5.13 2.69 8.3L12 16.6l-7.06 5.13 2.69-8.3L.58 8.3H9.3z"/></svg>';
    header.prepend(bg);
    const style = document.createElement('style');
    style.textContent = 'header.hol-red #greeting-title,header.hol-red #greeting-sub{color:#fff7d6!important;-webkit-text-fill-color:#fff7d6!important;background:none!important;text-shadow:0 1px 4px rgba(90,6,6,.6)}';
    document.head.appendChild(style);
    header.classList.add('hol-red');
    const bit = y => ({ x: Math.random(), y, v: rand(8, 16), p: rand(0, 6.3), a: rand(0, 6.3), c: Math.random() < .5 ? '#ffde00' : '#ffb4a8' });
    const bits = Array.from({ length: Math.max(8, Math.floor(header.clientWidth / 75)) }, () => bit(rand(0, header.clientHeight || 80)));
    let raf = 0, last = performance.now(), t = 0;

    function frame(now) {
      const dt = Math.min(Math.max(0, now - last) / 1000, .05); last = now; t += dt;
      const w = header.clientWidth, h = header.clientHeight, q = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * q) || canvas.height !== Math.round(h * q)) { canvas.width = Math.round(w * q); canvas.height = Math.round(h * q); }
      g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h);
      if (!still) {
        g.globalAlpha = .6;
        bits.forEach(b => {
          b.y += b.v * dt; b.p += dt * 1.5;
          if (b.y > h + 5) Object.assign(b, bit(-5));
          g.save(); g.translate(b.x * w + Math.sin(b.p) * 8, b.y); g.rotate(b.a + b.p);
          g.fillStyle = b.c; g.fillRect(-2.5, -1.5, 5, 3); g.restore();
        });
        g.globalAlpha = 1;
        const u = (t % 16) / 11; // mỗi 16 giây bay ngang một lượt trong 11 giây
        if (u < 1) drawBird(g, u * (w + 100) - 50, h * .46 + Math.sin(t * 2.2) * 5, t, w < 640 ? .55 : .7);
        raf = requestAnimationFrame(frame);
      }
    }
    raf = requestAnimationFrame(frame);
    const redraw = () => { if (still) raf = requestAnimationFrame(frame); };
    addEventListener('resize', redraw);

    // Lớp phủ chào mừng kín header: một lần mỗi ngày lễ, tự ẩn sau 8 giây hoặc bấm để đóng
    let banner = null, timer = 0, seen = false;
    const today = new Date().toDateString();
    if (!holTest) try { seen = localStorage.getItem(HOL_KEY) === today; } catch (e) {}
    function show() {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', show);
      if (!holTest) try { localStorage.setItem(HOL_KEY, today); } catch (e) {}
      if (!document.getElementById('ny-font')) {
        const f = document.createElement('link');
        f.id = 'ny-font'; f.rel = 'stylesheet';
        f.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,600&display=swap';
        document.head.appendChild(f);
      }
      banner = document.createElement('div');
      banner.title = 'Bấm để đóng';
      banner.setAttribute('role', 'status');
      banner.style.cssText = 'position:absolute;inset:0;overflow:hidden;z-index:30;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:clamp(10px,3vw,32px);padding:0 10px;background:radial-gradient(90% 180% at 50% 100%,#e3342b 0%,#b5121b 48%,#6f0a12 100%);transition:opacity .8s';
      const star = '<svg style="flex:none;width:clamp(20px,3.4vw,34px);height:auto;filter:drop-shadow(0 0 8px rgba(255,222,0,.7))" viewBox="0 0 24 24" fill="#ffde00"><path d="M12 1l2.47 7.6h7.99l-6.46 4.7 2.47 7.6L12 16.2l-6.47 4.7L8 13.3 1.54 8.6h7.99z"/></svg>';
      banner.innerHTML = '<span aria-hidden="true" style="position:absolute;inset:0;background:repeating-conic-gradient(from 0deg at 50% 120%,rgba(255,222,0,.09) 0 4deg,transparent 4deg 10deg)"></span>'
        + `<span aria-hidden="true" style="position:relative;display:flex">${star}</span>`
        + '<span style="position:relative;text-align:center;line-height:1.35">'
        + '<span data-title style="display:block;font-family:\'Playfair Display\',\'Times New Roman\',serif;font-style:italic;font-weight:600;font-size:clamp(19px,3.8vw,34px);padding:0 .12em;background:linear-gradient(100deg,#ffd43b 25%,#fffbe0 50%,#ffd43b 75%);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent">Mừng ngày 30/4 – 1/5</span>'
        + '<span style="display:block;color:#ffe8c2;font-size:clamp(10px,1.5vw,13px);font-weight:500">Giải phóng miền Nam và Quốc tế Lao động</span></span>'
        + `<span aria-hidden="true" style="position:relative;display:flex">${star}</span>`;
      const box = banner;
      const close = () => { box.remove(); };
      box.onclick = close;
      header.appendChild(box);
      if (!still && box.animate) {
        box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
        box.querySelector('[data-title]').animate([{ backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0' }], { duration: 2600, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
      }
      timer = setTimeout(() => { box.style.opacity = 0; timer = setTimeout(close, 800); }, 8000);
    }
    if (!seen) { document.addEventListener('visibilitychange', show); show(); }

    return () => {
      cancelAnimationFrame(raf); clearTimeout(timer); removeEventListener('resize', redraw);
      document.removeEventListener('visibilitychange', show);
      canvas.remove(); bg.remove(); style.remove(); header.classList.remove('hol-red'); if (banner) banner.remove();
    };
  }

  /* ===== Trung Thu: từ 3 ngày trước đến hết rằm tháng 8 âm lịch ===== */
  const MID_DEMO = new URLSearchParams(location.search).get('trungthu') === 'demo';
  let midTest = MID_DEMO, midNight = MID_DEMO ? true : null; // null: tự theo giờ máy
  const midDay = y => lunarStart(y, 8) + 14;
  const isMidAutumn = date => {
    const d = jdn(date.getFullYear(), date.getMonth() + 1, date.getDate()) - midDay(date.getFullYear());
    return d >= -3 && d <= 0;
  };

  function startMidAutumn({ header }) {
    const still = calm(), TAU = Math.PI * 2;
    const style = document.createElement('style');
    style.textContent = 'header.mid-night #greeting-title,header.mid-night #greeting-sub{color:#fff7d6!important;-webkit-text-fill-color:#fff7d6!important;background:none!important;text-shadow:0 1px 6px rgba(8,12,40,.8)}';
    document.head.appendChild(style);
    const layer = z => {
      const c = document.createElement('canvas');
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:${z}`;
      // lớp nền (z âm) đứng đầu header và thấp nhất, để nhân vật và nội dung luôn nằm trên
      if (z < 0) header.prepend(c); else header.appendChild(c);
      return c;
    };
    const back = layer(-2147483647), front = layer(-1); // nền (trời, trăng, đèn) sau chữ; đom đóm nằm trên nền nhưng sau thanh tab để hiện mờ qua kính
    const b = back.getContext('2d'), f = front.getContext('2d');
    const flies = Array.from({ length: Math.max(10, Math.min(26, Math.floor(header.clientWidth / 55))) }, () =>
      ({ x: Math.random(), y: rand(.1, .9), a: rand(0, TAU), v: rand(5, 13), period: rand(2.2, 4.8), off: rand(0, 5) }));
    const stars = Array.from({ length: 45 }, () => ({ x: Math.random(), y: rand(.05, .85), r: rand(.4, 1.1), p: rand(0, TAU) }));
    let raf = 0, timer = 0, last = performance.now(), t = 0;

    const dot = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    const oval = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill(); };
    function glow(g, x, y, r, rgb, alpha) {
      const c = g.createRadialGradient(x, y, 0, x, y, r);
      c.addColorStop(0, `rgba(${rgb},${alpha})`); c.addColorStop(1, `rgba(${rgb},0)`);
      dot(g, x, y, r, c);
    }
    function moon(x, y, R) {
      glow(b, x, y, R * (3 + .15 * Math.sin(t * .8)), '255,226,140', .5);
      const c = b.createRadialGradient(x - R * .3, y - R * .35, R * .1, x, y, R);
      c.addColorStop(0, '#fffdf0'); c.addColorStop(.7, '#ffe9a3'); c.addColorStop(1, '#f7cf62');
      dot(b, x, y, R, c);
      [[-.55, -.2, .14], [-.35, -.58, .09], [.6, .25, .1]].forEach(([u, v, r]) => dot(b, x + u * R, y + v * R, r * R, 'rgba(214,158,46,.25)'));
      // Thỏ ngọc ngồi trên trăng, thỉnh thoảng vẫy tai
      const twitch = Math.max(0, Math.sin(t * 1.3)) ** 12 * .35;
      b.save(); b.translate(x, y); b.scale(R / 30, R / 30); b.fillStyle = '#b7791f';
      oval(b, -3, 9, 11, 9, -.25);                    // thân
      oval(b, 3, 14, 7, 3.5);                         // chân sau
      oval(b, 9, 14, 2.5, 4, .2);                     // chân trước
      dot(b, -14, 11, 3.5, '#b7791f');                // đuôi
      dot(b, 8, -1, 6.5, '#b7791f');                  // đầu
      oval(b, 4, -11, 2.4, 8.5, -.35 - twitch);       // tai
      oval(b, 10, -12, 2.4, 8.5, .1 + twitch * .5);
      dot(b, 10.5, -2, 1, '#fff7d6');                 // mắt
      b.restore();
    }
    function lantern(x, i, night) {
      const drop = 3 + (i % 3) * 4, red = i % 2 === 0;
      b.save(); b.translate(x, 0); b.rotate(Math.sin(t * 1.4 + i * 1.7) * .07);
      b.strokeStyle = '#b45309'; b.lineWidth = 1; b.beginPath(); b.moveTo(0, 0); b.lineTo(0, drop); b.stroke();
      b.translate(0, drop + 9);
      if (night) glow(b, 0, 0, 22, red ? '255,110,60' : '255,200,70', .55);
      const c = b.createRadialGradient(0, 0, 1, 0, 0, 11);
      c.addColorStop(0, red ? '#ffb057' : '#fff3b0'); c.addColorStop(1, red ? '#c81e1e' : '#e8930c');
      b.fillStyle = c; oval(b, 0, 0, 9.5, 8);
      b.strokeStyle = 'rgba(120,30,10,.35)'; b.lineWidth = .7;
      [3, 6.5].forEach(rx => { b.beginPath(); b.ellipse(0, 0, rx, 8, 0, 0, TAU); b.stroke(); });
      b.fillStyle = '#d4a017'; b.fillRect(-4.5, -9.5, 9, 2.5); b.fillRect(-4.5, 7, 9, 2.5);
      b.strokeStyle = red ? '#dc2626' : '#d97706'; b.lineWidth = 1;
      [-2, 0, 2].forEach(u => { b.beginPath(); b.moveTo(u * .5, 9.5); b.lineTo(u + Math.sin(t * 2 + i) * .8, 17); b.stroke(); });
      b.restore();
    }
    function fit(c, g, w, h) {
      const q = Math.min(devicePixelRatio || 1, 2);
      if (c.width !== Math.round(w * q) || c.height !== Math.round(h * q)) { c.width = Math.round(w * q); c.height = Math.round(h * q); }
      g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h);
    }
    function frame(now) {
      const dt = Math.min(Math.max(0, now - last) / 1000, .05); last = now; t += dt;
      const w = header.clientWidth, h = header.clientHeight, hour = new Date().getHours();
      const night = midNight ?? (hour >= 18 || hour < 5);
      header.classList.toggle('mid-night', night);
      fit(back, b, w, h); fit(front, f, w, h);

      // Trăng nằm giữa khoảng trống của lời chào và thanh tab
      const R = Math.min(29, h * .36);
      const hr = header.getBoundingClientRect();
      const greet = header.querySelector('#greeting-block'), nav = header.querySelector('#main-tabs-container');
      const from = greet ? greet.getBoundingClientRect().right - hr.left : 0;
      const to = nav ? nav.getBoundingClientRect().left - hr.left : w;
      const mx = to - from > R * 2.5 ? (from + to) / 2 : w * .3;

      if (night) {
        const sky = b.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#0b1437'); sky.addColorStop(1, '#27336b');
        b.fillStyle = sky; b.fillRect(0, 0, w, h);
        stars.forEach(s => dot(b, s.x * w, s.y * h, s.r, `rgba(255,255,240,${.35 + .35 * Math.sin(t * 1.5 + s.p)})`));
        moon(mx, h / 2, R);
      }
      const n = Math.max(4, Math.floor(w / 110));
      for (let i = 0; i < n; i++) {
        const x = (i + .5) * w / n;
        if (!night || Math.abs(x - mx) > R + 14) lantern(x, i, night);
      }
      if (night) flies.forEach(p => {
        p.a += rand(-2.4, 2.4) * dt;
        p.x = (p.x + Math.cos(p.a) * p.v * dt / w + 1) % 1;
        p.y += Math.sin(p.a) * p.v * dt / h;
        if (p.y < .08 || p.y > .92) { p.a = -p.a; p.y = Math.min(.92, Math.max(.08, p.y)); }
        // chớp như đom đóm thật: loé sáng ngắn, rồi gần như tắt
        const phase = ((t + p.off) % p.period) / p.period;
        const lit = phase < .4 ? Math.sin(phase / .4 * Math.PI) : 0;
        const x = p.x * w, y = p.y * h;
        glow(f, x, y, 4 + 6 * lit, night ? '210,255,90' : '234,170,0', .12 + .6 * lit);
        dot(f, x, y, 1.3, night ? `rgba(248,255,190,${.25 + .75 * lit})` : `rgba(202,138,4,${.35 + .6 * lit})`);
      });
      if (still) timer = setTimeout(() => { raf = requestAnimationFrame(frame); }, 2000);
      else raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); clearTimeout(timer);
      back.remove(); front.remove(); style.remove(); header.classList.remove('mid-night');
    };
  }

  /* ===== Halloween 29–31/10: trời đêm, trăng + dơi, ma bay, bí ngô phát sáng, sương tím ===== */
  let halTest = new URLSearchParams(location.search).get('halloween') === 'demo';
  const isHalloween = d => d.getMonth() === 9 && d.getDate() >= 29;

  function startHalloween({ header }) {
    const still = calm(), TAU = Math.PI * 2;
    const style = document.createElement('style');
    style.textContent = 'header.hal-night #greeting-title,header.hal-night #greeting-sub{color:#ffe8c7!important;-webkit-text-fill-color:#ffe8c7!important;background:none!important;text-shadow:0 1px 6px rgba(20,5,40,.9)}';
    document.head.appendChild(style);
    header.classList.add('hal-night');
    const layer = z => {
      const c = document.createElement('canvas');
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:${z}`;
      if (z < -1) header.prepend(c); else header.appendChild(c);
      return c;
    };
    const back = layer(-2147483647), front = layer(-1); // trời ở dưới cùng; ma, bí, sương nằm sau thanh tab
    const b = back.getContext('2d'), f = front.getContext('2d');
    const ghosts = [0, 1, 2].map(i => ({ off: i * 9 + rand(0, 4), v: rand(28, 42), y: rand(.25, .55), k: rand(.7, 1), dir: i % 2 ? -1 : 1 }));
    let raf = 0, timer = 0, last = performance.now(), t = 0;

    const dot = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    const glow = (g, x, y, r, rgb, a) => {
      const c = g.createRadialGradient(x, y, 0, x, y, r);
      c.addColorStop(0, `rgba(${rgb},${a})`); c.addColorStop(1, `rgba(${rgb},0)`);
      dot(g, x, y, r, c);
    };
    function ghost(x, y, k, dir) {
      f.save(); f.translate(x, y); f.scale(k * dir, k); f.globalAlpha = .88;
      glow(f, 0, 0, 24, '210,190,255', .35);
      f.fillStyle = '#f6f2ff'; f.beginPath(); f.arc(0, -4, 10, Math.PI, 0); f.lineTo(10, 11);
      for (let i = 0; i < 4; i++) f.quadraticCurveTo(7.5 - i * 5, 11 + (i % 2 ? -4 : 5) + Math.sin(t * 6 + i) * 1.5, 5 - i * 5, 11);
      f.closePath(); f.fill();
      f.fillStyle = '#2a1650';
      [-1, 6].forEach(u => { f.beginPath(); f.ellipse(u, -4, 1.7, 2.6, 0, 0, TAU); f.fill(); });
      f.beginPath(); f.ellipse(3, 3, 2, 2.6, 0, 0, TAU); f.fill();
      f.restore();
    }
    function pumpkin(x, y, k, i) {
      const lit = .75 + .25 * Math.sin(t * 5 + i * 2) * Math.sin(t * 2.3 + i); // ánh nến chập chờn
      f.save(); f.translate(x, y); f.scale(k, k);
      glow(f, 0, 0, 30, '255,140,20', .55 * lit);
      [[-7, 8, '#d9560b'], [7, 8, '#d9560b'], [0, 9, '#f57c14']].forEach(([u, r, c]) => { f.fillStyle = c; f.beginPath(); f.ellipse(u, 0, r, 11, 0, 0, TAU); f.fill(); });
      f.fillStyle = '#4d7c0f'; f.fillRect(-2, -15, 4, 5);
      f.fillStyle = `rgba(255,236,110,${lit})`; f.beginPath();
      [-5, 5].forEach(u => { f.moveTo(u - 3, -1); f.lineTo(u, -6); f.lineTo(u + 3, -1); });
      f.moveTo(-8, 3);
      [[-4, 5], [-2, 3], [0, 6], [2, 3], [4, 5], [8, 3], [4, 9], [-4, 9]].forEach(([u, v]) => f.lineTo(u, v));
      f.fill(); f.restore();
    }
    function bat(x, y, k) {
      const flap = Math.sin(t * 13) * 6;
      b.save(); b.translate(x, y); b.scale(k, k); b.fillStyle = '#10061f';
      for (const d of [-1, 1]) {
        b.beginPath(); b.moveTo(0, -2);
        b.quadraticCurveTo(d * 9, -9 - flap, d * 20, -4 - flap);
        b.quadraticCurveTo(d * 14, -2, d * 13, 3 - flap * .4);
        b.quadraticCurveTo(d * 8, 0, d * 6, 5); b.lineTo(0, 3); b.fill();
        b.beginPath(); b.moveTo(d * 3.5, -3); b.lineTo(d * 2.8, -9); b.lineTo(0, -4); b.fill();
      }
      dot(b, 0, 0, 4, '#10061f');
      b.restore();
    }
    function fit(c, g, w, h) {
      const q = Math.min(devicePixelRatio || 1, 2);
      if (c.width !== Math.round(w * q) || c.height !== Math.round(h * q)) { c.width = Math.round(w * q); c.height = Math.round(h * q); }
      g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h);
    }
    function frame(now) {
      const dt = Math.min(Math.max(0, now - last) / 1000, .05); last = now; t += dt;
      const w = header.clientWidth, h = header.clientHeight;
      fit(back, b, w, h); fit(front, f, w, h);
      const sky = b.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#120a2a'); sky.addColorStop(1, '#3b1d5e');
      b.fillStyle = sky; b.fillRect(0, 0, w, h);

      // Trăng nằm giữa lời chào và thanh tab
      const hr = header.getBoundingClientRect(), greet = header.querySelector('#greeting-block'), nav = header.querySelector('#main-tabs-container');
      const from = greet ? greet.getBoundingClientRect().right - hr.left : 0, to = nav ? nav.getBoundingClientRect().left - hr.left : w;
      const R = Math.min(24, h * .32), mx = to - from > R * 2.5 ? (from + to) / 2 : w * .3, my = h * .44;
      glow(b, mx, my, R * 2.8, '255,214,140', .45);
      dot(b, mx, my, R, '#ffe6a8');
      [[-.4, -.2, .2], [.3, .35, .15], [.35, -.45, .1]].forEach(([u, v, r]) => dot(b, mx + u * R, my + v * R, r * R, 'rgba(190,130,60,.3)'));
      // Cứ 9 giây một con dơi bay ngang mặt trăng trong 3 giây
      const u = (t % 9) / 3;
      if (still) bat(mx + 6, my - 3, .8);
      else if (u < 1) bat(mx + (u - .5) * 240, my + Math.sin(u * 9) * 7, .9);

      if (!still) ghosts.forEach(p => {
        const span = w + 260, d = ((t + p.off) * p.v) % span - 40;
        ghost(p.dir > 0 ? d : w - d, h * p.y + Math.sin(t * 2 + p.off) * 7, p.k, p.dir);
      });
      else ghost(w * .72, h * .4, .9, 1);

      const n = Math.max(3, Math.floor(w / 230));
      for (let i = 0; i < n; i++) pumpkin((i + .5) * w / n + (i % 2 ? 18 : -14), h - 11, i % 2 ? .65 : .85, i);
      // Sương tím trôi chậm sát mép dưới, phủ nhẹ chân bí ngô
      for (let i = 0, m = Math.ceil(w / 70) + 2; i < m; i++) {
        const x = ((i * 70 + t * (i % 2 ? 9 : 5)) % (m * 70)) - 70;
        f.save(); f.translate(x, h + Math.sin(t * .8 + i) * 4); f.scale(2.4, 1);
        glow(f, 0, 0, 28 + (i % 3) * 6, '168,110,255', .42);
        f.restore();
      }
      if (still) timer = setTimeout(() => { raf = requestAnimationFrame(frame); }, 2000);
      else raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); clearTimeout(timer);
      back.remove(); front.remove(); style.remove(); header.classList.remove('hal-night');
    };
  }

  /* ===== Giáng sinh 18–25/12: trời đêm, dây đèn LED, cây thông, hộp quà, xe tuần lộc ===== */
  let xmasTest = new URLSearchParams(location.search).get('xmas') === 'demo';
  const isXmas = d => d.getMonth() === 11 && d.getDate() >= 18 && d.getDate() <= 25;

  function startXmas({ header }) {
    const still = calm(), TAU = Math.PI * 2, LED = ['#ffd36b', '#ff5a5a', '#ffd36b', '#4ade80', '#ffd36b', '#60a5fa'];
    const style = document.createElement('style');
    style.textContent = 'header.xmas-night #greeting-title,header.xmas-night #greeting-sub{color:#fff4d6!important;-webkit-text-fill-color:#fff4d6!important;background:none!important;text-shadow:0 1px 6px rgba(3,20,25,.9)}';
    document.head.appendChild(style);
    header.classList.add('xmas-night');
    const c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-2147483647';
    header.prepend(c);
    const g = c.getContext('2d');
    let raf = 0, timer = 0, t = 0, last = performance.now();

    const dot = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    const shape = (color, pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); };
    function glow(x, y, r, color, a) {
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, color); f.addColorStop(1, color + '00');
      g.globalAlpha = a; dot(x, y, r, f); g.globalAlpha = 1;
    }
    function tree(x, h, k) {
      g.save(); g.translate(x, h); g.scale(k, k);
      g.fillStyle = '#6b3f1d'; g.fillRect(-3, -10, 6, 10);
      [[-8, 22, 26], [-21, 18, 23], [-33, 13, 20]].forEach(([y, half, up]) => shape('#15803d', [[-half, y], [0, y - up], [half, y]]));
      [[-12, -13], [9, -16], [-5, -25], [8, -29], [-6, -37], [3, -43], [13, -10], [2, -18]].forEach(([u, v], i) => {
        const color = LED[i % LED.length], on = .5 + .5 * Math.sin(t * 3 + i * 1.9);
        glow(u, v, 6, color, on); dot(u, v, 1.8, color);
      });
      glow(0, -55, 12, '#ffd36b', .8);
      shape('#ffe27a', Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 2.5 : 6; return [Math.cos(a) * r, -55 + Math.sin(a) * r]; }));
      // hộp quà dưới gốc: [x, rộng, cao, màu hộp, màu nơ]
      [[-28, 14, 11, '#dc2626', '#ffd36b'], [13, 12, 14, '#2563eb', '#fff'], [24, 11, 8, '#ffd36b', '#dc2626']].forEach(([u, bw, bh, box, bow]) => {
        g.fillStyle = box; g.fillRect(u, -bh, bw, bh);
        g.fillStyle = bow; g.fillRect(u + bw / 2 - 1.2, -bh, 2.4, bh); g.fillRect(u, -bh, bw, 2.2);
        dot(u + bw / 2 - 2.5, -bh - 1.5, 2, bow); dot(u + bw / 2 + 2.5, -bh - 1.5, 2, bow);
      });
      g.restore();
    }
    // Xe trượt tuyết và hai tuần lộc bay ngang (bóng vàng nhạt)
    function sleigh(x, y) {
      g.save(); g.translate(x, y); g.fillStyle = g.strokeStyle = '#f3d9a4'; g.lineWidth = 1.4; g.lineCap = 'round';
      const line = pts => { g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke(); };
      shape('#f3d9a4', [[-36, -6], [-30, 4], [-14, 4], [-12, -3], [-24, -1], [-28, -8]]);
      line([[-34, 7], [-12, 7], [-9, 4]]); dot(-23, -6, 3.5, '#f3d9a4'); line([[-14, -2], [30, -1]]);
      [2, 26].forEach((d, i) => {
        const run = Math.sin(t * 9 + i * 2) * 3;
        g.beginPath(); g.ellipse(d, 0, 7, 3.2, 0, 0, TAU); g.fill();
        line([[d + 5, -1], [d + 9, -7]]); dot(d + 10, -8, 2.3, '#f3d9a4');
        line([[d + 8, -14], [d + 10, -10], [d + 14, -13]]);
        line([[d - 4, 2], [d - 6 - run, 8]]); line([[d + 4, 2], [d + 6 + run, 8]]);
      });
      dot(38, -8, 1.5, '#ff5a5a'); g.restore();
    }
    function frame(now) {
      t += Math.min(Math.max(0, now - last) / 1000, .1); last = now;
      const w = header.clientWidth, h = header.clientHeight, q = Math.min(devicePixelRatio || 1, 2);
      if (c.width !== Math.round(w * q) || c.height !== Math.round(h * q)) { c.width = Math.round(w * q); c.height = Math.round(h * q); }
      g.setTransform(q, 0, 0, q, 0, 0);
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#06202e'); sky.addColorStop(1, '#14495a');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      for (let i = 0; i < w / 28; i++) dot((i * 97.3) % w, (i * 41.7) % (h * .8), .8, `rgba(255,255,255,${.35 + .3 * Math.sin(t + i)})`);
      const u = (t % 20) / 9; // mỗi 20 giây bay một lượt
      if (!still && u < 1) sleigh(u * (w + 140) - 70, h * .38 + Math.sin(u * 8) * 6);
      // nền tuyết nhấp nhô
      g.fillStyle = '#e8f1fb'; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, h - 6 - Math.sin(x / 47) * 2.5);
      g.lineTo(w, h); g.fill();
      const hr = header.getBoundingClientRect(), greet = header.querySelector('#greeting-block');
      const from = greet ? greet.getBoundingClientRect().right - hr.left : 0, k = Math.min(1, (h - 8) / 64);
      tree(from + 36, h - 4, k); tree(w - 36, h - 4, k * .88);
      // dây đèn LED võng theo từng nhịp
      const span = 80, sag = x => 4 + Math.sin((x % span) / span * Math.PI) * 7;
      g.strokeStyle = '#0f3d2a'; g.lineWidth = 1.2; g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, sag(x));
      g.stroke();
      for (let x = 10, i = 0; x < w; x += 20, i++) {
        const color = LED[i % LED.length], on = still ? .8 : .35 + .65 * Math.abs(Math.sin(t * 1.8 + (i % 3) * 1.05));
        glow(x, sag(x) + 4, 10, color, on * .8);
        g.fillStyle = color; g.beginPath(); g.ellipse(x, sag(x) + 4, 2.4, 3.6, 0, 0, TAU); g.fill();
      }
      if (still) timer = setTimeout(() => { raf = requestAnimationFrame(frame); }, 2000);
      else raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); clearTimeout(timer);
      c.remove(); style.remove(); header.classList.remove('xmas-night');
    };
  }

  /* ===== Sinh nhật (ngày lưu trong Cài đặt): dây cờ, bong bóng, bánh kem, confetti ===== */
  let bdayTest = new URLSearchParams(location.search).get('birthday') === 'demo';
  const savedBirthday = () => { try { return localStorage.getItem('timetable.birthday') || ''; } catch (e) { return ''; } };
  function isBirthday(date) {
    let [, m, d] = savedBirthday().split('-').map(Number);
    if (!m || !d) return false;
    if (m === 2 && d === 29 && new Date(date.getFullYear(), 1, 29).getMonth() !== 1) d = 28; // năm không nhuận
    return date.getMonth() + 1 === m && date.getDate() === d;
  }

  function startBirthday({ header }) {
    const still = calm(), TAU = Math.PI * 2, COLORS = ['#3b82f6', '#fbbf24', '#10b981', '#38bdf8', '#fb923c', '#2563eb'];
    const layer = z => {
      const c = document.createElement('canvas');
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:${z}`;
      if (z < -1) header.prepend(c); else header.appendChild(c);
      return c;
    };
    const back = layer(-2147483647), front = layer(-1); // nền pastel ở dưới cùng, đồ trang trí sau thanh tab
    const b = back.getContext('2d'), g = front.getContext('2d');
    const bit = y => ({ x: Math.random(), y, v: rand(12, 26), a: rand(0, TAU), s: rand(-3, 3), c: COLORS[Math.random() * 6 | 0] });
    const bits = Array.from({ length: Math.max(14, INT(header.clientWidth / 40)) }, () => bit(rand(0, 90)));
    const count = Math.max(5, Math.min(12, INT(header.clientWidth / 110)));
    const balloons = Array.from({ length: count }, (_, i) =>
      ({ x: (i + rand(.2, .8)) / count, off: rand(0, 1), v: rand(.07, .12), k: rand(.75, 1), c: COLORS[i % 6], p: rand(0, TAU) }));
    const style = document.createElement('style');
    style.textContent = 'header.bday-night #greeting-title,header.bday-night #greeting-sub{color:#0f2a4a!important;-webkit-text-fill-color:#0f2a4a!important;background:none!important;text-shadow:0 1px 4px rgba(255,255,255,.95)}';
    document.head.appendChild(style);
    header.classList.add('bday-night');
    if (!still) [back, front].forEach(c => c.animate && c.animate([{ opacity: 0 }, { opacity: 1 }], 900));
    let raf = 0, timer = 0, t = 0, last = performance.now();

    const oval = (x, y, rx, ry, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
    function balloon(x, y, k, color, p) {
      g.save(); g.translate(x, y); g.scale(k, k); g.rotate(Math.sin(t * 1.3 + p) * .08);
      g.strokeStyle = 'rgba(71,85,105,.45)'; g.lineWidth = .8;
      g.beginPath(); g.moveTo(0, 14); g.quadraticCurveTo(Math.sin(t * 2 + p) * 6, 23, 0, 32); g.stroke();
      oval(0, 0, 10, 13, color);
      g.fillStyle = color; g.beginPath(); g.moveTo(0, 12); g.lineTo(-3, 16); g.lineTo(3, 16); g.fill();
      oval(-3.5, -5, 2.2, 3.8, 'rgba(255,255,255,.6)');
      g.restore();
    }
    function cake(x, y, k) {
      g.save(); g.translate(x, y); g.scale(k, k);
      const box = (half, top, high, c1, c2) => {
        const c = g.createLinearGradient(-half, 0, half, 0);
        c.addColorStop(0, c2); c.addColorStop(.35, c1); c.addColorStop(1, c2);
        g.fillStyle = c; g.beginPath(); g.roundRect(-half, top, half * 2, high, 4); g.fill();
        g.fillStyle = half > 30 ? '#ffffff' : '#2f7de0'; g.beginPath(); g.roundRect(-half - 1, top - 2, half * 2 + 2, 5, 2.5); g.fill(); // mặt kem
        for (let u = -half + 3, i = 0; u < half; u += 6, i++) oval(u, top + 3, 3, i % 3 ? 3 : 5.5, half > 30 ? '#ffffff' : '#2f7de0'); // kem chảy
        for (let u = -half + 4; u < half; u += 7) oval(u, top + high - 1, 2, 2, '#ffd34d'); // viền hạt vàng
      };
      oval(0, 3, 40, 4.5, '#94a3b8'); oval(0, 1, 40, 4.5, '#f1f5f9');
      box(33, -17, 18, '#7cc4ff', '#2f7de0'); box(23, -31, 14, '#ffffff', '#d3e6fb');
      for (let u = -26, i = 0; u <= 26; u += 7.5, i++) { g.fillStyle = '#e8b93c'; g.beginPath(); g.moveTo(u, -10); g.lineTo(u + 2.5, -7); g.lineTo(u, -4); g.lineTo(u - 2.5, -7); g.fill(); }
      [-29, -18, 18, 29].forEach(u => { // trang trí sao
        const top = Math.abs(u) > 23 ? -21 : -35;
        g.fillStyle = '#ffc928'; g.beginPath();
        for (let n = 0; n < 10; n++) { const a = n * .6283 - 1.5708, q = n % 2 ? 1.8 : 4.2; g.lineTo(u + Math.cos(a) * q, top + Math.sin(a) * q); }
        g.fill(); // ngôi sao vàng
      });
      const flame = (u, y, n) => {
        const w = Math.sin(t * 9 + n * 2) * .8;
        oval(u, y, 6.5, 8, 'rgba(255,190,40,.35)'); oval(u + w * .5, y, 2.6, 4.6 + w * .6, '#fb7a18'); oval(u, y + 1.2, 1.2, 2.3, '#fff3a3');
      };
      const age = new Date().getFullYear() - Number(savedBirthday().slice(0, 4));
      if (age >= 1 && age <= 120) { // nến hình số: sọc kẹo, viền trắng
        const digits = String(age).split('');
        const stripe = g.createLinearGradient(0, -52, 8, -34);
        for (let i = 0; i < 6; i++) { const c = i % 2 ? '#ffe066' : '#ffb000'; stripe.addColorStop(i / 6, c); stripe.addColorStop((i + 1) / 6, c); }
        g.font = '900 24px "Arial Rounded MT Bold",Nunito,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
        digits.forEach((n, i) => {
          const u = (i - (digits.length - 1) / 2) * 17;
          g.lineWidth = 5.5; g.strokeStyle = '#1d4ed8'; g.strokeText(n, u, -33);
          g.lineWidth = 3; g.strokeStyle = '#fff'; g.strokeText(n, u, -33);
          g.fillStyle = stripe; g.fillText(n, u, -33);
          g.fillStyle = '#334155'; g.fillRect(u - .6, -55, 1.2, 4);
          flame(u, -58, i);
        });
      } else [-10, 0, 10].forEach((u, i) => { g.fillStyle = ['#38bdf8', '#e8b93c', '#2563eb'][i]; g.fillRect(u - 1.5, -44, 3, 11); flame(u, -48, i); });
      g.restore();
    }
    function fit(c, x, w, h) {
      const q = Math.min(devicePixelRatio || 1, 2);
      if (c.width !== Math.round(w * q) || c.height !== Math.round(h * q)) { c.width = Math.round(w * q); c.height = Math.round(h * q); }
      x.setTransform(q, 0, 0, q, 0, 0); x.clearRect(0, 0, w, h);
    }
    function frame(now) {
      const dt = Math.min(Math.max(0, now - last) / 1000, .1); last = now; t += dt;
      const w = header.clientWidth, h = header.clientHeight;
      fit(back, b, w, h); fit(front, g, w, h);
      const bg = b.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#dbeafe'); bg.addColorStop(.5, '#fefce8'); bg.addColorStop(1, '#d1fae5');
      b.fillStyle = bg; b.fillRect(0, 0, w, h);

      balloons.forEach(o => {
        const u = still ? .5 : (t * o.v + o.off) % 1;
        balloon(o.x * w + Math.sin(t + o.p) * 8, h + 20 - u * (h + 55), o.k, o.c, o.p);
      });
      const hr = header.getBoundingClientRect(), greet = header.querySelector('#greeting-block');
      const from = greet ? greet.getBoundingClientRect().right - hr.left : 0;
      cake(from + 48, h - 5, Math.min(1.1, (h - 8) / 68));
      // dây cờ tam giác võng theo từng nhịp
      const sag = x => 2 + Math.sin((x % 120) / 120 * Math.PI) * 7;
      g.strokeStyle = '#94a3b8'; g.lineWidth = 1; g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, sag(x));
      g.stroke();
      for (let x = 6, i = 0; x < w; x += 20, i++) {
        g.fillStyle = COLORS[i % 6]; g.beginPath(); g.moveTo(x, sag(x)); g.lineTo(x + 14, sag(x + 14));
        g.lineTo(x + 7 + Math.sin(t * 2 + i) * 1.5, sag(x + 7) + 12); g.fill();
      }
      if (!still) bits.forEach(c => {
        c.y += c.v * dt; c.a += c.s * dt;
        if (c.y > h + 6) Object.assign(c, bit(-6));
        g.save(); g.translate(c.x * w + Math.sin(c.a) * 6, c.y); g.rotate(c.a); g.fillStyle = c.c; g.fillRect(-3, -1.8, 6, 3.6); g.restore();
      });
      if (still) timer = setTimeout(() => { raf = requestAnimationFrame(frame); }, 2000);
      else raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => { cancelAnimationFrame(raf); clearTimeout(timer); back.remove(); front.remove(); style.remove(); header.classList.remove('bday-night'); };
  }

  /* ===== Ba dịp âm lịch: Ông Công ông Táo (23/12) · Giỗ Tổ (10/3) · Vu Lan (15/7) ===== */
  const qs = new URLSearchParams(location.search);
  let taoTest = qs.get('ongtao') === 'demo', hungTest = qs.get('giotohungvuong') === 'demo', lanTest = qs.get('vulan') === 'demo';
  const dayNo = d => jdn(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const taoDay = y => newMoonDay(INT(.5 + (tetDay(y) - 2415021.076998695) / 29.530588853) - 1) + 22; // 23 tháng Chạp trước Tết năm y
  const hungDay = y => lunarStart(y, 3) + 9, lanDay = y => lunarStart(y, 7) + 14;
  const isTao = d => taoTest || dayNo(d) === taoDay(d.getFullYear());
  const isHung = d => hungTest || dayNo(d) === hungDay(d.getFullYear());
  const isLan = d => lanTest || dayNo(d) === lanDay(d.getFullYear());

  // Khung chung: lớp nền dưới chữ + lớp trang trí sau thanh tab, tự đổi màu chữ lời chào
  function lunarScene(header, cls, ink, shadow, draw) {
    const still = calm();
    const style = document.createElement('style');
    style.textContent = `header.${cls} #greeting-title,header.${cls} #greeting-sub{color:${ink}!important;-webkit-text-fill-color:${ink}!important;background:none!important;text-shadow:0 1px 5px ${shadow}}`;
    document.head.appendChild(style);
    header.classList.add(cls);
    const make = z => {
      const c = document.createElement('canvas');
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:${z}`;
      if (z < -1) header.prepend(c); else header.appendChild(c);
      return c;
    };
    const cv = [make(-2147483647), make(-1)], [b, f] = cv.map(c => c.getContext('2d'));
    let raf = 0, timer = 0, t = 0, last = performance.now();
    function frame(now) {
      t += Math.min(Math.max(0, now - last) / 1000, .1); last = now;
      const w = header.clientWidth, h = header.clientHeight, q = Math.min(devicePixelRatio || 1, 2);
      cv.forEach(c => {
        if (c.width !== Math.round(w * q) || c.height !== Math.round(h * q)) { c.width = Math.round(w * q); c.height = Math.round(h * q); }
        const g = c.getContext('2d'); g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h);
      });
      draw(b, f, w, h, still ? 3 : t);
      if (still) timer = setTimeout(() => { raf = requestAnimationFrame(frame); }, 2000);
      else raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); cv.forEach(c => c.remove()); style.remove(); header.classList.remove(cls); };
  }
  const sky = (g, w, h, top, bottom) => {
    const c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, top); c.addColorStop(1, bottom);
    g.fillStyle = c; g.fillRect(0, 0, w, h);
  };
  const disc = (g, x, y, rx, ry, color, rot = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };

  function startOngTao({ header }) {
    return lunarScene(header, 'tao-day', '#5a1f08', 'rgba(255,250,235,.95)', (b, f, w, h, t) => {
      const TAU = Math.PI * 2;
      sky(b, w, h, '#7cc3ec', '#fdeec2');
      // mây lành kiểu tranh dân gian: các cụm cuộn xoắn ốc, có đuôi mây, viền vàng
      const cloud = (x, y, k, dir) => {
        b.save(); b.translate(x, y); b.scale(k * dir, k);
        b.fillStyle = '#fffaf0'; b.strokeStyle = '#d99a2b'; b.lineWidth = 1.2; b.lineCap = b.lineJoin = 'round';
        b.beginPath(); b.moveTo(-34, 9);
        b.quadraticCurveTo(-20, 5, -16, 3);
        b.bezierCurveTo(-24, -6, -10, -13, -5, -7);
        b.bezierCurveTo(-6, -19, 13, -19, 11, -7);
        b.bezierCurveTo(18, -13, 28, -3, 19, 2);
        b.bezierCurveTo(27, 4, 24, 12, 16, 10);
        b.quadraticCurveTo(-6, 13, -34, 9); b.closePath(); b.fill(); b.stroke();
        [[3, -7, 6], [-9, -2, 4.5], [17, -1, 4]].forEach(([cx, cy, r]) => {
          b.beginPath();
          for (let i = 0; i <= 30; i++) { const a = i / 30 * TAU * 1.6 + 2.6, q = r * (1 - i / 36); b.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
          b.stroke();
        });
        b.restore();
      };
      for (let i = 0, n = Math.max(4, INT(w / 160)); i < n; i++) {
        const u = (t * (.035 + (i % 3) * .008) + i * .41) % 1;
        cloud((i + .5) * w / n + Math.sin(t * .35 + i) * 9, h + 22 - u * (h + 44), .75 + (i % 3) * .14, i % 2 ? -1 : 1);
      }
      // sóng nước vảy rồng ở mép dưới
      for (let row = 0; row < 2; row++) for (let x = -24 + row * 12 + Math.sin(t + row) * 4; x < w + 24; x += 24) {
        b.fillStyle = row ? '#2f86bd' : '#5fb0da'; b.beginPath(); b.arc(x, h + row * 4, 13, Math.PI, 0); b.fill();
        b.strokeStyle = 'rgba(255,255,255,.75)'; b.lineWidth = .9;
        [12, 8, 4].forEach(r => { b.beginPath(); b.arc(x, h + row * 4, r, Math.PI, 0); b.stroke(); });
      }
      // cá chép hóa rồng: râu rồng, vây lưng gai, vảy lớn, đuôi ba dải
      const carp = (g, s) => {
        const wag = Math.sin(s * 7) * 4;
        g.lineCap = g.lineJoin = 'round'; g.lineWidth = .8; g.strokeStyle = '#9a2a06';
        const part = (color, draw) => { g.fillStyle = color; g.beginPath(); draw(); g.closePath(); g.fill(); g.stroke(); };
        part('#e8360f', () => { // đuôi
          g.moveTo(-17, -2); g.bezierCurveTo(-25, -5, -28, -17 + wag, -40, -16 + wag); g.quadraticCurveTo(-31, -9 + wag, -30, -3 + wag);
          g.quadraticCurveTo(-36, -2 + wag, -42, 1 + wag); g.quadraticCurveTo(-35, 2 + wag, -30, 4 + wag);
          g.quadraticCurveTo(-31, 11 + wag, -39, 15 + wag); g.bezierCurveTo(-27, 15 + wag, -24, 6, -17, 3);
        });
        part('#f0521a', () => { // vây lưng
          g.moveTo(-12, -7);
          [[-12, -17], [-7, -12], [-4, -20], [0, -13], [5, -19], [7, -12], [13, -15], [13, -8]].forEach(([x, y]) => g.lineTo(x, y));
        });
        const gold = g.createLinearGradient(0, -12, 0, 11);
        gold.addColorStop(0, '#e8410f'); gold.addColorStop(.5, '#ff9d1c'); gold.addColorStop(1, '#ffe08a');
        const body = () => { g.moveTo(-19, -1); g.bezierCurveTo(-8, -12, 9, -14, 19, -7); g.quadraticCurveTo(26, -3, 24, 1); g.quadraticCurveTo(22, 7, 14, 9); g.bezierCurveTo(2, 13, -10, 8, -19, 3); };
        part(gold, body);
        g.save(); g.beginPath(); body(); g.clip(); // vảy
        g.strokeStyle = 'rgba(160,50,5,.65)';
        for (let x = -18, c = 0; x < 9; x += 4.6, c++) for (let y = -12; y < 12; y += 5.4) { g.beginPath(); g.arc(x, y + (c % 2) * 2.7, 3.3, -1.3, 1.3); g.stroke(); }
        g.restore();
        part('#f0521a', () => { g.moveTo(4, 5); g.bezierCurveTo(1, 12, -6, 17 + wag * .4, -12, 16 + wag * .4); g.quadraticCurveTo(-5, 11, -3, 5); });
        g.lineWidth = 1.1; g.beginPath(); g.moveTo(10, -9); g.quadraticCurveTo(5, 0, 11, 8); g.stroke(); // mang
        disc(g, 16, -4, 3.3, 3.3, '#fff'); disc(g, 16.8, -4, 1.9, 1.9, '#161616'); disc(g, 17.4, -4.7, .6, .6, '#fff');
        g.beginPath(); g.moveTo(13, -8.6); g.quadraticCurveTo(17, -10.6, 20.5, -7); g.stroke();
        g.beginPath(); g.moveTo(24, 1.5); g.quadraticCurveTo(20, 3, 18.5, 2); g.stroke(); // miệng
        g.strokeStyle = '#e39a00'; g.lineWidth = 1.3; // râu rồng
        g.beginPath(); g.moveTo(22, -3); g.bezierCurveTo(31, -10, 27, -17 + wag * .5, 15, -17 + wag); g.stroke();
        g.beginPath(); g.moveTo(22, 3); g.bezierCurveTo(31, 9, 24, 15 - wag * .5, 13, 14 - wag); g.stroke();
      };
      const n = Math.max(3, INT(w / 260)), span = w + 160;
      for (let i = 0; i < n; i++) {
        const x = ((t * 36 + i * span / n) % span) - 70, a = x / 62 + i * 2;
        const y = h * .52 - Math.sin(a) * h * .16; // vượt sóng lên xuống
        f.save(); f.translate(x, y); f.rotate(-Math.atan(Math.cos(a) * h * .16 / 62));
        const k = Math.min(1, h / 80) * (i % 2 ? .82 : .98); f.scale(k, k);
        carp(f, t + i); f.restore();
        for (let j = 0; j < 4; j++) disc(f, x - 34 - j * 9, y + 6 + j * 4 + Math.sin(t * 5 + j + i) * 3, 1.8 - j * .3, 1.8 - j * .3, 'rgba(255,255,255,.95)'); // bọt nước
      }
    });
  }

  function startHungKing({ header }) {
    return lunarScene(header, 'hung-day', '#5a2408', 'rgba(255,250,235,.95)', (b, f, w, h, t) => {
      const TAU = Math.PI * 2;
      sky(b, w, h, '#fff8e6', '#fbdc93');
      const hr = header.getBoundingClientRect(), greet = header.querySelector('#greeting-block'), nav = header.querySelector('#main-tabs-container');
      const from = greet ? greet.getBoundingClientRect().right - hr.left : 0, to = nav ? nav.getBoundingClientRect().left - hr.left : w;
      const mx = to - from > 160 ? (from + to) / 2 : w * .5;
      // Mặt trời là mặt trống đồng Ngọc Lũ giản lược: sao 14 cánh, lông công, hình người, hươu, chim Lạc; mọi hình đi ngược chiều kim đồng hồ
      const R = h * .72, cy = h * .52;
      const halo = b.createRadialGradient(mx, cy, R * .6, mx, cy, R * 2.4);
      halo.addColorStop(0, `rgba(255,190,60,${.55 + .07 * Math.sin(t * .6)})`); halo.addColorStop(1, 'rgba(255,190,60,0)');
      b.fillStyle = halo; b.fillRect(0, 0, w, h);
      const ink = 'rgba(110,58,6,.85)';
      b.save(); b.translate(mx, cy); b.rotate(-t * .015);
      disc(b, 0, 0, R, R, '#f6c35a');
      b.strokeStyle = b.fillStyle = ink; b.lineCap = b.lineJoin = 'round';
      const line = (pts, lw = .6) => { b.lineWidth = lw; b.beginPath(); pts.forEach(([x, y], i) => i ? b.lineTo(x * R, y * R) : b.moveTo(x * R, y * R)); b.stroke(); };
      const circle = (k, lw = .6) => { b.lineWidth = lw; b.beginPath(); b.arc(0, 0, R * k, 0, TAU); b.stroke(); };
      const dot = (x, y, r) => { b.beginPath(); b.arc(x, y, r, 0, TAU); b.fill(); };
      // đặt hình lên vành: trục x cục bộ hướng theo chiều ngược kim đồng hồ, y âm hướng vào tâm
      const around = (n, k, draw, off = 0) => { for (let i = 0; i < n; i++) { b.save(); b.rotate((i + off) / n * TAU); b.translate(R * k, 0); b.rotate(-Math.PI / 2); draw(i); b.restore(); } };
      // sao 14 cánh và núm trống
      b.beginPath();
      for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, r = R * (i % 2 ? .11 : .31); b.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      b.fill(); circle(.07, 1);
      for (let i = 0; i < 14; i++) { // họa tiết lông công xen giữa các cánh sao
        b.save(); b.rotate((i + .5) / 14 * TAU);
        line([[.29, -.045], [.14, 0], [.29, .045]]); line([[.29, -.025], [.19, 0], [.29, .025]]); dot(R * .265, 0, R * .012);
        b.restore();
      }
      [.32, .355].forEach(k => circle(k));
      const tangent = (k, n) => { around(n, k, () => { b.lineWidth = .5; b.beginPath(); b.arc(0, 0, R * .016, 0, TAU); b.stroke(); dot(0, 0, R * .005); }); }; // vòng tròn tiếp tuyến có chấm giữa
      tangent(.34, 48);
      // vành hình người đội mũ lông chim
      circle(.375); circle(.49);
      around(14, .43, () => {
        const u = R / 100;
        dot(0, -2.4 * u, 1.4 * u);
        b.lineWidth = .7; b.beginPath();
        b.moveTo(0, -1.4 * u); b.lineTo(0, 2 * u); b.lineTo(2.4 * u, 4.6 * u); b.moveTo(0, 2 * u); b.lineTo(-2 * u, 4.6 * u);
        b.moveTo(0, -.4 * u); b.lineTo(3.4 * u, -1.4 * u);
        [-3.6, -2.2].forEach(dy => { b.moveTo(-.6 * u, -3.4 * u); b.quadraticCurveTo(-3 * u, (dy - 3) * u, -6 * u, dy * u); });
        b.stroke();
      });
      circle(.525); tangent(.508, 62);
      // vành hươu và chim
      circle(.65);
      around(16, .59, i => {
        const u = R / 100;
        if (i % 8 < 5) { // hươu
          b.lineWidth = .7; b.beginPath();
          b.ellipse(0, 0, 3.6 * u, 1.7 * u, 0, 0, TAU); b.fill(); b.beginPath();
          [[-2.6, 4], [-1.2, 4.4], [1.6, 4], [3, 4.4]].forEach(([x, y]) => { b.moveTo(x * .8 * u, u); b.lineTo(x * u, y * u); });
          b.moveTo(3 * u, -u); b.lineTo(5 * u, -3.4 * u); b.lineTo(6.6 * u, -2.6 * u);
          b.moveTo(5 * u, -3.4 * u); b.lineTo(3.8 * u, -5.4 * u); b.moveTo(4.4 * u, -4.4 * u); b.lineTo(5.8 * u, -5.4 * u);
          b.stroke();
        } else { // chim nhỏ
          line([[-.04, 0], [0, -.01], [.04, -.015]], .7); line([[-.015, 0], [-.025, -.04], [.012, -.01]], .7); dot(u, -.6 * u, 1.3 * u);
        }
      });
      circle(.69); tangent(.67, 80);
      // vành ngoài: 18 chim Lạc bay xen 18 chim đậu
      circle(.9);
      around(18, .795, () => {
        const u = R / 100;
        b.beginPath(); b.ellipse(0, 0, 4.6 * u, 1.5 * u, 0, 0, TAU); b.fill();
        line([[.03, 0], [.085, -.008], [.135, .004]], .8); dot(8 * u, -.8 * u, 1.3 * u);   // cổ dài, mỏ dài
        b.beginPath(); b.moveTo(2 * u, -u); b.lineTo(-2.5 * u, -9.5 * u); b.lineTo(-5 * u, -8 * u); b.lineTo(-2 * u, -u); b.fill();   // cánh
        b.beginPath(); b.moveTo(2 * u, u); b.lineTo(-2.5 * u, 8 * u); b.lineTo(-4.5 * u, 6.5 * u); b.lineTo(-2 * u, u); b.fill();
        b.beginPath(); b.moveTo(-4 * u, 0); b.lineTo(-10.5 * u, -2.2 * u); b.lineTo(-10.5 * u, 2.2 * u); b.fill();   // đuôi
      });
      around(18, .82, () => {
        const u = R / 100;
        b.beginPath(); b.ellipse(0, 0, 2.2 * u, 1.2 * u, -.4, 0, TAU); b.fill();
        line([[.012, -.008], [.022, -.035], [.05, -.03]], .6); line([[0, .008], [0, .035]], .6);
      }, .5);
      // viền răng cưa và vòng tròn tiếp tuyến ngoài cùng
      for (let i = 0; i < 90; i++) { b.save(); b.rotate(i / 90 * TAU); b.beginPath(); b.moveTo(R * .905, -R * .03); b.lineTo(R * .95, 0); b.lineTo(R * .905, R * .03); b.fill(); b.restore(); }
      circle(.955); circle(1, 1.2); tangent(.977, 110);
      b.restore();
      // ba lớp núi mờ sương
      [['#d9b577', .80, .07, 190, 0], ['#a8894f', .87, .06, 130, 2], ['#6f6533', .93, .04, 90, 4]].forEach(([color, base, amp, len, ph]) => {
        b.fillStyle = color; b.beginPath(); b.moveTo(0, h);
        for (let x = 0; x <= w + 8; x += 8) b.lineTo(x, h * (base + amp * (Math.sin(x / len * TAU + ph) * .7 + Math.sin(x / len * 14 + ph) * .3)));
        b.lineTo(w, h); b.fill();
      });
      for (let i = 0; i < 3; i++) { // chim Lạc bay chậm
        const x = ((t * 16 + i * 58) % (w + 220)) - 80, y = h * (.2 + (i % 2) * .14) + Math.sin(t * 1.2 + i) * 3, flap = Math.sin(t * 3 + i) * 5;
        f.save(); f.translate(x, y); f.strokeStyle = f.fillStyle = '#9a4f0c'; f.lineWidth = 1.6; f.lineCap = 'round';
        f.beginPath(); f.moveTo(-16, 1); f.quadraticCurveTo(0, -3, 11, 0); f.lineTo(21, -1); f.stroke();
        f.beginPath(); f.moveTo(-6, -1); f.quadraticCurveTo(-4, -10 - flap, -14, -13 - flap); f.quadraticCurveTo(2, -10 - flap, 5, -1); f.fill();
        disc(f, 11, -1, 2.4, 2.4, '#9a4f0c'); f.restore();
      }
      for (let i = 0, n = Math.max(6, INT(w / 130)); i < n; i++) { // cánh hoa vàng rơi nhẹ
        const u = (t * (.03 + (i % 3) * .006) + i * .618) % 1;
        disc(f, (i + .5) * w / n + Math.sin(t * .5 + i) * 12, u * (h + 12) - 6, 4, 2.3, 'rgba(234,160,8,.8)', t * .5 + i);
      }
      if (to - from > 160) { // banner nhỏ
        const y = h - 15;
        f.fillStyle = '#8c2f0d'; f.strokeStyle = '#f6c453'; f.lineWidth = 1;
        f.beginPath(); f.moveTo(mx - 72, y - 10); f.lineTo(mx + 72, y - 10); f.lineTo(mx + 65, y); f.lineTo(mx + 72, y + 10); f.lineTo(mx - 72, y + 10); f.lineTo(mx - 65, y); f.closePath(); f.fill(); f.stroke();
        f.fillStyle = '#ffeab0'; f.font = 'italic 700 13px "Times New Roman","Noto Serif",serif'; f.textAlign = 'center'; f.textBaseline = 'middle'; f.fillText('Nhớ về cội nguồn', mx, y);
      }
    });
  }

  // Bề mặt trăng tính theo từng điểm ảnh bằng nhiễu fractal, chỉ tạo một lần rồi dùng lại
  let moonImg = null;
  function moonTexture() {
    if (moonImg) return moonImg;
    const N = 220, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N);
    const rnd = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    const noise = (x, y) => {
      const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, a = f * f * (3 - 2 * f), d = k * k * (3 - 2 * k);
      return (rnd(i, j) * (1 - a) + rnd(i + 1, j) * a) * (1 - d) + (rnd(i, j + 1) * (1 - a) + rnd(i + 1, j + 1) * a) * d;
    };
    const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1, y * 2.1) * .27 + noise(x * 4.3, y * 4.3) * .15 + noise(x * 9, y * 9) * .08;
    // vị trí các "biển" gần đúng như nhìn từ Trái Đất: [x, y, bán kính, độ đậm]
    const seas = [[-.3,-.45,.32,1],[.14,-.34,.2,.95],[.32,-.1,.23,1],[.68,-.26,.12,.9],[.54,.17,.18,.8],[-.6,-.08,.3,.85],[-.42,.22,.2,.7],[-.14,.3,.18,.75],[.38,.36,.11,.6],[-.02,-.68,.14,.6]];
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const x = px / N * 2 - 1, y = py / N * 2 - 1, r = Math.hypot(x, y);
      if (r > 1) continue;
      const wx = x + (fbm(x * 4 + 7, y * 4) - .5) * .35, wy = y + (fbm(x * 4, y * 4 + 9) - .5) * .35; // bẻ méo cho bờ biển tự nhiên
      let sea = 0;
      for (const [u, v, rad, k] of seas) sea = Math.max(sea, k * Math.min(1, Math.max(0, (rad * 1.2 - Math.hypot(wx - u, wy - v)) / (rad * .55))));
      let l = 1 - sea * (.27 + .12 * fbm(x * 9, y * 9)) + (fbm(x * 13 + 3, y * 13) - .5) * .2;
      const tx = x + .1, ty = y - .66, td = Math.hypot(tx, ty); // hố Tycho và tia sáng
      l += Math.max(0, 1 - td / .09) * .3 + Math.pow(noise(Math.atan2(ty, tx) * 7, 2), 4) * Math.max(0, 1 - td / 1.1) * .3;
      l *= .8 + .2 * Math.sqrt(1 - r * r); // tối nhẹ ở rìa
      const o = (py * N + px) * 4;
      img.data[o] = Math.min(255, 255 * l); img.data[o + 1] = Math.min(255, 244 * l); img.data[o + 2] = Math.min(255, 214 * l + sea * 8);
      img.data[o + 3] = 255 * Math.min(1, (1 - r) * N / 3);
    }
    g.putImageData(img, 0, 0);
    return (moonImg = c);
  }

  function startVuLan({ header }) {
    return lunarScene(header, 'lan-day', '#fff0f5', 'rgba(30,12,55,.9)', (b, f, w, h, t) => {
      const TAU = Math.PI * 2, water = h * .66;
      const hr = header.getBoundingClientRect(), greet = header.querySelector('#greeting-block'), nav = header.querySelector('#main-tabs-container');
      const from = greet ? greet.getBoundingClientRect().right - hr.left : 0, to = nav ? nav.getBoundingClientRect().left - hr.left : w;
      const mx = to - from > 90 ? (from + to) / 2 : w * .3, my = h * .36, R = Math.min(25, h * .31);
      const glow = (x, y, r, rgb, a) => {
        const c = b.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, `rgba(${rgb},${a})`); c.addColorStop(1, `rgba(${rgb},0)`);
        disc(b, x, y, r, r, c);
      };
      sky(b, w, h, '#1e1646', '#8a4a7e'); // trời chiều tím
      for (let i = 0; i < w / 30; i++) disc(b, (i * 97.3) % w, (i * 37.7) % (water * .8), .8, .8, `rgba(255,240,250,${.3 + .3 * Math.sin(t * .8 + i)})`);
      glow(mx, my, R * 4.2, '255,214,170', .45);
      glow(mx, my, R * 1.6, '255,240,205', .4);
      b.drawImage(moonTexture(), mx - R, my - R, R * 2, R * 2);
      const pond = b.createLinearGradient(0, water, 0, h); // mặt hồ
      pond.addColorStop(0, '#5a3a72'); pond.addColorStop(1, '#1b1440');
      b.fillStyle = pond; b.fillRect(0, water, w, h - water);
      for (let y = water + 3, i = 0; y < h; y += 4, i++) disc(b, mx + Math.sin(t * 1.2 + i * 1.7) * 3, y, R * (1 - i * .1) + Math.sin(t + i) * 3, .8, 'rgba(255,226,180,.55)');

      const petal = (g, len, wide, tip, base) => { // cánh sen nhọn đầu
        const c = g.createLinearGradient(0, -len, 0, 0); c.addColorStop(0, tip); c.addColorStop(1, base);
        g.fillStyle = c; g.beginPath(); g.moveTo(0, 0);
        g.bezierCurveTo(-wide, -len * .25, -wide * .75, -len * .75, 0, -len);
        g.bezierCurveTo(wide * .75, -len * .75, wide, -len * .25, 0, 0); g.fill();
      };
      const lotus = (x, y, k, open) => {
        glow(x, y - 12 * k, 34 * k, '255,150,200', .28);
        disc(b, x - 17 * k, y + 2, 17 * k, 4 * k, '#2f6b5c'); disc(b, x + 19 * k, y + 4, 14 * k, 3.4 * k, '#24564d');
        b.save(); b.translate(x, y); b.scale(k, k);
        [[-1.3, 19], [1.3, 19], [-.85, 23], [.85, 23], [-.42, 26], [.42, 26], [0, 28]].forEach(([a, len]) => {
          b.save(); b.rotate(a * open); petal(b, len, 9, '#ec5f9f', '#ffd9e8'); b.restore();
        });
        [[-.75, 15], [.75, 15], [0, 18]].forEach(([a, len]) => { b.save(); b.rotate(a * open); petal(b, len, 7, '#f78fbd', '#fff3f7'); b.restore(); });
        disc(b, 0, -3, 4.5, 2.4, '#ffd166');
        b.restore();
      };
      const n = Math.max(3, INT(w / 230));
      for (let i = 0; i < n; i++) lotus((i + .5) * w / n + (i % 2 ? 24 : -18), h - 6, (i % 2 ? .7 : .95) * Math.min(1, h / 76), .85 + .15 * Math.sin(t * .35 + i * 1.3));

      for (let i = 0, m = Math.max(4, INT(w / 150)); i < m; i++) { // hoa đăng trôi chậm
        const x = ((i * (w + 60) / m + t * (5 + (i % 3))) % (w + 60)) - 30, y = water + 7 + (i % 3) * 4 + Math.sin(t * 1.3 + i) * 1.2;
        glow(x, y - 5, 18, '255,180,80', .6 + .12 * Math.sin(t * 5 + i));
        b.save(); b.translate(x, y);
        [-1.15, 1.15, -.6, .6, 0].forEach(a => { b.save(); b.rotate(a); petal(b, 9, 4, '#ff8fb8', '#ffd0a0'); b.restore(); });
        disc(b, 0, -7, 1.6, 3, '#fff2a8');
        b.restore();
      }
      for (let i = 0, m = Math.max(6, INT(w / 110)); i < m; i++) { // cánh sen bay rất chậm
        const u = (t * (.016 + (i % 4) * .003) + i * .618) % 1;
        f.save(); f.translate((i + .3) * w / m + Math.sin(t * .3 + i) * 16, u * (h + 16) - 8); f.rotate(Math.sin(t * .35 + i) + i);
        f.globalAlpha = .75; petal(f, 10, 5, '#ff8fbd', '#ffe3ee'); f.restore();
      }
    });
  }

  /* ===== Danh sách hiệu ứng ===== */
  const EFFECTS = [
    { id: 'snow', label: 'Tuyết rơi', when: '18–25/12', isActive: d => DEMO || (d.getMonth() === 11 && d.getDate() >= 18 && d.getDate() <= 25), start: startSnow },
    { id: 'newyear', label: 'Pháo hoa năm mới', when: '1/1', isActive: d => NY_DEMO || (d.getMonth() === 0 && d.getDate() === 1), start: startNewYearDay },
    { id: 'tet', label: 'Tết Nguyên Đán', when: '7 ngày trước Tết – mùng 5', isActive: d => !isTao(d) && (tetPhase !== null || tetOffset(d) !== null), start: startTet },
    { id: 'ongtao', label: 'Ông Công ông Táo', when: '23/12 âm lịch', isActive: isTao, start: startOngTao },
    { id: 'hungvuong', label: 'Giỗ Tổ Hùng Vương', when: '10/3 âm lịch', isActive: isHung, start: startHungKing },
    { id: 'vulan', label: 'Lễ Vu Lan', when: '15/7 âm lịch', isActive: isLan, start: startVuLan },
    { id: 'holiday', label: 'Lễ 30/4 – 1/5', when: '30/4 – 1/5', isActive: d => !isHung(d) && (holTest || isHoliday(d)), start: startHoliday },
    { id: 'midautumn', label: 'Tết Trung Thu', when: '12–15/8 âm lịch', isActive: d => midTest || isMidAutumn(d), start: startMidAutumn },
    { id: 'halloween', label: 'Halloween', when: '29–31/10', isActive: d => halTest || isHalloween(d), start: startHalloween },
    { id: 'xmas', label: 'Giáng sinh', when: '18–25/12', isActive: d => xmasTest || isXmas(d), start: startXmas },
    { id: 'birthday', label: 'Sinh nhật', when: 'ngày sinh của bạn', isActive: d => !isHung(d) && (bdayTest || isBirthday(d)) && !window.BirthdayFx?.holding(), start: startBirthday }
  ];

  function init() {
    const anchor = document.getElementById('main-tabs-container');
    const header = anchor && anchor.closest('header');
    if (!header) return;
    const running = {};
    let enabled = (() => { try { return JSON.parse(localStorage.getItem('timetable_effects_v1') || '{}').seasonal !== false; } catch (e) { return true; } })(); // tắt từ Cài đặt: dừng mọi hiệu ứng đang chạy và không tự bật lại khi qua ngày
    let nyHold = false;
    const check = () => {
      EFFECTS.forEach(e => {
      const on = enabled && e.isActive(new Date());
      if (on && !running[e.id]) running[e.id] = e.start({ header, anchor });
      else if (!on && running[e.id]) { running[e.id](); delete running[e.id]; }
    });
      // Trang phục của chim theo mùa đang chạy (đứng trước được ưu tiên khi trùng ngày)
      document.documentElement.dataset.pgCostume = nyHold || running.newyear ? 'newyear' : ['hungvuong', 'ongtao', 'vulan', 'birthday', 'newyear', 'tet', 'holiday', 'midautumn', 'halloween', 'xmas'].find(id => running[id]) || '';
    };
    check();
    setInterval(check, 60e3); // tự bật/tắt khi qua ngày
    (function atMidnight() { // đang mở trang lúc giao thừa: bắn ngay khi sang ngày mới
      const n = new Date(), next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
      setTimeout(() => { check(); atMidnight(); }, next - n + 200);
    })();
    let stopTest = null;
    window.Seasonal = {
      tetSentence, tetFireworks,
      testTet(before = false) { // testTet(): như mùng 1 (có pháo hoa) · testTet(true): trước Tết
        tetPhase = before ? -1 : 0;
        if (running.tet) { running.tet(); delete running.tet; }
        check();
        document.dispatchEvent(new Event('seasonal:change'));
        return enabled ? 'Đang xem thử Tết' : 'Hiệu ứng theo mùa đang tắt: gõ Seasonal.setEnabled(true)';
      },
      testHoliday() { // xem thử 30/4 – 1/5, hiện lại banner mỗi lần gọi
        holTest = false; if (running.holiday) { running.holiday(); delete running.holiday; }
        holTest = true; check();
        return enabled ? 'Đang xem thử 30/4 – 1/5' : 'Hiệu ứng theo mùa đang tắt: gõ Seasonal.setEnabled(true)';
      },
      stopHoliday() { holTest = false; check(); },
      testTrungThu(night = true) { // testTrungThu(): cảnh tối · testTrungThu(false): ban ngày
        midTest = true; midNight = !!night; check();
        return enabled ? 'Đang xem thử Trung Thu' : 'Hiệu ứng theo mùa đang tắt: gõ Seasonal.setEnabled(true)';
      },
      testHalloween() {
        halTest = true; check();
        return enabled ? 'Đang xem thử Halloween' : 'Hiệu ứng theo mùa đang tắt: gõ Seasonal.setEnabled(true)';
      },
      stopHalloween() { halTest = false; check(); },
      testOngTao() { taoTest = true; check(); return 'Đang xem thử Ông Táo'; },
      stopOngTao() { taoTest = false; check(); },
      ongTaoDate: y => new Date((taoDay(y) - 2440588) * 864e5).toISOString().slice(0, 10),
      testHungVuong() { hungTest = true; check(); return 'Đang xem thử Giỗ Tổ'; },
      stopHungVuong() { hungTest = false; check(); },
      hungVuongDate: y => new Date((hungDay(y) - 2440588) * 864e5).toISOString().slice(0, 10),
      testVuLan() { lanTest = true; check(); return 'Đang xem thử Vu Lan'; },
      stopVuLan() { lanTest = false; check(); },
      vuLanDate: y => new Date((lanDay(y) - 2440588) * 864e5).toISOString().slice(0, 10),
      testXmas() {
        xmasTest = true; check();
        return enabled ? 'Đang xem thử Giáng sinh' : 'Hiệu ứng theo mùa đang tắt: gõ Seasonal.setEnabled(true)';
      },
      stopXmas() { xmasTest = false; check(); },
      testBirthday() { // trọn luồng: popup + âm thanh + pháo giấy, câu chúc và cảnh trên header
        bdayTest = true; check();
        const hasPopup = typeof Greeting !== 'undefined';
        if (hasPopup) Greeting.previewBirthday();
        if (!enabled) return 'Đã mở popup; cảnh header đang tắt: gõ Seasonal.setEnabled(true)';
        return hasPopup ? 'Đang xem thử sinh nhật' : 'Đang xem thử header (không tìm thấy popup)';
      },
      stopBirthday() {
        bdayTest = false; check();
        if (typeof Greeting !== 'undefined') Greeting.endBirthdayPreview?.();
      },
      stopTrungThu() { midTest = false; midNight = null; check(); },
      trungThuDate: y => new Date((midDay(y) - 2440588) * 864e5).toISOString().slice(0, 10),
      stopTet() {
        tetPhase = null; check();
        document.dispatchEvent(new Event('seasonal:change'));
      },
      tetDate: y => new Date((tetDay(y) - 2440588) * 864e5).toISOString().slice(0, 10),
      testNewYear(night) { // testNewYear(true): tối · testNewYear(false): sáng · bỏ trống: theo giờ máy
        if (stopTest) stopTest();
        nyNight = night ?? null;
        const stopBg = nyBackdrop(header), stopFx = startNewYear({ header, demo: true });
        stopTest = () => { stopFx(); stopBg(); nyHold = false; };
        nyHold = true; // giữ nền và trang phục đến khi tải lại trang hoặc chạy bản xem thử khác
        document.documentElement.dataset.pgCostume = 'newyear';
      },
      refresh: () => check(),
      setEnabled(on) { on = !!on; if (on === enabled) return; enabled = on; check(); },
      get enabled() { return enabled; },
      list: () => EFFECTS.map(e => ({ id: e.id, label: e.label || e.id, when: e.when || '', active: !!running[e.id] }))
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  const sentence = window.Seasonal.tetSentence;
  if (sentence) window.Seasonal.tetSentence = d => window.Seasonal.enabled ? sentence(d) : null;
})();