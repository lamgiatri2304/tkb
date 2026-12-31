/* ==========================================================================
   PenguinPet v1.1 — chim cánh cụt mini sống trong header. Module độc lập (IIFE).
   Nạp bằng <script src="penguin.js"> ở cuối index.html, đi kèm penguin.css.
   Chỉnh thông số ở CFG. Không đụng tới logic tab / pill / localStorage khác.
   ========================================================================== */
(function () {
    'use strict';
    if (window.PenguinPet) return;                       // tránh khởi tạo 2 lần
    const CFG = {
        size: 28, vMin: 38, vMax: 68,                    // kích thước (px), tốc độ đi (px/s) — nhịp bước chân 0.5s/chu kỳ → sải ~19–34px khớp hoạt ảnh
        climbMinW: 520, pillHide: 0.3,
        mind: {
            tired: 20, wake: .85, restMax: 300000, nodeBoost: 14, starMs: [10000, 15000], pileMax: 28,
            rates: {                                     // năng lượng / giây theo tư thế (âm = tiêu hao, dương = hồi)
                walk: -.25, run: -.5, climb: -.9, build: -.9, jump: -.6, celebrate: -.5, slide: -.5, wave: -.1,
                idle: .02, watch: .03, look: .02, read: .02, fish: .03, eat: .05, sit: .06, focus: .02,
                fold: .2, tired: .03, sleep: .6, tea: .12, belly: -.6, count: .02, scratch: .02, shake: .02,         // gấp sao (hồi nhanh), mệt, ngủ
                juggle: -.5, moon: -.4, balance: -.3,
                decay: .03                               // hạ dần khi đang vượt trần (sau Pomodoro / hoàn thành node)
            }
        },
                                         // màn hẹp hơn: không leo
        wave: { away: 15000, p: 0.4, cool: 20 * 60000 },
        fish: { windows: [['10:00', '11:30'], ['15:00', '15:30'], ['17:30', '19:30']], perWindow: [1, 2], graceMin: 3 },   // khung giờ câu cá; mỗi khung 1–2 lần (mỗi lần = câu + ăn 1 con cá)
        pomo: { countdown: 10, teaFirstMs: [5000, 9000], teaAgainMs: [100000, 150000], teaMs: [16000, 24000], timeSel: '' },   // timeSel: selector CSS của chữ mm:ss nếu tự dò không ra
        personality: {                                       // chỉnh tính cách ở đây
            enabled: true, moodMs: [35000, 100000], recentLimit: 8, seqChance: .06, microChance: .6,
            moveGap: 1,                                          // số lượt tại chỗ tối thiểu giữa hai lần đi
            groups: { stationary: 14, absurd: 34, locomotion: 40, special: 12 },
            rest: { stationary: [1500, 4000], absurd: [2000, 4500], locomotion: [3000, 7000], special: [6000, 12000], relaxed: [3000, 7000] }
        },
        quirk: 0.3,                                          // xác suất mỗi lần chọn hành vi rơi vào nhóm cử chỉ nhỏ (gãi đầu, giũ người, hắt hơi, đuổi tuyết, trượt bụng)
        night: { startH: 23, startR: 120, wakeH: 5, wakeR: 120 },   // random phút cộng thêm
        nap: { startH: 11, startR: 120, dMin: 20, dMax: 35 },
        key: 'tkb_penguin_v1_',
        reduced: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)
    };
    const S = CFG.size, ABORT = { abort: true };
    const $ = id => document.getElementById(id);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const rf = (a, b) => a + Math.random() * (b - a);

    let header, world, stairsEl, el, dEl, navEl, pillEl;
    let px = 40, pfy = 0, rot = 0, dir = 1, env = null, cur = null;
    let asleep = false, sleepPose = false, onRail = false, hiding = false, stairs = null;
    let leftAt = null, pendingWave = false, lastWave = 0, tickId = 0;
    let frozen = false, frozenAt = 0, frozenTotal = 0;     // đồng hồ của nhân vật: đứng yên khi tab bị ẩn (xem freeze/thaw)
    const pillSig = () => pillEl.style.transform + '|' + pillEl.style.width + '|' + pillEl.style.height;   // KHÔNG dùng cssText: lớp vật lý ghi translate/scale vào cùng style
    let railSig = null;                                   // style của pill lúc dựng thang; pill đổi style (đổi tab) khi đang trên thang/pill → rớt xuống

    /* ---------- SleepScheduler: lịch ngủ, lưu theo ngày ---------- */
    const store = {
        get(k) { try { return JSON.parse(localStorage.getItem(CFG.key + k)); } catch (e) { return null; } },
        set(k, v) { try { localStorage.setItem(CFG.key + k, JSON.stringify(v)); } catch (e) {} }
    };
    const memPlan = {};
    const dkey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    function plan(kind, d) {                               // lấy/tạo lịch 1 lần mỗi ngày
        const k = kind + '_' + dkey(d);
        let v = store.get(k) || memPlan[k];
        if (!v || typeof v.a !== 'number' || typeof v.b !== 'number') {
            v = kind === 'night' ? { a: rnd(0, CFG.night.startR - 1), b: rnd(0, CFG.night.wakeR - 1) }
                                 : { a: rnd(0, CFG.nap.startR), b: rnd(CFG.nap.dMin, CFG.nap.dMax) };
            store.set(k, v);
        }
        memPlan[k] = v; return v;
    }
    function windows(now) {                                // đêm hôm qua + đêm nay + ngủ trưa hôm nay
        const Y = now.getFullYear(), M = now.getMonth(), D = now.getDate(), out = [];
        for (let o = -1; o <= 0; o++) {
            const n = plan('night', new Date(Y, M, D + o));
            out.push({ kind: 'night', s: new Date(Y, M, D + o, CFG.night.startH, n.a), e: new Date(Y, M, D + o + 1, CFG.night.wakeH, n.b) });
        }
        const p = plan('nap', now);
        out.push({ kind: 'nap', s: new Date(Y, M, D, CFG.nap.startH, p.a), e: new Date(Y, M, D, CFG.nap.startH, p.a + p.b) });
        return out;
    }
    let demoing = false, noSleep = false;                                   // đang chạy demo → tạm tắt lịch ngủ
    function updateSleepSchedule(instant) {
        if (porting) return;
        if (demoing || noSleep) return;
        const now = new Date();
        const w = windows(now).find(x => now >= x.s && now < x.e);
        if (w && !asleep) { asleep = true; run(t => sleepSeq(t, !!instant)); }
        else if (!w && asleep) run(wakeSeq);
    }

    /* ---------- Task / State machine: mỗi lúc chỉ 1 chuỗi hành động ---------- */
    function newTask() { abort(); return (cur = { dead: false, timers: new Set(), rej: new Set() }); }
    function abort() {
        if (porting || !cur) return;          // đang diễn cổng thời gian: không cho hành động khác cắt ngang
        cancelPose(); lastAct = null; cur.dead = true; cur.timers.forEach(clearTimeout); cur.rej.forEach(f => f()); cur = null;
    }
    let disabled = false;                                   // tắt nhân vật từ Cài đặt: không chạy hành động nào nữa
    function run(fn) {
        if (disabled || porting) return;
        const t = newTask();
        fn(t).catch(e => { if (e !== ABORT) console.warn('[PenguinPet]', e); })
             .finally(() => { if (cur === t) cur = null; });
    }
    /* Đồng hồ của nhân vật: tab ẩn → đóng băng (wait/tween đứng yên, KHÔNG huỷ chuỗi hành động) → quay lại chạy tiếp đúng chỗ đang dở. */
    const waits = new Set(), vnow = () => (frozen ? frozenAt : performance.now()) - frozenTotal;
    const wait = (t, ms) => new Promise((res, rej) => {
        if (t.dead) return rej(ABORT);
        const w = { left: ms, at: 0, id: 0 };
        const r = () => { clearTimeout(w.id); waits.delete(w); rej(ABORT); };                 // abort: huỷ luôn bộ đếm
        w.arm = () => { w.at = performance.now(); w.id = setTimeout(() => { waits.delete(w); t.rej.delete(r); res(); }, w.left); };
        waits.add(w); t.rej.add(r);
        if (!frozen) w.arm();                               // đang ẩn: chưa đếm, chờ thaw()
    });
    const tween = (t, dur, fn) => new Promise((res, rej) => {
        const s = vnow();
        (function f() {
            if (t.dead) return rej(ABORT);
            const k = clamp((vnow() - s) / dur, 0, 1); fn(k);
            k < 1 ? requestAnimationFrame(f) : res();
        })();
    });
    function freeze() {                                     // tab ẩn: ngưng vẽ + dừng mọi bộ đếm, giữ nguyên hành động đang dở
        if (frozen) return; frozen = true; frozenAt = performance.now();
        waits.forEach(w => { if (w.id) { clearTimeout(w.id); w.id = 0; w.left = Math.max(0, w.left - (frozenAt - w.at)); } });
        if (world) world.classList.add('pg-off');
        Phys.reset(); SubFx.end();
        if (poseJob) poseJob.anims.forEach(x => x.pause());
    }
    function thaw() {                                       // tab hiện lại: chạy tiếp phần còn lại của từng bộ đếm
        if (!frozen) return; frozen = false; frozenTotal += performance.now() - frozenAt;
        if (world) world.classList.remove('pg-off');
        waits.forEach(w => w.arm());
        if (poseJob) poseJob.anims.forEach(x => x.play());
    }

    /* ---------- Physics: lớp vật lý nền (trọng lực · va chạm đỉnh khối · lò xo · độ nén ∝ độ cao rơi) ----------
       Chỉ là hiệu ứng hình ảnh: dùng thuộc tính CSS riêng `translate` + `scale` (KHÔNG đụng `transform` của pill/tab),
       không đổi văn bản / trạng thái tab / dữ liệu. Mọi thứ được trả về như cũ khi lò xo tắt, khi resize, ẩn tab, rời trang.
       Dùng thử: PenguinPet.phys.test(120) = thả vật rơi 120px xuống pill; .surfaces() = xem các mặt đỡ hiện có. */
    const Phys = (function () {
        const P = { g: 2200, k: 240, c: 14, vk: .13, vMax: 150, eps: .02, tol: 4 };   // g: px/s² · k,c: độ cứng/giảm chấn lò xo (ζ≈.45 → nảy 1–2 nhịp) · vk: tốc độ chạm → vận tốc nén
        const ok = !!(window.CSS && CSS.supports && CSS.supports('translate', '0 1px') && CSS.supports('scale', '1 1'));
        const bodies = new Map();                          // el → { y, vy, h, o: {t, s} } — y: độ lún (px, dương = xuống)
        let raf = 0, last = 0, lastH = 0, lastT = 0, under = null;    // under: bề mặt chim đang đứng (để chim lún theo)
        const off = () => !ok || CFG.reduced || !world;
        const sy = b => 1 - b.y / b.h * .7, sx = b => 1 + b.y / b.h * .25;   // lún xuống → dẹt + bè ra (giữ thể tích), nảy lên → dài ra
        const dip = b => b.y * 1.35;                       // mặt trên của khối hạ xuống bao nhiêu px (dịch + co quanh tâm)
        function body(el) {
            let b = bodies.get(el);
            if (!b) { b = { y: 0, vy: 0, h: Math.max(12, el.getBoundingClientRect().height), o: { t: el.style.translate, s: el.style.scale } }; bodies.set(el, b); }
            return b;
        }
        function paint(el, b) { el.style.translate = '0 ' + b.y.toFixed(2) + 'px'; el.style.scale = sx(b).toFixed(4) + ' ' + sy(b).toFixed(4); }
        function restore(el, b) { el.style.translate = b.o.t || ''; el.style.scale = b.o.s || ''; }
        function step(now) {
            raf = 0;
            if (frozen || document.hidden) { reset(); return; }
            const dt = Math.min(.033, Math.max(0, (now - last) / 1000)); last = now;
            let live = false;
            bodies.forEach((b, el) => {
                const n = 3, h = dt / n;
                for (let i = 0; i < n; i++) { b.vy += (-P.k * b.y - P.c * b.vy) * h; b.y += b.vy * h; }   // lò xo giảm chấn (Euler nửa ẩn, chia nhỏ bước cho ổn định)
                b.y = clamp(b.y, -b.h * .35, b.h * .45);
                if (Math.abs(b.y) < P.eps && Math.abs(b.vy) < .6) { restore(el, b); bodies.delete(el); } else { paint(el, b); live = true; }
            });
            if (under) place();                             // chim đứng trên khối đang lún/nảy → bám theo mỗi khung hình
            if (live) raf = requestAnimationFrame(step); else under = null;
        }
        function kick(el, vy) {                            // đẩy lò xo của khối el với vận tốc vy (px/s, dương = xuống)
            if (off() || !el || !el.isConnected) return;
            const b = body(el); b.vy += clamp(vy, -P.vMax, P.vMax);
            if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
        }
        const press = (el, h) => kick(el, Math.sqrt(2 * P.g * Math.max(0, h)) * P.vk);   // độ nén tỉ lệ với căn bậc hai độ cao rơi (= tốc độ chạm)
        function reset() {                                  // trả MỌI khối về nguyên trạng ngay
            cancelAnimationFrame(raf); raf = 0; under = null;
            bodies.forEach((b, el) => restore(el, b)); bodies.clear();
        }
        function surfaces() {                               // đỉnh các khối chim có thể đứng/đáp, toạ độ theo world
            if (off()) return [];
            const wr = world.getBoundingClientRect(), out = [];
            const add = (el, kind) => {
                if (!el) return; const r = el.getBoundingClientRect(); if (r.width < 8 || r.height < 8) return;
                const s = { el, kind, l: r.left - wr.left, r: r.right - wr.left, y: r.top - wr.top };
                if (!out.some(o => Math.abs(o.l - s.l) < 3 && Math.abs(o.y - s.y) < 3)) out.push(s);   // tab đang chọn trùng pill → chỉ giữ pill
            };
            add(pillEl, 'pill'); [].slice.call(navEl.querySelectorAll('[id^="tab-"]')).forEach(b => add(b, 'tab'));
            return out.sort((a, b) => a.y - b.y);
        }
        const hit = (x, y) => surfaces().find(s => Math.abs(s.y - y) <= P.tol && x >= s.l + 2 && x <= s.r - 2) || null;   // mặt đỡ ngay dưới chân (x, y)
        function touch(x, y, h) {                           // chim chạm đất tại (x, y) sau khi rơi h px → khối bị chạm lún theo
            if (off() || h < 2) return null;
            const s = hit(x, y); if (!s) return null;
            press(s.el, h); under = s; return s;
        }
        function drop(t, y0, ty, set) {                     // rơi tự do theo trọng lực từ y0 xuống ty; huỷ được qua t (abort), dừng khi tab ẩn
            const d = ty - y0; if (d < 1) return Promise.resolve(0);
            return new Promise((res, rej) => {
                const T = Math.sqrt(2 * d / P.g), s = vnow();
                (function f() {
                    if (t.dead) return rej(ABORT);
                    const tt = (vnow() - s) / 1000;
                    if (tt >= T) { set(ty); lastH = d; lastT = performance.now(); return res(d); }
                    set(y0 + .5 * P.g * tt * tt); requestAnimationFrame(f);
                })();
            });
        }
        function carry() {                                  // độ chim phải hạ xuống để khớp mặt khối đang lún (0 nếu không đứng trên khối nào)
            if (!under) return 0;
            const b = bodies.get(under.el);
            if (!b || Math.abs(pfy - (under.y)) > P.tol + 2 || px + S / 2 < under.l || px + S / 2 > under.r) { under = null; return 0; }
            return dip(b);
        }
        function consume() { const h = performance.now() - lastT < 1500 ? lastH : 0; lastH = 0; return h; }   // độ cao rơi chỉ có hiệu lực cho lần đáp ngay sau đó
        function test(h, kind) { const s = surfaces().find(o => !kind || o.kind === kind); if (!s) return null; press(s.el, h == null ? 100 : h); return { kind: s.kind, h: h == null ? 100 : h, speed: Math.round(Math.sqrt(2 * P.g * (h == null ? 100 : h))) }; }
        return { P, ok, stand: sf => { if (!off()) under = sf; }, kick, press, reset, surfaces, hit, touch, drop, carry, consume, test, dip: el => { const b = bodies.get(el); return b ? dip(b) : 0; } };
    })();

    /* ---------- SubFx: hiệu ứng trên từng chữ của subtitle (chim chui qua khe, ngồi tựa, tuyết đọng) ----------
       Tách câu thành các <span class="pg-w"> inline-block, dịch từng chữ bằng thuộc tính `translate` (KHÔNG chèn dấu cách thật,
       không đổi độ rộng câu → trang không giật). Câu gốc luôn được trả lại nguyên văn khi xong. Dừng + trả chữ ngay khi:
       câu subtitle đổi (tick tiết / sinh nhật…), resize, ẩn tab, chim bị ngắt, hoặc đo thấy việc tách chữ làm câu xê dịch. */
    const SubFx = (function () {
        const P = { ko: 220, co: 22, kc: 260, cc: 22, ky: 330, cy: 21 };   // lò xo gần như tới đích êm, chỉ nhích quá nhẹ (ζ≈.7 · .68 · .58)
        let dbg = false, ov = '', gs = null, txt = '', orig = '', ws = null, mo = null, raf = 0, last = 0, mode = 'idle', t0 = 0, box = null;
        const now = () => performance.now();
        const why = m => { if (dbg) console.info('[PenguinPet] hiệu ứng subtitle bỏ qua: ' + m); return false; };
        function begin() {
            gs = document.getElementById('greeting-sub');
            if (ws) return why('đang có hiệu ứng khác');
            if (!Phys.ok) return why('trình duyệt không hỗ trợ translate/scale riêng');
            if (CFG.reduced) return why('đang bật giảm chuyển động (prefers-reduced-motion)');
            if (!world || !gs || !gs.offsetParent) return why('subtitle đang ẩn (màn hình hẹp?)');
            if (gs.classList.contains('greet-hide')) return why('subtitle đang đổi câu');
            txt = gs.dataset.text || ''; orig = gs.textContent;
            if (!txt || txt !== orig) return why('chưa có câu subtitle');
            if (orig.split(/\s+/).length < 4) return why('câu subtitle quá ngắn');
            if (gs.scrollHeight > gs.clientHeight + 1) return why('subtitle đang bị cắt dòng');
            const rg0 = document.createRange(); rg0.selectNodeContents(gs);
            const q0 = rg0.getBoundingClientRect(), h0 = gs.getBoundingClientRect().height, frag = document.createDocumentFragment();   // trước khi tách: mép chữ + chiều cao ô
            orig.split(/(\s+)/).forEach(p => {
                if (!p) return;
                if (/^\s+$/.test(p)) frag.appendChild(document.createTextNode(p));
                else { const s = document.createElement('span'); s.className = 'pg-w'; s.textContent = p; frag.appendChild(s); }
            });
            gs.textContent = ''; gs.appendChild(frag);
            const sp1 = [].slice.call(gs.querySelectorAll('.pg-w')).map(n => n.getBoundingClientRect());
            const l1 = Math.min.apply(null, sp1.map(r => r.left)), r1 = Math.max.apply(null, sp1.map(r => r.right)), h1 = gs.getBoundingClientRect().height;
            if (Math.abs(l1 - q0.left) > 1.5 || Math.abs(r1 - q0.right) > 1.5 || Math.abs(h1 - h0) > 1.5) {   // so mép trái/phải của chữ + chiều cao ô (không so chiều cao Range: hộp inline-block cao bằng line-height, chữ thường thấp hơn)
                gs.textContent = orig; return why('tách chữ làm câu xê dịch (' + [l1 - q0.left, r1 - q0.right, h1 - h0].map(v => v.toFixed(1)).join(' / ') + 'px)');
            }
            const wr = world.getBoundingClientRect(), gb = gs.getBoundingClientRect(); box = { l: gb.left - wr.left, r: gb.right - wr.left };
            const mk = (el, ext) => { const r = el.getBoundingClientRect(); return { el, ext, l: r.left - wr.left, r: r.right - wr.left, t: r.top - wr.top, b: r.bottom - wr.top, x: 0, vx: 0, y: 0, vy: 0, tx: 0, dl: 0 }; };
            ws = [].slice.call(gs.querySelectorAll('.pg-w')).map(el => mk(el, false));
            const spk = gs.parentElement && gs.parentElement.querySelector('.greet-sparkle'); if (spk) ws.push(mk(spk, true));   // ✨ đi cùng vế phải
            ov = gs.style.overflow; gs.style.overflow = 'visible';             // vế phải dịch ra ngoài ô subtitle mà không bị cắt
            mode = 'idle';
            mo = new MutationObserver(() => { if (ws && (gs.dataset.text !== txt || gs.classList.contains('greet-hide'))) end(); });
            mo.observe(gs, { attributes: true, attributeFilter: ['class', 'data-text'] });
            return true;
        }
        function end() {
            cancelAnimationFrame(raf); raf = 0; mode = 'idle';
            if (mo) { mo.disconnect(); mo = null; }
            if (ws && gs) { gs.style.overflow = ov; ws.forEach(w => { if (w.ext) w.el.style.translate = ''; }); }
            if (ws && gs && gs.dataset.text === txt) gs.textContent = orig;    // trả câu nguyên văn (nếu app đã thay câu mới thì để nguyên cho app)
            ws = null;
        }
        function loop() { if (!raf && ws) { last = now(); raf = requestAnimationFrame(step); } }
        function step(ts) {
            raf = 0; if (!ws) return;
            if (frozen || document.hidden) { end(); return; }
            const dt = Math.min(.033, Math.max(0, (ts - last) / 1000)); last = ts;
            const el = (ts - t0) / 1000, op = mode === 'open'; let live = op;
            ws.forEach(w => {
                const tgt = op && el >= w.dl ? w.tx : 0, k = op ? P.ko : P.kc, c = op ? P.co : P.cc, h = dt / 3;
                for (let i = 0; i < 3; i++) {
                    w.vx += (k * (tgt - w.x) - c * w.vx) * h; w.x += w.vx * h;
                    w.vy += (-P.ky * w.y - P.cy * w.vy) * h; w.y += w.vy * h;
                }
                if (Math.abs(w.x) > .04 || Math.abs(w.vx) > .4 || Math.abs(w.y) > .04 || Math.abs(w.vy) > .4) { live = true; w.el.style.translate = w.x.toFixed(2) + 'px ' + w.y.toFixed(2) + 'px'; w.on = 1; }
                else if (w.on) { w.on = 0; w.x = w.y = w.vx = w.vy = 0; w.el.style.translate = ''; }
            });
            if (live) raf = requestAnimationFrame(step); else mode = 'idle';
        }
        function open(cx, gap, y0, y1) {                    // cx: vị trí khe (nằm GIỮA hai chữ). Vế trái đứng yên; chữ bên phải + ✨ cùng dịch sang phải `gap` px, lan ra như sóng
            if (!ws) return false;
            const lines = new Map(); ws.forEach(w => { w.tx = 0; w.dl = 0; });
            ws.forEach(w => { if (w.ext) return; const k = Math.round(w.t / 4); (lines.get(k) || lines.set(k, []).get(k)).push(w); });
            lines.forEach(arr => {
                if (!arr.some(w => Math.min(w.b, y1) - Math.max(w.t, y0) > 0)) return;          // chỉ dòng nằm ngang tầm chim
                arr.forEach(w => { const wc = (w.l + w.r) / 2; if (wc >= cx) { w.tx = gap; w.dl = (wc - cx) * .0007; } });
            });
            const txtw = ws.filter(w => !w.ext), lastW = txtw[txtw.length - 1], spk = ws.find(w => w.ext);
            if (spk && lastW && lastW.tx) { spk.tx = gap; spk.dl = lastW.dl + .02; }
            mode = 'open'; t0 = now(); loop(); return true;
        }
        const reach = () => ws ? Math.max.apply(null, ws.map(w => w.r)) : 0;               // mép phải ngoài cùng (chữ + ✨), để biết còn đủ chỗ đẩy sang phải không
        function close() { if (!ws) return; mode = 'close'; t0 = now(); loop(); }       // khép lại: lò xo nảy một nhịp về đúng chỗ cũ
        function kickY(w, v) { if (!ws || !w) return; w.vy += v; if (mode === 'idle') mode = 'close'; loop(); }
        return { begin, end, open, close, kickY, why, debug: v => { dbg = v; }, reach, words: () => (ws || []).filter(w => !w.ext), split: () => { const t = (ws || []).filter(w => !w.ext); return t.slice(0, -1).map((w, i) => ({ x: (w.r + t[i + 1].l) / 2, a: w, b: t[i + 1] })); }, active: () => !!ws };
    })();

    /* ---------- CharacterRenderer ---------- */
    const PAD_SIT = 'M.8 1.7 Q.8 .6 1.7 .7 Q2.6 .8 3.0 2.0 Q3.3 .1 4.4 .1 Q5.6 .1 6.0 2.0 Q6.2 1.2 6.7 1.0 Q7.4 .9 8.0 1.6 Q8.4 2.2 8.4 3.4 Q8.9 5.2 7.6 6.6 Q6.2 7.7 4.5 7.6 Q2.6 7.7 1.4 6.6 Q0 5.2 .3 3.4 Q.2 2.4 .8 1.7Z';   // chân khi ngồi: 3 ngón hướng lên, gót bo tròn
    const SH = '<svg class="sh" viewBox="0 0 40 40"><defs><radialGradient id="pgS"><stop offset="0" stop-color="#0f172a" stop-opacity=".34"/><stop offset="1" stop-color="#0f172a" stop-opacity="0"/></radialGradient><radialGradient id="pgH" cx=".36" cy=".26" r=".95"><stop offset="0" stop-color="#a9afb7"/><stop offset=".55" stop-color="#868c95"/><stop offset="1" stop-color="#6a707a"/></radialGradient><radialGradient id="pgFc" gradientUnits="userSpaceOnUse" cx="17" cy="12" r="19"><stop offset="0" stop-color="#fff"/><stop offset=".65" stop-color="#f1f3f5"/><stop offset="1" stop-color="#d5d9dd"/></radialGradient><radialGradient id="pgBb" gradientUnits="userSpaceOnUse" cx="16" cy="26" r="16"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f3f4f6"/><stop offset="1" stop-color="#d6dade"/></radialGradient><linearGradient id="pgFl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6b717b"/><stop offset="1" stop-color="#9aa0a9"/></linearGradient><linearGradient id="pgFr" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#6b717b"/><stop offset="1" stop-color="#9aa0a9"/></linearGradient><linearGradient id="pgGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b7791f"/><stop offset=".35" stop-color="#fde68a"/><stop offset=".6" stop-color="#d4a017"/><stop offset="1" stop-color="#fff3b0"/></linearGradient><linearGradient id="pgK" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffa347"/><stop offset="1" stop-color="#ee7418"/></linearGradient></defs><ellipse cx="20" cy="38.7" rx="13" ry="2.4" fill="url(#pgS)"/></svg>';
    const SVG = '<svg viewBox="0 0 40 40" width="28" height="28">' +
        '<g class="p-pillow"><ellipse cx="20" cy="4" rx="11" ry="5.5" fill="#f3f7fb" stroke="#c9d6e2" stroke-width=".7"/></g>' +
        '<g class="p-feet"><g class="fl"><path transform="translate(13.6 36.9) rotate(8) scale(.85 -.66) translate(-4.5 -3.8)" d="' + PAD_SIT + '" fill="#ff7d1f" stroke="#e5600c" stroke-width=".55" stroke-linejoin="round"/></g><g class="fr"><path transform="translate(26.4 36.9) rotate(-8) scale(.85 -.66) translate(-4.5 -3.8)" d="' + PAD_SIT + '" fill="#ff7d1f" stroke="#e5600c" stroke-width=".55" stroke-linejoin="round"/></g></g>' +
        '<g class="p-body"><ellipse cx="20" cy="27" rx="12" ry="11" fill="#7f858e"/><ellipse cx="20" cy="28" rx="9.8" ry="9.8" fill="url(#pgBb)"/><g class="c-tet"><path d="M10 23 Q7.4 29 8.8 33 Q11 37.8 17 38.2 L20 37.4 L23 38.2 Q29 37.8 31.2 33 Q32.6 29 30 23Z" fill="#d7141f" stroke="#8f0b14" stroke-width=".6"/><path d="M11.6 31 L12.4 37 M28.4 31 L27.6 37" stroke="#fff4e0" stroke-width=".9" fill="none"/><path d="M16.4 25.6 Q20 28.2 23.6 25.6 M20 27 Q23.5 27.6 27.5 30.5" stroke="#ffd34d" stroke-width="1" fill="none" stroke-linecap="round"/><g fill="#ffd34d"><circle cx="23.2" cy="27.8" r=".65"/><circle cx="26" cy="29.4" r=".65"/><circle cx="15.5" cy="30.8" r="1"/><circle cx="17.3" cy="32.1" r="1"/><circle cx="16.6" cy="34.2" r="1"/><circle cx="14.4" cy="34.2" r="1"/><circle cx="13.7" cy="32.1" r="1"/></g><circle cx="15.5" cy="32.7" r=".8" fill="#c2410c"/></g><g class="c-holiday"><path d="M10 23 Q7.4 29 8.8 33 Q11 37.8 17 38.2 L20 37.4 L23 38.2 Q29 37.8 31.2 33 Q32.6 29 30 23Z" fill="#1f4d2b" stroke="#0f2e18" stroke-width=".6"/><path d="M15.6 25.4 L18.2 28.6 L20 26.6 L21.8 28.6 L24.4 25.4 M20 28 V37" stroke="#0f2e18" stroke-width=".8" fill="none" stroke-linejoin="round"/><path d="M12.6 28.6 h4.6 v3.2 h-4.6Z M22.8 28.6 h4.6 v3.2 h-4.6Z M12.6 29.8 h4.6 M22.8 29.8 h4.6" stroke="#6b9a5b" stroke-width=".6" fill="none"/><path d="M9.6 33.6 Q20 36 30.4 33.6" stroke="#4a3212" stroke-width="1.8" fill="none"/><rect x="18.4" y="33.6" width="3.2" height="2.4" rx=".4" fill="#fbbf24"/><path d="M14.6 25.8 l2.4 1.8 M25.4 25.8 l-2.4 1.8" stroke="#d7141f" stroke-width="1.6"/><g fill="#fbbf24"><circle cx="20" cy="29.6" r=".65"/><circle cx="20" cy="31.8" r=".65"/></g></g><g class="c-midautumn"><path d="M10 23 Q7.4 29 8.8 33 Q11 37.8 17 38.2 L20 37.4 L23 38.2 Q29 37.8 31.2 33 Q32.6 29 30 23Z" fill="#a9501d" stroke="#6e3010" stroke-width=".6"/><path d="M15.8 25.4 Q20 30 24.2 25.4 M20 28 V37.4 M11.6 32.4 h5 v3 q-2.5 1.2 -5 0Z M23.4 32.4 h5 v3 q-2.5 1.2 -5 0Z" stroke="#6e3010" stroke-width=".8" fill="none" stroke-linejoin="round"/><g fill="#fde7c2"><circle cx="20" cy="29.8" r=".7"/><circle cx="20" cy="32.3" r=".7"/><circle cx="20" cy="34.8" r=".7"/></g></g><g class="c-hungvuong"><path d="M10 23 Q7.4 29 8.8 33 Q11 37.8 17 38.2 L20 37.4 L23 38.2 Q29 37.8 31.2 33 Q32.6 29 30 23Z" fill="#8a3412" stroke="#4a1a06" stroke-width=".6"/><path d="M14 25 L24.5 33" stroke="#f6c453" stroke-width="1.4" fill="none"/><path d="M9.4 33.2 Q20 36.4 30.6 33.2" stroke="#f6c453" stroke-width="2" fill="none"/><path d="M11 35.8 l1.6 -1.4 1.6 1.8 1.8 -1.4 1.8 1.8 2.2 -1.4 2.2 1.4 1.8 -1.8 1.8 1.4 1.6 -1.8 1.6 1.4" stroke="#fde68a" stroke-width=".6" fill="none"/><circle cx="15.4" cy="29.8" r="2.6" fill="none" stroke="#f6c453" stroke-width=".7"/><circle cx="15.4" cy="29.8" r="1" fill="#f6c453"/></g><g class="c-vulan"><path d="M10 23 Q7 30 8.4 34 Q11 38.4 17 38.6 L20 38 L23 38.6 Q29 38.4 31.6 34 Q33 30 30 23Z" fill="#7b5233" stroke="#4a2f1b" stroke-width=".6"/><path d="M24.8 25 L14.6 31.4 L14.6 37.8" stroke="#4a2f1b" stroke-width="2" fill="none" stroke-linejoin="round"/><path d="M15.2 25 L20.4 28" stroke="#4a2f1b" stroke-width="1.6" fill="none"/></g><g class="c-ongtao"><path d="M10 23 Q7 30 8.4 34 Q11 38.4 17 38.6 L20 38 L23 38.6 Q29 38.4 31.6 34 Q33 30 30 23Z" fill="#c8141c" stroke="#7f0a12" stroke-width=".6"/><path d="M15 25.4 Q20 30.6 25 25.4" stroke="#ffd34d" stroke-width="1.6" fill="none"/><path d="M9 31.6 Q20 34.6 31 31.6" stroke="#ffd34d" stroke-width="2.4" fill="none"/><rect x="18.2" y="31.7" width="3.6" height="2.8" rx=".5" fill="#16a34a" stroke="#ffd34d" stroke-width=".5"/><path d="M10.4 37 q2 -3 4 0 q2 -3 4 0 q2 -3 4 0 q2 -3 4 0 q1.6 -2.4 3.2 -.6" stroke="#ffd34d" stroke-width=".7" fill="none"/></g></g>' +
        '<g class="p-fl"><path d="M9.5 18.5 Q5 19 4.8 27 Q5 32.5 8.6 32.5 Q11.4 31 11.4 24 Q11.4 19.5 9.5 18.5Z" fill="url(#pgFl)"/><path d="M9.3 21 Q7 22 7 27 Q7.2 30 8.8 30 Q10 29 10 25 Q10 22 9.3 21Z" fill="#d3d6da"/><g class="c-tet"><path d="M9.5 18.5 Q5 19 4.8 27 L4.9 28.6 Q8 30 11.4 28 L11.4 24 Q11.4 19.5 9.5 18.5Z" fill="#d7141f" stroke="#8f0b14" stroke-width=".5"/><path d="M5 28.2 Q8 29.6 11.2 27.8" stroke="#ffd34d" stroke-width="1" fill="none"/></g><g class="c-holiday"><path d="M9.5 18.5 Q5 19 4.8 27 L4.9 28.6 Q8 30 11.4 28 L11.4 24 Q11.4 19.5 9.5 18.5Z" fill="#1f4d2b" stroke="#0f2e18" stroke-width=".5"/><path d="M5 28.2 Q8 29.6 11.2 27.8" stroke="#6b9a5b" stroke-width="1" fill="none"/></g><g class="c-midautumn"><path d="M9.5 18.5 Q5 19 4.8 27 L4.9 28.6 Q8 30 11.4 28 L11.4 24 Q11.4 19.5 9.5 18.5Z" fill="#a9501d" stroke="#6e3010" stroke-width=".5"/></g><g class="c-hungvuong"><path d="M9.5 18.5 Q5 19 4.8 27 L4.9 28.6 Q8 30 11.4 28 L11.4 24 Q11.4 19.5 9.5 18.5Z" fill="#8a3412" stroke="#4a1a06" stroke-width=".5"/><path d="M5 28.2 Q8 29.6 11.2 27.8" stroke="#f6c453" stroke-width="1" fill="none"/></g><g class="c-vulan"><path d="M9.5 18.5 Q5 19 4 27 L3.2 30.4 Q7 32.4 12.2 29.6 L11.4 24 Q11.4 19.5 9.5 18.5Z" fill="#7b5233" stroke="#4a2f1b" stroke-width=".5"/><path d="M3.6 29.8 Q7.4 31.4 11.9 29.2" stroke="#4a2f1b" stroke-width="1.4" fill="none"/></g><g class="c-ongtao"><path d="M9.5 18.5 Q5 19 4 27 L3.2 30.4 Q7 32.4 12.2 29.6 L11.4 24 Q11.4 19.5 9.5 18.5Z" fill="#c8141c" stroke="#7f0a12" stroke-width=".5"/><path d="M3.6 29.8 Q7.4 31.4 11.9 29.2" stroke="#ffd34d" stroke-width="1.4" fill="none"/></g></g>' +
        '<g class="p-fr"><circle class="p-tip" cx="32" cy="31" r=".1" fill="none"/><path d="M30.5 18.5 Q35 19 35.2 27 Q35 32.5 31.4 32.5 Q28.6 31 28.6 24 Q28.6 19.5 30.5 18.5Z" fill="url(#pgFr)"/><path d="M30.7 21 Q33 22 33 27 Q32.8 30 31.2 30 Q30 29 30 25 Q30 22 30.7 21Z" fill="#d3d6da"/><g class="c-tet"><path d="M30.5 18.5 Q35 19 35.2 27 L35.1 28.6 Q32 30 28.6 28 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#d7141f" stroke="#8f0b14" stroke-width=".5"/><path d="M35 28.2 Q32 29.6 28.8 27.8" stroke="#ffd34d" stroke-width="1" fill="none"/></g><g class="c-holiday"><path d="M30.5 18.5 Q35 19 35.2 27 L35.1 28.6 Q32 30 28.6 28 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#1f4d2b" stroke="#0f2e18" stroke-width=".5"/><path d="M35 28.2 Q32 29.6 28.8 27.8" stroke="#6b9a5b" stroke-width="1" fill="none"/></g><g class="c-midautumn"><path d="M30.5 18.5 Q35 19 35.2 27 L35.1 28.6 Q32 30 28.6 28 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#a9501d" stroke="#6e3010" stroke-width=".5"/></g><g class="c-hungvuong"><path d="M30.5 18.5 Q35 19 35.2 27 L35.1 28.6 Q32 30 28.6 28 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#8a3412" stroke="#4a1a06" stroke-width=".5"/><path d="M35 28.2 Q32 29.6 28.8 27.8" stroke="#f6c453" stroke-width="1" fill="none"/></g><g class="c-vulan"><path d="M30.5 18.5 Q35 19 36 27 L36.8 30.4 Q33 32.4 27.8 29.6 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#7b5233" stroke="#4a2f1b" stroke-width=".5"/><path d="M36.4 29.8 Q32.6 31.4 28.1 29.2" stroke="#4a2f1b" stroke-width="1.4" fill="none"/></g><g class="c-ongtao"><path d="M30.5 18.5 Q35 19 36 27 L36.8 30.4 Q33 32.4 27.8 29.6 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#c8141c" stroke="#7f0a12" stroke-width=".5"/><path d="M36.4 29.8 Q32.6 31.4 28.1 29.2" stroke="#ffd34d" stroke-width="1.4" fill="none"/></g><g class="p-hammer"><path d="M33 31 L33.2 38.5" stroke="#b98a55" stroke-width="1.6" stroke-linecap="round" fill="none"/><rect x="30.6" y="37.4" width="5.2" height="3.2" rx=".7" fill="#667085"/></g></g>' +
        '<g class="p-can"><g class="can-t"><path d="M35.8 6.4 Q32.2 6.6 32.4 10.2 Q32.7 12.1 35.8 11.9" stroke="#3f86c6" stroke-width=".9" fill="none" stroke-linecap="round"/><rect x="35.5" y="5" width="8" height="7.6" rx="1.4" fill="#7ab8e6" stroke="#3f86c6" stroke-width=".5"/><rect x="36.3" y="5.9" width="2.1" height="5.8" rx=".8" fill="#fff" opacity=".38"/><path d="M43.4 10.6 L48.6 4.4" stroke="#3f86c6" stroke-width="1.5" stroke-linecap="round" fill="none"/><ellipse cx="49.3" cy="3.7" rx="1.6" ry="2.4" transform="rotate(40 49.3 3.7)" fill="#5aa0d6" stroke="#3f86c6" stroke-width=".4"/></g></g>' +
        '<g class="p-sitfeet"><path transform="translate(8 31.5) rotate(-6 4.5 3.8)" d="' + PAD_SIT + '" fill="#ff7d1f" stroke="#e5600c" stroke-width=".45" stroke-linejoin="round"/><path transform="translate(32 31.5) scale(-1 1) rotate(-6 4.5 3.8)" d="' + PAD_SIT + '" fill="#ff7d1f" stroke="#e5600c" stroke-width=".45" stroke-linejoin="round"/></g>' +
        '<g class="p-dfeet"><g class="df1"><path transform="translate(7.5 34.5) rotate(-6 4.5 3.8)" d="' + PAD_SIT + '" fill="#ff7d1f" stroke="#e5600c" stroke-width=".45" stroke-linejoin="round"/></g><g class="df2"><path transform="translate(32.5 34.5) scale(-1 1) rotate(-6 4.5 3.8)" d="' + PAD_SIT + '" fill="#ff7d1f" stroke="#e5600c" stroke-width=".45" stroke-linejoin="round"/></g></g>' +
        '<g class="p-head"><ellipse cx="20" cy="14" rx="12.4" ry="11.6" fill="url(#pgH)"/><path d="M9.4 19.8 C8.4 13.6 11.4 9.6 15 9.6 C17.6 9.7 19 12.6 19.2 17.4 L20.8 17.4 C21 12.6 22.4 9.7 25 9.6 C28.6 9.6 31.6 13.6 30.6 19.8 C30.2 23.6 25.4 25.4 20 25.4 C14.6 25.4 9.8 23.6 9.4 19.8Z" fill="url(#pgFc)"/><ellipse cx="13.5" cy="5.6" rx="4.2" ry="1.7" fill="#fff" opacity=".28" transform="rotate(-18 13.5 5.6)"/></g>' +
        '<g class="p-hat"><path d="M9.6 9 Q9.6 -1.5 20 -1.5 Q30.4 -1.5 30.4 9Z" fill="#f6f6f6" stroke="#cfcfcf" stroke-width=".6"/><rect x="8.4" y="8" width="23.2" height="2.8" rx="1.4" fill="#ececec" stroke="#cfcfcf" stroke-width=".6"/><rect x="18.4" y="-1" width="3.2" height="8" rx="1" fill="#dcdcdc"/></g>' +
        '<g class="p-face"><g class="p-eyes"><g class="e-hp" fill="none" stroke="#161616" stroke-width="1.4" stroke-linecap="round"><path d="M11.7 15.2 Q14.2 11.9 16.7 15.2"/><path d="M23.3 15.2 Q25.8 11.9 28.3 15.2"/></g><g class="e-op"><circle cx="14.4" cy="14" r="2.1" fill="#161616"/><circle cx="25.6" cy="14" r="2.1" fill="#161616"/><circle cx="15" cy="13.3" r=".75" fill="#fff"/><circle cx="26.2" cy="13.3" r=".75" fill="#fff"/></g><g class="e-sl" fill="none" stroke="#161616" stroke-width="1.4" stroke-linecap="round"><path d="M11.7 14 Q14.2 17 16.7 14"/><path d="M23.3 14 Q25.8 17 28.3 14"/></g></g>' +
        '<g class="p-beak"><g class="p-closed"><path d="M15.4 17.4 Q20 15.4 24.6 17.4 Q24.2 21.6 20 22 Q15.8 21.6 15.4 17.4Z" fill="url(#pgK)"/><path d="M16.6 18.6 Q20 20.2 23.4 18.6" fill="none" stroke="#c95e0c" stroke-width=".8" stroke-linecap="round"/></g>' +
        '<g class="p-open"><path d="M15.8 17.6 Q20 16 24.2 17.6 Q24 23.4 20 24 Q16 23.4 15.8 17.6Z" fill="#7a1f1f"/><path d="M17.4 21.2 Q20 19.8 22.6 21.2 Q21.8 23.4 20 23.6 Q18.2 23.4 17.4 21.2Z" fill="#f08a8a"/><path d="M15 17.6 Q20 15 25 17.6 Q20 19.8 15 17.6Z" fill="url(#pgK)"/></g></g></g>' +
        '<g class="c-hat"><g class="c-ongtao"><g fill="#1f2937" stroke="#ffd34d" stroke-width=".6"><ellipse cx="5.4" cy="3.4" rx="6" ry="2.3"/><ellipse cx="34.6" cy="3.4" rx="6" ry="2.3"/></g><path d="M10 7.6 Q9.4 -1 14 -2.4 L14.6 -7 Q20 -9.6 25.4 -7 L26 -2.4 Q30.6 -1 30 7.6 Q20 4.6 10 7.6Z" fill="#1f2937" stroke="#0b1220" stroke-width=".6"/><path d="M10.2 5.8 Q20 2.8 29.8 5.8" stroke="#ffd34d" stroke-width="1.8" fill="none"/><path d="M14.2 -2.4 Q20 -.4 25.8 -2.4" stroke="#ffd34d" stroke-width=".8" fill="none"/><circle cx="20" cy="1.2" r="1.9" fill="#dc2626" stroke="#ffd34d" stroke-width=".8"/></g><g class="c-hungvuong"><path d="M13 4 Q7 0 7.6 -6 Q13 -3 15.6 3Z" fill="#b45309" stroke="#7c2d12" stroke-width=".4"/><path d="M27 4 Q33 0 32.4 -6 Q27 -3 24.4 3Z" fill="#b45309" stroke="#7c2d12" stroke-width=".4"/><path d="M16 3 Q12.4 -4 15 -9.4 Q18.6 -4 19 3Z" fill="#f59e0b" stroke="#7c2d12" stroke-width=".4"/><path d="M24 3 Q27.6 -4 25 -9.4 Q21.4 -4 21 3Z" fill="#f59e0b" stroke="#7c2d12" stroke-width=".4"/><path d="M18 3 Q16.6 -5 20 -11 Q23.4 -5 22 3Z" fill="#dc2626" stroke="#7c2d12" stroke-width=".4"/><path d="M9.4 7.6 Q10.4 2.4 20 2.2 Q29.6 2.4 30.6 7.6 Q20 4.8 9.4 7.6Z" fill="#f6c453" stroke="#92400e" stroke-width=".6"/><circle cx="20" cy="4" r="1.5" fill="#dc2626"/></g><g class="c-xmas"><path d="M9.4 22.6 Q20 28.6 30.6 22.6 L31.4 26.4 Q20 33 8.6 26.4Z" fill="#c8102e" stroke="#8a0a20" stroke-width=".5"/><path d="M23.6 28.4 L28 27 L29.4 35.4 L25 36.4Z" fill="#c8102e" stroke="#8a0a20" stroke-width=".5"/><path d="M12.6 24.6 L11.8 28 M17.4 26.4 L17 30 M22.6 26.4 L23 30 M27.4 24.6 L28.2 28 M24.2 31 L28.6 30 M24.8 34 L29 33" stroke="#1d4ed8" stroke-width="1.6" fill="none"/><path d="M25.6 36.3 L25.9 38 M27.2 36 L27.5 37.7 M28.8 35.6 L29.2 37.2" stroke="#c8102e" stroke-width=".8" stroke-linecap="round"/></g><g class="c-newyear"><path d="M20 27.8 L13.6 24.6 Q12.6 27.8 13.6 31 Z M20 27.8 L26.4 24.6 Q27.4 27.8 26.4 31 Z" fill="url(#pgGold)" stroke="#a16207" stroke-width=".7" stroke-linejoin="round"/><rect x="18.2" y="26.1" width="3.6" height="3.4" rx="1.2" fill="url(#pgGold)" stroke="#a16207" stroke-width=".7"/></g><g class="c-birthday"><path d="M20 27.8 L13.6 24.6 Q12.6 27.8 13.6 31 Z M20 27.8 L26.4 24.6 Q27.4 27.8 26.4 31 Z" fill="#16a34a" stroke="#0f6b31" stroke-width=".7" stroke-linejoin="round"/><rect x="18.2" y="26.1" width="3.6" height="3.4" rx="1.2" fill="#16a34a" stroke="#0f6b31" stroke-width=".7"/></g><g class="c-newyear"><path d="M12.6 5.6 L13.6 -8.4 Q20 -10.4 26.4 -8.4 L27.4 5.6Z" fill="#1f2937" stroke="#0b1220" stroke-width=".6"/><ellipse cx="20" cy="6" rx="12.4" ry="2.2" fill="#1f2937" stroke="#0b1220" stroke-width=".6"/><path d="M12.9 1.6 Q20 3.6 27.1 1.6 L27.3 4.4 Q20 6.6 12.7 4.4Z" fill="url(#pgGold)"/><path d="M15.6 -7 L15 -.5" stroke="#fff" stroke-opacity=".3" stroke-width="1.2" stroke-linecap="round"/></g><g class="c-midautumn" style="transform-box:view-box;transform-origin:20px 4px"><path d="M9 7 Q6.6 4.6 9 3 Q7.4 .4 10.4 -.8 Q9.8 -4 13.2 -4.4 L26.8 -4.4 Q30.2 -4 29.6 -.8 Q32.6 .4 31 3 Q33.4 4.6 31 7Z" fill="#fbbf24"/><path d="M11 6 Q10.4 -7.4 20 -7.4 Q29.6 -7.4 29 6 Q20 3.6 11 6Z" fill="#dc2626" stroke="#991b1b" stroke-width=".6"/><path d="M18.4 -6.6 Q18.6 -11 22 -11.6 Q20.6 -9 21.8 -6.6Z" fill="#fbbf24" stroke="#b45309" stroke-width=".4"/><circle cx="15.6" cy="-1.6" r="3" fill="#fff" stroke="#16a34a" stroke-width=".9"/><circle cx="24.4" cy="-1.6" r="3" fill="#fff" stroke="#16a34a" stroke-width=".9"/><circle cx="16" cy="-1.3" r="1.4" fill="#111"/><circle cx="24" cy="-1.3" r="1.4" fill="#111"/><circle cx="20" cy="-4.8" r="1.1" fill="#e0f2fe" stroke="#fbbf24" stroke-width=".6"/><ellipse cx="20" cy="2" rx="2.4" ry="1.5" fill="#f97316"/><path d="M11.4 5.8 Q13 8.4 14.6 5.4 Q16.4 8 18.2 4.9 Q20 7.6 21.8 4.9 Q23.6 8 25.4 5.4 Q27 8.4 28.6 5.8 Q20 2.8 11.4 5.8Z" fill="#fff"/></g><g class="c-halloween"><ellipse cx="20" cy="6.6" rx="14.5" ry="2.7" fill="#2b1650" stroke="#8b5cf6" stroke-width=".5"/><path d="M11.5 6.4 Q16 1 17.5 -5 Q19.5 -10.5 28 -7.5 Q23.5 -6.5 23.6 -2.5 Q25 2 28.5 6.4 Q20 8.6 11.5 6.4Z" fill="#3b1f6b" stroke="#8b5cf6" stroke-width=".5"/><path d="M13 4.6 Q20 6.6 27 4.6" stroke="#f97316" stroke-width="2.2" fill="none"/><rect x="18.2" y="3.9" width="3.6" height="3.2" rx=".4" fill="none" stroke="#fbbf24" stroke-width=".9"/></g><g class="c-birthday"><path d="M13 6.6 L20 -8.5 L27 6.6 Q20 9.2 13 6.6Z" fill="#2563eb" stroke="#1e3a8a" stroke-width=".5"/><path d="M17.6 -3.4 Q20.5 -1.8 22.6 -2.8 M15.4 1.4 Q20.5 4 24.8 1.9" stroke="#fbbf24" stroke-width="1.6" fill="none"/><path d="M13 6.6 Q20 9.2 27 6.6" stroke="#34d399" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="20" cy="-9" r="2.2" fill="#fbbf24"/></g><g class="c-xmas"><path d="M10 7 Q10.5 -3 20 -4.5 Q30 -5 34 8.5 Q30.5 4 27.5 3.5 Q29.5 5.5 30 7Z" fill="#c8102e" stroke="#8a0a20" stroke-width=".5"/><path d="M13.5 2.5 Q16 -2.2 22 -2.8" stroke="#ff6b7a" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".7"/><rect x="8.6" y="5.4" width="22.8" height="4" rx="2" fill="#fff" stroke="#cbd5e1" stroke-width=".5"/><circle cx="33.6" cy="9.4" r="2.6" fill="#fff" stroke="#cbd5e1" stroke-width=".5"/></g><g class="c-tet"><path d="M9 8.8 Q7.6 -1.2 20 -1.6 Q32.4 -1.2 31 8.8 Q26 5.4 20 5.2 Q14 5.4 9 8.8Z" fill="#b90f1a" stroke="#7f0a12" stroke-width=".6"/><path d="M9.6 6 Q15 2.4 22 1.2 M30.4 6 Q25 2.4 18 1.2 M10.6 2.6 Q15 -.2 21 -.9 M29.4 2.6 Q25 -.2 19 -.9" stroke="#ffd34d" stroke-width=".7" fill="none" stroke-linecap="round"/></g><g class="c-holiday"><path d="M10.4 6.4 Q10.6 -4.4 20 -4.4 Q29.4 -4.4 29.6 6.4Z" fill="#1f4d2b" stroke="#0f2e18" stroke-width=".6"/><path d="M6.6 8.2 Q10 5.4 20 5.2 Q30 5.4 33.4 8.2 Q27 8.4 20 8.2 Q13 8.4 6.6 8.2Z" fill="#1f4d2b" stroke="#0f2e18" stroke-width=".8" stroke-linejoin="round"/><path d="M10.5 4.4 Q20 3 29.5 4.4" stroke="#6b7f3a" stroke-width="1.3" fill="none"/><circle cx="20" cy=".8" r="2.7" fill="#d7141f"/><path d="M20 -1.4 L20.55 .1 L22.1 .1 L20.85 1.1 L21.3 2.6 L20 1.7 L18.7 2.6 L19.15 1.1 L17.9 .1 L19.45 .1Z" fill="#ffde00"/></g></g>' +
        '<g class="p-fr2"><path d="M30.5 18.5 Q35 19 35.2 27 Q35 32.5 31.4 32.5 Q28.6 31 28.6 24 Q28.6 19.5 30.5 18.5Z" fill="url(#pgFr)"/><path d="M30.7 21 Q33 22 33 27 Q32.8 30 31.2 30 Q30 29 30 25 Q30 22 30.7 21Z" fill="#d3d6da"/><g class="c-tet"><path d="M30.5 18.5 Q35 19 35.2 27 L35.1 28.6 Q32 30 28.6 28 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#d7141f" stroke="#8f0b14" stroke-width=".5"/><path d="M35 28.2 Q32 29.6 28.8 27.8" stroke="#ffd34d" stroke-width="1" fill="none"/></g><g class="c-holiday"><path d="M30.5 18.5 Q35 19 35.2 27 L35.1 28.6 Q32 30 28.6 28 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#1f4d2b" stroke="#0f2e18" stroke-width=".5"/><path d="M35 28.2 Q32 29.6 28.8 27.8" stroke="#6b9a5b" stroke-width="1" fill="none"/></g><g class="c-midautumn"><path d="M30.5 18.5 Q35 19 35.2 27 L35.1 28.6 Q32 30 28.6 28 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#a9501d" stroke="#6e3010" stroke-width=".5"/></g><g class="c-hungvuong"><path d="M30.5 18.5 Q35 19 35.2 27 L35.1 28.6 Q32 30 28.6 28 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#8a3412" stroke="#4a1a06" stroke-width=".5"/><path d="M35 28.2 Q32 29.6 28.8 27.8" stroke="#f6c453" stroke-width="1" fill="none"/></g><g class="c-vulan"><path d="M30.5 18.5 Q35 19 36 27 L36.8 30.4 Q33 32.4 27.8 29.6 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#7b5233" stroke="#4a2f1b" stroke-width=".5"/><path d="M36.4 29.8 Q32.6 31.4 28.1 29.2" stroke="#4a2f1b" stroke-width="1.4" fill="none"/></g><g class="c-ongtao"><path d="M30.5 18.5 Q35 19 36 27 L36.8 30.4 Q33 32.4 27.8 29.6 L28.6 24 Q28.6 19.5 30.5 18.5Z" fill="#c8141c" stroke="#7f0a12" stroke-width=".5"/><path d="M36.4 29.8 Q32.6 31.4 28.1 29.2" stroke="#ffd34d" stroke-width="1.4" fill="none"/></g></g>' +
        '<g class="p-mug"><path class="stm s1" d="M24.4 25 q-1.5 -1.6 0 -3.2 q1.5 -1.6 0 -3.2" fill="none" stroke="#94a3b8" stroke-width=".7" stroke-linecap="round"/><path class="stm s2" d="M27 25 q-1.5 -1.6 0 -3.2 q1.5 -1.6 0 -3.2" fill="none" stroke="#94a3b8" stroke-width=".7" stroke-linecap="round"/>' +
        '<path d="M23.4 27.4 Q27 27 27 29.8 Q27 32.2 23.2 31.8" fill="none" stroke="#7fc4b5" stroke-width="1.2" stroke-linecap="round"/><path d="M16.2 26 H23.8 V30 Q23.8 33 20 33 Q16.2 33 16.2 30Z" fill="#c9eee6" stroke="#7fc4b5" stroke-width=".8" stroke-linejoin="round"/>' +
        '<ellipse cx="20" cy="26" rx="3.8" ry="1" fill="#b45309"/><path d="M17 29.6 H23" stroke="#fff" stroke-opacity=".85" stroke-width="1.2" stroke-linecap="round"/></g>' +
        '<g class="p-blanket"><path d="M5 25 Q12 21.5 20 23 Q28 21.5 35 25 Q37.8 31 35.6 37.2 Q33 39.6 30 38 Q27 40.2 24 38.6 Q21 40.4 18 38.6 Q15 40.2 12 38.6 Q8 39.6 5.4 37.2 Q2.2 31 5 25Z" fill="#c9eee6" stroke="#9fd8cb" stroke-width=".8" stroke-linejoin="round"/><path d="M6.2 26.6 Q20 22.4 33.8 26.6" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1.7" stroke-linecap="round"/><path d="M9 33 Q20 36.2 31 33" fill="none" stroke="#9fd8cb" stroke-opacity=".7" stroke-width=".8" stroke-linecap="round"/><g fill="#fff"><circle cx="11" cy="30.5" r="1.2"/><circle cx="21" cy="31" r="1.2"/><circle cx="29" cy="29.5" r="1.2"/><circle cx="16" cy="35.5" r="1"/><circle cx="26" cy="35.8" r="1"/></g></g>' +
        '<g class="p-broom"><path d="M33 20L43 35" stroke="#a9713d" stroke-width="2.2" stroke-linecap="round"/><path d="M41 34L45 32L49 39.500L39 39.500Z" fill="#eab34a" stroke="#b7791f" stroke-width=".8"/><path d="M29 19Q34 19 37.5 25Q38.5 29 35 29Q31 27.5 29 23Z" fill="url(#pgFr)"/></g><g class="p-brolly"><path d="M30-17V30q0 3-3 2.5" fill="none" stroke="#64748b" stroke-width="1.6" stroke-linecap="round"/><path class="up" d="M7-1Q9-14 30-14T53-1q-5.75-3.5-11.5 0q-5.75-3.5-11.5 0q-5.75-3.5-11.5 0q-5.75-3.5-11.5 0Z" fill="#22c55e" stroke="#15803d" stroke-width=".8"/><path class="flip" d="M7-14Q11 0 30 0T53-14q-8 6-14 5q-8 5-16 0q-6 1-14-5Z" fill="#22c55e" stroke="#15803d" stroke-width=".8"/><path d="M29 19Q31.5 20 32 26Q31.5 30 28.5 29Q27.5 26 29 19Z" fill="url(#pgFr)"/></g><g class="p-conf"><rect class="k" x="5" y="2" width="2.4" height="1.3" fill="#f87171" style="animation-delay:-.1s"/><rect class="k" x="12" y="-2" width="2.4" height="1.3" fill="#60a5fa" style="animation-delay:-.5s"/><rect class="k" x="29" y="0" width="2.4" height="1.3" fill="#fbbf24" style="animation-delay:-.3s"/><rect class="k" x="35" y="4" width="2.4" height="1.3" fill="#34d399" style="animation-delay:-.7s"/><rect class="k" x="22" y="-3" width="2.4" height="1.3" fill="#a78bfa" style="animation-delay:-.9s"/><rect class="k" x="1" y="9" width="2.4" height="1.3" fill="#94a3b8" style="animation-delay:-.2s"/></g></svg>';
    const setA = a => { el.dataset.a = a; };
    /* ---------- Pose Transition Engine: chỉ dùng ở điểm bàn giao; setA() vẫn đổi ngay như cũ ---------- */
    const POSE_PARTS = '.pf, .p-fl, .p-fr, .fl, .fr, .p-face';
    let poseJob = null;
    const cancelPose = () => {
        const j = poseJob; if (!j) return; poseJob = null;
        j.anims.forEach(x => x.cancel());
        j.saved.forEach(([n, tr, ps]) => { n.style.animationPlayState = ps; void getComputedStyle(n).transform; n.style.transition = tr; });
    };
    const poseMs = (from, to) => from === 'sit' ? 420 : to === 'sit' ? 380 : /^(dizzy|land)$/.test(to) ? 130
        : /^(walk|run|moon|m_brake)$/.test(from) ? 250 : from === 'crouch' ? 340 : /^(celebrate|wave|cheer_sit)$/.test(from) ? 320 : 210;
    async function transitionPose(t, to, reset) {           // reset: dọn inline style SAU khi đã chụp tư thế cũ
        cancelPose();
        const from = el.dataset.a;
        if (CFG.reduced || t.dead || !el.animate) { if (reset) reset(); setA(to); return; }
        const nodes = [].slice.call(el.querySelectorAll(POSE_PARTS)), old = nodes.map(n => getComputedStyle(n).transform);
        if (reset) reset();
        const job = poseJob = { anims: [], saved: nodes.map(n => [n, n.style.transition, n.style.animationPlayState]) };
        nodes.forEach(n => { n.style.transition = 'none'; n.style.animationPlayState = 'paused'; });   // keyframes mới đứng ở frame đầu
        setA(to);
        const ms = poseMs(from, to);
        nodes.forEach((n, i) => {
            const end = getComputedStyle(n).transform;
            if (end === old[i]) return;
            const x = n.animate([{ transform: old[i] }, { transform: end }], { duration: ms, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
            if (frozen) x.pause();
            job.anims.push(x);
        });
        try { if (job.anims.length) await wait(t, ms); }
        finally { if (poseJob === job) cancelPose(); }
    }
    const crouch = async (t, ms) => { if (CFG.reduced) return; setA('crouch'); await wait(t, ms || 110); };   // nhún lấy đà
    const land = async t => { const fh = Phys.consume(); if (fh) Phys.touch(px + S / 2, pfy, fh); if (CFG.reduced) return; setA('land'); await wait(t, 300); };                  // tiếp đất: nén rồi bật lại
    const setDir = d => { dir = d; dEl.style.transform = d < 0 ? 'scaleX(-1)' : ''; };
    const place = () => { const ww = world.clientWidth; if (ww > S) px = clamp(px, 0, ww - S);   // thu nhỏ cửa sổ: hoạt ảnh đang chạy theo toạ độ cũ → luôn kéo nhân vật vào trong header ngay
        el.style.transform = 'translate3d(' + px.toFixed(1) + 'px,' + (pfy - S + Phys.carry()).toFixed(1) + 'px,0)' + (rot ? ' rotate(' + rot.toFixed(1) + 'deg)' : ''); zone(); };

    /* ---------- EnvironmentScanner (+ CollisionSystem tối giản: giới hạn vùng đi) ---------- */
    function measure() {
        const wr = world.getBoundingClientRect(), W = wr.width, H = wr.height;
        const R = e => { const r = e.getBoundingClientRect(); return { l: r.left - wr.left, r: r.right - wr.left, t: r.top - wr.top, b: r.bottom - wr.top, w: r.width, h: r.height }; };
        const nav = R(navEl); let pill = R(pillEl), pillOk = true;
        if (pill.w < 8 || pill.h < 8) {                    // pill chưa sẵn sàng → dùng tab đang active
            pillOk = false; const b = [].slice.call(navEl.querySelectorAll('[id^="tab-"]')).find(x => x.classList.contains('text-white'));
            pill = b ? R(b) : nav;
        }
        const ic = header.querySelector('.greet-icon'), gs = $('greeting-sub'), sp = header.querySelector('.greet-sparkle');
        let sub = null;                                     // vùng chữ subtitle (nhân vật được phép đi ngang qua)
        if (gs && gs.offsetParent) {
            const a = R(gs); let te = a.r;                  // te: mép phải của CHỮ thật (ô subtitle có thể là block kéo dài hết ngang)
            try { const rg = document.createRange(); rg.selectNodeContents(gs); const q = rg.getBoundingClientRect(); if (q.width) te = Math.min(a.r, q.right - wr.left); } catch (e) {}
            if (sp) { const sr = R(sp).r; if (sr > te && sr <= te + 60) te = sr; }   // sparkle ngay cuối chữ thì tính luôn
            sub = { l: a.l, r: sp ? R(sp).r : a.r, t: a.t, b: a.b, e: te };
        }
        const minX = Math.max(4, (ic ? R(ic).r : 0) + 8), maxX = Math.max(minX, W - S - 4), ground = H - 2;
        const rail = Math.min(ground, Math.max(pill.t, 2 + S));   // bàn chân khi đứng trên pill, không tràn header
        const n = clamp(Math.round((ground - rail) / 9), 5, 7), sw = 12, dh = (ground - rail) / n;
        const okL = pill.l - n * sw >= minX + 10, okR = pill.r + n * sw <= W - 14;   // thang dựng sát cạnh pill đang chọn
        let side = null;
        if (!CFG.reduced && W >= CFG.climbMinW && ground - rail >= 30 && pill.w >= S + 6 && (okL || okR)) side = okL && okR ? (Math.random() < .5 ? 'L' : 'R') : okL ? 'L' : 'R';
        return { W, H, nav, pill, pillOk, sig: pillSig(), icon: ic ? R(ic) : null, sub, minX, maxX, ground, rail, climb: side && { side, n, sw, dh } };
    }

    const envKey = e => [e.W, e.H, e.nav.l, e.nav.w, e.pill.l, e.pill.t, e.pill.w, e.ground].map(Math.round).join();

    /* ---------- MovementController ---------- */
    const cadence = (v, run) => run ? clamp(38 / v, .22, .5) : clamp(26 / v, .3, .75);   // chu kỳ bước (giây) ~ sải / tốc độ → chân không trượt
    function profile(D, v) {                                // tăng tốc .2s → đi đều → giảm tốc .3s (quãng ngắn không kịp đạt vmax)
        const ta = .2, td = .3; let vp = v, tc = (D - vp * (ta + td) / 2) / vp;
        if (tc < 0) { vp = 2 * D / (ta + td); tc = 0; }
        const T = ta + tc + td, a = vp / ta, b = vp / td, d1 = vp * ta / 2;
        return { T, at: s => s < ta ? .5 * a * s * s : s < ta + tc ? d1 + vp * (s - ta) : D - .5 * b * (T - s) * (T - s) };
    }
    async function walkTo(t, tx, lo, hi, fast) {            // fast: chạy (hứng khởi / bỏ chạy) thay vì đi
        tx = clamp(tx, lo == null ? env.minX : lo, hi == null ? env.maxX : hi);
        const d = tx - px; if (Math.abs(d) < 6) return;
        const nd = d > 0 ? 1 : -1;
        if (nd !== dir && Math.abs(d) > 14) {               // quay đầu: liếc về hướng mới → co người lật hướng → mới bước (không lật phắt)
            if (CFG.reduced) { setDir(nd); setA('idle'); await wait(t, 180); }
            else { gaze(nd * 2.4, -.2); setA('watch'); await wait(t, 130); setDir(nd); gaze(0, 0); setA('m_turn'); await wait(t, 170); }
        } else setDir(nd);
        const v = rf(CFG.vMin, CFG.vMax) * (.65 + .55 * MIND.energy / 100) * (fast ? 1.7 : 1);
        el.style.setProperty('--wd', cadence(v, fast).toFixed(2) + 's'); setA(fast ? 'run' : 'walk');
        const x0 = px, pr = profile(Math.abs(d), v); printX = x0;
        await tween(t, pr.T * 1000, k => { px = x0 + nd * pr.at(k * pr.T); place(); footprint(nd); });
        px = x0 + d; place();
        if (!CFG.reduced && !fast && Math.abs(d) > 70) { setA('m_brake'); await wait(t, 200); }   // dừng sau quãng dài: ngả người ra sau lấy thăng bằng
        await transitionPose(t, 'idle');
    }
    async function hop(t, tx, ty, dur, arc) {
        const x0 = px, y0 = pfy;
        await tween(t, dur, k => { px = x0 + (tx - x0) * k; pfy = y0 + (ty - y0) * k - Math.sin(Math.PI * k) * arc; place(); });
    }
    function toGround() {                                   // đưa nhân vật về mặt đất, dọn thang
        clearClip(); dismissStairs(true); onRail = false; railSig = null; perch = null; rot = 0; env = measure();
        pfy = env.ground; px = clamp(px, env.minX, env.maxX); place(); setA('idle');
    }

    /* ---------- Dấu chân: vài dấu mờ dần sau mỗi bước đi (chỉ trên mặt đất) ---------- */
    const FOOT = '<svg viewBox="0 0 7.6 9"><path transform="translate(7.6 0) rotate(90)" d="' + PAD_SIT + '" fill="#ff8a3d"/></svg>';
    const prints = []; let printX = 0, printSide = 1;
    function footprint(nd) {
        if (CFG.reduced || !env || hiding || pfy < env.ground - 1 || Math.abs(px - printX) < 24) return;
        printX = px; printSide = -printSide;
        const f = document.createElement('div'); f.className = 'pg-foot';
        f.style.cssText = 'left:' + (px + S / 2 - nd * 3 - 2.7).toFixed(1) + 'px;top:' + (pfy - 5.2 + printSide * 1.8).toFixed(1) + 'px;transform:scale(' + (nd < 0 ? -1 : 1) + ',' + printSide + ')';
        f.innerHTML = FOOT; stairsEl.appendChild(f); prints.push(f);
        while (prints.length > 7) prints.shift().remove();                           // tối đa ~7 dấu cùng lúc
        setTimeout(() => { f.remove(); const i = prints.indexOf(f); if (i >= 0) prints.splice(i, 1); }, 5200);
    }

    /* ---------- StairBuilder ---------- */
    function flakes(x, y, n, drip) {
        for (let i = 0; i < n; i++) {
            const f = document.createElement('div'); f.className = 'pg-flake' + (drip ? ' pg-drip' : '');
            f.style.cssText = 'left:' + (x + rf(-5, 5)) + 'px;top:' + y + 'px;--dx:' + rf(-8, 8) + 'px;--dy:' + rf(4, 14) + 'px';
            stairsEl.appendChild(f); setTimeout(() => f.remove(), 950);
        }
    }
    function dismissStairs(instant) {
        if (!stairs) return;
        const els = stairs.els, ch = stairs.chute; stairs = null;
        if (ch) { if (instant) ch.remove(); else { ch.classList.add('out'); setTimeout(() => ch.remove(), 700); } }
        els.forEach((d, i) => {
            if (instant) return d.remove();
            setTimeout(() => { d.classList.add('out'); flakes(parseFloat(d.style.left) + 6, parseFloat(d.style.top), 2); setTimeout(() => d.remove(), 620); }, i * 90);
        });
    }
    async function buildAndClimb(t, then) {                 // then (tuỳ chọn): hành động làm trên pill sau khi leo xong (dùng cho act('dangle'|'ride'))
        const c = env.climb; if (!c) return;
        const { side, n, sw, dh } = c, g = env.ground, sgn = side === 'L' ? 1 : -1;
        const P = env.pill, sig0 = env.sig, pillOk = env.pillOk;          // thang dựng sát pill đang chọn (ô đen), không phải khung nav bao ngoài
        const stepL = i => side === 'L' ? P.l - (n - i + 1) * sw : P.r + (n - i) * sw;
        const cx = [0]; for (let i = 1; i <= n; i++) cx.push(stepL(i) + sw / 2);
        const baseX = (side === 'L' ? stepL(1) - 4 : stepL(1) + sw + 4) - S / 2;
        await walkTo(t, baseX, 0, 1e5); setDir(sgn);
        if (pillSig() !== sig0) return;          // lúc đi tới chân thang, pill đã trượt sang tab khác → bỏ, lần sau dựng lại đúng chỗ
        stairs = { side, n, sw, dh, g, cx, baseX, els: [] }; railSig = sig0;
        setA('build');
        for (let i = 1; i <= n; i++) {                      // xây từng bậc
            await wait(t, 300);
            const top = g - i * dh, d = document.createElement('div');
            d.className = 'pg-step';
            d.style.cssText = 'left:' + stepL(i) + 'px;top:' + top + 'px;width:' + sw + 'px;height:' + (g - top) + 'px';
            stairsEl.appendChild(d); stairs.els.push(d); flakes(stepL(i) + sw / 2, top, 3);
        }
        await wait(t, 250);
        for (let i = 1; i <= n; i++) { setA('climb'); await hop(t, cx[i] - S / 2, g - i * dh, 240, 4); }
        onRail = true; setA('idle');                        // lên tới đỉnh thang: đứng ở mép pill, chưa được trượt xuống ngay
        const lo = P.l, hi = P.r - S;                       // chỉ được đứng/đi trong phạm vi pill đen
        if (then) {                                         // hành động chỉ định: bước lên pill (pill lún nhẹ) → làm → trượt máng xuống như bình thường
            await walkTo(t, lo + 2, lo, hi); pillPress(9, true);
            await then(t, P); if (onRail) await descend(t); return;
        }
        if (pillOk && P.h >= S + 4 && Math.random() < .5) { // (1) ~50%: đi tới giữa pill rồi núp thập thò; hideAndPeek tự nhảy xuống đất, hoặc rớt nếu người dùng đổi tab
            await walkTo(t, P.l + P.w / 2 - S / 2, lo, hi);
            dismissStairs(false);
            await hideAndPeek(t);
        } else {                                            // (2) ~50%: đi dạo trên pill + vài hành động, xong mới ra mép thang rồi trượt máng băng xuống
            await strollOnPill(t, P);
            await descend(t);
        }
    }
    async function strollOnPill(t, P) {                     // 1 lượt đi bộ lên pill + 2–3 hành động (không nhảy/ngồi/ăn mừng trên cao)
        const lo = P.l, hi = P.r - S, pc = P.l + P.w / 2 - S / 2;
        await walkTo(t, lo + 2, lo, hi); pillPress(9, true);                    // bước lên pill: pill lún nhẹ + gợn sóng
        await walkTo(t, pc + rf(-12, 12), lo, hi);
        let last = '';
        for (let i = rnd(2, 3); i > 0; i--) {
            let k; do { const pool = ['walk', 'walk', 'look', 'wave', 'stretch'].concat(CFG.reduced || !Phys.ok ? [] : ['bounce', 'dangle']); k = pool[rnd(0, pool.length - 1)]; } while (k === last);
            last = k;
            if (k === 'walk') { let tx = rf(lo, hi); if (Math.abs(tx - px) < 30) tx = px < (lo + hi) / 2 ? hi : lo; await walkTo(t, tx, lo, hi); }
            else if (k === 'look') { setDir(Math.random() < .5 ? -1 : 1); setA('look'); await wait(t, 2500); }
            else if (k === 'bounce') await trampolineSeq(t, P);
            else if (k === 'dangle') await dangleSeq(t, P);
            else if (k === 'wave') { setA('wave'); await wait(t, 1900); }
            else { setA('stretch'); await wait(t, 1700); }
            setA('idle'); await wait(t, rnd(500, 1000));
        }
    }
    /* Đi xuống: bậc thang tan chảy thành máng trượt cong dạng sin, nhân vật trượt theo máng */
    async function descend(t) {
        if (!stairs) { toGround(); return; }
        const st = stairs, { n, g, cx, baseX, side } = st, d = side === 'L' ? -1 : 1;
        await walkTo(t, cx[n] - S / 2, 0, 1e5);
        setDir(d); setA('idle');
        const x0 = cx[n], x1 = baseX + S / 2, y0 = pfy, y1 = g;
        const X = k => x0 + (x1 - x0) * k, Y = k => y0 + (y1 - y0) * (1 - Math.cos(Math.PI * k)) / 2;
        let pts = ''; for (let i = 0; i <= 40; i++) pts += (i ? 'L' : 'M') + X(i / 40).toFixed(1) + ' ' + (Y(i / 40) + 3).toFixed(1);
        const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        sv.setAttribute('class', 'pg-chute'); sv.setAttribute('width', env.W); sv.setAttribute('height', env.H);
        sv.innerHTML = '<path class="c1" d="' + pts + '"/><path class="c2" d="' + pts + '" transform="translate(0 -1.6)"/>';
        stairsEl.appendChild(sv); st.chute = sv; railSig = null;
        const ps = [].slice.call(sv.querySelectorAll('path'));
        ps.forEach(q => { const L = q.getTotalLength(); q.style.strokeDasharray = L; q.style.strokeDashoffset = L; });
        void sv.getBoundingClientRect();
        ps.forEach(q => { q.style.strokeDashoffset = 0; });                 // máng "chảy" dài ra
        const gone = st.els; st.els = [];                                   // các bậc tan chảy
        gone.forEach((e, i) => setTimeout(() => { e.classList.add('out'); flakes(parseFloat(e.style.left) + 6, parseFloat(e.style.top), 2, true); }, i * 80));
        setTimeout(() => gone.forEach(e => e.remove()), 1100);
        await wait(t, 1000);
        await crouch(t, 130); setA('slide');
        const dx = Math.abs(x1 - x0);
        await tween(t, 1250, u => {
            const k = u * u * (3 - 2 * u);
            px = X(k) - S / 2; pfy = Y(k);
            rot = d * Math.atan((y1 - y0) * Math.PI / 2 * Math.sin(Math.PI * k) / dx * .7) * 180 / Math.PI;
            place();
        });
        rot = 0; onRail = false; place(); dismissStairs(false); await land(t); setA('idle');   // máng tan dần
    }

    /* ---------- Câu cá trên hồ băng (theo khung giờ trong ngày) ----------
       Hồ băng đóng lại dưới đất → chim đục một lỗ tròn bằng búa → thả cần câu → cá cắn → giật cần → nuốt cá → hồ tan. */
    const LAKE_W = 124;
    let fishing = false;
    const LAKE_SVG = '<svg viewBox="0 0 124 18" width="124" height="18"><defs><linearGradient id="pgIce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6fcff"/><stop offset="1" stop-color="#cde8f6"/></linearGradient></defs>' +
        '<ellipse cx="62" cy="10.5" rx="61" ry="7.5" fill="#8fc2de" opacity=".4"/>' +
        '<ellipse cx="62" cy="9" rx="60" ry="7" fill="url(#pgIce)" stroke="#bcdff1" stroke-width=".8"/>' +
        '<path d="M18 8 L30 10.5 L38 8.2 M80 11.5 L92 9 L104 10.2 M50 4.6 L57 7" stroke="#fff" stroke-width=".7" fill="none" opacity=".9"/>' +
        '<g class="hole"><ellipse cx="62" cy="10" rx="12" ry="4.4" fill="#eaf6fd"/><ellipse cx="62" cy="10.4" rx="10.2" ry="3.6" fill="#1f5f93"/><ellipse cx="62" cy="9.8" rx="6" ry="1.5" fill="#3b86bf" opacity=".7"/></g></svg>';
    const rodSvg = (W, H) => '<svg class="pg-rod" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><line class="rod" stroke="#8b5a2b" stroke-width="1.8" stroke-linecap="round"/>' +
        '<line class="ln" stroke="#f1f5f9" stroke-width=".7"/><circle class="bob" r="1.9" fill="#ef4444" stroke="#fff" stroke-width=".6"/>' +
        '<g class="fh" opacity="0"><ellipse cx="5" cy="0" rx="5" ry="3" fill="#fb923c"/><ellipse cx="5" cy="1.2" rx="4.2" ry="1.3" fill="#fed7aa"/><path d="M9 0 L13.5 -3 L13.5 3Z" fill="#f97316"/><circle cx="2.2" cy="-.8" r=".7" fill="#1e293b"/></g></svg>';
    function topFlakes(x, y, n, drip) {                     // mảnh băng / giọt nước văng lên (vẽ trên cùng, không bị hồ che)
        for (let i = 0; i < n; i++) {
            const f = document.createElement('div'); f.className = 'pg-flake' + (drip ? ' pg-drip' : '');
            f.style.cssText = 'left:' + (x + rf(-5, 5)) + 'px;top:' + y + 'px;--dx:' + rf(-10, 10) + 'px;--dy:' + rf(-12, 6) + 'px';
            world.appendChild(f); setTimeout(() => f.remove(), 950);
        }
    }
    function lakeSpot() {                                   // tâm hồ: chỗ trống gần nhân vật nhất, tránh các đống sao
        const e = env, half = LAKE_W / 2, xs = pileXs(MIND.piles.length), used = [];
        MIND.piles.forEach((p, i) => { if (p.n > 0 && xs[i] !== undefined) used.push([xs[i] - 6, xs[i] + PILE_W + 6]); });
        let best = null, bd = 1e9;
        for (let c = e.minX + half; c <= e.W - half - 6; c += 10) {
            if (used.some(u => c - half < u[1] && c + half > u[0])) continue;
            const d = Math.abs(c - (px + S / 2)); if (d < bd) { bd = d; best = c; }
        }
        return best;
    }
    /* Lịch câu cá theo ngày (lưu localStorage để F5 không đổi): mỗi khung giờ bốc 1–2 giờ câu ngẫu nhiên, tránh giờ ngủ trưa.
       Mỗi lần câu = đục hồ → câu → ăn đúng 1 con cá. Khung giờ trôi qua mà chưa câu được (đang ngủ / tập trung…) thì bỏ lượt đó. */
    const hm = s => { const p = s.split(':'); return +p[0] * 60 + +p[1]; };
    let fishPlan = null, fishForce = 0, fishHold = 0;
    function makeFishPlan(d) {
        const F = CFG.fish, np = plan('nap', d), ns = CFG.nap.startH * 60 + np.a, ne = ns + np.b, out = [];
        const day0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        F.windows.forEach(w => {
            const s = hm(w[0]), e = hm(w[1]), n = rnd(F.perWindow[0], F.perWindow[1]), len = (e - s) / n;
            for (let i = 0; i < n; i++) {                   // chia khung thành n phần đều nhau, mỗi phần 1 lần → 2 lần câu luôn cách nhau vài phút
                const lo = s + i * len + (i ? 2 : 0), hi = Math.max(lo, s + (i + 1) * len - 2);
                let m = rf(lo, hi);
                for (let k = 0; k < 8 && m > ns - 1 && m < ne + 1; k++) m = rf(lo, hi);
                out.push({ t: Math.round(day0 + m * 6e4), e: day0 + e * 6e4 });
            }
        });
        return out.sort((x, y) => x.t - y.t);
    }
    function fishDay() {
        const k = 'fplan_' + dkey(new Date());
        if (fishPlan && fishPlan.k === k) return fishPlan.a;
        let a = store.get(k);
        if (!Array.isArray(a) || !a.length || a.some(x => !x || typeof x.t !== 'number' || typeof x.e !== 'number')) { a = makeFishPlan(new Date()); store.set(k, a); }
        fishPlan = { k, a }; return a;
    }
    const nextFish = () => { const now = Date.now(); return fishDay().find(x => !x.d && now <= x.e + CFG.fish.graceMin * 6e4) || null; };
    function fishDue() {
        const now = Date.now();
        if (fishForce) return now >= fishForce;             // lần câu thử do fishIn() hẹn
        if (now < fishHold) return false;                   // vừa mở trang / vừa quay lại tab: chờ vài giây rồi mới câu
        const n = nextFish(); MIND.fishNext = n ? n.t : 0;
        return !!n && now >= n.t;
    }
    function fishFinish(ok, ent) {                          // câu xong → đánh dấu; bị ngắt giữa chừng → thử lại sau 1–2 phút nếu khung giờ còn
        if (ok) ent.d = 1;
        else { ent.t = Date.now() + rf(60e3, 120e3); if (ent.t > ent.e) ent.d = 2; }
        if (fishPlan) store.set(fishPlan.k, fishPlan.a);
    }
    function tryFish() {                                    // tới giờ nhưng đang bận (ngủ, tập trung, núp pill, gấp sao…) thì thử lại ở giây sau
        if (fishing || asleep || demoing || gazing || hiding || onRail || stairs || perch || counting || MIND.resting || MIND.mode === 'focus' || document.hidden || !el) return false;
        const forced = !!fishForce, ent = forced ? null : nextFish(); if (!forced && !ent) return false;
        fishForce = 0;
        run(async t => { await fishSeq(t, forced, ent); await life(t); }); return true;
    }
    /* ---------- Biến thể hiếm của trò cũ ---------- */
    let forceVar = '';                                      // test() ép một biến thể xảy ra
    const luck = (name, p) => forceVar === name || (!forceVar && Math.random() < p);
    const SLIPPER = '<ellipse cx="7" cy="0" rx="7.5" ry="4" fill="#38bdf8" stroke="#0369a1" stroke-width=".8"/><path d="M3 0L9 -3M3 0L9 3" fill="none" stroke="#ef4444" stroke-width="1.4" stroke-linecap="round"/>';
    async function fishSeq(t, test, ent) {                  // test = true: không đụng tới lịch trong ngày
        fishing = true; let ok = false, lakeEl = null, rodEl = null;
        try {
            if (perch) await leavePile(t); if (hiding) toGround(); else if (onRail || stairs) await descend(t);
            env = measure(); renderPile();
            const c = lakeSpot(); if (c == null) { if (test) console.warn('[PenguinPet] Không còn chỗ trống đủ rộng cho hồ băng'); return false; }
            const gy = env.ground, sd = (px + S / 2 < c) ? 1 : -1, cxP = c - sd * 22, hy0 = gy - 3;
            /* 1. hồ băng đóng lại */
            lakeEl = document.createElement('div'); lakeEl.className = 'pg-lake';
            lakeEl.style.cssText = 'left:' + (c - LAKE_W / 2) + 'px;bottom:' + ((env.H - gy) - 5) + 'px';
            lakeEl.innerHTML = LAKE_SVG; world.insertBefore(lakeEl, pileEl);
            topFlakes(c - 50, gy - 6, 3); topFlakes(c, gy - 8, 3); topFlakes(c + 50, gy - 6, 3);
            await wait(t, 900);
            /* 2. đi tới và đục lỗ tròn (búa) */
            await walkTo(t, cxP - S / 2); setDir(sd);
            const hole = lakeEl.querySelector('.hole'); setA('build');
            for (let i = 1; i <= 4; i++) { await wait(t, 360); hole.style.setProperty('--h', (.15 + i * .2125).toFixed(3)); topFlakes(c, gy - 6, 4); await wait(t, 440); }
            /* 3. thả cần */
            setA('fish'); await wait(t, 500);
            world.insertAdjacentHTML('beforeend', rodSvg(env.W, env.H)); rodEl = world.lastElementChild;
            const q = s => rodEl.querySelector(s), at = (n, o) => { for (const k in o) n.setAttribute(k, o[k]); };
            const shoe = luck('slipper', .15); if (shoe) q('.fh').innerHTML = SLIPPER;   // câu trúng dép
            const hand = [cxP + sd * 14, pfy - 15], tip = [cxP + sd * 30, pfy - 36], st = { hx: c, hy: hy0, f: null };
            const paint = () => {
                at(q('.rod'), { x1: hand[0], y1: hand[1], x2: tip[0], y2: tip[1] });
                at(q('.ln'), { x1: tip[0], y1: tip[1], x2: st.hx, y2: st.hy });
                at(q('.bob'), { cx: st.hx, cy: st.hy, display: st.f ? 'none' : 'inline' });
                const fh = q('.fh');
                if (st.f) { fh.setAttribute('transform', 'translate(' + st.f.x.toFixed(1) + ',' + st.f.y.toFixed(1) + ') rotate(' + st.f.a.toFixed(0) + ') scale(' + st.f.s.toFixed(2) + ')'); fh.setAttribute('opacity', 1); }
                else fh.setAttribute('opacity', 0);
            };
            paint(); await wait(t, 600);
            await tween(t, rnd(3200, 4800), k => { st.hy = hy0 + Math.sin(k * 18.85) * .7; paint(); });          // phao lềnh bềnh chờ cá
            /* 4. cá cắn → giật cần */
            bubble('!');
            await tween(t, 600, k => { st.hy = hy0 + Math.pow(Math.sin(k * 9.42), 2) * 3.5; paint(); });         // phao giật chìm
            setA('reel'); topFlakes(c, gy - 6, 5, true);
            const mx = cxP + sd * 2, my = pfy - 14, ex = mx + sd * 12, ey = my - 12;                             // mx,my: miệng; ex,ey: ngay trên miệng
            await tween(t, 900, k => {
                const e = k * k * (3 - 2 * k);
                st.f = { x: c + (ex - c) * e, y: hy0 + (ey - hy0) * e - Math.sin(Math.PI * e) * 20, a: 80 + Math.sin(k * 28) * 24, s: .4 + .75 * Math.min(1, k * 4) };
                st.hx = st.f.x; st.hy = st.f.y; paint();
            });
            if (shoe) {                                     // nhìn chiếc dép → "?" → "…" → quăng đi → ngồi buồn
                setA('watch'); gaze(2.2, -1); bubble('?'); await wait(t, 1300); bubble('…'); await wait(t, 1100); gaze(0, 0);
                setA('wave'); const fx = clamp(ex - sd * 90, 4, env.W - 16);
                await tween(t, 800, k => { st.f = { x: ex + (fx - ex) * k, y: ey + (gy - 4 - ey) * k - Math.sin(Math.PI * k) * 18, a: 80 - sd * 500 * k, s: 1.1 }; st.hx = tip[0]; st.hy = tip[1] + 8; paint(); });
                rodEl.style.opacity = 0; setA('sit'); bubble('…'); await wait(t, 1800);
            } else {
            /* 5. nuốt cá */
            setA('gulp');
            await tween(t, 380, k => { st.f.x = ex + (mx - ex) * k; st.f.y = ey + (my - ey) * k; st.f.s = 1.15 - .9 * k; st.f.a = 80 + 10 * k; st.hx = st.f.x; st.hy = st.f.y; paint(); });
            st.f = null; paint(); rodEl.style.opacity = 0;                                                          // cất cần
            setA('eat'); bubble('♪'); await wait(t, 1700);
            }
            /* 6. lỗ liền lại, hồ tan */
            hole.style.setProperty('--h', 0); await wait(t, 450);
            lakeEl.classList.add('out'); setA('stretch'); await wait(t, 1300); setA('idle');
            ok = true; return true;
        } finally {
            fishing = false;
            if (rodEl) rodEl.remove();
            if (lakeEl) { const l = lakeEl; l.classList.add('out'); setTimeout(() => l.remove(), 950); }
            if (!test && ent) fishFinish(ok, ent);                                 // bị ngắt giữa chừng → thử lại sau 1–2 phút (nếu khung giờ còn)
        }
    }
    function testFish() {                                   // TEST: chạy ngay hiệu ứng, bất kể lịch (không đụng tới lịch khung giờ)
        if (asleep || demoing) { console.warn('[PenguinPet] Đang ngủ/demo: gọi PenguinPet.wake() hoặc PenguinPet.auto() trước'); return false; }
        run(async t => { await fishSeq(t, true); await life(t); }); return true;
    }
    function fishIn(min) {                                  // TEST lịch: hẹn 1 lần câu thử sau `min` phút (vd 0.2 ≈ 12 giây), không ảnh hưởng lịch trong ngày
        fishForce = Date.now() + Math.max(0, (+min || 0) * 6e4); return fishInfo();
    }
    function fishInfo() {                                   // xem lịch hôm nay: ✓ đã câu, ✗ bỏ lỡ
        const f = x => new Date(x).toTimeString().slice(0, 5), n = nextFish();
        return { next: n ? f(n.t) : 'hết lịch hôm nay', plan: fishDay().map(x => f(x.t) + (x.d === 1 ? ' ✓' : x.d ? ' ✗' : '')), fishing };
    }

    /* Đi có mục đích: ~2/3 số lần đi lang thang sẽ chọn một ĐÍCH có lý do (đống sao, con trỏ, icon, mép, pill) rồi làm gì đó khi tới nơi;
       phần còn lại giữ cách đi cũ (chạy sang phải qua giữa pill: 30% chui ra sau pill thập thò rồi chạy ra). */
    const mouse = { x: -1e4, y: -1e4, t: 0 };
    let lastGoal = '';
    function pickGoal() {
        const e = env, L = [], xs = pileXs(MIND.piles.length), wr = world.getBoundingClientRect();
        MIND.piles.forEach((p, i) => {                       // ra ngắm đống sao (đứng bên phải, quay mặt về đống)
            if (p.snow) return;
            if (p.n < 3 || xs[i] === undefined) return;
            let x = xs[i] + PILE_W + 6, face = -1; if (x > e.maxX) { x = xs[i] - S - 6; face = 1; }
            L.push({ k: 'pile', w: 3, x, face, act: async t => { setA('inspect'); await wait(t, rnd(2500, 4000)); } });
        });
        if (Date.now() - mouse.t < 8000 && mouse.y > wr.top - 40 && mouse.y < wr.bottom + 60) {   // con trỏ vừa hoạt động quanh header → tò mò đi lại xem
            const cl = mouse.x - wr.left, s = px + S / 2 < cl ? 1 : -1;
            if (Math.abs(cl - (px + S / 2)) > 70) L.push({ k: 'cursor', w: 4, x: cl - s * 38 - S / 2, face: s,
                act: async t => { setA('watch'); for (let i = 0; i < 20; i++) { lookAt(mouse.x, mouse.y); await wait(t, 120); } } });
        }
        if (e.icon) L.push({ k: 'icon', w: 1, x: e.minX, face: -1, act: async t => { setA('look'); await wait(t, 2200); } });          // ngó icon lời chào
        L.push({ k: 'edge', w: 1, x: e.maxX, face: 1, act: async t => { setA('look'); await wait(t, 2200); } });                           // ra mép phải ngó ra ngoài
        if (e.pillOk) L.push({ k: 'pill', w: 1.5, x: e.pill.l + e.pill.w / 2 - S / 2, face: 1, act: async t => {                         // đứng dưới pill ngước nhìn
            setA('watch'); for (let i = 0; i < 16; i++) { const r = pillEl.getBoundingClientRect(); lookAt(r.left + r.width / 2, r.top + r.height / 2); await wait(t, 120); } } });
        L.forEach(g => { if (g.k === lastGoal) g.w *= .25; });  // tránh lặp lại đúng kiểu đích vừa rồi
        const none = 3; let r = Math.random() * L.reduce((a, g) => a + g.w, none);
        if ((r -= none) < 0) return null;
        for (const g of L) if ((r -= g.w) < 0) { lastGoal = g.k; return g; }
        return null;
    }
    async function wander(t) {
        const g = pickGoal();
        if (g) {
            const fast = Date.now() < MIND.hype || (MIND.energy > 80 && Math.abs(g.x - px) > 140 && Math.random() < .35);   // đang hứng khởi / dư sức → chạy
            await walkTo(t, g.x, null, null, fast); setDir(g.face); await g.act(t); return;
        }
        const d = Math.random() < .5 ? -1 : 1, tx = clamp(px + d * rf(40, 220), env.minX, env.maxX), P = env.pill;
        const pc = P.l + P.w / 2 - S / 2;                        // vị trí đứng giữa pill
        if (d > 0 && !CFG.reduced && env.pillOk && P.w >= S + 6 && P.h >= S + 4 && px < pc - 6 && tx >= pc && Math.random() < CFG.pillHide) {
            await walkTo(t, pc); await hideAndPeek(t);
        } else await walkTo(t, tx);
    }
    function rr(l, t, r, b, k) {                                 // đường bo góc (SVG path) của thanh pill
        return 'M' + (l + k) + ' ' + t + 'H' + (r - k) + 'A' + k + ' ' + k + ' 0 0 1 ' + r + ' ' + (t + k) + 'V' + (b - k) + 'A' + k + ' ' + k + ' 0 0 1 ' + (r - k) + ' ' + b +
               'H' + (l + k) + 'A' + k + ' ' + k + ' 0 0 1 ' + l + ' ' + (b - k) + 'V' + (t + k) + 'A' + k + ' ' + k + ' 0 0 1 ' + (l + k) + ' ' + t + 'Z';
    }
    function setClip(P) {                                        // nhân vật không được vẽ bên trong vùng pill → như bị pill che
        world.style.clipPath = "path(evenodd,'M0 0H" + env.W + 'V' + env.H + 'H0Z' + rr(P.l, P.t, P.r, P.b, Math.min(P.h / 2, 14)) + "')";
    }
    function clearClip() { hiding = false; if (world) world.style.clipPath = ''; }
    /* Mọi lời thoại (bóng nhanh khi sinh hoạt + lời ở cổng thời gian) dùng chung 1 kiểu .pg-say */
    function speechNode(txt, tone) {
        const b = document.createElement('span'); b.className = 'pg-say' + (tone ? ' ' + tone : ''); b.textContent = txt;
        if (!/[\p{L}\p{N}]/u.test(txt) || /^z+$/i.test(txt)) {      // chỉ có dấu câu / ký hiệu → không đóng hộp, tô màu nổi bật
            b.classList.add('pg-mark');
            b.dataset.m = /[?!]{2}/.test(txt) ? 'wow' : txt.includes('!') ? 'bang' : txt.includes('?') ? 'ask' : /[♪★]/.test(txt) ? 'joy' : 'calm';
        }
        return b;
    }
    let bubEl = null, bubT = 0;
    function bubble(txt, tone) {                            // luôn chỉ 1 bóng thoại: cái mới thay cái cũ, không chồng chữ
        if (bubEl) { bubEl.remove(); clearTimeout(bubT); }
        const b = bubEl = speechNode(txt, tone); b.classList.add('pg-bub');
        el.appendChild(b);
        if (env && px + 14 + b.offsetWidth > env.W - 4) b.classList.add('left');    // sát mép phải: mọc sang trái
        if (pfy - S - b.offsetHeight < 0) b.classList.add('side');                   // trên đầu không đủ chỗ (đang đứng trên pill): nằm ngang đầu
        bubT = setTimeout(() => { b.remove(); if (bubEl === b) bubEl = null; }, 1400);
    }
    async function hideAndPeek(t) {
        const sync = () => { env = measure(); setClip(env.pill); px = env.pill.l + env.pill.w / 2 - S / 2; return env.pill; };
        setDir(1); bubble('!'); setA('look'); await wait(t, 1300);             // vờ nhận ra điều gì sai sai
        hiding = true; onRail = false; railSig = null; let P = sync();
        setA('climb'); await hop(t, px, P.t + S + 2, 500, 0);                  // lùi ra sau pill (bị che)
        for (let i = rnd(2, 3); i > 0; i--) {                                  // thập thò 2–3 lần
            await wait(t, rnd(500, 1000)); P = sync();
            const cx = px, sd = Math.random() < .5 ? -1 : 1, sx = sd > 0 ? P.r - S * .4 : P.l - S * .6;   // sx: chỉ lộ ~60% thân ở mép pill
            if (Math.random() < .4 && sx >= 2 && sx + S <= env.W - 2) {            // thò nửa người ra mép bên
                setDir(sd); setA('peek_side'); await hop(t, sx, P.t + S + 2, 350, 0); await wait(t, rnd(1000, 1500));
                setA('idle'); await hop(t, cx, P.t + S + 2, 300, 0);
            } else {
                setDir(Math.random() < .5 ? -1 : 1); setA('peek');
                await hop(t, px, P.t + S - 13, 350, 0); await wait(t, rnd(900, 1400));
                setA('idle'); await hop(t, px, P.t + S + 2, 300, 0);
            }
        }
        await wait(t, 600); P = sync();
        const d = P.r + S + 8 <= env.W - 4 ? 1 : -1, x0 = px, x1 = d > 0 ? P.r + 2 : P.l - S - 2;
        setDir(d); el.style.setProperty('--wd', cadence(85, true).toFixed(2) + 's'); setA('run');   // chạy ra khỏi sau pill
        await tween(t, Math.abs(x1 - x0) / 85 * 1000, k => { px = x0 + (x1 - x0) * k; place(); });
        clearClip(); await hop(t, px + d * 10, env.ground, 260, 3); setA('idle');
    }

    /* ---------- Mind: năng lượng, tính cách và nhận biết môi trường (thời khóa biểu, Pomodoro, kéo thả) ---------- */
    const MIND = { energy: 70, cap: 80, todayH: 0, avg: 2, mode: 'normal', stars: 0, piles: [], fishNext: 0, resting: false, day: '', hype: 0, brk: false, teaAt: 0 };
    const STAR_COLORS = ['#fbbf24', '#f87171', '#60a5fa', '#34d399', '#a78bfa', '#f9a8d4'];
    const STAR_D = 'M5 .5 L6.5 3.6 L9.7 4 L7.3 6.3 L8 9.5 L5 7.9 L2 9.5 L2.7 6.3 L.3 4 L3.5 3.6Z';
    const PAPER = '<div class="pg-paper" data-s="0"><svg viewBox="0 0 12 10">' +
        '<g class="s1"><rect class="c" x=".6" y="4" width="10.8" height="2.2" rx=".6"/></g>' +
        '<g class="s2"><path class="c" d="M6 1.4 L9.2 3.8 L8 7.6 L4 7.6 L2.8 3.8Z"/><rect class="c" x="8" y="5.6" width="3.6" height="1.5" rx=".6"/></g>' +
        '<g class="s3"><path class="c" d="M6 .8 L9.8 3.6 L8.4 8.2 L3.6 8.2 L2.2 3.6Z"/><path d="M3.4 4.2 H8.6 M3.9 6.2 H8.1" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".6"/></g>' +
        '<g class="s4"><path class="c" d="M6 .4 L7.4 3.5 L10.8 3.9 L8.3 6.2 L9 9.5 L6 7.8 L3 9.5 L3.7 6.2 L1.2 3.9 L4.6 3.5Z" stroke="#fff" stroke-opacity=".5" stroke-width=".3"/></g></svg></div>';
    let pileEl = null, paperEl = null, gazing = false, subZ = null, subHold = false, mindN = 0, mindId = 0, dragSrc = null;

    /* Đọc dữ liệu thật của thời khóa biểu (chỉ đọc, không ghi) */
    function hoursDone(ds) {
        const arr = (typeof state !== 'undefined' && state.schedule && state.schedule[ds]) || [];
        let m = 0, any = false;
        arr.forEach(x => { if (x.subjectId !== 'school' && x.subjectId !== 'other_break') { any = true; if (x.completed) m += +x.duration || 0; } });
        return { h: m / 60, any };
    }
    function readPlanner() {
        try {
            const today = dayjs(); let sum = 0, days = 0;
            for (let i = 1; i <= 21; i++) { const r = hoursDone(today.subtract(i, 'day').format('YYYY-MM-DD')); if (r.any) { sum += r.h; days++; } }   // 3 tuần gần nhất
            MIND.avg = days >= 3 ? Math.max(.5, sum / days) : 2;                // chưa đủ dữ liệu → mặc định 2 giờ/ngày
            MIND.todayH = hoursDone(today.format('YYYY-MM-DD')).h;
            MIND.cap = Math.round(clamp(50 + 40 * MIND.todayH / MIND.avg, 50, 100));   // trần năng lượng tăng theo số giờ đã hoàn thành
        } catch (e) { /* chưa có dayjs / state: giữ giá trị cũ */ }
    }
    const saveEnergy = () => store.set('energy', { d: MIND.day, v: Math.round(MIND.energy) });
    function refreshDay() {
        const d = dkey(new Date());
        if (d !== MIND.day) {
            const first = !MIND.day; MIND.day = d; MIND.stars = +store.get('stars_' + d) || 0;
            if (!first) clearPiles();                       // qua ngày mới: sao còn dư nổ tung rồi biến mất
            loadPiles(); readPlanner(); MIND.energy = Math.round(MIND.cap * .85); renderPile();
        }
        else readPlanner();
    }
    function mindTick() {                                   // mỗi giây: tiêu hao / hồi năng lượng theo hoạt động
        if (porting) return;
        if (document.hidden || !el) return;
        const a = el.dataset.a;
        const RT = CFG.mind.rates; let r = asleep ? RT.sleep : MIND.resting && MIND.craft === 'snow' ? RT.fold : (RT[a] || 0);   // đắp tuyết hồi sức nhanh như gấp sao
        if (r > 0 && MIND.energy >= MIND.cap) r = 0;
        MIND.energy = clamp(MIND.energy + r, 0, 100);
        if (MIND.energy > MIND.cap && !asleep) MIND.energy = Math.max(MIND.cap, MIND.energy - RT.decay);   // vượt trần (sau Pomodoro) hạ dần
        if (++mindN % 10 === 0) saveEnergy();
        if (mindN % 30 === 0) refreshDay();
        if (fishDue()) tryFish();
        pomoTick();
    }

    /* Nhìn theo chuột khi kéo thả node */
    function lookAt(cx, cy) {
        const r = el.getBoundingClientRect(), dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
        if (Math.abs(dx) > 24) setDir(dx > 0 ? 1 : -1);
        el.style.setProperty('--gx', (Math.min(1, Math.abs(dx) / 90) * 2.2).toFixed(2) + 'px');   // đã nằm trong hệ tọa độ có lật hướng
        el.style.setProperty('--gy', (clamp(dy / 70, -1, 1) * 1.3).toFixed(2) + 'px');
    }
    function gazeStart() {
        if (porting) return;
        if (gazing || asleep || demoing) return;
        gazing = true;
        run(async t => { if (perch) await leavePile(t); if (hiding) toGround(); setA('watch'); for (;;) await wait(t, 1e6); });
    }
    function gazeEnd() {
        if (!gazing) return;
        gazing = false; dragSrc = null;
        if (!asleep && !demoing) run(async t => { await settle(t); await life(t); });
    }

    /* Biết có người dùng ở đó: (1) con trỏ lại gần → quay đầu nhìn theo, (2) đổi tab → ngó theo pill, (3) bấm vào chim → phản ứng (bấm dồn thì cáu bỏ chạy) */
    const CALM = { idle: 1, sit: 1, look: 1 };
    const calm = () => !!el && !porting && !document.hidden && !asleep && !demoing && !gazing && !hiding && !onRail && !stairs && !perch && !fishing && !MIND.resting && MIND.mode !== 'focus' && !!CALM[el.dataset.a];
    function glance(getXY, n) {                             // nhìn theo một điểm tối đa n nhịp 120ms rồi quay lại sinh hoạt; chỉ khi đang rảnh
        if (!calm()) return false;
        run(async t => {
            setA('watch');
            for (let i = 0; i < n; i++) { const p = getXY(); if (!p) break; lookAt(p.x, p.y); await wait(t, 120); }
            setA('idle'); await wait(t, 300); await life(t);
        });
        return true;
    }
    const trackMouse = () => {
        if (Date.now() - mouse.t > 1800) return null;
        const r = el.getBoundingClientRect();
        return Math.hypot(mouse.x - (r.left + r.width / 2), mouse.y - (r.top + r.height / 2)) < 280 ? mouse : null;
    };
    let nextGlance = 0, lastMouseChk = 0, lastTabGlance = 0;
    function onMouse(e) {
        const now = mouse.t = Date.now(); mouse.x = e.clientX; mouse.y = e.clientY;
        if (!el || e.pointerType === 'touch' || now < nextGlance || now - lastMouseChk < 120) return;
        lastMouseChk = now; if (!calm()) return;
        const r = el.getBoundingClientRect();
        if (Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) > 170) return;
        if (glance(trackMouse, 40)) nextGlance = now + rnd(8000, 15000);
    }
    function tabGlance() {                                  // pill trượt sang tab khác: ngó theo (nếu đang rảnh)
        const now = Date.now(); if (now - lastTabGlance < 1500 || !calm()) return;
        lastTabGlance = now;
        glance(() => { const r = pillEl.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }, 14);
    }
    const pokes = { n: 0, t: 0, cool: 0 };
    const pokeable = () => !porting && !disabled && !fishing && !stairs && !onRail && !hiding && !perch && !MIND.resting && MIND.mode !== 'focus';
    function onPokeClick(e) {                               // hit-test theo toạ độ (lớp nhân vật không nhận chuột để khỏi chặn giao diện)
        if (!el || document.hidden || demoing || gazing || e.button) return;
        const r = el.getBoundingClientRect();
        if (e.clientX < r.left + 4 || e.clientX > r.right - 4 || e.clientY < r.top + 1 || e.clientY > r.bottom + 2) return;
        const now = Date.now(), to = e.clientX >= r.left + r.width / 2 ? 1 : -1;
        if (asleep) { bubble('z'); return; }
        if (now < pokes.cool) { bubble('…'); return; }
        pokes.n = now - pokes.t < 4500 ? pokes.n + 1 : 1; pokes.t = now;
        if (!pokeable()) { bubble(pokes.n > 2 ? '?!' : '!'); return; }   // đang bận việc dài (câu cá, núp, tập trung…): chỉ ngó ra, không bỏ dở
        const n = pokes.n;
        if (n >= 4) {                                       // bấm dồn 4 lần trong ~4s: cáu, chạy ra xa rồi ngồi dỗi (nghỉ 9s mới phản ứng lại)
            pokes.n = 0; pokes.cool = now + 9000;
            react(async t => { setDir(to); setA('dizzy'); bubble('!!'); await wait(t, 900); await walkTo(t, px - to * rf(110, 190), null, null, true); setA('sit'); bubble('…'); await wait(t, 3500); setA('idle'); });
        } else if (n === 3) react(async t => { setDir(to); setA('dizzy'); bubble('?!'); await wait(t, 1100); setA('idle'); });
        else if (n === 2) react(async t => { setDir(to); await crouch(t); setA('jump'); bubble('!'); await wait(t, 650); await land(t); setA('idle'); });
        else react(async t => { setDir(to); setA('wave'); bubble('♪'); await wait(t, 1900); setA('idle'); });
    }

    /* Phản ứng có chủ đích */
    async function settle(t) { if (perch) await leavePile(t); else if (onRail) await descend(t); else if (stairs) toGround(); }
    function react(fn) {                                    // làm hành động ngay tại chỗ rồi quay lại sinh hoạt
        if (asleep || demoing || gazing) return;
        run(async t => { if (perch) await leavePile(t); if (hiding) toGround(); await fn(t); await settle(t); await life(t); });
    }
    const cheer = async t => { setA('celebrate'); await wait(t, 2200); setA('idle'); };
    const cheerSit = async t => { setA('cheer_sit'); bubble('♪'); await wait(t, 2200); setA('idle'); };   // mệt nên ngồi vỗ tay thay vì nhảy
    const cheerBig = async t => { setA('celebrate'); await wait(t, 3800); setA('idle'); };
    function onNodeDone() {                                 // hoàn thành một node
        readPlanner(); MIND.hype = Date.now() + 20000; MIND.energy = Math.min(100, MIND.energy + CFG.mind.nodeBoost); saveEnergy(); react(MIND.energy < 35 ? cheerSit : cheer);
    }
    const FOCUS_GRACE = 5000;                                // cho hành động đang dở tối đa 5s để tự kết thúc
    let resting = false, focusing = false, graceId = 0;      // resting: đang trong quãng nghỉ · focusing: đã vào dáng tập trung
    const interruptible = () => !(gazing || asleep || demoing);
    async function toFocus(t) {                              // chuyển từ từ: đứng dậy/xuống đất → khuỵu gối → ngồi → tập trung
        if (perch) await leavePile(t); if (hiding) toGround(); await settle(t);
        if (el.dataset.a !== 'sit') {
            setA('idle'); gaze(0, 0); await wait(t, 700);
            gaze(0, 2); setA('crouch'); await wait(t, 350);
        }
        setA('sit'); gaze(0, 0); await wait(t, 1200);
        await life(t);
    }
    function setMode(m) {                                    // 'normal' | 'focus' (giờ nghỉ Pomodoro = sinh hoạt bình thường)
        if (m === MIND.mode) return;
        MIND.mode = m; clearTimeout(graceId);
        const wasFocusing = focusing; focusing = false;
        if (!interruptible()) return;
        if (m !== 'focus') {
            if (!wasFocusing && cur) return;                 // tắt Pomodoro khi chim chưa kịp ngồi: cứ làm tiếp việc đang dở
            run(async t => { if (perch) await leavePile(t); if (hiding) toGround(); await settle(t); await life(t); });
            return;
        }
        if (!cur || resting) return run(toFocus);            // đang rảnh: ngồi xuống luôn, nhưng từ tốn
        const task = cur;
        const check = () => {
            if (MIND.mode !== 'focus' || focusing || cur !== task || !interruptible()) return;
            if (document.hidden) { graceId = setTimeout(check, 1000); return; }
            run(toFocus);
        };
        graceId = setTimeout(check, FOCUS_GRACE);
    }
    async function focusSeq(t) {                            // Pomodoro đang chạy: ngồi tập trung, hạn chế di chuyển
        if (perch) await leavePile(t); if (hiding) toGround(); else if (onRail || stairs) await descend(t);
        focusing = true; setA('focus'); await wait(t, rnd(20000, 40000));
        if (Math.random() < .4) { setA('stretch'); await wait(t, 1700); }
    }

    /* Núi sao giấy: mỗi đống tối đa pileMax sao, đặt cạnh subtitle. Đống đầy → bé sang bên cạnh xếp đống mới.
       Đống cũ biến mất khi nhấn đúp (nổ như pháo hoa trong header) hoặc khi qua ngày mới. */
    const PILE_W = 52, PILE_GAP = 8;
    let pileSeq = 0;
    function rowsFor(n) { let r = 0, c = 0; while (c < n && r < 7) { c += 7 - r; r++; } return r; }
    function pileXs(count) {                                // vị trí x của từng đống: bắt đầu sau subtitle, né thanh tab
        const e = env, out = []; if (!e) return out;
        let x = e.sub ? e.sub.e + 40 : e.minX + 2;
        for (let i = 0; i < count; i++) {
            if (x + PILE_W > e.nav.l - 6 && x < e.nav.r + 6) x = e.nav.r + 10;
            x = Math.min(x, e.W - PILE_W - 6);                // luôn nằm trong header, không bao giờ bị cắt mất
            out.push(x); x += PILE_W + PILE_GAP;
        }
        return out;
    }
    function pileFits(count) { const xs = pileXs(count); return !xs.length || xs[xs.length - 1] + PILE_W + 8 <= env.W; }
    function loadPiles() {
        let a = store.get('piles_' + MIND.day);
        if (!Array.isArray(a)) { a = []; for (let s = MIND.stars; s > 0; s -= CFG.mind.pileMax) a.push(Math.min(s, CFG.mind.pileMax)); }   // dữ liệu cũ: chỉ có tổng số sao
        MIND.piles = a.map(n => { if (n === -1) return { id: ++pileSeq, n: CFG.mind.pileMax, ins: true, snow: true, parts: 2 }; n = clamp(Math.round(+n) || 0, 0, CFG.mind.pileMax); return { id: ++pileSeq, n, ins: n >= CFG.mind.pileMax }; }).filter(p => p.n > 0);   // ins: đã soi xét rồi
    }
    const savePiles = () => store.set('piles_' + MIND.day, MIND.piles.filter(p => !p.snow || p.parts === 2).map(p => p.snow ? -1 : p.n));
    function starsHtml(n, pop) {
        let h = '', i = 0;
        for (let r = 0; r < 7 && i < n; r++) for (let c = 0; c < 7 - r && i < n; c++, i++) {
            const jx = ((i * 37) % 5 - 2) * .4, jy = ((i * 53) % 3) * .4;
            h += '<svg class="pg-star' + (pop && i === n - 1 ? '' : ' old') + '" viewBox="0 0 10 10" style="left:' + (r * 3.5 + c * 7 + jx).toFixed(1) + 'px;bottom:' + (r * 5.2 + jy).toFixed(1) + 'px"><path d="' + STAR_D + '" fill="' + STAR_COLORS[i % 6] + '"/></svg>';
        }
        return h;
    }
    function renderPile(pop) {                              // pop: đống vừa nhận sao mới (sao cuối có hiệu ứng bật)
        if (!pileEl) return;
        const xs = pileXs(MIND.piles.length), ids = {};
        MIND.piles.forEach((p, i) => {
            if (!p.n) return;                               // đống rỗng chưa có gì để vẽ
            ids[p.id] = 1;
            let d = pileEl.querySelector('[data-id="' + p.id + '"]');
            if (!d) {
                d = document.createElement('div'); d.className = 'pg-pile'; d.dataset.id = p.id;
                d.title = p.snow ? 'Nhấn đúp để làm nổ người tuyết' : 'Nhấn đúp để làm nổ đống sao'; d.style.left = (xs[i] || 0).toFixed(1) + 'px'; pileEl.appendChild(d);
            }
            const nDeco = p.deco == null ? SNOW_DECO.length : p.deco, key = p.snow ? 's' + p.parts + '-' + nDeco : String(p.n);
            if (d.dataset.n !== key) { d.innerHTML = p.snow ? snowHtml(p.parts, nDeco) : starsHtml(p.n, pop === p); d.dataset.n = key; }
            d.style.left = (xs[i] || 0).toFixed(1) + 'px';
        });
        [].slice.call(pileEl.children).forEach(d => { if (!ids[d.dataset.id]) d.remove(); });
        if (env) pileEl.style.bottom = (env.H - env.ground) + 'px';
    }
    function burst(d) {                                     // nổ tung như pháo hoa: sao văng mọi hướng (trong header) rồi mờ dần
        const wr = world.getBoundingClientRect(), W = wr.width, H = wr.height, Z = 7;
        const T = (x, y, k, ro) => 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + k + ') rotate(' + ro.toFixed(0) + 'deg)';
        [].slice.call(d.querySelectorAll('.pg-star,.pg-snowpart')).forEach(s => {
            const r = s.getBoundingClientRect(), x0 = r.left - wr.left, y0 = r.top - wr.top, ang = rf(0, 6.283), dist = rf(40, 150);
            const x1 = clamp(x0 + Math.cos(ang) * dist * 1.5, 0, W - Z), y1 = clamp(y0 + Math.sin(ang) * dist * .7, 0, H - Z), rot = rf(-540, 540);
            const f = document.createElement('div'); f.className = 'pg-fly';
            f.innerHTML = '<svg viewBox="0 0 10 10"><path d="' + s.querySelector('path').getAttribute('d') + '" fill="' + s.querySelector('path').getAttribute('fill') + '"/></svg>';
            world.appendChild(f);
            if (!f.animate) { setTimeout(() => f.remove(), 50); return; }
            f.animate([
                { transform: T(x0, y0, 1, 0), opacity: 1, easing: 'cubic-bezier(.1,.8,.3,1)' },
                { transform: T(x1, y1, 1.4, rot), opacity: 1, offset: .55 },
                { transform: T(x1 + rf(-5, 5), Math.min(H - Z, y1 + rf(6, 16)), .5, rot * 1.2), opacity: 0 }
            ], { duration: CFG.reduced ? 500 : rnd(1000, 1500), fill: 'forwards' }).onfinish = () => f.remove();
        });
    }
    function removePile(id) {
        const i = MIND.piles.findIndex(p => p.id === id); if (i < 0) return false;
        const d = pileEl.querySelector('[data-id="' + id + '"]'); if (d) { burst(d); d.remove(); }
        MIND.piles.splice(i, 1); savePiles(); renderPile();
        return !!perch && perch.id === id && dropPerch();
    }
    /* Đỉnh đống sao là một bề mặt đứng được (chân chạm ngôi sao trên cùng). Chỉ đống >= 8 sao (>= 2 hàng) mới đủ cao để nhảy lên. */
    let perch = null;                                       // { id }: đang đứng trên đỉnh đống sao
    function pileApex(p) {                                  // px (mép trái nhân vật) + pfy (chân) khi đứng trên đỉnh đống p
        const xs = pileXs(MIND.piles.length), i = MIND.piles.indexOf(p); if (i < 0 || xs[i] === undefined) return null;
        const r = rowsFor(p.n) - 1; let used = 0; for (let j = 0; j < r; j++) used += 7 - j;
        const k = Math.max(1, p.n - used);                  // số sao ở hàng trên cùng
        return { x: clamp(xs[i] + r * 3.5 + k * 3.5 - S / 2, env.minX, env.maxX), y: env.ground - (r * 5.2 + 7) + 1 };
    }
    const perchPile = () => MIND.piles.find(p => !p.snow && p.n >= 8 && pileApex(p)) || null;
    async function fall(t, ty) {                            // rơi tự do (nhanh dần) xuống độ cao ty
        await Phys.drop(t, pfy, ty, y => { pfy = y; place(); });
    }
    async function leavePile(t) {                           // nhảy xuống cạnh đống (hoặc rơi nếu đống đã biến mất)
        const had = perch, p = had && MIND.piles.find(q => q.id === had.id); perch = null;
        env = measure();
        if (!p) await fall(t, env.ground);
        else {
            const s = px + 40 <= env.maxX && (Math.random() < .5 || px - 40 < env.minX) ? 1 : -1, tx = clamp(px + s * 40, env.minX, env.maxX);
            setDir(s); await crouch(t, 120); setA('jump'); await hop(t, tx, env.ground, 480, 10);
        }
        await land(t); setA('idle');
    }
    async function summit(t) {                              // đi tới cạnh đống, nhảy lên đỉnh, vẫy chào rồi nhảy xuống
        const p = perchPile(); if (!p) return;
        const a = pileApex(p), side = px < a.x ? -1 : 1, bx = clamp(a.x + side * 34, env.minX, env.maxX);
        await walkTo(t, bx); setDir(-side);
        await crouch(t, 140); setA('jump'); await hop(t, a.x, a.y, 560, 14); perch = { id: p.id };
        await land(t); setA('wave'); await wait(t, 1900); setA('look'); await wait(t, 1400);
        await leavePile(t);
    }
    function dropPerch() {                                  // đống bị nổ / reset khi chim đang đứng trên → giật mình rơi xuống
        if (!perch) return false; perch = null;
        run(async t => { setA('dizzy'); bubble('!'); env = measure(); await fall(t, env.ground); await land(t); setA('dizzy'); await wait(t, 700); setA('idle'); await life(t); });
        return true;
    }
    function startle(dist) {                                // đống sao nổ gần nhân vật → choáng/ngơ ngác ~1s rồi quay lại việc đang làm
        if (dist > 110 || asleep || demoing || gazing || hiding || onRail || stairs || perch || document.hidden || !el) return;
        const was = MIND.resting;                           // đang ngồi gấp sao cạnh đống đó?
        run(async t => {
            setA('dizzy'); bubble('?'); await wait(t, 1100);
            if (was) await restSeq(t, 'resume');            // tiếp tục gấp sao (bỏ qua màn "mệt" ban đầu)
            await life(t);
        });
    }
    function clearPiles() {                                 // qua ngày mới: nổ hết các đống còn dư
        dropPerch();
        if (pileEl) [].slice.call(pileEl.querySelectorAll('.pg-pile')).forEach(d => { burst(d); d.remove(); });
        MIND.piles = [];
    }
    function activePile(create) {                           // đống đang xếp dở; hết chỗ thì tạo đống mới
        let p = MIND.piles[MIND.piles.length - 1];
        if (p && p.n < CFG.mind.pileMax) return p;
        if (!create) return null;
        while (MIND.piles.length && !pileFits(MIND.piles.length + 1)) removePile(MIND.piles[0].id);   // không còn chỗ: đống cũ nhất tự nổ
        p = { id: ++pileSeq, n: 0 }; MIND.piles.push(p); return p;
    }
    async function toPile(t) {                              // đi tới ngồi cạnh đống đang xếp (bên phải, quay mặt về phía đống)
        env = measure(); renderPile();
        const p = activePile(true), xs = pileXs(MIND.piles.length), i = MIND.piles.indexOf(p);
        let rx = xs[i] + PILE_W + 6, d = -1;
        if (rx > env.maxX) { rx = xs[i] - S - 6; d = 1; }
        await walkTo(t, rx); setDir(d);
    }
    async function toss(t, color, p) {                      // tung ngôi sao lên đỉnh đống
        const f = document.createElement('div'); f.className = 'pg-fly';
        f.innerHTML = '<svg viewBox="0 0 10 10"><path d="' + STAR_D + '" fill="' + color + '"/></svg>'; world.appendChild(f);
        const xs = pileXs(MIND.piles.length), i = Math.max(0, MIND.piles.indexOf(p));
        const x0 = px + S / 2 - 3.5, y0 = pfy - 9, tx = (xs[i] || 0) + 21, ty = env.ground - rowsFor(Math.min(p.n + 1, CFG.mind.pileMax)) * 5.2 - 4;
        try { await tween(t, 700, k => { f.style.transform = 'translate(' + (x0 + (tx - x0) * k).toFixed(1) + 'px,' + (y0 + (ty - y0) * k - Math.sin(Math.PI * k) * 14).toFixed(1) + 'px) rotate(' + (k * 360).toFixed(0) + 'deg)'; }); }
        finally { f.remove(); }
    }
    /* Người tuyết: chim tự lăn thành cục tuyết 3 lần (to → nhỏ) rồi chồng lên nhau. Chiếm 1 chỗ như đống sao (nhấn đúp là nổ, qua ngày tự dọn). */
    const SNOW_D = 'M5 .5 A4.5 4.5 0 1 1 4.99 .5Z';
    const SNOW_PARTS = [[22, 0], [15, 19]];                 // [đường kính THẬT của khối, độ cao đáy]: đế, đầu
    const EYE = x => '<circle cx="' + x + '" cy="3.8" r=".7" fill="#1f2937"/>';
    const BTN = y => '<circle cx="5" cy="' + y + '" r=".65" fill="#1f2937"/>';
    const TWIG = d => '<path d="' + d + '" stroke="#8b5a2b" stroke-width=".65" stroke-linecap="round" fill="none"/>';
    const SNOW_DECO = [                                      // theo thứ tự chim gắn: [khối, hình, điểm x, điểm y] (đơn vị khung 10×10)
        [0, BTN(4), 5, 4], [0, BTN(6.4), 5, 6.4],
        [0, TWIG('M1.2 4 L-2.4 2 M-1 2.8 L-1.4 1'), .5, 3.4], [0, TWIG('M8.8 4 L12.4 2 M11 2.8 L11.4 1'), 9.5, 3.4],
        [1, '<path d="M1.6 8 Q5 9.8 8.4 8" stroke="#ef4444" stroke-width="1.4" fill="none"/>', 5, 8.8],
        [1, EYE(3.6), 3.6, 3.8], [1, EYE(6.4), 6.4, 3.8],
        [1, '<path d="M5 4.9 L8.6 5.7 L5 6.1Z" fill="#ff7d1f"/>', 6.4, 5.5],
        [1, '<path d="M2 2.2 C2 -1.6 8 -1.6 8 2.2Z" fill="#111111"/><path d="M3.6 1.6 Q3.5 0 4.4 -.5 M5 1.6 V-.6 M6.4 1.6 Q6.5 0 5.6 -.5" stroke="#555555" stroke-width=".3" fill="none"/><rect x="1.6" y="1.4" width="6.8" height="1.5" rx=".7" fill="#000000"/><circle cx="5" cy="-1.3" r="1.15" fill="#222222" stroke="#000000" stroke-width=".25"/>', 5, 2.2]   // nón len
    ];
    const SNOW_SHAPE = '<path d="' + SNOW_D + '" fill="#f4faff" stroke="#93c5fd" stroke-width=".4"/>';   // dùng chung cho cục đang lăn và khối đã đặt
    function snowHtml(k, n) {                                // k: số khối đã đặt, n: số món đã gắn
        return SNOW_PARTS.slice(0, k).map((b, i) => {
            const w = b[0] / .9;                            // hình tròn chiếm 90% khung svg
            const deco = SNOW_DECO.slice(0, n).filter(o => o[0] === i).map(o => o[1]).join('');
            return '<svg class="pg-snowpart" viewBox="0 0 10 10" style="width:' + w.toFixed(2) + 'px;height:' + w.toFixed(2) + 'px;left:' + (26 - w / 2).toFixed(2) + 'px;bottom:' + (b[1] - w * .05).toFixed(2) + 'px">' + SNOW_SHAPE + deco + '</svg>';
        }).join('');
    }
    async function buildSnowman(t) {
        env = measure();
        while (MIND.piles.length && !pileFits(MIND.piles.length + 1)) removePile(MIND.piles[0].id);
        const p = { id: ++pileSeq, n: CFG.mind.pileMax, ins: true, snow: true, parts: 0, deco: 0 };
        MIND.piles.push(p);
        let ball = null, item = null, done = false;
        try {
            const tx = pileXs(MIND.piles.length)[MIND.piles.indexOf(p)] + 26;   // tâm người tuyết
            const minC = env.minX + S / 2, maxC = env.maxX + S / 2;
            const side = tx + 140 <= maxC ? 1 : -1;                             // lăn tuyết về phía còn chỗ
            const tip = () => { const w = world.getBoundingClientRect(), r = el.querySelector('.p-tip').getBoundingClientRect(); return [r.left + r.width / 2 - w.left, r.top + r.height / 2 - w.top]; };   // đầu cánh đang cầm đồ
            const reachOf = () => { const q = tip(); return [Math.abs(q[0] - (px + S / 2)), env.ground - q[1]]; };   // [vươn tới trước, cao hơn mặt đất]
            const jump = async (dx, h, ms, each) => {                           // bật nhảy cao h, đồng thời nhích dx; đỉnh nhảy ở giữa
                const x0 = px, y0 = env.ground;
                await tween(t, ms, k => { px = x0 + dx * Math.min(1, k * 2); pfy = y0 - h * Math.sin(Math.PI * k); place(); each(k); });
                pfy = y0; place();
            };
            const gap = size => S * .32 + size / 2;                             // tâm chim → tâm cục tuyết
            let bx = 0, spin = 0;
            const draw = (size, x, y) => { bx = x; ball.style.width = ball.style.height = size.toFixed(1) + 'px'; ball.style.transform = 'translate(' + (x - size / 2).toFixed(1) + 'px,' + (y - size).toFixed(1) + 'px) rotate(' + spin.toFixed(0) + 'deg)'; };
            const go = async (to, pose, each) => {                              // chim đi bộ bình thường tới tâm `to`
                const from = px + S / 2, dist = Math.abs(to - from);
                if (dist < 1) return;
                setDir(to > from ? 1 : -1); setA(pose); el.classList.add('pg-moving');
                await tween(t, Math.max(500, dist * 28), k => { px = from + (to - from) * k - S / 2; place(); if (each) each(k, px + S / 2); });
                el.classList.remove('pg-moving');
            };
            for (let i = 0; i < SNOW_PARTS.length; i++) {
                if (MIND.piles.indexOf(p) < 0) return;                          // bị nhấn đúp làm nổ giữa chừng
                const d = SNOW_PARTS[i][0], start = tx + side * (gap(d) + 14);
                await walkTo(t, start - S / 2);
                const end = clamp(start + side * 80, minC, Math.max(minC, maxC - (i ? 0 : 2 * gap(d))));
                const size0 = 5;
                ball = document.createElement('div'); ball.className = 'pg-snowball'; ball.innerHTML = '<svg viewBox="0 0 10 10">' + SNOW_SHAPE + '</svg>'; world.appendChild(ball);
                setDir(side); draw(size0, px + S / 2 + side * gap(size0), env.ground);
                await go(end, 'walk', (k, c) => { const size = size0 + (d - size0) * k; spin = side * 540 * k; draw(size, c + side * gap(size), env.ground); });   // cục tuyết lăn phía trước, to dần đúng bằng khối
                const stop = tx + side * (i ? gap(SNOW_PARTS[0][0]) - S * .32 + d / 2 + 1 : 0);   // đế: đúng chỗ; đầu: sát cạnh đế
                const x0 = bx, s0 = spin;
                await go(x0 + side * gap(d), 'walk');                           // vòng ra sau cục tuyết
                setDir(-side);
                await go(stop + side * gap(d), 'walk', (k, c) => { spin = s0 - side * 540 * k; draw(d, c - side * gap(d), env.ground); });   // ĐẨY về
                if (i) {                                                        // khối đầu: cúi ôm → cầm trên cánh → BẬT NHẢY đặt lên đế
                    setA('crouch'); await wait(t, 500);
                    setA('carry_low'); await wait(t, 450);
                    const onHand = () => { const q = tip(); return [q[0] - side * 2, q[1] + 1]; };   // tâm x, đáy của khối khi nằm trên cánh
                    const a = onHand(), bx0 = bx;
                    await tween(t, 450, k => draw(d, bx0 + (a[0] - bx0) * k, env.ground + (a[1] - env.ground) * k));
                    const rel = [onHand()[0] - (px + S / 2), env.ground - onHand()[1]];
                    await go(tx - rel[0] + side * 7, 'carry_low', () => { const h = onHand(); draw(d, h[0], h[1]); });
                    const ty = env.ground - SNOW_PARTS[i][1];
                    await jump(-side * 7, Math.max(6, SNOW_PARTS[i][1] - rel[1] + 3), 900, k => {
                        if (k <= .5) { const h = onHand(), m = k * 2; draw(d, h[0] + (tx - h[0]) * m * m, h[1] + (ty - h[1]) * m * m); }
                        else draw(d, tx, ty);                                   // đã đặt xong, chim rơi xuống
                    });
                    await wait(t, 250);
                }
                ball.remove(); ball = null;
                if (MIND.piles.indexOf(p) < 0) return;
                p.parts = i + 1; renderPile(); flakes(tx, env.ground - SNOW_PARTS[i][1] - 3, 4);
            }
            for (let j = 0; j < SNOW_DECO.length; j++) {                          // gắn từng món: cúi nhặt → cầm trên cánh đi tới → ấn vào (cao quá thì nhảy)
                if (MIND.piles.indexOf(p) < 0) return;
                const o = SNOW_DECO[j], part = SNOW_PARTS[o[0]], w = part[0] / .9;
                const gx = tx - w / 2 + o[2] / 10 * w, gy = env.ground - part[1] - w * .95 + o[3] / 10 * w;
                const pose = o[0] === 1 || env.ground - gy < 13 ? 'carry_low' : 'carry';   // món trên đầu: cầm thấp rồi nhảy lên gắn
                await go(tx + side * 34, 'walk');
                setDir(-side); setA('crouch'); await wait(t, 350);
                setA(pose); await wait(t, 450);
                item = document.createElement('div'); item.className = 'pg-snowitem';
                item.style.width = item.style.height = w + 'px';
                item.innerHTML = '<svg viewBox="0 0 10 10">' + o[1] + '</svg>'; world.appendChild(item);
                const hold = (hx, hy) => { item.style.transform = 'translate(' + (hx - o[2] / 10 * w).toFixed(2) + 'px,' + (hy - o[3] / 10 * w).toFixed(2) + 'px)'; };
                const follow = () => hold.apply(null, tip());
                follow();
                const rel = reachOf(), h = Math.max(0, env.ground - gy - rel[1]);
                await go(gx + side * (rel[0] + (h ? 5 : 0)), pose, follow);
                const stick = () => { p.deco = j + 1; renderPile(); item.remove(); item = null; };
                if (h) await jump(-side * 5, h, 800, k => { if (!item) return; if (k < .5) follow(); else { hold(gx, gy); stick(); } });
                else { follow(); await wait(t, 300); stick(); }
                await wait(t, 300);
            }
            done = true; savePiles();
            await walkTo(t, tx + side * (gap(22) + 8) - S / 2);
            setDir(-side); setA('cheer_sit'); bubble('⛄'); await wait(t, 2200);
            const head = luck('headfall', .35) && pileEl.querySelector('[data-id="' + p.id + '"] .pg-snowpart:nth-child(2)');
            if (head) {                                     // vừa khoe xong thì đầu người tuyết rụng → chim lắp lại
                const fall = head.animate([{ translate: '0 0', rotate: '0deg' }, { translate: side * 7 + 'px -2px', rotate: side * 40 + 'deg', offset: .35 }, { translate: side * 17 + 'px 19px', rotate: side * 200 + 'deg' }], { duration: 750, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' });
                try {
                    await wait(t, 750); flakes(tx + side * 17, env.ground - 4, 6); setA('dizzy'); bubble('?!'); await wait(t, 1500);
                    setA('look'); bubble('…'); await wait(t, 1100);
                    await crouch(t, 300); setA('jump'); fall.reverse(); await hop(t, px, env.ground, 750, 16); await land(t);
                    setA('watch'); await wait(t, 1200); bubble('♪'); await wait(t, 800);
                } finally { fall.cancel(); }
            }
        } finally {
            if (ball) ball.remove();
            pfy = env.ground; el.classList.remove('pg-moving'); place();
            if (item) item.remove();
            if (!done && MIND.piles.indexOf(p) >= 0) removePile(p.id);          // bị ngắt giữa chừng: dọn người tuyết dở dang
        }
    }
    async function starBonk(t, color) {                     // tung sao quá thẳng → rơi trúng đầu
        const f = prop(world, 'pg-fly', '<svg viewBox="0 0 10 10"><path d="' + STAR_D + '" fill="' + color + '"/></svg>');
        const x = px + S / 2 - 3.5, top = pfy - S;
        const at = (dx, y, r) => { f.style.transform = 'translate(' + (x + dx).toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + r.toFixed(0) + 'deg)'; };
        try {
            setA('wave'); await tween(t, 450, k => at(0, pfy - 12 - (pfy - 12) * Math.sin(k * Math.PI / 2), k * 360));
            setA('watch'); gaze(0, -2.2); await wait(t, 250);
            await tween(t, 350, k => at(0, (top + 1) * k * k, 360));
            gaze(0, 0); setA('dizzy'); bubble('!');
            await tween(t, 600, k => at(dir * 18 * k, top + (pfy - 7 - top) * k * k - Math.sin(Math.PI * k) * 8, 360 + 400 * k));
            await wait(t, 900); setA('scratch'); await wait(t, 1200);
        } finally { f.remove(); }
    }
    async function foldStar(t) {                            // 1 ngôi sao: dải giấy → thắt nút → quấn → bóp phồng
        const m = CFG.mind, dur = rnd(m.starMs[0], m.starMs[1]), c = STAR_COLORS[activePile(true).n % 6], split = [.18, .3, .34, .18];
        paperEl.style.setProperty('--pc', c);
        for (let s = 1; s <= 4; s++) { paperEl.dataset.s = s; await wait(t, dur * split[s - 1]); }
        paperEl.dataset.s = 0;
        if (luck('starfall', .08)) { await starBonk(t, c); setA('fold'); }
        let p = activePile(true); await toss(t, c, p);
        if (MIND.piles.indexOf(p) < 0 || p.n >= CFG.mind.pileMax) p = activePile(true);   // đống bị nổ giữa chừng / đã đầy
        p.n++; MIND.stars++; store.set('stars_' + MIND.day, MIND.stars); savePiles(); renderPile(p);
    }
    async function restSeq(t, why) {                        // chỉ khi cạn năng lượng (< CFG.mind.tired): ngồi gấp sao tới khi hồi sức
        if (perch) await leavePile(t); if (hiding) toGround(); else if (onRail || stairs) await descend(t);
        env = measure();
        if (why === 'tired') { setA('tired'); bubble('z'); await wait(t, 2400); }
        if (why !== 'resume' || !MIND.craft) { MIND.craft = Math.random() < .5 ? 'snow' : 'star'; MIND.snowBuilt = false; }   // 50/50: gấp sao hoặc đắp người tuyết
        const snow = MIND.craft === 'snow';
        if (!snow) await toPile(t);
        const t0 = Date.now(); MIND.resting = true;
        try {
            while (Date.now() - t0 < CFG.mind.restMax && MIND.energy < MIND.cap * CFG.mind.wake) {
                if (snow) {                                 // đắp 1 người tuyết rồi ngồi cạnh ngắm tới khi hồi sức
                    if (!MIND.snowBuilt) { await buildSnowman(t); MIND.snowBuilt = true; }
                    setA('sit'); await wait(t, 3000); continue;
                }
                await toPile(t);                            // đống đầy → sang bên cạnh xếp đống mới
                setA('fold'); await foldStar(t);
                const lp = MIND.piles[MIND.piles.length - 1];
                if (lp && lp.n >= CFG.mind.pileMax && !lp.ins) { lp.ins = true; setA('inspect'); bubble('★'); await wait(t, 1800); }   // đống vừa đầy: nheo mắt ngắm thành quả
            }
        } finally { MIND.resting = false; if (paperEl) paperEl.dataset.s = 0; }
        setA('stretch'); await wait(t, 1700); setA('idle');
    }

    /* Đi ngang subtitle: mỗi lần bước vào vùng chữ, 50% đi phía trước, 50% đi phía sau chữ */
    function zone() {
        if (subHold) return;                                // đang diễn hiệu ứng subtitle: lớp trước/sau do hiệu ứng tự giữ
        const s = env && env.sub; let inZ = false;
        if (s && !MIND.resting && !asleep) inZ = Math.min(pfy, s.b) - Math.max(pfy - S, s.t) > 2 && px + S > s.l && px < s.r;
        if (inZ) { if (subZ === null) subZ = Math.random() < .5 ? '-1' : ''; world.style.zIndex = subZ; }
        else if (subZ !== null) { subZ = null; world.style.zIndex = ''; }
    }

    /* ---------- Hành vi theo giờ & ngữ cảnh + cử chỉ nhỏ ----------
       Ngáp nhiều về tối · uống trà giờ nghỉ Pomodoro · đếm ngược 10 giây cuối phiên tập trung ·
       gãi đầu, giũ người, hắt hơi, đuổi bông tuyết, trượt bằng bụng (+ dấu chân mờ dần ở walkTo). */
    function lateness() {                                   // 0 trước 19h → 1 lúc 23h (sau nửa đêm vẫn 1): càng khuya càng buồn ngủ
        const n = new Date(), h = n.getHours() + n.getMinutes() / 60;
        return h >= 19 ? Math.min(1, (h - 19) / 4) : h < 5 ? 1 : 0;
    }
    function spray(x, y, n, sx, sy, drip) {                 // hạt tuyết/nước nhỏ văng ra từ (x,y); sx/sy: biên độ ngang/dọc (có dấu)
        for (let i = 0; i < n; i++) {
            const f = document.createElement('div'); f.className = 'pg-flake' + (drip ? ' pg-drip' : '');
            f.style.cssText = 'left:' + (x + rf(-3, 3)).toFixed(1) + 'px;top:' + (y + rf(-3, 3)).toFixed(1) + 'px;--dx:' + (sx * rf(.4, 1)).toFixed(1) + 'px;--dy:' + (sy + rf(-6, 8)).toFixed(1) + 'px';
            world.appendChild(f); setTimeout(() => f.remove(), 950);
        }
    }
    async function scratchSeq(t) {                          // gãi đầu: nghiêng đầu, cánh gãi liên hồi, hơi ngơ ngác
        setDir(Math.random() < .5 ? -1 : 1); bubble('?');
        setA('scratch'); await wait(t, rnd(2200, 3200)); setA('idle');
    }
    async function shakeSeq(t) {                            // giũ người: rung nhanh, tuyết bắn ra hai bên
        setA('shake');
        for (let i = 0; i < 3; i++) {
            await wait(t, 380); const cx = px + S / 2, y = pfy - 17;
            spray(cx - 9, y, 3, -20, -3); spray(cx + 9, y, 3, 20, -3);
        }
        setA('idle'); await wait(t, 300);
    }
    async function sneezeSeq(t) {                           // hắt hơi: ngửa đầu → "hắt xì!" (30% hắt hai cái)
        bubble('…'); setA('sneeze_pre'); await wait(t, 950);
        for (let i = Math.random() < .3 ? 2 : 1; i > 0; i--) {
            setA('sneeze'); bubble('Hắt xì!'); spray(px + S / 2 + dir * 8, pfy - 14, 5, dir * 22, 1, true);
            await wait(t, 700);
            if (i > 1) { setA('sneeze_pre'); await wait(t, 600); }
        }
        setA('idle'); await wait(t, 500);
    }
    const SNOW = '<svg viewBox="0 0 10 10"><path d="M5 .8V9.2M1.4 2.9L8.6 7.1M1.4 7.1L8.6 2.9" fill="none" stroke="#7cc4ea" stroke-width="1.1" stroke-linecap="round"/><circle cx="5" cy="5" r="1" fill="#fff" stroke="#7cc4ea" stroke-width=".6"/></svg>';
    async function snowChase(t) {                           // bông tuyết rơi lững lờ: chim ngước nhìn, chạy theo, nhảy lên đớp (60% trúng, 40% bị gió thổi đi)
        env = measure(); const e = env, gy = e.ground;
        if (gy < 34 || e.maxX - e.minX < 120) return;
        const lo = e.minX + S / 2 + 4, hi = e.maxX + S / 2 - 4;                      // vùng tâm chim đi được
        const fl = document.createElement('div'); fl.className = 'pg-snow'; fl.innerHTML = SNOW; world.appendChild(fl);
        const sd = Math.random() < .5 ? -1 : 1, fx0 = clamp(px + S / 2 + sd * rf(50, 140), lo, hi), xt = clamp(fx0 + rf(-35, 35), lo, hi);
        const yTop = 2, yEnd = Math.max(yTop + 10, gy - 20), D = rnd(3800, 4800);
        const miss = Math.random() < .4, off = miss ? (Math.random() < .5 ? -1 : 1) * rf(48, 80) : 0;
        let fx = fx0, fy = yTop, lastK = 0, anim = '', vx = 0, swAt = 0;
        const paint = ro => { fl.style.transform = 'translate(' + (fx - 4.5).toFixed(1) + 'px,' + (fy - 4.5).toFixed(1) + 'px) rotate(' + ro.toFixed(0) + 'deg)'; };
        try {
            paint(0); printX = px; bubble('!');
            await tween(t, D, k => {
                const dt = (k - lastK) * D / 1000; lastK = k;
                const m = k > .9 ? (k - .9) / .1 : 0;                                // 10% cuối: cơn gió thổi bông tuyết đi (nếu "hụt")
                fx = clamp(fx0 + (xt - fx0) * k + Math.sin(k * 11) * 9 + off * m * m * (3 - 2 * m), lo, hi);
                fy = yTop + (yEnd - yTop) * k; paint(k * 540);
                const dx = fx - (px + S / 2), vmax = 82 * (.65 + .55 * MIND.energy / 100), sp = Math.abs(vx);
                vx += (clamp(dx * 5, -vmax, vmax) - vx) * Math.min(1, dt * 9);        // vận tốc tỉ lệ khoảng cách + làm mượt → tới gần thì giảm tốc êm, không giật
                px = clamp(px + vx * dt, e.minX, e.maxX);
                if (anim && anim !== 'watch' && Math.abs(vx) > 8) footprint(vx > 0 ? 1 : -1);               // đuổi theo cũng để lại dấu chân
                if (Math.abs(vx) > 8 && Math.abs(dx) > 12 && (vx > 0 ? 1 : -1) !== dir) setDir(vx > 0 ? 1 : -1);
                const now = performance.now(); let want = anim || 'watch';           // 3 trạng thái chạy/đi/đứng ngước nhìn, có trễ + giữ tối thiểu 280ms để không chớp
                if (!anim) want = sp > 40 ? 'run' : sp > 10 ? 'walk' : 'watch';
                else if (now - swAt > 280) {
                    if (anim === 'run' && sp < 34) want = 'walk';
                    else if (anim === 'walk' && sp > 58) want = 'run';
                    else if (anim === 'walk' && sp < 6) want = 'watch';
                    else if (anim === 'watch' && sp > 16) want = 'walk';
                }
                if (want !== anim) { anim = want; swAt = now; el.style.setProperty('--wd', want === 'run' ? '.34s' : '.62s'); setA(want); }
                if (anim === 'watch') {                                              // ngước nhìn theo bông tuyết (không dùng lookAt để khỏi đổi hướng liên tục)
                    el.style.setProperty('--gx', (Math.min(1, Math.abs(dx) / 90) * 2.2).toFixed(2) + 'px');
                    el.style.setProperty('--gy', (clamp((fy - (pfy - S * .6)) / 70, -1, 1) * 1.3).toFixed(2) + 'px');
                }
                place();
            });
            if (Math.abs(fx - (px + S / 2)) < 14) {                                  // đớp trúng
                await crouch(t, 120); setA('jump'); const y0 = pfy, fx1 = fx, fy1 = fy;
                await tween(t, 560, k => {
                    pfy = y0 - Math.sin(Math.PI * k) * 10; place();
                    if (k < .5) { fx = fx1 + (px + S / 2 + dir * 4 - fx1) * k * 2; fy = fy1 + (pfy - 15 - fy1) * k * 2; paint(k * 720); }
                    else if (fl.parentNode) { fl.remove(); spray(px + S / 2 + dir * 6, pfy - 14, 3, dir * 10, -5); }
                });
                await land(t); bubble('♪'); setA('eat'); await wait(t, 900);
            } else {                                                                 // hụt: bông tuyết rơi xuống đất, chim ra ngửi rồi tan
                bubble('!'); await crouch(t, 100); setA('jump'); const y0 = pfy;
                await tween(t, 520, k => { pfy = y0 - Math.sin(Math.PI * k) * 9; place(); });
                await land(t);
                const fy0 = fy; await tween(t, 450, k => { fy = fy0 + (gy - 4 - fy0) * k; paint(540 + k * 90); });
                setA('look'); await wait(t, 700);
                await walkTo(t, fx - S / 2); setA('inspect');
                fl.style.transition = 'opacity 1s'; fl.style.opacity = 0; await wait(t, 1300); bubble('?');
            }
            setA('idle');
        } finally { fl.remove(); }
    }
    async function bellySlide(t) {                          // trượt bằng bụng: chạy đà → lao người → trượt dài chậm dần để lại vệt → đứng dậy giũ tuyết
        env = measure(); const e = env, dR = e.maxX - px, dL = px - e.minX;
        let d = dR >= dL ? 1 : -1; if (Math.min(dR, dL) >= 170 && Math.random() < .5) d = -d;
        if ((d > 0 ? dR : dL) < 150) return;
        setDir(d); await walkTo(t, px + d * 36, null, null, true);                  // chạy đà
        const room = d > 0 ? e.maxX - px : px - e.minX, L = Math.min(rf(100, 170), room - 16);
        if (L < 50) { setA('idle'); return; }
        await crouch(t, 110); setA('belly');
        await hop(t, px + d * 10, pfy, 170, 6);                                     // lao người xuống
        const xs = px; let sp = 0;
        const tr = document.createElement('div'); tr.className = 'pg-trail';        // vệt trượt: dài ra dần theo chim, trượt xong mới mờ đi
        tr.style.cssText = 'left:' + (xs + S / 2).toFixed(1) + 'px;width:0;top:' + (pfy - 2).toFixed(1) + 'px';
        stairsEl.appendChild(tr); setTimeout(() => tr.remove(), 9000);
        try {
            await tween(t, rnd(1100, 1500), k => {
                const q = 1 - (1 - k) * (1 - k);                                     // chậm dần
                px = xs + d * L * q; place();
                tr.style.left = (Math.min(xs, px) + S / 2).toFixed(1) + 'px'; tr.style.width = Math.abs(px - xs).toFixed(1) + 'px';
                if (k - sp > .12 && k < .85) { sp = k; spray(px + S / 2 - d * 10, pfy - 3, 2, -d * 12, -5); }
            });
        } finally { void tr.offsetWidth; tr.style.transition = 'opacity 3.5s ease-out'; tr.style.opacity = 0; setTimeout(() => tr.remove(), 3700); }
        await wait(t, 350); await land(t);
        if (Math.random() < .6) await shakeSeq(t); else { setA('stretch'); await wait(t, 1700); }
        setA('idle');
    }
    function startTea() {                                   // vào giờ nghỉ, ăn mừng xong vài giây là pha trà ngay (không chờ tới lượt chọn hành vi)
        if (!MIND.brk || Date.now() < MIND.teaAt || asleep || demoing || gazing || fishing || counting || MIND.resting || document.hidden || !el) return;
        run(async t => { await teaSeq(t); await life(t); });
    }
    async function teaSeq(t) {                              // giờ nghỉ Pomodoro: ngồi hai cánh ôm cốc trà, nhấp từng ngụm
        const P = CFG.pomo;
        MIND.teaAt = Date.now() + rnd(P.teaAgainMs[0], P.teaAgainMs[1]);            // nghỉ dài → ~2 phút sau pha thêm ly nữa
        await settle(t); if (hiding) toGround();
        setA('sit'); await wait(t, 500);
        setA('tea'); await wait(t, rnd(P.teaMs[0], P.teaMs[1]));
        bubble('ah~'); setA('sit'); await wait(t, 1400); setA('idle'); await wait(t, 600);
    }

    /* Pomodoro: đọc chữ mm:ss trong #pomo-root để đếm ngược 10 giây cuối phiên tập trung */
    let counting = false, timeEl = null, timeTry = 0;
    function pomoLeft() {                                   // số giây còn lại của phiên; null nếu không đọc được
        const pr = $('pomo-root'); if (!pr) return null;
        const txt = n => n && n.isConnected ? n.textContent.replace(/\s+/g, '') : '';
        const ok = n => /^\d{1,3}:[0-5]\d$/.test(txt(n));
        if (!ok(timeEl)) {
            timeEl = null; const now = Date.now(); if (now < timeTry) return null;
            const sel = CFG.pomo.timeSel && pr.querySelector(CFG.pomo.timeSel);
            if (ok(sel)) timeEl = sel;
            else {                                          // tự dò: phần tử đang hiện có chữ mm:ss, ưu tiên cỡ chữ lớn nhất
                const fs = n => parseFloat(getComputedStyle(n).fontSize) || 0;
                timeEl = [].slice.call(pr.querySelectorAll('*')).filter(n => n.getClientRects().length && ok(n))
                    .sort((a, b) => fs(b) - fs(a) || a.querySelectorAll('*').length - b.querySelectorAll('*').length)[0] || null;
            }
            if (!timeEl) { timeTry = now + 3000; return null; }
        }
        const m = txt(timeEl).split(':'); return +m[0] * 60 + +m[1];
    }
    function pomoTick() {                                   // mỗi giây (từ mindTick): sắp hết phiên tập trung → bắt đầu đếm ngược
        if (counting || MIND.mode !== 'focus' || asleep || demoing || gazing || document.hidden || !el) return;
        const s = pomoLeft(); if (s != null && s >= 1 && s <= CFG.pomo.countdown) countdown();
    }
    function countdown(test) {                              // test = true: đếm giả 10→1 không cần Pomodoro
        if (counting) return; counting = true;
        const t0 = Date.now(), src = test ? () => 10 - Math.floor((Date.now() - t0) / 1000) : pomoLeft;
        run(async t => {
            try {
                if (perch) await leavePile(t); if (hiding) toGround(); else if (onRail || stairs) await descend(t);
                setA('count'); delete el.dataset.hot; let last = 99;
                for (;;) {
                    const s = src();
                    if (s == null || s < 1 || s > CFG.pomo.countdown + 1 || (!test && MIND.mode !== 'focus')) break;
                    if (s !== last) { last = s; bubble(String(s), s <= 3 ? 'urgent' : ''); if (s <= 3) el.dataset.hot = 1; }
                    await wait(t, 120);
                }
            } finally { counting = false; if (el) delete el.dataset.hot; }
            setA('idle'); await life(t);
        });
    }
    /* ---------- Hành vi với subtitle: chui qua khe · ngồi tựa chữ · tuyết đọng trên chữ ----------
       subHold = true trong lúc diễn → zone() không tự đổi lớp trước/sau chữ; finally luôn trả chữ + lớp + clip về như cũ. */
    const ease3 = k => k * k * (3 - 2 * k);
    const setPlane = v => { subZ = v; world.style.zIndex = v; };
    const subEnd = () => { SubFx.end(); subHold = false; if (world) { world.style.clipPath = ''; zone(); } };
    const subOK = () => {
        const bad = CFG.reduced ? 'đang bật giảm chuyển động' : !Phys.ok ? 'trình duyệt không hỗ trợ translate/scale riêng' : (onRail || hiding || perch) ? 'chim đang không đứng dưới đất (trên pill / núp / trên đống sao)'
            : !(env && env.sub) ? 'không đo được vùng subtitle' : env.sub.e - env.sub.l < 130 ? 'subtitle ngắn hơn 130px (' + Math.round(env.sub.e - env.sub.l) + 'px)' : env.maxX - env.minX < 140 ? 'đường đi quá hẹp' : '';
        if (bad) SubFx.why(bad);
        return !bad;
    };

    async function slipSeq(t) {                             // chui qua khe chữ: dừng một nhịp → vế phải subtitle (chữ + ✨) trượt sang phải mở khe → nhún bước qua sang lớp bên kia → vế phải trượt về
        env = measure(); if (!subOK() || !SubFx.begin()) return;
        const s = env.sub, G = S + 10; subHold = true;
        try {
            if (SubFx.reach() + G > env.nav.l - 8) return void SubFx.why('không đủ chỗ bên phải để đẩy chữ sang (' + Math.round(env.nav.l - 8 - SubFx.reach()) + 'px < ' + G + 'px)');
            const y0 = pfy - S, ok = SubFx.split().filter(p => {                              // khe nằm giữa 2 chữ, trên dòng ngang tầm chim, chim đứng giữa khe vẫn trong vùng đi được
                const pc = p.x + G / 2; return Math.min(p.a.b, pfy) - Math.max(p.a.t, y0) > 0 && pc >= env.minX + S / 2 + 30 && pc <= env.maxX + S / 2 - 30;
            });
            if (!ok.length) return void SubFx.why('không có khe nào giữa hai chữ phù hợp');
            const sp = ok[rnd(0, ok.length - 1)], pcx = sp.x + G / 2; let d = Math.random() < .5 ? 1 : -1;   // pcx: tâm khe SAU khi mở · sp.x: dấu cách giữa 2 từ (trước khi mở)
            const exit = pcx + d * (S + 14); if (exit > env.maxX + S / 2 || exit < env.minX + S / 2) d = -d;
            await walkTo(t, clamp(sp.x - d * 52, env.minX + S / 2, env.maxX + S / 2) - S / 2);
            const from = world.style.zIndex === '-1' ? '-1' : '', to = from === '-1' ? '' : '-1'; subZ = from;   // lớp ĐANG có: không bao giờ đổi lớp khi chim chưa dãn chữ — lớp chỉ đổi đúng 1 lần, ở đỉnh cú nhảy
            await walkTo(t, sp.x - S / 2); setDir(d); setA('watch'); gaze(d * 2.2, -.3); await wait(t, 380); gaze(0, 0);   // đứng ngay dấu cách giữa 2 từ, dừng một nhịp
            SubFx.open(sp.x, G, pfy - S, pfy);                                                  // tách từ: vế phải trượt đi…
            const xa = px; setDir(1); el.style.setProperty('--wd', '.5s'); setA('walk');          // …chim nhích vào giữa khe cùng lúc, như đang tự tách chữ để chui qua
            await tween(t, 520, k => { px = xa + (G / 2) * ease3(k); place(); });
            setA('idle'); setDir(d); await wait(t, 140);
            setA('crouch'); await wait(t, 130); setA('jump');                                   // nhún, bước qua khe: đổi lớp đúng lúc ở đỉnh (khe trống nên không thấy giật)
            const yb = pfy; let flipped = false;
            await tween(t, 380, k => { pfy = yb - Math.sin(Math.PI * k) * 9; if (!flipped && k > .45) { flipped = true; setPlane(to); SubFx.close(); } place(); });   // vừa đổi lớp xong là chữ bắt đầu thu lại
            pfy = yb; place(); await land(t);
            await wait(t, 560);                                                                 // đứng yên chờ chữ thu lại hẳn rồi mới di chuyển
            setDir(d); el.style.setProperty('--wd', '.4s'); setA('walk');
            const x0 = px; await tween(t, 640, k => { px = x0 + d * (S + 14) * (1 - (1 - k) * (1 - k)); place(); });
            setA('idle'); setDir(-d); setA('watch'); await wait(t, 950);                        // ngoái lại nhìn câu trượt về chỗ cũ
        } finally { subEnd(); }
    }

    async function leanSeq(t) {                             // ngồi tựa lên một chữ: ngồi sát chữ, nghiêng dựa vào → chữ nhún xuống theo sức nặng, nảy lại
        env = measure(); if (!subOK() || !SubFx.begin()) return;
        subHold = true;
        try {
            const c = SubFx.words().filter(w => Math.min(w.b, pfy) - Math.max(w.t, pfy - S) > 6 && w.r - w.l >= 22);
            if (!c.length) return void SubFx.why('không có chữ nào nằm ngang tầm chim để tựa');
            const w = c[rnd(0, c.length - 1)], cx = (w.l + w.r) / 2; setPlane('');
            await walkTo(t, cx - S / 2); setA('sit'); await wait(t, 600);
            setA('nap_lean'); SubFx.kickY(w, 110); await wait(t, 650);                         // dựa vào: chữ lún xuống rồi nảy
            for (let i = 0; i < 2; i++) { SubFx.kickY(w, 55); await wait(t, 760); }              // mỗi nhịp thở lại nhấn nhẹ
            setA('m_getup'); SubFx.kickY(w, -70); await wait(t, 600);                          // đứng dậy: chữ bật lên một chút
        } finally { subEnd(); }
    }

    function snowCap(el) {                                  // lớp tuyết ôm sát hình dáng chữ: vẽ chính từ đó lên canvas ẩn → lấy đường viền trên của từng cột → tuyết đọng dọc theo đường đó
        const r = el.getBoundingClientRect(), W = Math.max(8, Math.ceil(r.width)), Hh = Math.max(8, Math.ceil(r.height)), D = 2, PAD = 9;
        const cs = getComputedStyle(el), m = document.createElement('canvas'); m.width = W * D; m.height = Hh * D;
        const c = m.getContext('2d', { willReadFrequently: true }); if (!c) return null;
        c.scale(D, D); c.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
        if ('letterSpacing' in c && cs.letterSpacing && cs.letterSpacing !== 'normal') c.letterSpacing = cs.letterSpacing;
        const tm = c.measureText('Hg'), fa = tm.fontBoundingBoxAscent || tm.actualBoundingBoxAscent, fd = tm.fontBoundingBoxDescent || tm.actualBoundingBoxDescent || 0;
        c.textBaseline = 'alphabetic'; c.fillStyle = '#000'; c.fillText(el.textContent, 0, (Hh - (fa + fd)) / 2 + fa);   // cùng căn giữa theo line-height như trên trang
        let data; try { data = c.getImageData(0, 0, W * D, Hh * D).data; } catch (e) { return null; }
        const top = []; for (let x = 0; x < W; x++) {                                           // đỉnh chữ (kể cả dấu thanh) ở từng cột
            let v = Infinity; for (let y = 0; y < Hh * D && v === Infinity; y++) for (let k = 0; k < D; k++) if (data[(y * W * D + x * D + k) * 4 + 3] > 70) { v = y / D; break; }
            top.push(v);
        }
        const R = 3, at = (a, i) => a[clamp(i, 0, W - 1)];
        const surf = top.map((_, x) => { let mn = Infinity; for (let d = -R; d <= R; d++) mn = Math.min(mn, at(top, x + d)); return mn; });   // mặt đỡ: tuyết nằm trên các đỉnh, không lọt vào khe hẹp giữa các nét
        const sm = surf.map((v, x) => { if (v === Infinity) return v; let sum = 0, n = 0; for (let d = -2; d <= 2; d++) { const u = at(surf, x + d); if (u !== Infinity) { sum += u; n++; } } return sum / n; });
        const lineTop = Math.min.apply(null, sm), lowCut = (parseFloat(cs.fontSize) || 14) * .65;   // cột thấp hơn đỉnh từ quá nhiều (dấu phẩy, nét đuôi) không giữ được tuyết
        const ph1 = rf(0, 6.28), ph2 = rf(0, 6.28), Tmax = rf(3.4, 4.8);
        let T = sm.map((v, x) => {
            if (v === Infinity || v - lineTop > lowCut) return 0;
            const a = at(sm, x - 2), b = at(sm, x + 2), slope = a !== Infinity && b !== Infinity ? Math.abs(a - b) / 4 : 0;
            const flat = clamp(1.25 - slope * 1.1, 0, 1), n = .76 + .24 * (.6 * Math.sin(x * .5 + ph1) + .4 * Math.sin(x * .21 + ph2));   // nét dốc đứng giữ được ít tuyết · độ dày gợn nhẹ tự nhiên
            return Tmax * flat * n * Math.min(1, (x + 1) / 4, (W - x) / 4);
        });
        T = T.map((_, x) => { let sum = 0, n = 0; for (let d = -2; d <= 2; d++) { sum += at(T, x + d); n++; } return sum / n; });
        const cv = document.createElement('canvas'); cv.className = 'pg-wsnow'; cv.width = (W + 2) * D; cv.height = (Hh + PAD) * D;
        cv.style.width = (W + 2) + 'px'; cv.style.height = (Hh + PAD) + 'px'; cv.style.left = '-1px'; cv.style.top = (-PAD) + 'px';
        const g2 = cv.getContext('2d');
        function draw(g) {                                  // g: 0 → 1 độ dày tuyết
            g2.setTransform(D, 0, 0, D, 0, 0); g2.clearRect(0, 0, W + 2, Hh + PAD);
            let run = [];
            const flush = () => {
                if (run.length > 1) {
                    g2.beginPath(); g2.moveTo(run[0][0], run[0][1]);
                    for (let i = 1; i < run.length - 1; i++) g2.quadraticCurveTo(run[i][0], run[i][1], (run[i][0] + run[i + 1][0]) / 2, (run[i][1] + run[i + 1][1]) / 2);
                    g2.lineTo(run[run.length - 1][0], run[run.length - 1][1]);
                    for (let i = run.length - 1; i >= 0; i--) g2.lineTo(run[i][0], run[i][2]);       // đáy bám đúng mặt chữ
                    g2.closePath();
                    let y0 = Infinity, y1 = -Infinity; run.forEach(p => { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[2]); });
                    const gr = g2.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.55, '#f1f8fd'); gr.addColorStop(1, '#cfe6f6');
                    g2.fillStyle = gr; g2.fill();
                    g2.lineWidth = .7; g2.strokeStyle = 'rgba(125,190,230,.7)'; g2.stroke();
                }
                run = [];
            };
            for (let x = 0; x < W; x++) {
                const th = T[x] * g;
                if (sm[x] !== Infinity && th > .2) run.push([x + 1, sm[x] + PAD - th, sm[x] + PAD + .7]); else flush();
            }
            flush();
        }
        return { cv, draw };
    }

    async function snowWordSeq(t) {                         // tuyết đọng trên đầu chữ rồi bị giũ rơi
        env = measure(); if (!subOK()) return; if (env.ground < 34) return void SubFx.why('header quá thấp (' + Math.round(env.ground) + 'px)'); if (!SubFx.begin()) return;
        subHold = true; let pile = null; const crumbs = [];
        try {
            const c = SubFx.words().filter(w => w.r - w.l >= 24); if (!c.length) return void SubFx.why('không có chữ đủ rộng');
            const w = c[rnd(0, c.length - 1)], cx = (w.l + w.r) / 2;
            const fl = document.createElement('div'); fl.className = 'pg-snow'; fl.innerHTML = SNOW; world.appendChild(fl); crumbs.push(fl);
            await tween(t, 1300, k => { fl.style.transform = 'translate(' + (cx - 4.5 + Math.sin(k * 9) * 7 * (1 - k)).toFixed(1) + 'px,' + (2 + (w.t - 6) * k).toFixed(1) + 'px) rotate(' + (k * 480).toFixed(0) + 'deg)'; });
            fl.remove();
            const cap = snowCap(w.el); if (!cap) return void SubFx.why('không dựng được hình chữ để đọng tuyết');
            pile = cap.cv; w.el.appendChild(pile); cap.draw(0);
            SubFx.kickY(w, 35); setA('look'); await tween(t, 1500, k => cap.draw(1 - Math.pow(1 - k, 2.2))); cap.draw(1);   // tuyết đọng dần theo đúng hình chữ · chim ngước nhìn
            await walkTo(t, cx - S / 2); setDir(cx >= px + S / 2 ? 1 : dir); setA('crouch'); await wait(t, 160); setA('jump');
            const y0 = pfy; let bumped = false;
            await tween(t, 420, k => { pfy = y0 - Math.sin(Math.PI * k) * 11; if (!bumped && k > .45) { bumped = true; SubFx.kickY(w, -150); SubFx.words().forEach(o => { if (o !== w && Math.abs((o.l + o.r) / 2 - cx) < 60) SubFx.kickY(o, -45); }); } place(); });
            pfy = y0; place();                                                                  // húc lên: chữ giật, tuyết vỡ vụn rơi xuống
            const wr = world.getBoundingClientRect();
            for (let i = 0; i < 6; i++) {
                const cr = document.createElement('div'); cr.className = 'pg-crumb'; world.appendChild(cr); crumbs.push(cr);
                const x = w.l + (w.r - w.l) * (i + .5) / 6, dx = rf(-14, 14);
                cr.animate([{ transform: 'translate(' + x + 'px,' + (w.t - 1) + 'px)', opacity: 1 }, { transform: 'translate(' + (x + dx) + 'px,' + (env.ground - 3) + 'px)', opacity: .9, offset: .8 }, { transform: 'translate(' + (x + dx) + 'px,' + (env.ground - 3) + 'px)', opacity: 0 }], { duration: rnd(520, 760), easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' });
            }
            pile.style.transition = 'opacity .12s'; pile.style.opacity = 0;
            await land(t); setA('shake'); await wait(t, 750);
        } finally { crumbs.forEach(n => { try { n.remove(); } catch (e) {} }); if (pile) pile.remove(); subEnd(); }
    }

    /* ---------- Pill: lún theo chim · bạt lò xo · cưỡi pill · ngồi thả chân ----------
       Pill chỉ bị dịch/co bằng `translate`+`scale` tạm (lớp Phys) và vòng gợn sóng vẽ đè lên; khi xong mọi thứ trả về như cũ. */
    function pillRipple(x, h) {                             // gợn sóng như mặt nước lan ra từ chỗ chim chạm pill (cắt theo viền bo của pill)
        if (CFG.reduced || !pillEl || !world) return;
        const wr = world.getBoundingClientRect(), r = pillEl.getBoundingClientRect(); if (r.width < 8) return;
        const box = document.createElement('div'); box.className = 'pg-ripbox';
        box.style.cssText = 'left:' + (r.left - wr.left) + 'px;top:' + (r.top - wr.top) + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
        const amp = clamp(h / 30, .35, 1.3), cx = x - (r.left - wr.left);
        for (let i = 0; i < 3; i++) {
            const ring = document.createElement('i'); ring.className = 'pg-rip'; ring.style.left = cx + 'px'; box.appendChild(ring);
            ring.animate([{ transform: 'translate(-50%,0) scale(.25,.35)', opacity: .8 * Math.min(1, amp + .2) }, { transform: 'translate(-50%,0) scale(' + (2.6 + amp * 1.8).toFixed(2) + ',' + (1.1 + amp * .4).toFixed(2) + ')', opacity: 0 }],
                { duration: 620 + i * 90, delay: i * 130, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
        }
        if (el && el.parentNode === world) world.insertBefore(box, el); else world.appendChild(box);
        setTimeout(() => box.remove(), 1300);
    }
    function pillPress(h, rip) {                            // chim chạm/đạp xuống pill: pill lún tỉ lệ độ cao, nảy lại bằng lò xo, chim bám theo mặt pill
        if (!Phys.ok || CFG.reduced || !pillEl) return;
        Phys.press(pillEl, h);
        const P = env && env.pill; if (P && Math.abs(pfy - env.rail) < 3) Phys.stand({ el: pillEl, kind: 'pill', y: pfy, l: P.l, r: P.r });
        if (rip) pillRipple(px + S / 2, h);
    }
    async function leavePill(t) {                           // nhún lấy đà (pill lún) rồi nhảy xuống đất, pill nảy lên theo
        env = measure(); const P = env.pill, d = px + S / 2 < P.l + P.w / 2 ? -1 : 1;
        setDir(d); setA('crouch'); pillPress(16, false); await wait(t, 150);
        setA('jump'); const tx = clamp(d < 0 ? P.l - S - 6 : P.r + 6, env.minX, env.maxX);
        await hop(t, tx, env.ground, 560, 16);
        onRail = false; railSig = null; dismissStairs(false); rot = 0; pfy = env.ground; place(); await land(t); setA('idle');
    }

    async function trampolineSeq(t, P) {                    // bạt lò xo: nhảy liên tiếp trên pill, mỗi lần cao hơn, pill lún sâu hơn và nhún theo nhịp
        if (CFG.reduced || !Phys.ok) return;
        const rail = pfy, hmax = Math.min(40, rail - S - 3); if (hmax < 12) return;
        const n = rnd(4, 6); let h = 6;
        for (let i = 0; i < n; i++) {
            setA('crouch'); pillPress(h * 1.2 + 4, false); await wait(t, i ? 90 : 170);          // chim đạp xuống: pill lún
            setA('jump');
            await tween(t, 2 * Math.sqrt(2 * h / Phys.P.g) * 1000, k => { pfy = rail - 4 * h * k * (1 - k); place(); });   // parabola đúng trọng lực
            pfy = rail; place(); pillPress(h * 3.4 + 10, true);                                   // chạm pill: lún sâu theo độ cao + gợn sóng
            h = Math.min(hmax, h * 1.5 + 3);
        }
        setA('land'); await wait(t, 400); setA('idle'); await wait(t, 300);
    }

    async function dangleSeq(t, P) {                        // ngồi thả chân: ngồi sát mép pill, hai chân buông xuống mặt pill đung đưa
        if (CFG.reduced) return;
        const lo = P.l, hi = P.r - S, left = Math.random() < .5, tx = left ? lo + rf(3, 14) : hi - rf(3, 14);
        await walkTo(t, tx, lo, hi); setDir(left ? -1 : 1);
        await crouch(t, 120); setA('sit'); pillPress(7, true); await wait(t, 380);              // ngồi phịch xuống: pill lún nhẹ + gợn sóng
        setA('dangle'); await wait(t, rnd(3800, 5600));
        setA('m_getup'); await wait(t, 650); setA('idle');
    }

    const canRide = () => onRail && !hiding && !CFG.reduced && Phys.ok && env && env.pillOk && env.pill && Math.abs(pfy - env.rail) < 3 && px + S / 2 >= env.pill.l - 2 && px + S / 2 <= env.pill.r + 2;
    function startRide() {                                  // người dùng đổi tab khi chim đang đứng trên pill → chim bị chở theo
        const old = env.pill, wr = world.getBoundingClientRect(), nr = navEl.getBoundingClientRect();
        const m = /translate\(\s*(-?[\d.]+)px/.exec(pillEl.style.transform || ''), wv = parseFloat(pillEl.style.width);
        const dest = m && wv ? { c: nr.left - wr.left + parseFloat(m[1]) + wv / 2 } : null;   // tâm pill sau khi trượt xong (để ước lượng độ xa)
        const info = { oldC: old.l + old.w / 2, off: clamp(px + S / 2 - (old.l + old.w / 2), -old.w / 2, old.w / 2), dest };
        clearClip(); dismissStairs(false);
        run(async t => { await rideSeq(t, info); await life(t); });
    }
    async function rideSeq(t, info) {
        const g = Phys.P.g, DUR = 420, TAIL = 650;
        const live = () => { const w = world.getBoundingClientRect(), r = pillEl.getBoundingClientRect(); return { c: (r.left + r.right) / 2 - w.left, w: r.width, t: r.top - w.top }; };
        env = measure();
        const dist = info.dest ? Math.abs(info.dest.c - info.oldC) : 0;
        const willFall = Math.random() < clamp((dist - 100) / 300, 0, .85), fallK = rf(.4, .75);     // pill trượt càng xa càng dễ té
        let off = info.off, ang = 0, av = 0, prev = live().c, v = 0, lost = false;
        setA('ride');
        await new Promise((res, rej) => {
            const s0 = vnow(); let last = s0;
            (function f() {
                if (t.dead) return rej(ABORT);
                const now = vnow(), dt = Math.min(.04, (now - last) / 1000) || .016, L = live(), ms = now - s0; last = now;
                v = (L.c - prev) / dt; prev = L.c;                                               // vận tốc tâm pill
                const lim = Math.max(0, L.w / 2 - S / 2 - 3); off = clamp(off, -lim, lim);
                px = L.c + off - S / 2; pfy = Math.min(env.ground, Math.max(L.t, 2 + S));
                av += (-140 * (ang - clamp(-v * .033, -26, 26)) - 7 * av) * dt; ang += av * dt; rot = ang;   // nghiêng ngược chiều chạy, lò xo yếu → lắc qua lắc lại (loạng choạng)
                place();
                if (willFall && ms > fallK * DUR) { lost = true; return res(); }
                if (ms > DUR + TAIL) return res();
                requestAnimationFrame(f);
            })();
        });
        if (lost) {                                         // mất thăng bằng: văng theo đà của pill, xoay vòng, rơi xuống đất
            let vx = clamp(v * .6, -380, 380), vy = -110; const spin = (vx >= 0 ? 1 : -1) * rf(520, 780);
            setA('dizzy'); bubble('!'); onRail = false; railSig = null;
            await new Promise((res, rej) => {
                let last = vnow();
                (function f() {
                    if (t.dead) return rej(ABORT);
                    const now = vnow(), dt = Math.min(.04, (now - last) / 1000) || .016; last = now;
                    vy += g * dt; pfy += vy * dt; px = clamp(px + vx * dt, env.minX, env.maxX); rot += spin * dt; place();
                    if (pfy >= env.ground) return res();
                    requestAnimationFrame(f);
                })();
            });
            pfy = env.ground; rot = 0; place(); await land(t); setA('dizzy'); await wait(t, 1100); setA('idle'); return;
        }
        rot = 0; env = measure(); railSig = pillSig(); const P = env.pill;                     // giữ được thăng bằng: đứng lại trên pill mới
        px = clamp(px, P.l, Math.max(P.l, P.r - S)); pfy = env.rail; place();
        setA('wave'); await wait(t, 1100); setA('idle'); await wait(t, 500);                   // thở phào rồi nhảy xuống
        await leavePill(t);
    }

    async function pillTest(t, what, climb) {               // dùng cho act(): đưa chim lên pill rồi chạy hành vi — climb=true: dựng thang + leo (như thật); mặc định: nhảy thẳng lên
        env = measure(); const P = env.pill;
        if (CFG.reduced || !Phys.ok || !env.pillOk || P.w < S + 6 || env.ground - env.rail < 12) return void console.info('[PenguinPet] không thử được: pill chưa sẵn sàng / quá thấp / đang giảm chuyển động');
        if (climb && !onRail) {
            if (!env.climb) return void console.info('[PenguinPet] không dựng được thang để leo: cửa sổ quá hẹp / pill quá bé / không đủ chỗ cạnh pill');
            return buildAndClimb(t, what);
        }
        if (!onRail) {
            dismissStairs(true); await walkTo(t, P.l + P.w / 2 - S / 2, 0, 1e5); await crouch(t, 130); setA('jump');
            await hop(t, px, env.rail, 560, 16); onRail = true; railSig = pillSig(); pillPress(14, true); setA('idle'); await wait(t, 450);
        }
        await what(t, env.pill);
    }
    const bounceAct = async t => { await pillTest(t, trampolineSeq); if (onRail) await leavePill(t); };
    const dangleAct = async t => { await pillTest(t, dangleSeq, true); if (onRail && !stairs) await leavePill(t); };
    const rideAct = async t => { await pillTest(t, async t => { console.info('[PenguinPet] chim đang đứng trên pill — hãy đổi tab để thử cưỡi pill (chờ tối đa 25 giây)'); setA('look'); await wait(t, 25000); }, true); if (onRail && !stairs) await leavePill(t); };

    /* ---------- Khối khác: tưới icon mầm cây · đẩy bánh răng cài đặt ---------- */
    const blockOK = () => !CFG.reduced && !onRail && !hiding && !perch && env && pfy >= env.ground - 1;
    const CAN_X = 21.2, CAN_Y = 21.8;                       // vòi bình tưới (khi tilt) cách tâm chim / chân chim bao nhiêu px
    async function waterSeq(t) {                            // chim tưới nước: nước vẩy thành vòng cung rơi lên mầm → mầm phồng dần → nảy một nhịp
        env = measure(); if (!blockOK()) return void SubFx.why('chim đang không đứng dưới đất / đang giảm chuyển động');
        const ic = env.icon, icEl = header.querySelector('.greet-icon');
        if (!ic || !icEl || ic.w < 8) return void SubFx.why('không thấy icon mầm cây');
        const d = -1, tx = ic.r + 14 - 14 - d * CAN_X;      // đứng bên phải icon, vòi bình ở cách mép phải icon ~14px
        if (tx > env.maxX) return void SubFx.why('không đủ chỗ bên phải icon');
        const parts = [], G = 620; let grow = null; const o0 = icEl.style.transformOrigin;
        try {
            await walkTo(t, tx, 0, 1e5); setDir(d); setA('idle'); await wait(t, 200);
            setA('water'); await wait(t, 650);                                                  // giơ cánh, nghiêng bình
            const sx = px + S / 2 + d * CAN_X, sy = pfy - CAN_Y, DUR = 2300; let acc = 0, kp = 0;
            icEl.style.transformOrigin = '50% 92%';
            grow = icEl.animate([{ scale: 1 }, { scale: 1.22 }], { duration: DUR + 300, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });   // mầm phồng dần
            const TAIL = 600;   // thêm thời gian cho giọt cuối bay tới mầm (dài hơn tau tối đa .56s)
            await tween(t, DUR + TAIL, k => {
                const now = k * (DUR + TAIL), dt = (now - kp) / 1000; kp = now;
                if (now <= DUR) acc += dt * 30;                                                 // hết DUR thì ngừng vẩy
                while (acc >= 1) {                                                              // vẩy nước: mỗi giọt bay theo vòng cung chạm đúng một điểm trên mầm
                    acc -= 1;
                    const T = { x: ic.l + ic.w * rf(.3, .75), y: ic.t + ic.h * rf(.25, .8) }, tau = rf(.38, .56);
                    const dr = document.createElement('i'); dr.className = 'pg-drop'; world.appendChild(dr);
                    parts.push({ dr, x: sx, y: sy, vx: (T.x - sx) / tau + rf(-6, 6), vy: (T.y - sy) / tau - .5 * G * tau, life: tau });
                }
                for (let i = parts.length - 1; i >= 0; i--) {
                    const p = parts[i]; p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
                    if (p.life <= 0) { if (Math.random() < .35) topFlakes(p.x, p.y, 1, true); p.dr.remove(); parts.splice(i, 1); }
                    else p.dr.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
                }
            });
            grow.cancel(); grow = null;
            icEl.animate([{ scale: 1.22 }, { scale: .92, offset: .32 }, { scale: 1.07, offset: .62 }, { scale: .99, offset: .84 }, { scale: 1 }], { duration: 720, easing: 'ease-out' });   // nảy một nhịp
            setA('watch'); gaze(-1.6, -1); await wait(t, 1000); gaze(0, 0); setA('idle');
        } finally { if (grow) grow.cancel(); icEl.style.transformOrigin = o0; parts.forEach(p => p.dr.remove()); }
    }

    async function gearSeq(t) {                             // đẩy bánh răng: đứng dưới nút ⚙, nhún nhảy lên chạm vào → bánh răng quay vài vòng rồi chậm dần
        env = measure(); if (!blockOK()) return void SubFx.why('chim đang không đứng dưới đất / đang giảm chuyển động');
        const btn = document.getElementById('settings-btn'), gi = btn && btn.querySelector('i');
        if (!btn || !gi) return void SubFx.why('không thấy nút cài đặt');
        const wr = world.getBoundingClientRect(), r = btn.getBoundingClientRect(), gr = gi.getBoundingClientRect();
        if (r.width < 8 || r.height < 8 || gr.width < 4) return void SubFx.why('nút cài đặt đang ẩn');
        const gx = gr.left + gr.width / 2 - wr.left, gy = gr.top + gr.height / 2 - wr.top;
        if (gx - S / 2 < env.minX || gx - S / 2 > env.maxX) return void SubFx.why('nút cài đặt nằm ngoài vùng chim đi tới được');
        let spin = null, nud = null;
        try {
            await walkTo(t, gx - S / 2); setDir(gx > px + S / 2 ? 1 : -1); setA('look'); await wait(t, 600);   // đứng dưới nút, ngước nhìn
            const y0 = pfy, h = clamp(y0 - S - gy + 8, 14, 30), T = 2 * Math.sqrt(2 * h / Phys.P.g) * 1000; let hit = false;
            await crouch(t, 150); setA('jump');
            await tween(t, T, k => {
                pfy = y0 - 4 * h * k * (1 - k); place();
                if (!hit && k > .46) {                                                           // tới đỉnh: cánh chạm vào bánh răng
                    hit = true;
                    spin = gi.animate([{ rotate: '0deg' }, { rotate: (360 * rnd(2, 3) + rnd(0, 180)) + 'deg' }], { duration: 2300, easing: 'cubic-bezier(.12,.7,.2,1)' });   // quay nhanh rồi chậm dần
                    nud = btn.animate([{ scale: 1 }, { scale: .88, offset: .22 }, { scale: 1.05, offset: .58 }, { scale: 1 }], { duration: 440, easing: 'ease-out' });
                }
            });
            pfy = y0; place(); await land(t);
            setA('watch'); gaze(0, -2.2); await wait(t, 1900); gaze(0, 0); setA('idle');          // ngước nhìn bánh răng quay chậm dần
        } finally { /* WAAPI tự trả bánh răng về như cũ khi hết hiệu ứng; huỷ giữa chừng thì bỏ ngay */ if (t.dead) { if (spin) spin.cancel(); if (nud) nud.cancel(); } }
    }

    /* ---------- Ngủ gật đứng · Quét tuyết · Che ô ---------- */
    async function ready(t) { await settle(t); if (hiding) toGround(); env = measure(); pfy = env.ground; rot = 0; place(); }
    const roomDir = () => (env.maxX - px >= px - env.minX ? 1 : -1);
    function prop(parent, cls, html) { const d = document.createElement('div'); d.className = cls; d.innerHTML = html || ''; parent.appendChild(d); return d; }

    async function dozeSeq(t) {                             // gật gù → đổ sấp → bật dậy → ngó xem có ai thấy không
        await ready(t); setDir(roomDir());
        setA('doze'); bubble('z'); await wait(t, 3600);
        setA('faceplant'); await wait(t, 720); spray(px + S / 2 + dir * 14, pfy - 3, 6, dir * 14, -8); await wait(t, 1000);
        setA('rise'); await wait(t, 700); setA('jump'); bubble('!'); await wait(t, 600); await land(t);
        const d = dir;
        for (const s of [-d, d]) { setDir(s); setA('watch'); gaze(2.2, 0); await wait(t, 550); }
        gaze(0, 0); setA('stretch'); bubble('…'); await wait(t, 1500); await transitionPose(t, 'idle');
    }

    async function sweepSeq(t) {                            // quét tuyết thành đống gọn → hắt hơi → bay sạch
        await ready(t);
        const d = roomDir(), room = d > 0 ? env.maxX - px : px - env.minX, L = Math.min(90, room - 24);
        if (L < 40) return void (outcome = 'skip'), void console.info('[PenguinPet] sweep: không đủ chỗ để quét');
        setDir(d);
        let heap = null;
        try {
            heap = prop(stairsEl, 'pg-heap'); heap.style.top = (pfy - 8) + 'px';
            const x0 = px, hx = k => x0 + S / 2 + d * (22 + L * k) - 8;
            let last = 0;
            setA('sweep');
            await tween(t, 3600, k => {
                px = x0 + d * L * k; place();
                heap.style.left = hx(k).toFixed(1) + 'px'; heap.style.transform = 'scale(' + (.25 + .75 * k).toFixed(2) + ')';
                if (k - last > .13) { last = k; spray(px + S / 2 + d * 18, pfy - 3, 2, d * 9, -5); }
            });
            setA('look'); bubble('♪'); await wait(t, 1400);    // ngắm thành quả
            setA('sneeze_pre'); bubble('…'); await wait(t, 950);
            setA('sneeze'); bubble('Hắt xì!'); heap.remove(); spray(hx(1) + 8, pfy - 5, 18, d * 30, -14);
            await wait(t, 800); setA('watch'); gaze(2.2, .8); await wait(t, 1500); gaze(0, 0);
            setA('tired'); bubble('…'); await wait(t, 1600); setA('idle');
        } finally { if (heap) heap.remove(); }
    }

    const BROLLY = '<svg viewBox="5 -17 50 50" width="35" height="35"><path d="M30-17V30q0 3-3 2.5" fill="none" stroke="#64748b" stroke-width="1.6" stroke-linecap="round"/><path class="up" d="M7-1Q9-14 30-14T53-1q-5.75-3.5-11.5 0q-5.75-3.5-11.5 0q-5.75-3.5-11.5 0q-5.75-3.5-11.5 0Z" fill="#22c55e" stroke="#15803d" stroke-width=".8"/><path class="flip" d="M7-14Q11 0 30 0T53-14q-8 6-14 5q-8 5-16 0q-6 1-14-5Z" fill="#22c55e" stroke="#15803d" stroke-width=".8"/></svg>';
    async function umbrellaSeq(t) {                         // tuyết rơi → che ô → gió lật ô, kéo trượt → ô bay mất
        await ready(t);
        if (env.ground < 40) return void console.info('[PenguinPet] umbrella: header quá thấp');
        const d = roomDir(), room = d > 0 ? env.maxX - px : px - env.minX, L = Math.min(100, room - 4);
        setDir(d);
        let fly = null;
        const snow = n => { for (let i = 0; i < n; i++) flakes(px + rf(-20, 45), rf(0, 12), 1); };
        try {
            bubble('!'); setA('watch'); gaze(0, -2.2); snow(5); await wait(t, 800); gaze(0, 0);
            setA('idle'); el.dataset.um = 'on';
            for (let i = 0; i < 6; i++) { snow(3); if (i === 2) bubble('♪'); await wait(t, 500); }
            el.dataset.um = 'flip'; bubble('?!'); spray(px + S / 2 - d * 20, pfy - 20, 8, d * 40, -2); await wait(t, 500);
            const x0 = px; setA('dizzy');
            await tween(t, 1300, k => { px = x0 + d * Math.max(0, L) * k * k; rot = d * 14 * Math.sin(Math.PI * Math.min(1, k * 1.2)); place(); });
            rot = 0; place();
            const ux = d > 0 ? px + 3.5 : px - 10.5, uy = pfy - S - 12;
            delete el.dataset.um;
            fly = prop(world, 'pg-brolly flipped', BROLLY);
            fly.firstChild.style.scale = d < 0 ? '-1 1' : '';
            setA('watch'); gaze(2.2, -1.5);
            await tween(t, 1100, k => { fly.style.transform = 'translate(' + (ux + d * 150 * k).toFixed(1) + 'px,' + (uy - 34 * k).toFixed(1) + 'px) rotate(' + (d * 500 * k).toFixed(0) + 'deg)'; fly.style.opacity = 1 - k * k; });
            gaze(0, 0); setA('shiver'); await wait(t, 900);
            setA('sneeze'); bubble('Hắt xì!'); await wait(t, 800); setA('idle');
        } finally { delete el.dataset.um; if (fly) fly.remove(); rot = 0; place(); }
    }
    /* ---------- Tung hứng tuyết · Moonwalk · Đội cá ---------- */
    const FUN = ['juggle', 'moonwalk', 'fishwalk'];
    async function juggleSeq(t) {                           // tung 3 viên; viên cuối hay rơi trúng đầu
        await ready(t); setDir(1);
        const balls = [], cx = px + S / 2, hy = pfy - 11, top = Math.max(4, pfy - S - 17);
        let cap = null, flips = [];
        const freeFlips = () => flips.forEach(f => { f.style.animation = f.style.transition = f.style.transform = ''; });
        const at = (i, x, y) => { balls[i].style.transform = 'translate(' + (x - 3.5).toFixed(1) + 'px,' + (y - 3.5).toFixed(1) + 'px)'; };
        try {
            for (let i = 0; i < 3; i++) { balls.push(prop(world, 'pg-juggle')); at(i, cx + (i === 1 ? 12 : -12), hy - (i === 2 ? 5 : 0)); }
            setA('juggle'); await wait(t, 500);
            // Cascade liên tục: bay (F) → nằm trong tay, võng nhẹ (D) → ném tiếp. Quả thứ 12 là cú tung cao kết màn.
            const B = 260, F = 1.9 * B, D = 3 * B - F, LAST = 11, TOSS = 850, H = hy - top;
            const head = pfy - S + 2, bonk = luck('snowbonk', .65);
            outcome = bonk ? 'fail' : 'success';
            const from = h => cx + (h ? 7 : -7), to = h => cx + (h ? 14 : -14);   // h: 0 tay trái, 1 tay phải
            const fly = (m, f) => { const h = m % 2; return [from(h) + (to(1 - h) - from(h)) * f, hy - H * 4 * f * (1 - f)]; };
            const carry = (m, u) => {                        // đỡ sau cú ném m: đường cong Hermite, không giật ở hai đầu
                const h = m % 2, c = 1 - h, x0 = to(c), x1 = from(c), u2 = u * u, u3 = u2 * u;
                const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
                const vx0 = (x0 - from(h)) * D / F, vx1 = (to(h) - x1) * D / F, vy = 4 * H * D / F * .3;
                return [h00 * x0 + h10 * vx0 + h01 * x1 + h11 * vx1, hy + h10 * vy - h11 * vy];
            };
            flips = [].slice.call(el.querySelectorAll('.p-fl, .p-fr'));
            flips.forEach(f => { f.style.animation = 'none'; f.style.transition = 'none'; });
            let tossed = false;
            const tip = el.querySelector('.p-tip');
            const tipPos = () => { const a = tip.getBoundingClientRect(), w = world.getBoundingClientRect(); return [a.left + a.width / 2 - w.left, a.top + a.height / 2 - w.top]; };
            await tween(t, LAST * B + TOSS, k => {
                const ms = k * (LAST * B + TOSS);
                for (let i = 0; i < 3; i++) {
                    if (i === 2 && ms >= LAST * B) {         // cú tung cao, xuất phát đúng từ tay phải
                        const q = (ms - LAST * B) / TOSS, y1 = bonk ? head : hy - 4;
                        const end = bonk ? [cx, y1] : tipPos(), e2 = ease3(q);   // bắt được: đích là đầu cánh phải
                        at(2, from(1) + (end[0] - from(1)) * e2, hy + (end[1] - hy) * q - (hy - 4) * 4 * q * (1 - q));
                        continue;
                    }
                    if (ms < i * B) continue;                // chưa tới lượt: nằm yên trong tay
                    let m = i + 3 * Math.floor((ms - i * B) / (3 * B));
                    const stop = i === 1 && !bonk ? LAST - 1 : LAST;
                    if (m >= stop) m -= 3;                   // hết lượt: giữ trong tay
                    const e = ms - m * B;
                    const p = e < F ? fly(m, e / F) : m + 3 >= (stop === LAST ? LAST + 1 : stop) ? [to(1 - m % 2), hy - (stop < LAST ? 5 : 0)] : carry(m, Math.min(1, (e - F) / D));
                    at(i, p[0], p[1]);
                }
                flips.forEach(f => {                         // cánh chạy cùng nhịp với bóng
                    const h = f.classList.contains('p-fr') ? 1 : 0;
                    const beat = 60 - 22 * Math.cos(Math.PI * (ms - h * B + D / 2) / B);
                    const a = 40 + (beat - 40) * Math.min(1, ms / B);
                    let deg = (h ? -1 : 1) * a;
                    if (!bonk && ms >= LAST * B) {          // tay phải giơ lên đón, tay trái giữ yên hai viên
                        const u = Math.min(1, (ms - LAST * B) / (TOSS * .6));
                        deg += ((h ? -115 : 50) - deg) * ease3(u);
                    }
                    f.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)';
                });
                if (!tossed && ms >= LAST * B) { tossed = true; gaze(0, -2.2); setA('watch'); }
            });
            gaze(0, 0);
            if (bonk) {
                freeFlips();                                     // bộp! trúng đầu, tuyết dính lại
                balls[2].remove(); spray(cx, head, 10, 16, -6); spray(cx, head, 10, -16, -6);
                cap = prop(el.querySelector('.pf'), 'pg-cap');       // nằm trong thân chim → lắc theo chim
                balls[0].remove(); balls[1].remove();
                setA('dizzy'); bubble('?!'); await wait(t, 1500);
                setA('shake'); await wait(t, 650);                  // tuyết vẫn lắc theo một lúc rồi mới văng ra
                cap.remove(); spray(cx - 4, head, 6, -20, -5); spray(cx + 4, head, 6, 20, -5);
                await shakeSeq(t);
            } else {                                        // bắt được: khoe
                for (let i = 0; i < 25; i++) { const h = tipPos(); at(2, h[0], h[1]); await wait(t, 40); }   // giữ trên tay ~1s cho rõ cú bắt
                balls.forEach(b => b.remove()); freeFlips(); setA('celebrate'); bubble('♪'); await wait(t, 1800);
            }
            await transitionPose(t, 'idle');
        } finally { freeFlips(); balls.forEach(b => b.remove()); if (cap) cap.remove(); }
    }

    const SHADES = '<g class="pg-shades" fill="#111827"><rect x="10.2" y="11.6" width="8.4" height="5" rx="2"/><rect x="21.4" y="11.6" width="8.4" height="5" rx="2"/><path d="M18 13h4" stroke="#111827" stroke-width="1.2"/><path d="M12 13l2.5-.4M23.2 13l2.5-.4" stroke="#fff" stroke-width=".8"/></g>';
    async function moonwalkSeq(t) {                         // đeo kính, trượt lùi; đụng mép thì giả vờ không có gì
        await ready(t);
        const L = px - env.minX, R = env.maxX - px;
        let back = L < R ? -1 : 1;                          // ưu tiên lùi về mép gần hơn
        if ((back < 0 ? L : R) < 45) back = -back;
        const room = back < 0 ? L : R, D = Math.min(room, 170), hit = room <= 170;
        if (D < 30) { outcome = 'skip'; return; }
        outcome = hit ? 'hit' : 'clean';
        const face = el.querySelector('.p-face');
        try {
            setDir(-back); face.insertAdjacentHTML('beforeend', SHADES);
            setA('m_tilt'); bubble('♪'); await wait(t, 900);
            const x0 = px, n = Math.max(2, Math.round(D / 17));
            setA('moon');
            await tween(t, n * 440, k => {                  // mỗi nhịp: lướt một đoạn rồi khựng nhẹ
                const p = k * n, i = Math.floor(p);
                px = x0 + back * D * Math.min(1, (i + ease3(p - i)) / n); place();
            });
            if (hit) {
                setA('dizzy'); bubble('!'); spray(px + S / 2 + back * 12, pfy - 12, 6, -back * 14, -6);
                await wait(t, 450);
                setA('look'); gaze(0, -1.5); bubble('♪'); await wait(t, 1800);        // huýt sáo, nhìn lơ đãng
                setA('watch'); gaze(2.2, 0); await wait(t, 500);
                setDir(back); await wait(t, 600); setDir(-back); gaze(0, 0);          // liếc xem có ai thấy không
                setA('scratch'); await wait(t, 1100);
            } else { setA('wave'); bubble('★'); await wait(t, 1500); }
            await transitionPose(t, 'idle');
        } finally { const s = face.querySelector('.pg-shades'); if (s) s.remove(); }
    }

    const FISH = '<svg viewBox="-1 -4 16 8" width="18" height="9"><ellipse cx="5" rx="5.5" ry="3" fill="#fb923c"/><ellipse cx="5" cy="1.2" rx="4.2" ry="1.3" fill="#fed7aa"/><path d="M9.5 0L14 -3.4V3.4Z" fill="#f97316"/><circle cx="2.2" cy="-.8" r=".7" fill="#1e293b"/></svg>';
    let lastFishEnd = '';
    async function fishWalkSeq(t) {                         // đội cá đi loạng choạng: bước, biến cố và cái kết đều ngẫu nhiên
        await ready(t);
        let d = roomDir();
        const room = s => (s > 0 ? env.maxX - px : px - env.minX);
        if (room(-d) >= 80 && Math.random() < .35) d = -d;  // đôi khi đi ngược hướng rộng nhất
        if (room(d) < 40) { outcome = 'skip'; return; }
        setDir(d);
        let fish = null;
        const [c1, c2, c3] = [['#fb923c', '#fed7aa', '#f97316'], ['#60a5fa', '#dbeafe', '#3b82f6'], ['#f472b6', '#fce7f3', '#ec4899'], ['#facc15', '#fef9c3', '#eab308']][rnd(0, 3)];
        const size = rf(.85, 1.25);
        const put = (x, y, a) => { fish.style.transform = 'translate(' + (x - 9).toFixed(1) + 'px,' + (y - 4.5).toFixed(1) + 'px) rotate(' + a.toFixed(0) + 'deg) scale(' + size.toFixed(2) + ')'; };
        const top = () => ({ x: px + S / 2 + Math.sin(rot * Math.PI / 180) * S, y: pfy - S - 1 });
        const balance = (ms, amp, fn) => {                  // hai sóng lệch pha nên mỗi lần quẫy một kiểu; êm ở đầu và cuối
            const f1 = rf(45, 75), f2 = rf(90, 150), ph = rf(0, 6.28), side = Math.random() < .5 ? -1 : 1, turns = rnd(1, 2);
            return tween(t, ms, k => {
                const env01 = Math.sin(Math.PI * k), w = (Math.sin(k * ms / f1) * .7 + Math.sin(k * ms / f2 + ph) * .3) * env01;
                if (fn) fn(k);
                rot = side * Math.sin(k * Math.PI * turns) * amp * env01 * 7; place();
                const h = top(); put(h.x + w * amp * 2.4, h.y - Math.abs(w) * amp * 2.4, w * amp * 26);
            });
        };
        const flip = async () => {                          // cá bật lên lộn vòng rồi rơi lại đúng đầu
            const high = rf(9, 16), spin = (Math.random() < .5 ? -1 : 1) * 360;
            bubble('!'); gaze(0, -2.2);
            await tween(t, rf(480, 620), k => { const h = top(); put(h.x, h.y - high * 4 * k * (1 - k), spin * k); });
            gaze(0, 0);
        };
        const slide = async () => {                         // cá tuột sang một bên, chim nghiêng theo vớt lại
            const side = Math.random() < .5 ? -1 : 1, far = rf(8, 12);
            bubble('?!');
            await tween(t, rf(650, 850), k => {
                const q = Math.sin(Math.PI * k);
                rot = side * q * 11; place();
                const h = top(); put(h.x + side * far * q, h.y + 4 * q * q, side * 55 * q);
            });
        };
        const turn = async () => {                          // quay đầu đi hướng khác
            await balance(260, .3); d = -d; setDir(d); await balance(320, .5);
        };
        try {
            fish = prop(world, 'pg-headfish', FISH.replace('#fb923c', c1).replace('#fed7aa', c2).replace('#f97316', c3));
            setA('watch'); gaze(0, -2.2);
            const sx = rf(-30, 30), spin = (Math.random() < .5 ? -1 : 1) * 360;
            await tween(t, rf(500, 750), k => put(px + S / 2 + sx * (1 - k), -6 + (top().y + 6) * k * k, spin * k));
            gaze(0, 0); setA('balance'); bubble(Math.random() < .5 ? '!' : '♪'); await wait(t, rf(400, 900));
            const steps = rnd(3, 8);
            let last = null;
            for (let i = 0; i < steps; i++) {
                if (room(d) < 8) { if (room(-d) < 8) break; await turn(); }
                const x0 = px, len = Math.min(rf(6, 17), room(d)), amp = rf(.2, .5) + i * rf(.08, .18);
                el.classList.add('pg-moving');
                await balance(rf(380, 640), amp * .5, k => { px = x0 + d * len * ease3(k); });
                el.classList.remove('pg-moving');
                if (Math.random() < .7) await balance(rf(250, 800), amp);
                const events = [flip, slide, turn].filter(f => f !== last && (f !== turn || room(-d) >= 30));
                if (Math.random() < .35) { last = events[rnd(0, events.length - 1)]; await last(); }
            }
            await balance(rf(500, 900), rf(1.2, 1.7)); bubble('?!');
            const ends = ['drop', 'gulp', 'slap'].filter(e => e !== lastFishEnd), end = ends[rnd(0, ends.length - 1)];
            lastFishEnd = end; outcome = end;
            const a = top(), side = Math.random() < .5 ? -1 : 1, gy = env.ground - 4;
            rot = 0; place();
            if (end === 'gulp') {                           // hất cá lên rồi đớp luôn
                setA('watch'); gaze(0, -2.2);
                await tween(t, 750, k => put(a.x, a.y - 22 * 4 * k * (1 - k) + 14 * k * k, side * (360 * k + 90 * k * k)));
                fish.style.opacity = 0; gaze(0, 0);
                setA('gulp'); await wait(t, 900);
                setA('celebrate'); bubble('♪'); await wait(t, rf(1300, 1900));
            } else {
                const fx = clamp(a.x + side * rf(22, 40), 10, env.W - 10);
                setA('dizzy');
                if (end === 'slap') {                       // cá quẫy đuôi tát chim một cái rồi mới rơi
                    await tween(t, 420, k => put(a.x + side * 15 * Math.sin(Math.PI * k), a.y + 9 * Math.sin(Math.PI * k), side * 360 * k));
                    bubble('Bốp!'); spray(a.x, a.y + 8, 5, side * 14, -6, true);
                    await wait(t, 160);
                }
                await tween(t, rf(520, 700), k => put(a.x + (fx - a.x) * k, a.y + (gy - a.y) * k * k - Math.sin(Math.PI * k) * 10, side * 260 * k));
                setDir(side); setA('watch'); gaze(2.2, 1.2);
                let x = fx;
                const hops = rnd(2, 5), go = Math.random() < .7 ? side : -side;
                for (let i = 0; i < hops; i++) {            // cá nảy đành đạch: số lần, độ cao, quãng nhảy khác nhau
                    const x0 = x, x1 = clamp(x0 + go * rf(6, 14), 10, env.W - 10), high = rf(4, 11) * (1 - i / (hops + 1));
                    topFlakes(x0, gy, 2, true);
                    await tween(t, rf(260, 440), k => put(x0 + (x1 - x0) * k, gy - Math.sin(Math.PI * k) * high, Math.sin(k * Math.PI * 4) * 35));
                    x = x1;
                }
                fish.style.transition = 'opacity .5s'; fish.style.opacity = 0;
                await wait(t, 500); gaze(0, 0);
                setA(Math.random() < .5 ? 'tired' : 'scratch'); bubble('…'); await wait(t, rf(1200, 2000));
            }
            await transitionPose(t, 'idle');
        } finally { if (fish) fish.remove(); el.classList.remove('pg-moving'); rot = 0; gaze(0, 0); place(); }
    }

    const NEW3 = ['doze', 'sweep', 'umbrella'];
    const VARIANTS = { slipper: t => fishSeq(t, true), headfall: buildSnowman, starfall: t => starBonk(t, '#fbbf24') };
    function test(name) {                                   // test('variants') chạy cả 3 biến thể                                   // PenguinPet.test() chạy cả 3 · test('doze'|'sweep'|'umbrella') chạy 1
        const list = !name ? NEW3 : name === 'variants' ? Object.keys(VARIANTS) : [name];
        if (list.some(n => !NEW3.includes(n) && !VARIANTS[n])) return NEW3.concat(Object.keys(VARIANTS), 'variants');
        if (asleep || demoing) { console.warn('[PenguinPet] Đang ngủ/demo: gọi PenguinPet.wake() hoặc PenguinPet.auto() trước'); return false; }
        if (disabled || porting || !el) return false;
        run(async t => {
            for (const n of list) {
                console.info('[PenguinPet] test: ' + n); await settle(t); if (hiding) toGround(); env = measure();
                try { forceVar = VARIANTS[n] ? n : ''; await (VARIANTS[n] || ACTIONS[n])(t); } finally { forceVar = ''; }
                setA('idle'); await wait(t, 900);
            }
            await life(t);
        });
        return true;
    }

    /* ---------- Nhóm A: đứng yên nhưng rất khó hiểu ---------- */
    async function posed(t, body, seatedPose) {                         // chỉnh dáng bằng style trực tiếp; xong hoặc bị ngắt đều trả lại như cũ
        await ready(t);
        const used = new Set();
        const pose = (sel, tf, sec) => el.querySelectorAll(sel).forEach(n => {
            used.add(n); if (sel === '.p-face') { n.style.transformBox = 'view-box'; n.style.transformOrigin = '20px 16px'; } n.style.animation = 'none'; n.style.transition = 'transform ' + (sec || .35) + 's ease-in-out'; n.style.transform = tf;
        });
        const clearPose = () => used.forEach(n => { n.style.animation = n.style.transition = n.style.transform = n.style.transformBox = n.style.transformOrigin = ''; });
        try { await transitionPose(t, seatedPose ? 'sit' : 'watch'); gaze(0, 0); await body(pose); await transitionPose(t, el.dataset.a === 'sit' ? 'sit' : 'idle', clearPose); }
        finally { used.forEach(n => { n.style.animation = n.style.transition = n.style.transform = n.style.transformBox = n.style.transformOrigin = ''; }); el.classList.remove('pg-blink'); gaze(0, 0); }
    }
    const thinkSeq = t => posed(t, async pose => {          // khựng lại, ngẩng mặt, nghiêng trái 3s rồi nghiêng phải
        await wait(t, 700);
        gaze(0, -2); pose('.p-face', 'translateY(-1.8px)'); await wait(t, 600);
        pose('.pf', 'rotate(-11deg)', .6); await wait(t, 3000);
        pose('.pf', 'rotate(11deg)', .7); await wait(t, rnd(1500, 2500));
        pose('.pf', ''); pose('.p-face', ''); gaze(0, 0); await wait(t, 500);
    });
    const stareSeq = t => posed(t, async pose => {          // nhìn thẳng người dùng 5–8s, chớp hai lần thật chậm
        const slowBlink = async () => { pose('.p-eyes', 'scaleY(.08)', .45); await wait(t, 750); pose('.p-eyes', 'scaleY(1)', .45); await wait(t, 900); };
        pose('.p-eyes', 'scaleY(1)');                       // tắt chớp mắt tự động
        await wait(t, rnd(5000, 8000));
        await slowBlink(); await slowBlink();
        await wait(t, 500); setDir(-dir); await wait(t, 700);
    });
    const wingsSeq = t => posed(t, async pose => {          // phát hiện mình có cánh
        setDir(1);
        for (const [sel, a, x] of [['.p-fl', 112, -2.4], ['.p-fr', -112, 2.4]]) {
            pose(sel, 'rotate(' + a + 'deg)', .6); gaze(x, 0); await wait(t, 1500);
            pose(sel, 'rotate(0deg)', .5); gaze(0, 0); await wait(t, 600);
        }
        pose('.p-fl', 'rotate(88deg)', .7); pose('.p-fr', 'rotate(-88deg)', .7); await wait(t, 800);
        gaze(-2.2, 0); await wait(t, 700); gaze(2.2, 0); await wait(t, 700);
        gaze(0, -2); bubble('…'); await wait(t, 1600);
        pose('.p-fl', 'rotate(0deg)', .6); pose('.p-fr', 'rotate(0deg)', .6); await wait(t, 700);
    });
    const feetSeq = t => posed(t, async pose => {           // kiểm tra từng chân, đứng một chân quá lâu thì loạng choạng
        setDir(1); pose('.p-face', 'translateY(2px)');
        gaze(-1.8, 2); await wait(t, 700);
        pose('.fl', 'translate(-1.5px,-3px)'); await wait(t, 1300);
        pose('.fl', ''); gaze(1.8, 2); await wait(t, 700);
        pose('.fr', 'translate(1.5px,-3px)'); await wait(t, 2400);
        setA('balance'); bubble('!');
        for (const a of [10, -9, 7, -4, 0]) { pose('.pf', 'rotate(' + a + 'deg)', .18); await wait(t, 200); }
        pose('.fr', ''); pose('.p-face', ''); setA('watch'); gaze(0, 0); await wait(t, 700);
    });
    const nothingSeq = t => posed(t, async pose => {        // nhìn chăm chú lên góc header, quay đi rồi kiểm tra lại
        const side = Math.random() < .5 ? -1 : 1, home = dir;
        const lookUp = async ms => { setDir(side); setA('watch'); gaze(2.4, -2.4); pose('.p-face', 'translate(1.5px,-1.5px)'); pose('.pf', 'rotate(-6deg)'); await wait(t, ms); };
        const back = async ms => { pose('.p-face', ''); pose('.pf', ''); gaze(0, 0); setDir(home); setA('idle'); await wait(t, ms); };
        await wait(t, 300); bubble('!'); await lookUp(rnd(3000, 4200));
        await back(rnd(1800, 3000));
        await lookUp(rnd(1200, 1800)); bubble('?'); await wait(t, 600);
        await back(600);
    });
    const shySeq = t => posed(t, async pose => {            // khép cánh, nhích chân, cúi đầu rồi liếc ngang
        pose('.p-fl', 'rotate(-9deg)'); pose('.p-fr', 'rotate(9deg)');
        pose('.pf', 'translateY(1px) scale(.95,.96)'); pose('.p-face', 'translateY(2.2px)'); gaze(0, 2);
        await wait(t, 900);
        for (let i = 0; i < 4; i++) {
            const foot = i % 2 ? '.fr' : '.fl';
            pose(foot, 'translate(' + (i % 2 ? -1.2 : 1.2) + 'px,-1px)', .15); await wait(t, 220); pose(foot, '', .15); await wait(t, 260);
        }
        gaze(2.4, .5); bubble('///'); await wait(t, 1400); gaze(0, 2); await wait(t, 600); gaze(-2.4, .5); await wait(t, rnd(1800, 2800));
        pose('.pf', 'translateY(0) scale(1.03,.97)', .8); pose('.p-fl', 'rotate(8deg)', .8); pose('.p-fr', 'rotate(-8deg)', .8); bubble('phù…');
        pose('.p-face', ''); gaze(0, 0); await wait(t, 1200);
    });

    /* ---------- Nhóm B: hành động có kết thúc bất ngờ ---------- */
    const flippers = (pose, a, sec) => { pose('.p-fl', 'rotate(' + a.toFixed(1) + 'deg)', sec); pose('.p-fr', 'rotate(' + (-a).toFixed(1) + 'deg)', sec); };
    const tripSeq = t => posed(t, async pose => {           // suýt té dù không có gì, rồi giả vờ không ai thấy
        const d = Math.random() < .5 ? -1 : 1;
        await wait(t, rnd(1200, 2400));
        setA('balance'); bubble('!!'); flippers(pose, 110, .12);
        for (const a of [22, -16, 13, -9, 5, 0]) { pose('.pf', 'rotate(' + d * a + 'deg)', .16); await wait(t, 180); }
        setA('watch'); flippers(pose, 0, .15); await wait(t, 1800);
        gaze(2.4, 0); await wait(t, 700); gaze(-2.4, 0); await wait(t, 700); gaze(0, 0); await wait(t, 900);
    });
    const flySeq = t => posed(t, async pose => {            // thử bay → không được → im lặng → ngồi xuống
        setDir(1);
        for (const x of [-2.4, 2.4]) { gaze(x, .5); flippers(pose, 35, .3); await wait(t, 700); }
        gaze(0, -2);
        const flap = (ms, amp, hz, hop) => tween(t, ms, k => {
            const w = Math.sin(k * ms / 1000 * hz * 2 * Math.PI);
            flippers(pose, 20 + amp * (.5 + .5 * w), .001);
            pose('.pf', 'translateY(' + (-hop * Math.max(0, w)).toFixed(1) + 'px)', .001);
        });
        await flap(1200, 40, 2.5, 0); await wait(t, 500);
        await flap(1600, 100, 4.5, 1); bubble('!'); await wait(t, 300);
        for (let i = 0; i < 3; i++) {
            pose('.pf', 'translateY(1.5px) scale(1.1,.84)', .15); await wait(t, 220);
            pose('.pf', 'translateY(-' + (5 + i * 2) + 'px) scale(.95,1.06)', .18); flippers(pose, 130, .1); await wait(t, 200);
            pose('.pf', '', .15); flippers(pose, 40, .15); await wait(t, 260);
        }
        await flap(1400, 110, 6, 2.5);
        flippers(pose, 0, .5); pose('.pf', '', .3); gaze(0, 0); await wait(t, 2000);
        gaze(0, 2); await wait(t, 900);
        pose('.p-fl', ''); pose('.p-fr', ''); setA('sit'); bubble('…'); await wait(t, rnd(3500, 5000));
    });
    const spinSeq = t => posed(t, async pose => {           // xoay nhiều vòng ngẫu nhiên rồi chóng mặt, càng xoay nhiều càng choáng
        const turns = rnd(3, 8), per = rf(230, 360), reverse = Math.random() < .35, hop = Math.random() < .5 ? rf(2, 5) : 0;
        const spin = (n, ms) => tween(t, ms, k => {
            const e = k * k * (3 - 2 * k);
            pose('.pf', 'translateY(' + (-hop * Math.sin(Math.PI * k)).toFixed(1) + 'px) scaleX(' + Math.cos(2 * Math.PI * n * e).toFixed(2) + ')', .001);
        });
        flippers(pose, rnd(45, 100), .25); await wait(t, rnd(300, 700));
        await spin(turns, turns * per);
        if (reverse) { bubble('♪'); await wait(t, rnd(200, 450)); const n = rnd(1, 3); await spin(n, n * per * .9); }
        setA('dizzy'); flippers(pose, 30); pose('.pf', '', .001); el.querySelector('.pf').style.animation = '';
        bubble('@_@'); await wait(t, 700 + turns * rf(150, 250));
        setA('watch'); pose('.pf', '');
        const sway = 4 + turns * 1.2, side = Math.random() < .5 ? -1 : 1, n = rnd(4, 7);
        for (let i = 0; i < n; i++) {
            const a = side * (i % 2 ? -1 : 1) * sway * (1 - i / n);
            pose('.p-face', 'rotate(' + a.toFixed(1) + 'deg)', .3); pose('.pf', 'rotate(' + (a * .5).toFixed(1) + 'deg)', .3); gaze(a / 5, 0);
            await wait(t, rnd(300, 450));
        }
        pose('.pf', ''); pose('.p-face', ''); gaze(0, 0); flippers(pose, 0);
        if (turns >= 6 && Math.random() < .5) { pose('.p-fl', ''); pose('.p-fr', ''); setA('sit'); bubble('…'); await wait(t, rnd(1800, 2800)); }
        else await wait(t, 700);
    });
    const snowballSeq = t => posed(t, async pose => {       // bóng bám theo đúng đầu cánh (.p-tip) ở mọi tư thế
        const d = roomDir(); setDir(d);
        const ball = prop(world, 'pg-juggle'), tip = el.querySelector('.p-tip');
        let hold = 0, size = 0, gx = null, alive = true;    // hold: 0 = nằm trên đất, 1 = nằm ở đầu cánh
        const hand = () => { const a = tip.getBoundingClientRect(), w = world.getBoundingClientRect(); return { x: a.left + a.width / 2 - w.left, y: a.top + a.height / 2 - w.top }; };
        const follow = () => {
            if (!alive || t.dead) return;
            const h = hand(), low = env.ground - 3.5, x = gx === null ? h.x : gx + (h.x - gx) * hold, y = low + (h.y - low) * hold;
            ball.style.transform = 'translate(' + (x - 3.5).toFixed(1) + 'px,' + (y - 3.5).toFixed(1) + 'px) scale(' + size.toFixed(2) + ')';
            requestAnimationFrame(follow);
        };
        const grip = (to, ms) => { const from = hold; return tween(t, ms, k => { hold = from + (to - from) * ease3(k); }); };
        const crouch = () => { pose('.pf', 'translateY(4px) rotate(26deg)'); pose('.p-fr', 'rotate(-38deg)'); pose('.p-fl', 'rotate(-20deg)'); gaze(2, 2); };
        try {
            follow(); crouch(); await wait(t, 500);
            gx = hand().x;
            for (let i = 1; i <= 5; i++) { size = .4 + i * .12; pose('.p-fr', 'rotate(' + (i % 2 ? -26 : -40) + 'deg)', .18); spray(gx, env.ground - 3, 2, 8, -4); await wait(t, 260); }
            pose('.p-fr', 'rotate(-38deg)', .2); await wait(t, 250);
            await grip(1, 250); gx = null;                  // nhặt lên: từ đây bóng dính vào tay
            pose('.pf', ''); pose('.p-fl', 'rotate(10deg)'); pose('.p-fr', 'rotate(-105deg)', .6); gaze(2.2, -1); await wait(t, 2200);
            pose('.pf', 'rotate(-12deg)'); pose('.p-fr', 'rotate(-165deg)', .45); await wait(t, 1300);
            bubble('…'); pose('.pf', ''); pose('.p-fr', 'rotate(-70deg)', .6); gaze(2, 0); await wait(t, 1400);
            crouch(); await wait(t, 600);
            gx = hand().x; await grip(0, 250);              // đặt xuống: bóng ở lại trên đất
            pose('.pf', ''); flippers(pose, 0); gaze(0, 0); await wait(t, 900);
            ball.style.transition = 'opacity .5s'; ball.style.opacity = 0; await wait(t, 500);
        } finally { alive = false; ball.remove(); }
    });
    const pokeSeq = t => posed(t, async pose => {           // chọc đất 3 lần, lần 4 dí mặt vào nhìn, bỏ đi… à không
        const d = roomDir(); setDir(d);
        const x = px + S / 2 + d * 15, y = env.ground - 2;
        pose('.pf', 'translateY(2px) rotate(18deg)'); gaze(2, 2); await wait(t, 700);
        for (let i = 0; i < 3; i++) {
            pose('.p-fr', 'rotate(-48deg)', .15); await wait(t, 170); spray(x, y, 3, d * 8, -5);
            pose('.p-fr', 'rotate(-18deg)', .25); await wait(t, 650);
        }
        pose('.pf', 'translateY(3px) rotate(40deg)', .9); pose('.p-face', 'translate(1.5px,2px)'); await wait(t, 2800);
        pose('.pf', ''); pose('.p-face', ''); pose('.p-fr', ''); gaze(0, 0); await wait(t, 500);
        setDir(-d); await wait(t, 300);
        for (const f of ['.fl', '.fr']) { pose(f, 'translate(1.5px,-2px)', .15); await wait(t, 220); pose(f, '', .15); await wait(t, 120); }
        await wait(t, 800); setDir(d); gaze(2, 2); bubble('…'); await wait(t, rnd(2500, 3500));
    });
    const brainSeq = t => posed(t, async pose => {          // đang ngồi, đầu gục dần rồi bật dậy, xong không làm gì
        setA('sit'); await wait(t, 2000);
        pose('.p-face', 'translateY(3px)', 3.5); pose('.pf', 'translateY(4px) rotate(46deg) scale(1.04,.88)', 4); await wait(t, 4600);
        setA('watch'); pose('.pf', 'translateY(2px) rotate(-6deg) scale(1.04,.88)', .14); pose('.p-face', 'translateY(-1px)', .14);
        gaze(0, -2); bubble('!'); await wait(t, 1400);
        setA('sit'); pose('.pf', '', .5); pose('.p-face', '', .5); gaze(0, 0); await wait(t, rnd(3000, 4500));
    });

    /* ---------- Nhóm C: ngồi rất đời thường ---------- */
    const seated = (t, body) => posed(t, async pose => {    // foot(i, x, y): dời bàn chân ngồi (0 trái, 1 phải) bằng `translate`, không đè transform của hình
        const feet = [].slice.call(el.querySelectorAll('.p-sitfeet path'));
        const foot = (i, x, y, sec) => { const n = feet[i]; if (!n) return; n.style.transition = 'translate ' + (sec || .35) + 's ease-in-out'; n.style.translate = x + 'px ' + y + 'px'; };
        try { setA('sit'); await wait(t, 600); await body(pose, foot, feet); }
        finally { feet.forEach(n => { n.style.transition = n.style.translate = ''; }); }
    }, true);
    const swingSeq = t => seated(t, async (pose, foot) => { // đung đưa chân lệch nhịp, thỉnh thoảng ngó quanh
        const rounds = rnd(3, 5);
        for (let r = 0; r < rounds; r++) {
            const ms = rf(2200, 3600), hz = rf(.8, 1.3);
            await tween(t, ms, k => {
                const env01 = Math.min(1, 5 * Math.sin(Math.PI * k)), a = k * ms / 1000 * hz * 2 * Math.PI;
                [0, 1].forEach(i => { const w = Math.sin(a + i * 2.2) * env01; foot(i, +(w * 1.2).toFixed(2), +(1 - Math.abs(w) * 3).toFixed(2), .001); });
            });
            if (Math.random() < .65) {
                pose('.p-face', 'translateY(-1.5px)'); gaze(rf(-2.4, 2.4), -2); await wait(t, rnd(900, 1600));
                gaze(0, 0); pose('.p-face', '');
            }
        }
    });
    const lieSeq = t => seated(t, async (pose, foot) => {   // ngả ra sau, chân chổng lên, nằm 8–15s rồi lật dậy
        await wait(t, 900);
        pose('.pf', 'translate(12px,-4px) rotate(-82deg)', 1.1); flippers(pose, 48, 1);
        foot(0, 4, -1, .9); foot(1, 3, -4, .9); await wait(t, 1300);
        pose('.p-eyes', 'scaleY(.12)', .8);
        const until = rnd(8000, 15000);
        for (let used = 0, i = 0; used < until; i++) {
            const ms = rnd(2200, 3600); await wait(t, ms); used += ms;
            if (Math.random() < .5) { foot(i % 2, 6, -2, .3); await wait(t, 320); foot(i % 2, i % 2 ? 3 : 4, i % 2 ? -4 : -1, .3); used += 320; }
        }
        pose('.p-eyes', 'scaleY(1)', .2); bubble('!'); await wait(t, 600);
        pose('.pf', 'translate(12px,-4px) rotate(-96deg)', .25); await wait(t, 280);
        pose('.pf', '', .45); flippers(pose, 14, .4); foot(0, 0, 0); foot(1, 0, 0); await wait(t, 900);
    });
    const hugSeq = t => seated(t, async (pose, foot) => {   // thu chân sát người, lắc qua lại, thỉnh thoảng thò một chân
        const tuck = i => foot(i, i ? -3 : 3, -2.5);
        tuck(0); tuck(1); flippers(pose, -12); pose('.p-face', 'translateY(1.5px)'); await wait(t, 600);
        const n = rnd(8, 14);
        for (let i = 0; i < n; i++) {
            pose('.pf', 'translateY(2px) rotate(' + (i % 2 ? -6 : 6) + 'deg) scale(1.04,.88)', .8); await wait(t, 850);
            if (Math.random() < .25) { const f = rnd(0, 1); foot(f, f ? 3 : -3, 0); await wait(t, rnd(700, 1200)); tuck(f); await wait(t, 350); }
        }
        pose('.pf', ''); pose('.p-face', ''); foot(0, 0, 0); foot(1, 0, 0); await wait(t, 600);
    });
    const preenSeq = t => seated(t, async pose => {         // hai cánh gập ra trước bụng, vai giữ nguyên nên không rời thân
        const fl = el.querySelector('.p-fl'), after = fl.nextSibling, body = fl.parentNode;
        const groom = async (brush, held, k) => {           // k: chiều gập (+1 cánh phải, -1 cánh trái)
            pose(held, 'rotate(' + (-k * 42) + 'deg)', .5); gaze(-k * 1.6, 2); pose('.p-face', 'translate(' + (-k) + 'px,1.5px)'); await wait(t, 600);
            for (let i = rnd(5, 8); i > 0; i--) {
                pose(brush, 'rotate(' + k * 72 + 'deg)', .3); await wait(t, 340);
                pose(brush, 'rotate(' + k * 34 + 'deg)', .45); await wait(t, 480);
            }
            pose(brush, 'rotate(' + k * 14 + 'deg)'); pose(held, 'rotate(' + (-k * 95) + 'deg)', .5); gaze(-k * 2.3, 0); await wait(t, 1800);
            bubble('✨'); await wait(t, 700); pose(held, 'rotate(' + (-k * 14) + 'deg)'); await wait(t, 500);
        };
        try {
            await groom('.p-fr', '.p-fl', 1);
            gaze(2.3, 1); pose('.p-face', 'translate(1.5px,1px)'); await wait(t, 1300); bubble('?!'); await wait(t, 900);
            body.appendChild(fl);                           // đưa cánh trái lên lớp trên để vuốt được cánh phải
            await groom('.p-fl', '.p-fr', -1);
            pose('.p-face', ''); gaze(0, 0); await wait(t, 700);
        } finally { body.insertBefore(fl, after); }
    });
    const pushSeq = t => seated(t, async (pose, foot, feet) => {   // dùng chân đẩy cục tuyết qua lại 2px rồi ngắm
        setDir(roomDir()); await wait(t, 300);
        const ball = prop(world, 'pg-juggle');
        try {
            const a = feet[1].getBoundingClientRect(), w = world.getBoundingClientRect();
            const x = (dir > 0 ? a.right + 3 : a.left - 3) - w.left, y = a.bottom - w.top - 3.5;   // sát mép ngoài, ngang đáy bàn chân
            const put = dx => { ball.style.transform = 'translate(' + (x + dir * dx - 3.5).toFixed(1) + 'px,' + (y - 3.5) + 'px)'; };
            ball.style.transition = 'transform .25s ease-out'; put(0);
            pose('.p-face', 'translateY(2px)'); gaze(2, 2); await wait(t, 900);
            for (let i = rnd(4, 7); i > 0; i--) {
                for (const dx of [2, -2]) { foot(1, dx, dx > 0 ? 0 : -1.5, .25); put(dx); await wait(t, rnd(450, 700)); }
            }
            foot(1, 0, 0); put(0); await wait(t, 700);
            pose('.pf', 'translateY(2px) rotate(9deg) scale(1.04,.88)', .7); await wait(t, 2000);
            bubble('♪'); pose('.pf', ''); pose('.p-face', ''); gaze(0, 0); await wait(t, 1200);
            ball.style.transition = 'opacity .5s'; ball.style.opacity = 0; await wait(t, 500);
        } finally { ball.remove(); }
    });

    /* ---------- Nhóm D: tự dưng bị khùng ---------- */
    const stepFoot = async (t, pose, f, up, ms) => { pose(f, 'translate(0px,-' + up + 'px)', ms / 1000); await wait(t, ms); pose(f, '', ms / 1000); await wait(t, ms); };
    const danceSeq = t => posed(t, async pose => {          // nhảy không nhạc, dừng đột ngột
        const beat = rnd(240, 330), n = rnd(14, 22);
        for (let i = 0; i < n; i++) {
            const k = i % 2 ? 1 : -1;
            pose('.fl', k < 0 ? 'translate(-2px,-2px)' : '', .12); pose('.fr', k > 0 ? 'translate(2px,-2px)' : '', .12);
            pose('.p-face', 'rotate(' + k * 4 + 'deg)', .18); pose('.pf', 'translateX(' + k * 1.5 + 'px) rotate(' + -k * 5 + 'deg)', .18);
            pose('.p-fl', 'rotate(' + (i % 4 < 2 ? 100 : 20) + 'deg)', .2); pose('.p-fr', 'rotate(' + (i % 3 ? -30 : -120) + 'deg)', .2);
            if (i % 6 === 2) bubble('♪');
            await wait(t, beat);
        }
        await wait(t, 1800); gaze(2.4, 0); await wait(t, 500);   // đứng hình giữa điệu nhảy
        ['.fl', '.fr', '.p-face', '.pf', '.p-fl', '.p-fr'].forEach(x => pose(x, '', .3)); gaze(0, 0); await wait(t, 900);
    });
    const marchSeq = t => posed(t, async pose => {          // đi tại chỗ rất nghiêm túc
        setDir(roomDir()); gaze(2.2, 0);
        const n = rnd(10, 16);
        for (let i = 0; i < n; i++) {
            flippers(pose, i % 2 ? 24 : 6, .2); pose('.pf', 'rotate(' + (i % 2 ? 3 : -3) + 'deg)', .2);
            await stepFoot(t, pose, i % 2 ? '.fr' : '.fl', 3, 170);
        }
        pose('.pf', ''); flippers(pose, 0); await wait(t, 500);
        pose('.p-face', 'translateY(2px)'); gaze(0, 2); await wait(t, 1500); bubble('?'); await wait(t, 1400);
        pose('.p-face', ''); gaze(0, 0); await wait(t, 500);
    });
    const bowSeq = t => posed(t, async pose => {            // cúi chào không khí
        await wait(t, 700); flippers(pose, -8); await wait(t, 900);
        pose('.pf', 'rotate(32deg) scale(1,.94)', .7); pose('.p-face', 'translateY(2px)', .7); gaze(0, 2); await wait(t, 1600);
        pose('.pf', '', .6); pose('.p-face', '', .6); gaze(0, 0); await wait(t, 2600);
        flippers(pose, 0); await wait(t, 500);
    });
    const clapSeq = t => posed(t, async pose => {           // tự vỗ tay, không ai vỗ cùng
        const fl = el.querySelector('.p-fl'), after = fl.nextSibling, body = fl.parentNode;
        try {
            body.appendChild(fl);                           // đưa cánh trái ra trước để hai cánh chạm nhau
            for (let i = rnd(3, 4); i > 0; i--) {
                pose('.p-fl', 'rotate(-52deg)', .12); pose('.p-fr', 'rotate(52deg)', .12); await wait(t, 160); bubble('bộp');
                pose('.p-fl', 'rotate(-10deg)', .18); pose('.p-fr', 'rotate(10deg)', .18); await wait(t, 260);
            }
            flippers(pose, 0, .3); await wait(t, 500);
        } finally { body.insertBefore(fl, after); }
        gaze(-2.4, 0); await wait(t, 900); gaze(2.4, 0); await wait(t, 900); gaze(0, 0); bubble('…'); await wait(t, 1500);
    });
    const oneLegSeq = t => posed(t, async pose => {         // đứng một chân, chân thứ hai thua nhanh hơn
        for (const [f, k, hold] of [['.fl', 1, 3000], ['.fr', -1, 900]]) {
            setA('watch'); flippers(pose, 80, .5); pose(f, 'translate(' + -k * 2 + 'px,-4px)'); await wait(t, hold);
            setA('balance'); bubble('!');
            for (let i = 1; i <= 7; i++) { pose('.pf', 'rotate(' + (i % 2 ? k : -k) * i * 1.6 + 'deg)', .11); await wait(t, 120); }
            pose(f, '', .15); pose('.pf', '', .2); flippers(pose, 0, .3); await wait(t, 900);
        }
        setA('watch'); gaze(0, 2); await wait(t, 1000);
    });
    const recallSeq = t => posed(t, async pose => {         // nhớ ra rồi quên ngay
        await wait(t, 800);
        pose('.pf', 'translateY(-2px) scale(.95,1.07)', .12); gaze(0, -1); bubble('!'); await wait(t, 1100);
        pose('.pf', '', .3); gaze(-2.4, 0); await wait(t, 800); gaze(2.4, 0); await wait(t, 800);
        gaze(0, -2); pose('.p-face', 'rotate(-8deg)'); bubble('?'); await wait(t, 1500);
        pose('.p-face', ''); gaze(0, 0); await wait(t, 600);
    });

    /* ---------- Danh sách hành vi nhóm A–D ----------
       Mỗi dòng: [tên, trọng số, ý tưởng, hàm]. Chưa có hàm → act() chỉ hiện ý tưởng, KHÔNG tự xuất hiện ngẫu nhiên.
       Làm xong: thay null bằng async t => { ... } (dùng setA, wait, bubble, gaze, setDir, tween, prop). */
    const EXTRA = [
        // A — đứng yên nhưng rất khó hiểu
        ['a_think', 1, 'Suy nghĩ về cuộc đời', thinkSeq],
        ['a_stare', .25, 'Nhìn chằm chằm vào màn hình', stareSeq],
        ['a_wings', .8, 'Phát hiện mình có cánh', wingsSeq],
        ['a_feet', .8, 'Kiểm tra chân', feetSeq],
        ['a_nothing', 1, 'Nhìn một thứ không tồn tại', nothingSeq],
        ['a_shy', .8, 'Đứng ngại ngùng', shySeq],
        // B — kết thúc bất ngờ
        ['b_trip', 1, 'Suýt té dù không có gì', tripSeq],
        ['b_fly', 1, 'Thử bay', flySeq],
        ['b_spin', .8, 'Tự xoay rồi chóng mặt', spinSeq],
        ['b_snowball', 1, 'Nặn cục tuyết rồi không biết làm gì', snowballSeq],
        ['b_poke', .8, 'Chọc mặt đất', pokeSeq],
        ['b_brain', .8, 'Não mất kết nối', brainSeq],
        // C — ngồi rất đời thường
        ['c_swing', 1, 'Ngồi đung đưa hai chân', swingSeq],
        ['c_lie', .6, 'Nằm ngửa nghỉ đời', lieSeq],
        ['c_hug', 1, 'Ngồi co chân', hugSeq],
        ['c_preen', .8, 'Chải lông', preenSeq],
        ['c_push', .8, 'Đẩy cục tuyết', pushSeq],
        // D — tự dưng bị khùng
        ['d_dance', .8, 'Nhảy một điệu không có nhạc', danceSeq],
        ['d_march', 1, 'Đi tại chỗ', marchSeq],
        ['d_bow', .8, 'Tự cúi chào không khí', bowSeq],
        ['d_clap', .8, 'Tự vỗ tay', clapSeq],
        ['d_oneleg', .8, 'Đứng thăng bằng một chân', oneLegSeq],
        ['d_recall', 1, 'Nhớ ra rồi quên ngay', recallSeq],
    ];
    const extraStub = idea => async t => { setA('watch'); bubble(idea); await wait(t, 2500); setA('idle'); };

    const ACTIONS = { juggle: juggleSeq, moonwalk: moonwalkSeq, fishwalk: fishWalkSeq, doze: dozeSeq, sweep: sweepSeq, umbrella: umbrellaSeq, water: waterSeq, gear: gearSeq, bounce: bounceAct, dangle: dangleAct, ride: rideAct, slip: slipSeq, lean: leanSeq, snowword: snowWordSeq, tea: teaSeq, snowman: buildSnowman, scratch: scratchSeq, shake: shakeSeq, sneeze: sneezeSeq, snow: snowChase, belly: bellySlide };
    EXTRA.forEach(([k, , idea, fn]) => { ACTIONS[k] = fn || extraStub(idea); });
    function act(name) {                                    // TEST: PenguinPet.act('belly') — chạy ngay một hành động; act() không tham số → liệt kê tên
        const f = ACTIONS[name];
        if (!f && name !== 'countdown') return Object.keys(ACTIONS).concat('countdown');
        if (asleep || demoing) { console.warn('[PenguinPet] Đang ngủ/demo: gọi PenguinPet.wake() hoặc PenguinPet.auto() trước'); return false; }
        if (name === 'countdown') { countdown(true); return true; }
        if (/^(slip|lean|snowword|water|gear)$/.test(name)) SubFx.debug(true);   // chạy tay: nếu hành động bị bỏ qua thì in lý do ra console
        run(async t => { try { await f(t); } finally { SubFx.debug(false); } await life(t); }); return true;
    }

    /* ---------- Micro-movement: cử động nhỏ nối giữa các hành động cho tự nhiên ----------
       pre: liếc nhìn + dồn trọng tâm trước khi đi/nhảy · post: chuẩn đứng dậy/lấy lại thăng bằng sau khi xong · gap: xen vài cử động nhỏ vào quãng nghỉ */
    const MOVERS = ['water', 'gear', 'slip', 'lean', 'snowword', 'wander', 'read', 'build', 'summit', 'snow', 'belly', 'jump'];
    const SETTLERS = ['juggle', 'moonwalk', 'fishwalk', 'water', 'gear', 'slip', 'lean', 'snowword', 'wander', 'read', 'build', 'summit', 'snow', 'belly', 'jump', 'sneeze', 'shake', 'scratch', 'stretch', 'yawn'];
    let lastMicro = '';
    const gaze = (x, y) => { el.style.setProperty('--gx', x.toFixed(1) + 'px'); el.style.setProperty('--gy', y.toFixed(1) + 'px'); };
    function lookTarget(k) {                                // hành động sắp làm nằm ở đâu → nhìn/quay mặt về đó trước khi đi
        const cx = px + S / 2, dirTo = x => (x >= cx ? 1 : -1);
        try {
            if (k === 'water' && env.icon) return { d: dirTo(env.icon.l + env.icon.w / 2), gy: -.8 };
            if (k === 'gear') { const b = document.getElementById('settings-btn'), wr = world.getBoundingClientRect(), r = b && b.getBoundingClientRect(); if (r && r.width > 8) return { d: dirTo(r.left + r.width / 2 - wr.left), gy: -1.8 }; }
            if (/^(slip|lean|snowword|read)$/.test(k) && env.sub) return { d: dirTo((env.sub.l + env.sub.e) / 2), gy: -1.6 };
            if ((k === 'build' || k === 'summit') && env.pill && env.pillOk) return { d: dirTo(env.pill.l + env.pill.w / 2), gy: -1 };
        } catch (e) { /* không đo được → liếc ngẫu nhiên như cũ */ }
        return null;
    }
    async function pre(t, k) {                              // sắp đi/nhảy: nhìn về phía đích (hoặc liếc ngẫu nhiên) rồi dồn trọng tâm, không bật đi ngay
        if (CFG.reduced || !MOVERS.includes(k)) return;
        const lt = lookTarget(k);
        if (lt) {
            if (lt.d !== dir) { gaze(lt.d * 2.4, lt.gy); setA('watch'); await wait(t, 140); setDir(lt.d); setA('m_turn'); await wait(t, 170); }   // quay hẳn về phía đích
            gaze(lt.d * 2.3, lt.gy); setA('watch'); await wait(t, rnd(420, 760));
        } else if (Math.random() < .7) { gaze(Math.random() < .6 ? 2.2 : -2.2, rf(-.7, .3)); setA('watch'); await wait(t, rnd(380, 700)); }
        setA('m_ready'); await wait(t, 230); gaze(0, 0);
    }
    async function post(t, k) {                             // vừa xong hành động: đứng dậy / lấy lại thăng bằng rồi mới nghỉ
        if (CFG.reduced) return;
        if (k === 'sit') { setA('m_getup'); await wait(t, 560); }
        else if (SETTLERS.includes(k)) { setA('m_settle'); await wait(t, 480); }
    }
    async function shuffle(t) {                             // nhích vài bước nhỏ tại chỗ
        const d = Math.random() < .5 ? -1 : 1, tx = clamp(px + d * rf(3, 6), env.minX, env.maxX);
        if (Math.abs(tx - px) < 2) return;
        if (d !== dir) { setDir(d); await wait(t, 160); }
        el.style.setProperty('--wd', '.34s'); setA('walk');
        const x0 = px; await tween(t, 380, k => { px = x0 + (tx - x0) * k; place(); }); setA('idle');
    }
    const MICRO = {
        glance: async t => { const s2 = Math.random() < .5 ? -1 : 1; gaze(s2 * 2.2, rf(-.8, .5)); setA('watch'); await wait(t, rnd(450, 900)); if (Math.random() < .5) { gaze(-s2 * 2.2, rf(-.5, .5)); await wait(t, rnd(350, 700)); } gaze(0, 0); setA('idle'); },
        sway: async t => { setA('m_sway'); await wait(t, 1000); setA('idle'); },
        flutter: async t => { setA('m_flutter'); await wait(t, 1050); setA('idle'); },
        tilt: async t => { setA('m_tilt'); await wait(t, rnd(600, 1000)); setA('idle'); },
        breathe: async t => { setA('m_breathe'); await wait(t, 1200); setA('idle'); },
        nod: async t => { setA('m_nod'); await wait(t, 1350); setA('idle'); },
        shuffle,
        peck: async t => { setA('m_peck'); await wait(t, 1500); setA('idle'); },                       // cúi mổ xuống đất hai cái
        ruffle: async t => { setA('m_ruffle'); await wait(t, 1050); setA('idle'); },                   // rũ lông nhẹ
        blink: async t => { setA('m_blink'); await wait(t, 950); setA('idle'); },                      // chớp mắt đôi
        rock: async t => { setA('m_rock'); await wait(t, 1350); setA('idle'); },                       // đổi chân: nghiêng trọng tâm qua lại
        flick: async t => { setA('m_flick'); await wait(t, 700); setA('idle'); },                      // vẫy nhẹ một cánh
        lookup: async t => { setA('watch'); gaze(rf(-1, 1), -2.3); await wait(t, rnd(600, 1000)); gaze(rf(-1.4, 1.4), 1.2); await wait(t, rnd(350, 600)); gaze(0, 0); setA('idle'); },   // ngước nhìn lên rồi cúi xuống
        tinyhop: async t => { const y0 = pfy, h = rf(3, 5); setA('crouch'); await wait(t, 90); setA('jump'); await tween(t, 260, k => { pfy = y0 - 4 * h * k * (1 - k); place(); }); pfy = y0; place(); await land(t); setA('idle'); },   // nhún nhảy tại chỗ
        turn: async t => { gaze(-dir * 2.4, 0); setA('watch'); await wait(t, 130); setDir(-dir); gaze(0, 0); setA('m_turn'); await wait(t, rnd(500, 800)); setA('idle'); }
    };
    async function microMove(t) {
        const e = MIND.energy / 100, lt = lateness(), ground = !onRail && !hiding && !perch && pfy >= env.ground - 1;
        const L = [['glance', 3], ['sway', 1.5], ['flutter', 1.2], ['tilt', 1.5], ['breathe', 1.5 + (1 - e) * 2], ['blink', 1.6], ['rock', 1.4], ['ruffle', 1.1], ['flick', 1], ['lookup', 1.5]];
        if (ground) L.push(['shuffle', .3], ['turn', .15], ['peck', 1.3]);
        if (ground && e > .5 && !CFG.reduced) L.push(['tinyhop', .15]);                  // đang sung → thỉnh thoảng nhún nhảy tại chỗ
        if (lt > .4 || e < .35) L.push(['nod', 1 + 2 * lt]);                   // khuya / mệt: gật gù buồn ngủ
        const ws = L.map(x => x[0] === lastMicro ? 0 : x[1]);
        let r = Math.random() * ws.reduce((a, b) => a + b, 0), pick = L[0][0];
        for (let i = 0; i < L.length; i++) if ((r -= ws[i]) < 0) { pick = L[i][0]; break; }
        lastMicro = pick; await MICRO[pick](t);
    }
    async function afterglow(t, k) {                        // hạ nhiệt theo hồ sơ; đang ngồi thì chỉ chớp mắt, không bật đứng dậy
        const p = ACTION_PROFILES[k], list = p && ((p.outcomes[outcome] || {}).afterglow || p.afterglow);
        if (CFG.reduced || !list || !list.length || Math.random() < .25) return;
        if (el.dataset.a === 'sit') { el.classList.add('pg-blink'); try { await wait(t, 180); } finally { el.classList.remove('pg-blink'); } return; }
        await MICRO[list[rnd(0, list.length - 1)]](t);
        lastMicro = '';
    }
    async function gap(t, total) {                          // nghỉ thật sự: 0–2 cử động nhỏ, cách nhau 3–8s; đang ngồi thì giữ nguyên dáng ngồi
        if (CFG.reduced) return wait(t, total);
        const sitting = el.dataset.a === 'sit';
        let left = total, n = 0;
        if (sitting) el.classList.add('pg-abs-rest');
        resting = true;
        try {
            while (left > 0 && MIND.mode !== 'focus') {
                const w = Math.min(left, rnd(1200, 2600)); await wait(t, w); left -= w;
                if (left < 1300 || n >= 1 || Math.random() > CFG.personality.microChance) continue;
                n++; const t0 = Date.now();
                if (!sitting) await MICRO[['glance', 'blink', 'tilt', 'sway', 'breathe'][rnd(0, 4)]](t);
                else if (Math.random() < .5) { el.classList.add('pg-blink'); await wait(t, 180); el.classList.remove('pg-blink'); }
                else { gaze(rf(-2, 2), rf(-1, .5)); await wait(t, rnd(900, 1800)); gaze(0, 0); }
                left -= Date.now() - t0;
            }
        } finally { resting = false; el.classList.remove('pg-abs-rest', 'pg-blink'); }
    }

    /* ---------- BehaviorEngine ---------- */
    const recent = [], PENALTY = { juggle: 1, moonwalk: 1, fishwalk: 1, doze: 1, sweep: 1, umbrella: 1, water: 1, gear: 1, slip: 1, lean: 1, snowword: 1, look: 1, read: 1, summit: 1, stretch: 1, yawn: 1, sit: 1, jump: 1, scratch: 1, shake: 1, sneeze: 1, snow: 1, belly: 1 };   // 3 hành vi gần nhất; những kiểu hay bị lặp thì giảm tần suất
    EXTRA.forEach(([k, , , fn]) => { if (fn) { PENALTY[k] = 1; SETTLERS.push(k); } });
    /* Danh mục: [tên, nhóm, trọng số, điều kiện, thẻ]. Nhóm quyết định tỉ lệ; `MOVES` là các việc làm chim đổi chỗ. */
    const wide = () => env.maxX - env.minX >= 150, full = () => !CFG.reduced;
    const CATALOG = [
        ['idle', 'stationary', .3], ['sit', 'stationary', .2, 0, 'sitting'], ['look', 'stationary', 1], ['stretch', 'stationary', 1.2, full],
        ['yawn', 'stationary', .3], ['scratch', 'stationary', .5], ['sneeze', 'stationary', .3], ['shake', 'stationary', .3, full],
        ['c_swing', 'stationary', .5, full, 'sitting'], ['c_lie', 'stationary', .2, () => full() && env.ground >= 34, 'sitting'],
        ['c_hug', 'stationary', .3, full, 'sitting'], ['c_preen', 'stationary', .5, full, 'sitting'], ['c_push', 'stationary', .5, full, 'sitting'],
        ['a_think', 'absurd', 1], ['a_stare', 'absurd', .25], ['a_wings', 'absurd', .8, full, 'inspect'], ['a_feet', 'absurd', .8, full, 'inspect'],
        ['a_nothing', 'absurd', 1, full], ['a_shy', 'absurd', .8, full], ['b_trip', 'absurd', .6, full, 'balance'],
        ['b_fly', 'absurd', .35, () => full() && MIND.energy > 35], ['b_spin', 'absurd', .5, () => full() && MIND.energy > 30, 'balance'],
        ['b_snowball', 'absurd', .7, full], ['b_poke', 'absurd', .8, full, 'inspect'], ['b_brain', 'absurd', .6, full, 'sitting'],
        ['d_dance', 'absurd', .6, () => full() && MIND.energy > 30], ['d_march', 'absurd', .8, full], ['d_bow', 'absurd', .8, full],
        ['d_clap', 'absurd', .7, full], ['d_oneleg', 'absurd', .6, full, 'balance'], ['d_recall', 'absurd', 1, full],
        ['wander', 'locomotion', 3], ['read', 'locomotion', 1, () => env.sub], ['moonwalk', 'locomotion', .5, () => full() && wide()],
        ['belly', 'locomotion', .5, () => full() && MIND.energy > 35 && wide(), 'balance'], ['jump', 'locomotion', .5, () => full() && MIND.energy > 55],
        ['build', 'special', 1.5, () => env.climb && MIND.energy > 45], ['summit', 'special', .5, () => full() && MIND.energy > 55 && perchPile()],
        ['juggle', 'special', .7, () => full() && env.ground >= 40], ['fishwalk', 'special', .5, () => full() && wide()],
        ['doze', 'special', .5, full], ['sweep', 'special', .5, () => full() && wide()], ['umbrella', 'special', .4, () => full() && wide() && env.ground >= 40],
        ['snow', 'special', .6, () => full() && env.W >= 260 && env.ground >= 34], ['water', 'special', .6, () => full() && blockOK()],
        ['gear', 'special', .6, () => full() && blockOK()], ['slip', 'special', .5, subOK, 'balance'], ['lean', 'special', .4, subOK], ['snowword', 'special', .4, subOK]
    ].map(([k, group, w, ok, tag]) => ({ k, group, w, ok: ok || null, tag: tag || '' }));
    const MOVES = ['wander', 'read', 'moonwalk', 'belly', 'jump', 'build', 'summit', 'fishwalk', 'sweep', 'umbrella', 'snow', 'water', 'gear', 'slip', 'lean', 'snowword'];
    const MOODS = {
        chill: { c_swing: 2, c_lie: 1.5, c_hug: 1.5, look: 2 },
        curious: { a_wings: 3, a_feet: 3, a_nothing: 2.5, b_poke: 3, look: 2 },
        silly: { b_fly: 2.5, d_march: 3, d_dance: 3, d_clap: 3, d_oneleg: 3 },
        confused: { a_think: 3, a_stare: 2, d_recall: 3 },
        sleepy: { b_brain: 3, yawn: 4, sit: 1.5, c_lie: 1.5, d_dance: .2, b_fly: .2 },
        restless: { b_spin: 2.5, d_march: 2, stretch: 3, a_shy: 1.5, wander: 1.5 }
    };
    /* ---------- ACTION_PROFILES: [loại nhịp, nên nối tiếp, nên tránh, tư thế cuối, afterglow] ---------- */
    const PACE = { small: [[250, 600], [1800, 3500]], watch: [[300, 700], [2000, 4500]], sit: [[300, 800], [3500, 6500]],
        move: [[700, 1300], [2500, 5000]], perf: [[800, 1500], [3500, 6500]], dizzy: [[1200, 2500], [3000, 6000]] };
    const VIGOR = 'jump d_dance d_march b_spin b_fly belly moonwalk juggle build summit'.split(' ');
    const SITS = 'sit c_swing c_lie c_hug c_preen c_push';
    const prof = (pace, follow, avoid, posture, glow, outcomes) => ({ recovery: PACE[pace][0], quiet: PACE[pace][1], pace,
        followUps: follow ? follow.split(' ') : [], avoid: avoid ? avoid.split(' ') : [], posture: posture || 'stand',
        afterglow: glow ? glow.split(' ') : [], outcomes: outcomes || {} });
    const ACTION_PROFILES = {
        idle: prof('small', 'look wander sit', '', '', 'blink glance'),
        sit: prof('sit', 'c_swing c_hug c_preen look', 'jump belly', 'sit', 'blink'),
        look: prof('watch', 'a_think a_stare wander', '', '', 'blink'),
        stretch: prof('small', 'look wander', '', '', 'breathe'),
        yawn: prof('small', 'sit yawn doze b_brain', 'jump d_dance', '', 'blink'),
        scratch: prof('small', 'shake look wander', '', '', 'glance'),
        sneeze: prof('small', 'shake look sit', 'd_dance', '', 'glance'),
        shake: prof('small', 'look scratch wander', '', '', 'glance'),
        c_swing: prof('sit', 'c_swing look c_preen', 'jump belly', 'sit', 'blink'),
        c_lie: prof('sit', 'sit look', 'jump belly d_dance', 'sit', 'blink'),
        c_hug: prof('sit', 'c_swing look c_preen', 'jump', 'sit', 'blink'),
        c_preen: prof('sit', 'shake sit', 'jump', 'sit', 'blink'),
        c_push: prof('sit', 'look sit', '', 'sit', 'blink'),
        a_think: prof('watch', 'look a_stare wander', '', '', 'glance blink'),
        a_stare: prof('watch', 'a_think look', '', '', 'blink tilt'),
        a_wings: prof('watch', 'a_think b_fly', '', '', 'flutter'),
        a_feet: prof('dizzy', 'look wander a_think', VIGOR.join(' '), '', 'rock'),
        a_nothing: prof('watch', 'b_poke a_think look', '', '', 'glance'),
        a_shy: prof('watch', 'look sit', 'd_clap d_dance', '', 'blink'),
        b_trip: prof('dizzy', 'look scratch a_stare', VIGOR.join(' '), '', 'glance rock'),
        b_fly: prof('perf', 'sit look a_wings', 'b_spin jump d_dance', 'sit', 'blink'),
        b_spin: prof('dizzy', 'sit c_hug wander look', VIGOR.join(' '), '', 'rock blink'),
        b_snowball: prof('watch', 'look c_push', '', '', 'glance'),
        b_poke: prof('watch', 'a_think look', '', '', 'glance'),
        b_brain: prof('sit', 'sit yawn', VIGOR.join(' '), 'sit', 'blink'),
        d_dance: prof('perf', 'a_wings wander jump d_clap', 'b_spin sit', '', 'breathe'),
        d_march: prof('perf', 'wander d_dance d_bow', 'b_spin', '', 'breathe'),
        d_bow: prof('small', 'look a_wings', '', '', 'blink'),
        d_clap: prof('perf', 'jump d_dance a_wings', 'sit', '', 'breathe'),
        d_oneleg: prof('dizzy', 'wander look', VIGOR.join(' '), '', 'rock'),
        d_recall: prof('watch', 'a_think look', '', '', 'blink'),
        wander: prof('move', 'look sit read', '', '', 'breathe glance'),
        read: prof('watch', 'a_think wander look', '', '', 'blink'),
        moonwalk: prof('perf', 'd_bow a_wings jump d_clap', 'sit', '', 'breathe', {
            hit: { followUps: ['look', 'scratch', 'shake', 'a_think'], avoid: VIGOR },
            clean: { followUps: ['d_bow', 'a_wings', 'jump', 'd_clap'] } }),
        belly: prof('dizzy', 'shake look wander', 'belly b_spin d_oneleg', '', 'ruffle'),
        jump: prof('move', 'look jump a_wings', 'sit', '', 'breathe'),
        build: prof('perf', 'look summit', '', '', 'breathe'),
        summit: prof('move', 'look wander', '', '', 'breathe'),
        juggle: prof('perf', 'd_dance d_clap jump wander', '', '', 'breathe', {
            success: { followUps: ['d_dance', 'd_clap', 'jump', 'wander'], avoid: ('a_feet b_brain ' + SITS).split(' '), block: true },
            fail: { followUps: ['look', 'scratch', 'shake', 'a_think'], avoid: VIGOR, afterglow: ['glance'], pace: 'dizzy' } }),
        fishwalk: prof('perf', 'look wander', '', '', 'breathe', {
            gulp: { followUps: ['d_dance', 'd_clap', 'wander'] },
            drop: { followUps: ['look', 'a_think', 'sit'], avoid: VIGOR, afterglow: ['glance'] },
            slap: { followUps: ['scratch', 'shake', 'look'], avoid: VIGOR, afterglow: ['rock'], pace: 'dizzy' } }),
        doze: prof('dizzy', 'look yawn', VIGOR.join(' '), '', 'blink'),
        sweep: prof('move', 'look sneeze shake sit', '', '', 'breathe'),
        umbrella: prof('perf', 'sneeze shake look', 'd_dance', '', 'ruffle'),
        snow: prof('move', 'look jump shake wander', '', '', 'breathe'),
        water: prof('move', 'look wander', '', '', 'glance'),
        gear: prof('move', 'a_wings wander', '', '', 'breathe'),
        slip: prof('move', 'look wander', 'belly b_spin', '', 'rock'),
        lean: prof('sit', 'lean look wander', 'jump', '', 'blink'),
        snowword: prof('watch', 'look sneeze shake', '', '', 'glance')
    };
    let lastAct = null, outcome = '';
    const transOf = k => Object.assign({}, ACTION_PROFILES[k], ACTION_PROFILES[k].outcomes[lastAct.outcome]);
    function transition(k) {                                // hệ số chuyển tiếp: hành động + kết cục + năng lượng + tư thế
        let f = 1; const p = ACTION_PROFILES[k];
        if (MIND.energy < 55) f *= VIGOR.includes(k) ? .5 : p.pace === 'sit' ? 1.5 : 1;
        if (!lastAct) return f;
        const a = transOf(lastAct.k);
        if (a.followUps.includes(k)) f *= 5;
        if (a.avoid.includes(k)) f *= a.block ? 0 : .06;
        if (lastAct.posture === 'sit') f *= p.posture === 'sit' ? 1.8 : MOVES.includes(k) ? .5 : 1;
        return f;
    }
    const finish = k => { if (outcome === 'skip') return false; remember(k); lastAct = { k, outcome, posture: el.dataset.a === 'sit' ? 'sit' : 'stand' }; return true; };
    async function settleDown(t, k) {                       // recovery → afterglow
        if (!lastAct) return;
        const ms = rf(...PACE[transOf(k).pace][0]), t0 = vnow();
        if (!CFG.reduced && el.dataset.a !== 'sit' && SETTLERS.includes(k) && !EXTRA.some(x => x[0] === k)) {
            await transitionPose(t, 'm_settle'); await wait(t, 480); await transitionPose(t, 'idle');
        }
        await wait(t, Math.max(0, ms - (vnow() - t0)));
        await afterglow(t, k);
    }
    const quietMs = k => rf(...PACE[(lastAct ? transOf(k) : ACTION_PROFILES[k]).pace][1]) * (1 + .15 * lateness());
    const SEQUENCES = [
        ['a_feet', 'a_wings', 'a_think', 'a_stare', 'sit'], ['a_wings', 'b_fly', 'a_stare'], ['a_nothing', 'b_poke', 'a_think'],
        ['a_shy', 'm:nod', 'm:blink', 'd_clap'], ['b_trip', 'a_stare', 'd_bow'], ['d_dance', 'm:breathe', 'b_spin']
    ];
    let mood = 'chill', moodLeft = 0, moodAt = Date.now();
    function updateMood() {                                 // chỉ đổi giữa hai hành vi; thời gian ẩn tab không tính quá 30s
        const now = Date.now(); moodLeft -= Math.min(now - moodAt, 30000); moodAt = now;
        if (moodLeft > 0) return;
        const names = Object.keys(MOODS).filter(m => m !== mood);
        mood = MIND.energy < 40 || lateness() > .5 ? 'sleepy' : names[rnd(0, names.length - 1)];
        moodLeft = rf(...CFG.personality.moodMs);
    }
    const weighted = (L, f) => { let r = Math.random() * L.reduce((a, x) => a + f(x), 0); return L.find(x => (r -= f(x)) < 0) || L[L.length - 1]; };
    const usable = x => !x.ok || x.ok();
    function choose() {
        const movedLately = recent.slice(-CFG.personality.moveGap).some(k => MOVES.includes(k)), last = recent[recent.length - 1];
        const lastTags = recent.slice(-2).map(k => (CATALOG.find(x => x.k === k) || {}).tag);
        const next = lastAct ? transOf(lastAct.k).followUps : [];
        const L = CATALOG.filter(x => usable(x) && (x.k !== last || next.includes(x.k)) && !(movedLately && MOVES.includes(x.k) && !next.includes(x.k)));
        if (!L.length) return { k: 'idle', group: 'stationary' };
        const w = x => x.w * (MOODS[mood][x.k] || 1) * (recent.includes(x.k) ? .12 : 1) * (x.tag && x.tag !== 'sitting' && lastTags.includes(x.tag) ? .1 : 1);
        const base = {}; L.forEach(x => { base[x.group] = (base[x.group] || 0) + w(x); });   // giữ tỉ lệ nhóm, nhưng followUps khác nhóm vẫn được ưu tiên
        const F = L.filter(x => next.includes(x.k));
        if (F.length && Math.random() < .65) return weighted(F, x => Math.sqrt(w(x)) * transition(x.k));   // ưu tiên nối tiếp, vẫn còn 35% tự do
        return weighted(L, x => CFG.personality.groups[x.group] * w(x) / base[x.group] * transition(x.k));
    }
    const remember = k => { recent.push(k); while (recent.length > CFG.personality.recentLimit) recent.shift(); };
    async function perform(t, k) {
        const own = EXTRA.some(x => x[0] === k);            // hành vi mới tự có nhịp mở/kết: không chèn pre/post làm hỏng cú chốt
        outcome = '';
        const item = CATALOG.find(x => x.k === k), wantsSit = !!item && item.tag === 'sitting';
        if (el.dataset.a === 'sit' && !wantsSit) await transitionPose(t, 'idle');        // đứng dậy trước khi làm việc khác
        else if (el.dataset.a !== 'sit' && wantsSit && !onRail) await transitionPose(t, 'sit');
        if (!own) await pre(t, k);
        if (k === 'build') await buildAndClimb(t);
        else if (k === 'wander') await wander(t);
        else if (k === 'look') { setA('look'); await wait(t, 2500); }
        else if (k === 'summit') await summit(t);
        else if (k === 'read') { const s = env.sub; await walkTo(t, rf(s.l, Math.max(s.l, s.e - S))); setA('read'); await wait(t, rnd(3500, 5500)); }   // đứng dưới subtitle dò chữ
        else if (k === 'stretch') { setA('stretch'); await wait(t, 1700); }
        else if (k === 'yawn') {
            const lt = lateness(); setA('yawn'); if (lt > .3) bubble('z'); await wait(t, 1700);
            if (lt > .5 && Math.random() < .35) { setA('idle'); await wait(t, 550); setA('yawn'); await wait(t, 1700); }   // khuya: ngáp liền hai cái
        }
        else if (NEW3.includes(k) || FUN.includes(k) || EXTRA.some(x => x[0] === k)) await ACTIONS[k](t);
        else if (k === 'scratch') await scratchSeq(t);
        else if (k === 'shake') await shakeSeq(t);
        else if (k === 'sneeze') await sneezeSeq(t);
        else if (k === 'snow') await snowChase(t);
        else if (k === 'belly') await bellySlide(t);
        else if (k === 'water') await waterSeq(t);
        else if (k === 'gear') await gearSeq(t);
        else if (k === 'slip') await slipSeq(t);
        else if (k === 'lean') await leanSeq(t);
        else if (k === 'snowword') await snowWordSeq(t);
        else if (k === 'sit') { setA('sit'); await wait(t, rnd(3000, 6000)); }
        else if (k === 'jump') { await crouch(t); setA('jump'); await wait(t, 650); await land(t); }
        if (!own && k !== 'sit') await transitionPose(t, 'idle');
    }
    async function behave(t) {
        if (perch) await leavePile(t);
        gaze(0, 0); rot = 0;                                // ngắt giữa chừng → dọn ánh nhìn/độ nghiêng còn sót trước khi bắt đầu việc mới
        env = measure(); if (!onRail) pfy = env.ground; renderPile();
        if (pendingWave) {
            pendingWave = false; lastWave = Date.now();
            setA('wave'); await wait(t, 1900); setA('idle'); await wait(t, 600); return;
        }
        if (MIND.mode === 'focus') return focusSeq(t);                              // Pomodoro: ngồi tập trung
        if (MIND.brk && Date.now() >= MIND.teaAt) return teaSeq(t);                 // giờ nghỉ Pomodoro: pha trà ngồi nhâm nhi
        if (MIND.energy < CFG.mind.tired) return restSeq(t, 'tired');               // cạn năng lượng: ngồi nghỉ
        const e = MIND.energy / 100;                                                 // càng nhiều năng lượng càng hăng hái
        updateMood();
        if (CFG.personality.enabled && !CFG.reduced && MIND.energy > 40 && Math.random() < CFG.personality.seqChance) {
            const seq = SEQUENCES[rnd(0, SEQUENCES.length - 1)];
            if (!recent.includes(seq[1])) {
                for (const k of seq) {
                    if (MIND.mode === 'focus') break;
                    if (k.startsWith('m:')) await MICRO[k.slice(2)](t);
                    else {
                        const item = CATALOG.find(x => x.k === k); if (item && !usable(item)) break;
                        await perform(t, k); if (!finish(k)) break; await settleDown(t, k);
                        await gap(t, quietMs(k) * (/perf|dizzy/.test(ACTION_PROFILES[k].pace) ? 1 : .5));
                    }
                }
                return;
            }
        }
        const item = lateness() > 0 && Math.random() < .1 ? { k: 'yawn', group: 'stationary' } : choose();
        await perform(t, item.k);
        if (!finish(item.k)) { remember(item.k); return wait(t, 800); }
        await settleDown(t, item.k);
        await gap(t, quietMs(item.k));
    }
    const life = async t => { for (;;) await behave(t); };
    const startLife = () => run(life);

    /* ---------- Giấc ngủ ---------- */
    const setBlanket = v => { el.dataset.blanket = v; };
    async function sleepSeq(t, instant) {
        sleepPose = false;
        if (perch) await leavePile(t); if (hiding) toGround();
        else if (stairs || onRail) { if (onRail && !instant) await descend(t); else toGround(); }
        env = measure(); const x = Math.min(env.maxX, env.minX + 8);
        if (instant) { px = x; pfy = env.ground; setDir(1); place(); } else await walkTo(t, x, 0, 1e5);
        setA('sit'); await wait(t, 700); setBlanket(1); await wait(t, 600);
        setA('nap_lean'); await wait(t, 1600);               // gật gù, nghiêng dần trước khi ngủ hẳn
        setA('sleep'); sleepPose = true;                    // giữ nguyên tới khi hết giờ
    }
    async function wakeSeq(t) {
        asleep = false; sleepPose = false; setBlanket(0); MIND.energy = Math.max(MIND.energy, MIND.cap); await wait(t, 600);   // ngủ dậy: đầy năng lượng
        setA('shiver'); await wait(t, 900);                 // vừa chui khỏi chăn: rùng mình
        setA('yawn'); await wait(t, 1700); setA('stretch'); await wait(t, 1700); setA('idle'); await wait(t, 500);
        await life(t);
    }

    /* ---------- Bật/tắt nhân vật từ Cài đặt ---------- */
    function setEnabled(on) {                               // false: dừng hẳn + ẩn · true: hiện lại, đứng dưới đất rồi sống tiếp
        on = !!on; if (!el || on === !disabled) return;
        disabled = !on;
        if (!on) {
            abort(); Phys.reset(); SubFx.end(); subHold = false; hiding = false; clearClip(); dismissStairs(true);
            onRail = false; railSig = null; perch = null; rot = 0; world.style.display = 'none';
        } else {
            world.style.display = ''; toGround();
            if (asleep) run(t => sleepSeq(t, true)); else startLife();
        }
    }

    /* ---------- Cổng thời gian: xuất hiện / rời đi khi bật, tắt trong Cài đặt ---------- */
    let porting = false;
    const PORTAL_SVG = (() => {
        let arms = '';
        for (let i = 0; i < 7; i++) arms += '<path transform="rotate(' + (i * 360 / 7).toFixed(1) + ')" d="M2 0 C10 -3 19 3 21 14 S14 33 0 36" stroke="' + (i % 2 ? '#e0fbff' : '#4fd8ff') + '" stroke-width="' + (i % 2 ? 1.3 : 3) + '"/>';
        return '<svg viewBox="-30 -42 60 84"><defs><radialGradient id="pgPt"><stop offset="0" stop-color="#1e4fc0"/><stop offset=".55" stop-color="#1d6fe0"/><stop offset=".85" stop-color="#22b8f0"/><stop offset="1" stop-color="#b8f6ff"/></radialGradient><clipPath id="pgPc"><ellipse rx="24" ry="36"/></clipPath></defs>' +
            '<ellipse rx="24" ry="36" fill="url(#pgPt)"/><g clip-path="url(#pgPc)"><g transform="scale(.8 1.15)"><g class="swirl" fill="none" stroke-linecap="round" opacity=".85">' + arms + '</g></g></g>' +
            '<ellipse rx="26.5" ry="38.5" fill="none" stroke="#1b2432" stroke-width="5"/><ellipse rx="24.2" ry="36.2" fill="none" stroke="#9cf0ff" stroke-width="1"/>' +
            '<path d="M-26.5 -4V4M26.5 -4V4M-20 -27l3-4M20 -27l-3-4M-20 27l3 4M20 27l-3 4" stroke="#6fe3ff" stroke-width="1.6" stroke-linecap="round"/></svg>';
    })();
    function portalX() {                                    // giữa lời chào (tiêu đề ngày) và thanh tab
        let l = env.icon ? env.icon.r : 0;
        const wl = world.getBoundingClientRect().left;
        ['greeting-title', 'greeting-sub'].forEach(id => {
            const n = $(id); if (!n || !n.offsetParent) return;
            const r = document.createRange(); r.selectNodeContents(n);
            l = Math.max(l, Math.min(r.getBoundingClientRect().right, n.getBoundingClientRect().right) - wl);
        });
        return clamp((l + env.nav.l) / 2, env.minX + S / 2, env.maxX + S / 2);
    }
    const WAVE = .9;                                        // tốc độ sóng xung kích (px/ms): vòng sáng và nhịp rung dùng chung
    function fxNode(cls, x, y) {                            // phần tử hiệu ứng nằm trong #penguin-world: bị cắt gọn trong header
        const d = document.createElement('i');
        d.className = cls; d.setAttribute('aria-hidden', 'true');
        d.style.left = x + 'px'; d.style.top = y + 'px';
        world.appendChild(d); return d;
    }
    function sparks(x, y, n, reach, inward) {               // inward: hút vào cổng (tụ lực) · ngược lại: nổ bung ra
        for (let i = 0; i < n; i++) {
            const d = fxNode('pg-spark', x, y), a = Math.random() * Math.PI * 2, r = rf(reach * .3, reach);
            d.style.width = rf(6, 26) + 'px'; d.style.height = rf(2, 4.5) + 'px';
            const far = { transform: 'rotate(' + a + 'rad) translateX(' + r + 'px) scaleX(' + (inward ? 1 : .15) + ')', opacity: 0 };
            const near = { transform: 'rotate(' + a + 'rad) translateX(10px) scaleX(' + (inward ? .2 : 1.6) + ')', opacity: 1 };
            d.animate(inward ? [far, near] : [near, far], { duration: inward ? rf(350, 600) : rf(500, 1000), delay: inward ? rf(0, 350) : rf(0, 60),
                easing: inward ? 'cubic-bezier(.6,0,.9,.5)' : 'cubic-bezier(.1,.75,.25,1)', fill: 'both' }).onfinish = () => d.remove();
        }
    }
    function quake(x) {                                     // sóng lan tới phần tử nào thì phần tử đó bị đẩy văng ra xa cổng rồi dao động tắt dần
        const cx = world.getBoundingClientRect().left + x;
        header.querySelectorAll('.greet-icon, #greeting-title, .greet-sub, #main-tabs-container > button, #main-tabs-container > .nav-divider, #main-tabs-pill').forEach(n => {
            const r = n.getBoundingClientRect(); if (!r.width) return;
            const dx = r.left + r.width / 2 - cx, dist = Math.abs(dx), s = dx < 0 ? -1 : 1, k = Math.max(.5, 1 - dist / 1100);
            n.animate([0, 1, -.65, .42, -.25, .12, 0].map(v => ({ translate: (s * v * 13 * k) + 'px ' + (-v * 7 * k) + 'px', rotate: (s * v * 5 * k) + 'deg', scale: 1 + Math.abs(v) * .12 * k })),
                { duration: 700, delay: dist / WAVE, easing: 'ease-out', composite: 'add' });
        });
    }
    function boom(x, y, gate) {                             // MỘT thời điểm nổ: chớp sáng + sóng + tia + cổng giật + header rung
        const f = fxNode('pg-flash', x, y); f.animate([{ scale: .2, opacity: 1 }, { scale: 1.6, opacity: .9, offset: .25 }, { scale: 3.2, opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => f.remove();
        [0, 110, 220].forEach((delay, i) => {
            const g = fxNode('pg-ring', x, y), R = 600 - i * 120;
            g.animate([{ width: '20px', height: '20px', opacity: 1 - i * .25, borderWidth: '9px' }, { width: R * 2 + 'px', height: R * 2 + 'px', opacity: 0, borderWidth: '1px' }],
                { duration: R / WAVE, delay, easing: 'linear', fill: 'both' }).onfinish = () => g.remove();
        });
        sparks(x, y, 170, 330);
        gate.animate([{ scale: .78, filter: 'brightness(2.6)' }, { scale: 1.3, filter: 'brightness(2)', offset: .2 }, { scale: .94, offset: .55 }, { scale: 1, filter: 'brightness(1)' }], { duration: 650, easing: 'ease-out' });
        quake(x);
    }
    const charge = async (t, x, y, gate) => {               // tụ lực: hạt bị hút vào, cổng co lại và sáng dần
        gate.classList.add('charge'); sparks(x, y, 70, 170, true);
        const a = gate.animate([{ scale: 1, filter: 'brightness(1)' }, { scale: .78, filter: 'brightness(2.6)' }], { duration: 950, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
        await wait(t, 950); a.cancel(); gate.classList.remove('charge');
    };
    async function portalHop(t, toX, out) {                       // văng ra khỏi cổng (out) hoặc nhảy vào cổng, theo đường vòng cung
        const x0 = px, base = env.ground, ms = 560;
        setA('jump');
        dEl.animate(out ? [{ scale: .1, translate: '0 -10px', filter: 'brightness(6)' }, { scale: 1.45, translate: '0 0', filter: 'brightness(1.8)', offset: .45 }, { scale: 1, filter: 'brightness(1)' }]
            : [{ scale: 1, filter: 'brightness(1)' }, { scale: 1.15, filter: 'brightness(1.5)', offset: .4 }, { scale: .08, translate: '0 -8px', filter: 'brightness(6)' }], { duration: ms, easing: 'ease-out', fill: out ? 'none' : 'forwards' });
        await tween(t, ms, k => { px = x0 + (toX - x0) * (out ? 1 - (1 - k) * (1 - k) : k * k); pfy = base - Math.sin(k * Math.PI) * 24; place(); });
        pfy = base; place();
    }
    let sayEl = null;
    async function say(t, text, ms) {                       // lời thoại nằm TRONG header: trên đầu chim, chìa về phía xa cổng
        const gate = world.querySelector('.pg-portal'), cx = px + S / 2;
        const left = !!gate && cx < gate.offsetLeft + 24;
        sayEl = speechNode(text, left ? 'left' : '');
        world.appendChild(sayEl);
        const w = sayEl.offsetWidth, h = sayEl.offsetHeight;
        sayEl.style.left = clamp(left ? cx + 12 - w : cx - 12, 4, world.clientWidth - w - 4) + 'px';
        sayEl.style.top = Math.max(2, env.ground - S - h - 5) + 'px';
        await wait(t, ms);
        const o = sayEl; o.animate([{ opacity: 1 }, { opacity: 0, translate: '0 -6px' }], { duration: 220, fill: 'forwards' }).onfinish = () => o.remove();
    }
    const blink = async (t, n) => { for (let i = 0; i < n; i++) { el.classList.add('pg-blink'); await wait(t, 130); el.classList.remove('pg-blink'); await wait(t, 190); } };   // chớp mắt
    /* Cảm xúc ngẫu nhiên khi ra / vào cổng. Kiểu nào cũng phải nói "Xin chào" hoặc "Tạm biệt". */
    const lastMood = {};
    function pickMood(key, list) {                          // bốc ngẫu nhiên, không lặp lại kiểu vừa diễn
        let i; do { i = rnd(0, list.length - 1); } while (i === lastMood[key]);
        lastMood[key] = i; return list[i];
    }
    const oneOf = a => a[rnd(0, a.length - 1)];
    function moodKit(t, center, side) {
        const act = async (a, ms) => { setA(a); await wait(t, ms); };
        const talk = async (a, list, ms) => { setA(a); await say(t, oneOf(list), ms || 1600); };
        const go = (dx, fast) => walkTo(t, center + side * dx, null, null, fast);
        const face = d => setDir(d * side);                 // 1: quay ra xa cổng · -1: nhìn về cổng
        return { act, talk, go, face };
    }
    function helloMoods(t, center, side) {
        const { act, talk, go, face } = moodKit(t, center, side);
        const hi = a => talk(a, ['Xin chào!', 'Xin chào nha!', 'Xin chào, mình đây!'], 1800);
        return [
            async () => {   // bỡ ngỡ
                await blink(t, 3); face(-1); await act('peek', 1000); face(1); await act('peek', 1000);
                await talk('look', ['?', 'Đây là đâu?']); face(-1); await hi('wave');
            },
            async () => {   // hào hứng
                await hi('jump'); await go(90, true); await go(40, true); face(-1); await act('celebrate', 1300);
            },
            async () => {   // chóng mặt
                await act('dizzy', 1800); await talk('dizzy', ['Chóng mặt quá…', 'Quay cuồng luôn…']);
                await act('shake', 700); face(-1); await hi('wave');
            },
            async () => {   // còn ngái ngủ
                await act('yawn', 1600); await talk('tired', ['Đang ngủ mà…', 'Mấy giờ rồi?']);
                await blink(t, 2); await act('stretch', 1400); await hi('wave');
            },
            async () => {   // bị lạnh
                await act('shiver', 1200); setA('sneeze_pre'); await wait(t, 500); await talk('sneeze', ['Hắt xì!'], 900);
                await act('shake', 600); face(-1); await hi('wave');
            },
            async () => {   // nhút nhát
                face(-1); await act('crouch', 900); await act('peek', 1200); await talk('look', ['…', 'Có ai không?']);
                await go(70); face(-1); await blink(t, 2); await hi('wave');
            }
        ];
    }
    function byeMoods(t, center, side) {
        const { act, talk, go, face } = moodKit(t, center, side);
        const bye = a => talk(a, ['Tạm biệt!', 'Tạm biệt nha!', 'Tạm biệt, hẹn gặp lại!'], 1800);
        return [
            async () => {   // lưu luyến
                await blink(t, 2); await bye('wave'); await go(80); face(-1); await talk('look', ['Nhớ mình nhé…']); await go(40);
            },
            async () => {   // vui vẻ
                await act('celebrate', 1200); await bye('jump'); await act('wave', 800);
            },
            async () => {   // buồn ngủ, về đi ngủ
                await act('yawn', 1500); await talk('tired', ['Mình đi ngủ đây…']); await bye('wave');
            },
            async () => {   // dỗi
                face(1); await talk('sit', ['Đuổi mình hả?', 'Hứ…'], 1500); await blink(t, 2);
                await act('m_getup', 500); face(-1); await bye('wave');
            },
            async () => {   // vội vàng
                await talk('jump', ['Ơ, đi luôn à?', 'Trễ mất rồi!'], 1100); await go(95, true); await go(40, true);
                face(-1); await bye('wave');
            },
            async () => {   // ngập ngừng
                await bye('wave'); face(1); await act('look', 800); face(-1); await talk('scratch', ['Hay ở thêm chút…']);
                await act('m_nod', 700); await talk('wave', ['Thôi, đi đây!'], 1200);
            }
        ];
    }
    async function vanish(t, x, y, gate, center) {         // rời đi: cổng hút nhẹ → chim xoáy vào tâm → cổng khép êm
        const glow = b => 'drop-shadow(0 0 ' + (6 * b) + 'px #38d5ff) brightness(' + b + ')';
        const ms = 900;
        gate.classList.add('charge');                        // vòng xoáy quay nhanh suốt lúc hút
        gate.animate([{ transform: 'scale(1)', filter: glow(1) }, { transform: 'scale(1.14)', filter: glow(1.5) }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
        await crouch(t, 220);                                // nhún lấy đà
        sparks(x, y, 36, 90, true);
        setA('jump');
        const x0 = px, y0 = pfy, y1 = y + S / 2;             // đích: tâm chim trùng tâm cổng
        dEl.animate([
            { transformOrigin: '50% 50%', scale: 1, rotate: '0deg', opacity: 1, filter: 'brightness(1)' },
            { transformOrigin: '50% 50%', scale: .85, rotate: '60deg', opacity: 1, filter: 'brightness(1.3)', offset: .5 },
            { transformOrigin: '50% 50%', scale: 0, rotate: '540deg', opacity: 0, filter: 'brightness(3)' }
        ], { duration: ms, easing: 'cubic-bezier(.45,0,.75,.6)', fill: 'forwards' });
        await tween(t, ms, k => {
            const e = k * k * (3 - 2 * k);                   // vào và ra đều êm
            px = x0 + (center - x0) * e; pfy = y0 + (y1 - y0) * e - Math.sin(k * Math.PI) * 14; place();
        });
        el.style.visibility = 'hidden'; dEl.getAnimations().forEach(a => a.cancel()); pfy = env.ground; place();
        // một chuyển động liền mạch: phình nhẹ → khép thành khe sáng → tắt
        gate.animate([
            { transform: 'scale(1.14,1.14)', opacity: 1, filter: glow(1.5), easing: 'ease-out' },
            { transform: 'scale(1.22,1.18)', opacity: 1, filter: glow(1.8), offset: .25, easing: 'cubic-bezier(.55,0,.6,1)' },
            { transform: 'scale(.08,.95)', opacity: 1, filter: glow(2.4), offset: .75, easing: 'ease-in' },
            { transform: 'scale(0,0)', opacity: 0, filter: glow(3) }
        ], { duration: 800, fill: 'forwards' });
        await wait(t, 600);
        const f = fxNode('pg-flash', x, y);                  // đốm sáng tan dần khi cổng vừa khép
        f.animate([{ scale: .1, opacity: 0 }, { scale: .5, opacity: .85, offset: .3 }, { scale: 1, opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'both' }).onfinish = () => f.remove();
        sparks(x, y, 24, 70);
        await wait(t, 700);
    }
    async function portalSeq(t, on, gate, x) {
        const y = env.ground - 33, side = x - 90 > env.minX ? -1 : 1;    // side: hướng nhân vật bước ra / đứng chờ
        const center = x - S / 2;
        // mở: chấm sáng → khe dọc → bung thành cổng
        gate.animate([{ transform: 'scale(0,0)', opacity: 0 }, { transform: 'scale(.07,.55)', opacity: 1, offset: .25 }, { transform: 'scale(.09,1.1)', opacity: 1, offset: .45 },
            { transform: 'scale(1.09,.97)', opacity: 1, offset: .8 }, { transform: 'scale(1,1)', opacity: 1 }], { duration: 1150, easing: 'ease-in-out', fill: 'forwards' });
        await wait(t, 1200);
        if (on) {
            await charge(t, x, y, gate);
            px = center; pfy = env.ground; setDir(side); place(); el.style.visibility = '';
            boom(x, y, gate); await portalHop(t, center + side * 40, true);    // chim văng ra đúng lúc nổ
            await land(t); setA('idle'); await wait(t, 500);
            await pickMood('hello', helloMoods(t, center, side))();
            setA('idle');
        } else {
            await walkTo(t, center + side * 40, null, null, true);
            setDir(-side); setA('idle');
            await pickMood('bye', byeMoods(t, center, side))();
            setDir(-side); setA('idle');
            await vanish(t, x, y, gate, center);
            return;
        }
        // đóng: thu về khe dọc → chấm sáng → tắt
        gate.animate([{ transform: 'scale(1,1)', opacity: 1 }, { transform: 'scale(1.09,1.03)', opacity: 1, offset: .2 }, { transform: 'scale(.09,1.06)', opacity: 1, offset: .65 },
            { transform: 'scale(.05,.3)', opacity: 1, offset: .85 }, { transform: 'scale(0,0)', opacity: 0 }], { duration: 950, easing: 'ease-in-out', fill: 'forwards' });
        await wait(t, 980);
    }
    function portal(on) {                                   // bật/tắt kèm cổng thời gian
        on = !!on;
        if (porting) return setTimeout(() => portal(on), 500);
        if (!el || on === !disabled) return;
        if (CFG.reduced) return setEnabled(on);
        abort(); Phys.reset(); SubFx.end(); subHold = false; hiding = false; fishing = false; asleep = false; sleepPose = false; gazing = false;
        setBlanket(0); disabled = false; world.style.display = ''; world.style.clipPath = ''; world.style.zIndex = ''; subZ = null;
        if (on) el.style.visibility = 'hidden';
        toGround();
        const x = portalX(), gate = document.createElement('div');
        gate.className = 'pg-portal'; gate.innerHTML = PORTAL_SVG;
        gate.style.left = (x - 24) + 'px'; gate.style.top = (env.ground - 66) + 'px';
        world.insertBefore(gate, el);
        const t = newTask(); porting = true;
        portalSeq(t, on, gate, x).catch(e => { if (e !== ABORT) console.warn('[PenguinPet]', e); }).finally(() => {
            porting = false; gate.remove(); if (sayEl) sayEl.remove(); dEl.getAnimations().forEach(a => a.cancel()); el.style.visibility = ''; el.classList.remove('pg-blink'); if (cur === t) cur = null;
            if (!on) setEnabled(false);
            else { env = measure(); updateSleepSchedule(true); if (!asleep && !cur) startLife(); }
        });
    }

    /* ---------- LifecycleManager ---------- */
    function returned() {                                   // người dùng quay lại
        if (leftAt == null) return;
        const away = Date.now() - leftAt; leftAt = null;
        if (!asleep && away >= CFG.wave.away && Date.now() - lastWave >= CFG.wave.cool && Math.random() < CFG.wave.p) { pendingWave = true; setTimeout(() => { pendingWave = false; }, 20000); }   // lời chào chỉ có hiệu lực 20s, không để trễ quá
    }
    function onVisibility() {
        if (document.hidden) {
            leftAt = leftAt || Date.now(); freeze();        // ngưng vẽ + đóng băng đồng hồ; KHÔNG huỷ hành động đang dở → quay lại chạy tiếp, không bị đứng im giữa web
        } else {
            const away = leftAt ? Date.now() - leftAt : 0;
            thaw(); fishHold = Math.max(fishHold, Date.now() + rf(4e3, 12e3)); updateSleepSchedule(away > 60000); returned();   // vắng lâu mà tới giờ ngủ: đã ngủ sẵn, khỏi lững thững đi ngủ
            if (env && el && envKey(measure()) !== envKey(env)) onLayout();   // cửa sổ/pill đổi chỗ lúc đang ẩn → dò lại môi trường
            if (asleep && !sleepPose && !cur) run(t => sleepSeq(t, true));
            else if (!asleep && !cur) startLife();           // chỉ khi chuỗi hành động đã kết thúc hẳn
        }
    }
    /* Test: PenguinPet.demo(giây, [tên tư thế]) — chạy lần lượt từng tư thế, mỗi tư thế 10s (mặc định) */
    const POSES = ['idle', 'walk', 'run', 'wave', 'look', 'peek', 'stretch', 'sit', 'tired', 'fold', 'focus', 'watch', 'jump', 'build', 'climb', 'slide', 'celebrate', 'dizzy', 'inspect', 'read', 'shiver', 'cheer_sit', 'peek_side', 'nap_lean', 'fish', 'reel', 'gulp', 'eat', 'sleep', 'yawn', 'tea', 'count', 'scratch', 'shake', 'sneeze_pre', 'sneeze', 'belly'];
    const REPLAY = { look: 2600, peek: 1400, stretch: 1600, jump: 650, yawn: 1600, sneeze: 700 };   // tư thế chạy 1 lần → lặp lại cho đủ giờ
    function demo(sec, only) {
        const list = only ? [].concat(only) : POSES, ms = (sec || 10) * 1000;
        asleep = false; sleepPose = false; demoing = true;     // ghi đè lịch ngủ trong lúc demo
        run(async t => {
            clearClip(); dismissStairs(true); onRail = false; railSig = null; perch = null; rot = 0; env = measure();
            pfy = env.ground; px = clamp(px, env.minX, env.maxX); place();
            const lab = document.createElement('div');
            lab.style.cssText = 'position:absolute;right:6px;top:2px;font:600 10px system-ui,sans-serif;color:#64748b;background:rgba(255,255,255,.85);padding:1px 6px;border-radius:6px';
            world.appendChild(lab);
            try {
                for (const a of list) {
                    lab.textContent = a; setBlanket(a === 'sleep' ? 1 : 0); setDir(1);
                    for (const end = Date.now() + ms; Date.now() < end;) {
                        if (a === 'walk') { await walkTo(t, px + (px > (env.minX + env.maxX) / 2 ? -120 : 120)); continue; }
                        setA('idle'); void el.offsetWidth; setA(a);
                        await wait(t, Math.min(REPLAY[a] || 1e9, end - Date.now()));
                    }
                }
                setBlanket(0); setA('idle'); await wait(t, 800);
                demoing = false; updateSleepSchedule();           // hết demo: trong giờ ngủ thì đi ngủ lại
                if (!asleep) await life(t);
            } finally { lab.remove(); demoing = false; }
        });
    }
    let layoutRaf = 0;
    let pillSigPrev = '';
    function onPillMove() {                                 // pill trượt sang tab khác (kích thước nav không đổi nên không có sự kiện layout)
        if (porting) return;
        if (demoing || !el) return;
        const sg = pillSig(); if (sg === pillSigPrev) return; pillSigPrev = sg;   // chỉ phản ứng khi pill thật sự đổi chỗ/kích thước (lò xo translate/scale của chim không tính)
        const moved = railSig !== null && sg !== railSig;   // đang dựng thang / trên thang / đứng trên pill mà pill đã đổi chỗ
        if (!hiding && !moved) { tabGlance(); return; }
        if (moved && canRide()) { startRide(); return; }    // đang đứng trên pill → bị chở theo (có thể té nếu pill trượt xa)
        const air = hiding || onRail || pfy < env.ground - 1;                  // đang ở trên cao → rớt; còn đang dựng dưới đất → chỉ bỏ thang
        clearClip(); onRail = false; railSig = null; dismissStairs(false);
        run(async t => {
            if (air) { setA('dizzy'); bubble('!'); env = measure(); await fall(t, env.ground); await land(t); }
            setA('idle'); await life(t);
        });
    }
    function onLayout() {
        if (porting) return;
        cancelAnimationFrame(layoutRaf);
        SubFx.end(); Phys.reset();                          // resize / đổi bố cục: khối về đúng chỗ ngay (đo đạc không dính độ lún)
        layoutRaf = requestAnimationFrame(() => {
            if (!el || document.hidden) return;
            const prev = env; env = measure(); renderPile();
            if (asleep && sleepPose) { env = measure(); px = Math.min(env.maxX, env.minX + 8); pfy = env.ground; place(); }
            else if (fishing || stairs || onRail || hiding) { abort(); toGround(); if (!asleep) startLife(); }
            else if (perch) {                               // đứng trên đống: bám theo vị trí mới của đỉnh đống, mất đống thì rơi
                const p = MIND.piles.find(q => q.id === perch.id), a = p && pileApex(p);
                if (a) { px = a.x; pfy = a.y; place(); } else { abort(); toGround(); if (!asleep) startLife(); }
            }
            else {                                          // giữ nguyên vị trí TƯƠNG ĐỐI trong vùng đi lại (không bị dồn về một góc khi thu/phóng cửa sổ)
                if (prev && prev.maxX > prev.minX && (prev.minX !== env.minX || prev.maxX !== env.maxX)) px = env.minX + (px - prev.minX) / (prev.maxX - prev.minX) * (env.maxX - env.minX);
                pfy = env.ground; px = clamp(px, env.minX, env.maxX); place();
            }
        });
    }
    /* Lắng nghe môi trường của ứng dụng (chỉ đọc sự kiện/DOM, không sửa logic cũ) */
    function listenWorld() {
        // hoàn thành node: checkbox được tick và ứng dụng thật sự đánh dấu hoàn thành
        document.addEventListener('change', e => {
            const c = e.target;
            if (c && c.classList && c.classList.contains('custom-checkbox') && c.checked)
                setTimeout(() => { if (document.querySelector('.task-just-completed')) onNodeDone(); }, 200);
        }, true);
        // Pomodoro: #pomo-root[data-phase, data-status]
        const pr = $('pomo-root');
        if (pr && window.MutationObserver) {
            const mode = () => pr.dataset.status === 'running' && pr.dataset.phase === 'focus' ? 'focus' : 'normal';   // giờ nghỉ không còn chế độ riêng
            const brk = () => pr.dataset.status === 'running' && /break/i.test(pr.dataset.phase || '');            // đang chạy pha nghỉ → uống trà
            const teaSoon = () => { const d = rnd(CFG.pomo.teaFirstMs[0], CFG.pomo.teaFirstMs[1]); MIND.teaAt = Date.now() + d; setTimeout(startTea, d + 300); };
            let prev = { phase: pr.dataset.phase, status: pr.dataset.status };
            MIND.mode = mode(); MIND.brk = brk(); if (MIND.brk) teaSoon();
            new MutationObserver(() => {
                const now = { phase: pr.dataset.phase, status: pr.dataset.status };
                const done = prev.phase === 'focus' && prev.status === 'running' && now.phase === 'break';   // hết phiên tập trung
                prev = now; const wasBrk = MIND.brk; MIND.brk = brk(); if (MIND.brk && !wasBrk) teaSoon();
                if (done) { MIND.energy = 100; MIND.hype = Date.now() + 20000; saveEnergy(); MIND.mode = 'normal'; react(cheerBig); }       // xong 1 phiên (dù tự chuyển sang nghỉ hay không): ăn mừng lớn rồi sinh hoạt như thường
                else setMode(mode());
            }).observe(pr, { attributes: true, attributeFilter: ['data-phase', 'data-status'] });
        }
        // kéo thả node (kéo bằng chuột hoặc kéo từ bảng môn học): nhìn theo chuột
        document.addEventListener('dragstart', gazeStart, true);
        document.addEventListener('dragover', e => { if (gazing) lookAt(e.clientX, e.clientY); }, true);
        document.addEventListener('pointerdown', e => { const n = e.target.closest && e.target.closest('.task-item'); dragSrc = n ? { x: e.clientX, y: e.clientY } : null; }, true);
        document.addEventListener('pointermove', e => {
            if (dragSrc && !gazing && (e.buttons & 1) && Math.hypot(e.clientX - dragSrc.x, e.clientY - dragSrc.y) > 8) gazeStart();
            if (gazing) lookAt(e.clientX, e.clientY);
        }, true);
        ['dragend', 'drop', 'pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, gazeEnd, true));
        document.addEventListener('pointermove', onMouse, { capture: true, passive: true });   // nhìn theo con trỏ khi rảnh
        document.addEventListener('click', onPokeClick, true);                                 // bấm vào chim
    }

    function init() {
        if (window.PenguinPet) return;
        header = document.querySelector('header.sticky');
        navEl = $('main-tabs-container'); pillEl = $('main-tabs-pill');
        if (!header || !navEl || !pillEl) return;           // không có đủ phần tử → không làm gì
        world = $('penguin-world');                     // lớp môi trường: tự tạo trong header, không cần sửa HTML
        if (!world) {
            world = document.createElement('div'); world.id = 'penguin-world'; world.setAttribute('aria-hidden', 'true');
            world.innerHTML = '<div id="penguin-stairs"></div><div id="penguin-character"></div>';
            header.appendChild(world);
        }
        stairsEl = $('penguin-stairs'); el = $('penguin-character');
        if (!stairsEl || !el) return;
        el.innerHTML = '<div class="pd">' + SH + '<div class="pf">' + SVG + '</div></div><div class="pg-zz"><i>z</i><i>z</i><i>Z</i></div>';
        el.insertAdjacentHTML('beforeend', PAPER); paperEl = el.querySelector('.pg-paper');
        pileEl = document.createElement('div'); pileEl.id = 'penguin-pile'; world.insertBefore(pileEl, el);
        document.addEventListener('dblclick', e => {        // hit-test theo toạ độ: vẫn nổ được dù có lớp khác (subtitle…) nằm đè lên
            const hit = [].slice.call(pileEl.querySelectorAll('.pg-pile')).find(d => { const r = d.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
            if (!hit) return;
            const wr = world.getBoundingClientRect(), hb = hit.getBoundingClientRect(), dist = Math.abs(hb.left + hb.width / 2 - wr.left - (px + S / 2));
            const fell = removePile(+hit.dataset.id); try { getSelection().removeAllRanges(); } catch (x) {}
            if (!fell) startle(dist);                       // đang đứng trên đống đó thì đã rơi, không giật mình thêm
        }, true);
        dEl = el.querySelector('.pd'); setDir(1); setA('idle'); setBlanket(0);
        env = measure(); px = rf(env.minX, env.maxX); pfy = env.ground; place();
        refreshDay(); { const v = store.get('energy'); if (v && v.d === MIND.day && typeof v.v === 'number') MIND.energy = clamp(v.v, 0, 100); }
        renderPile(); listenWorld();
        fishDay(); fishHold = Date.now() + rf(15e3, 45e3);        // lịch câu cá hôm nay; vừa mở trang → vài chục giây sau mới câu, không câu ngay
        window.PenguinPet = { version: 1, CFG, MIND, demo, status() { return { energy: +MIND.energy.toFixed(1), cap: MIND.cap, todayH: +MIND.todayH.toFixed(2), avgH: +MIND.avg.toFixed(2), mode: MIND.mode, stars: MIND.stars, piles: MIND.piles.map(p => p.n), pileX: pileXs(MIND.piles.length).map(Math.round), pose: el.dataset.a }; }, energy(v) { if (v != null) MIND.energy = clamp(v, 0, 100); return MIND.energy; }, rest() { run(async t => { await restSeq(t, 'tired'); await life(t); }); }, wake() { noSleep = true; if (asleep) run(wakeSeq); else if (!cur) startLife(); }, auto() { demoing = false; noSleep = false; updateSleepSchedule(); }, peek() { run(async t => { env = measure(); if (!env.pillOk) return; await walkTo(t, env.pill.l + env.pill.w / 2 - S / 2); await hideAndPeek(t); await life(t); }); }, destroy() { abort(); clearInterval(tickId); clearInterval(mindId); world.remove(); delete window.PenguinPet; } };
        Object.assign(window.PenguinPet, { test, testFish, fishIn, fishInfo, act, phys: Phys, subfx: SubFx, setEnabled, portal });
        Object.defineProperty(window.PenguinPet, 'enabled', { get: () => !disabled });   // đọc trạng thái bật/tắt hiện tại (getter thật, không phải giá trị chép một lần)
        window.addEventListener('pagehide', Phys.reset);
        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('blur', () => { leftAt = leftAt || Date.now(); });
        window.addEventListener('focus', () => { if (!document.hidden) { updateSleepSchedule(); returned(); } });
        window.addEventListener('resize', onLayout);
        if (window.ResizeObserver) { const ro = new ResizeObserver(onLayout); ro.observe(header); ro.observe(navEl); }
        if (window.MutationObserver) { new MutationObserver(onLayout).observe(navEl, { childList: true }); new MutationObserver(onPillMove).observe(pillEl, { attributes: true, attributeFilter: ['style'] }); }
        if (window.PENGUIN_START_HIDDEN) { window.PENGUIN_START_HIDDEN = false; disabled = true; world.style.display = 'none'; }
        tickId = setInterval(() => { if (!document.hidden) updateSleepSchedule(); }, 30000);
        mindId = setInterval(mindTick, 1000);
        if (document.hidden) freeze();                      // mở trang ở tab nền: chưa chạy gì cho tới khi người dùng xem tab
        updateSleepSchedule(true);                          // kiểm tra ngay khi khởi tạo
        if (!asleep) setTimeout(() => { if (!cur && !asleep) startLife(); }, 800);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();