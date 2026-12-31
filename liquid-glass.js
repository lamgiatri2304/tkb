/* Liquid Glass: toàn bộ CSS và hiệu ứng khúc xạ. Nạp trong <head>, sau các stylesheet khác. */
(() => {
    const style = document.createElement('style');
    style.id = 'liquid-glass-css';
    style.textContent = `
        /* [LG3] Biến vật liệu: chỉnh độ trong / độ mờ tại đây */
        :root { --lg-thin-tint: .34; --lg-thin-blur: 9px; --lg-thin-saturation: 1.5; --lg-regular-tint: .68; --lg-regular-blur: 16px; --lg-readable-tint: .86; --lg-readable-blur: 22px; --lg-saturation: 1.8; --lg-dark-tint: .42; --lg-rim-width: 1.2px; }
        /* ===== Liquid Glass: nền thanh tab chính ===== */
        #main-tabs-container { border-color: transparent; background: rgba(243,246,249,.94);
            box-shadow: 0 6px 18px -8px rgba(15,23,42,.20), 0 1px 3px rgba(15,23,42,.07),
                inset 0 0 0 .5px rgba(15,23,42,.09), inset 0 -6px 10px -8px rgba(15,23,42,.12), inset 0 6px 10px -8px rgba(255,255,255,.95); }
        #main-tabs-container::before { content: ""; position: absolute; inset: -1px; border-radius: inherit; padding: var(--lg-rim-width); pointer-events: none;
            background: linear-gradient(155deg, #fff 0%, rgba(255,255,255,.65) 14%, rgba(255,255,255,.08) 38%, rgba(100,116,139,.16) 62%, rgba(255,255,255,.12) 78%, rgba(255,255,255,.85) 100%);
            -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
            -webkit-mask-composite: xor; mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }
        @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
            #main-tabs-container { background: rgba(255,255,255,var(--lg-tint,var(--lg-thin-tint))); -webkit-backdrop-filter: blur(var(--lg-thin-blur)) saturate(var(--lg-thin-saturation)); backdrop-filter: blur(var(--lg-thin-blur)) saturate(var(--lg-thin-saturation)); }
            #main-tabs-container.lg-refract { --lg-tint: .26; backdrop-filter: url(#lg-filter); }
            /* Chuyển lớp mờ của header sang ::before để thanh pill lấy mẫu đúng hình ảnh đã đi qua lớp mờ này */
            header.lg-host { background: transparent !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
            header.lg-host::before { content: ""; position: absolute; inset: 0; z-index: -2147483648; pointer-events: none;
                background: rgba(255,255,255,.8); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); }
        }
        /* Nền theo mùa tối màu: kính ngả tối, chữ trắng để không bị chìm */
        header:is(.xmas-night, .hal-night, .mid-night, .ny-night, .tet-bg, .hol-red) #main-tabs-container { background-color: rgba(8,20,38,var(--lg-dark-tint)); }
        header:is(.xmas-night, .hal-night, .mid-night, .ny-night, .tet-bg, .hol-red) #main-tabs-container :is(button, button:hover) { color: #fff !important; }
        header:is(.xmas-night, .hal-night, .mid-night, .ny-night, .tet-bg, .hol-red) #main-tabs-container .nav-divider { background: rgba(255,255,255,.4); }
        /* Nút Cài đặt trên nền tối: hover là lớp kính mờ, không dùng nền trắng đặc (icon đang màu trắng) */
        header:is(.xmas-night, .hal-night, .mid-night, .ny-night, .tet-bg, .hol-red) #main-tabs-container .settings-gear:hover { background: rgba(255,255,255,.16); border-color: rgba(255,255,255,.28); box-shadow: inset 0 1px 0 rgba(255,255,255,.22); }
        header:is(.xmas-night, .hal-night, .mid-night, .ny-night, .tet-bg, .hol-red) #main-tabs-container .settings-gear:active { background: rgba(255,255,255,.24); box-shadow: inset 1px 2px 4px rgba(0,0,0,.3); }
        @media (prefers-reduced-transparency: reduce) {
            #main-tabs-container, #main-tabs-container.lg-refract { background: rgba(243,246,249,.97); -webkit-backdrop-filter: none; backdrop-filter: none; }
        }
/* ===== Liquid Glass: popup môn, Cài đặt, lịch chọn tuần, thanh chọn, nút Pomodoro ===== */
/* Lớp mờ nền chuyển sang ::before, nếu không tấm kính bên trong sẽ không "nhìn" thấy trang phía sau */
#modal-task, #modal-settings, #modal-custom-confirm, #modal-copy, #modal-custom-alert, #modal-welcome, #modal-birthday { background: transparent; -webkit-backdrop-filter: none; backdrop-filter: none; }
#modal-task::before, #modal-settings::before, #modal-custom-confirm::before, #modal-copy::before, #modal-custom-alert::before, #modal-welcome::before, #modal-birthday::before { content: ""; position: absolute; inset: 0; z-index: -1;
    background: rgba(15,23,42,.24); -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px);
    opacity: 0; transition: opacity .25s ease; }
#modal-task.is-open::before, #modal-settings.is-open::before, #modal-custom-confirm.is-open::before, #modal-copy.is-open::before, #modal-custom-alert.is-open::before, #modal-welcome.is-open::before, #modal-birthday.is-open::before { opacity: 1; }
/* Lớp cha phải luôn đậm 100%: nếu cha đang mờ dần, kính bên trong chỉ hiện ở khung cuối (bị giật) */
#modal-task, #modal-settings, #modal-custom-confirm, #modal-copy, #modal-custom-alert, #modal-welcome, #modal-birthday { opacity: 1; transition: none; }

#modal-task-content, #modal-settings .modal-panel, #modal-custom-confirm-content, #modal-copy-content, #modal-custom-alert-content, #modal-welcome .modal-panel, #modal-birthday .modal-panel, .wr-pop {
    border-color: rgba(255,255,255,.75);
    box-shadow: 0 30px 60px -20px rgba(15,23,42,.38), 0 2px 8px rgba(15,23,42,.08),
        inset 1.5px 1.5px 0 rgba(255,255,255,.95), inset -1px -1px 0 rgba(255,255,255,.6),
        inset 0 0 22px rgba(255,255,255,.45); }
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    /* Form: kính đục để chữ dễ đọc. Muốn trong hơn thì giảm .86 */
    #modal-task-content, #modal-settings .modal-panel, #modal-custom-confirm-content, #modal-copy-content, #modal-custom-alert-content, #modal-welcome .modal-panel { background: rgba(255,255,255,var(--lg-readable-tint));
        -webkit-backdrop-filter: blur(var(--lg-readable-blur)) saturate(var(--lg-saturation)); backdrop-filter: blur(var(--lg-readable-blur)) saturate(var(--lg-saturation)); }
    /* Lịch tuần: trong hơn để thấy các cột phía dưới */
    .wr-pop { background: rgba(255,255,255,.58);
        -webkit-backdrop-filter: blur(10px) saturate(1.8); backdrop-filter: blur(10px) saturate(1.8); }
    .wr-pop-hint { color: #64748b; }
    /* Sinh nhật: trong hơn các popup form vì ít chữ */
    #modal-birthday .modal-panel { background-color: rgba(255,255,255,.62);
        -webkit-backdrop-filter: blur(18px) saturate(1.8); backdrop-filter: blur(18px) saturate(1.8); }
    #modal-birthday #bday-desc { color: #334155; }
}

/* Hai thanh chọn: cùng viền kính với thanh tab chính */
#daily-chart-tabs-container, #pomo-mode-nav { position: relative; border-color: transparent;
    background: rgba(226,232,240,.45);
    -webkit-backdrop-filter: blur(var(--lg-thin-blur)) saturate(var(--lg-thin-saturation)); backdrop-filter: blur(var(--lg-thin-blur)) saturate(var(--lg-thin-saturation));
    box-shadow: 0 6px 18px -8px rgba(15,23,42,.20), 0 1px 3px rgba(15,23,42,.07),
        inset 0 0 0 .5px rgba(15,23,42,.10), inset 0 -6px 10px -8px rgba(15,23,42,.14), inset 0 6px 10px -8px #fff; }
#daily-chart-tabs-container::before, #pomo-mode-nav::before { content: ""; position: absolute; inset: -1px;
    border-radius: inherit; padding: var(--lg-rim-width); pointer-events: none;
    background: linear-gradient(155deg, #fff 0%, rgba(255,255,255,.65) 14%, rgba(255,255,255,.08) 38%, rgba(100,116,139,.22) 62%, rgba(255,255,255,.12) 78%, rgba(255,255,255,.9) 100%);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite: xor; mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }

/* Nút tròn Pomodoro: viền sáng, nhấn thì phồng nhẹ */
.pomo-round-btn { border-color: #fff;
    box-shadow: 0 0 0 .5px rgba(15,23,42,.12), 3px 9px 16px -5px rgba(15,23,42,.22),
        inset 1.5px 2px 1px #fff, inset -1.5px -1.5px 1px #fff, inset 0 -7px 10px -6px rgba(15,23,42,.10);
    transition: transform .4s cubic-bezier(.34,1.8,.5,1), box-shadow .25s ease, border-color .2s ease, color .2s ease; }
.pomo-round-btn:active:not(:disabled) { transform: scale(1.1); transition-duration: .18s;
    box-shadow: 0 0 0 .5px rgba(15,23,42,.12), 4px 14px 24px -6px rgba(15,23,42,.26),
        inset 2px 3px 2px #fff, inset -2px -2px 2px #fff, inset 0 0 14px rgba(255,255,255,.95); }

@media (prefers-reduced-transparency: reduce) {
    #modal-task-content, #modal-settings .modal-panel, #modal-custom-confirm-content, #modal-copy-content, #modal-custom-alert-content, #modal-welcome .modal-panel, #modal-birthday .modal-panel, .wr-pop { background: #fff; -webkit-backdrop-filter: none; backdrop-filter: none; }
    #daily-chart-tabs-container, #pomo-mode-nav { background: #eef2f6; -webkit-backdrop-filter: none; backdrop-filter: none; }
}
@media (prefers-reduced-motion: reduce) { .pomo-round-btn:active:not(:disabled) { transform: none; } }

/* Thanh cuộn popup: mảnh, bo tròn, không có rãnh trắng, chừa hai góc bo */
#modal-task-content::-webkit-scrollbar, #modal-settings .modal-panel::-webkit-scrollbar { width: 10px; }
#modal-task-content::-webkit-scrollbar-track, #modal-settings .modal-panel::-webkit-scrollbar-track { background: transparent; margin: 14px 0; }
#modal-task-content::-webkit-scrollbar-thumb, #modal-settings .modal-panel::-webkit-scrollbar-thumb {
    background: rgba(100,116,139,.28) content-box; border: 3px solid transparent; border-radius: 99px; }
#modal-task-content::-webkit-scrollbar-thumb:hover, #modal-settings .modal-panel::-webkit-scrollbar-thumb:hover { background-color: rgba(100,116,139,.55); }
@supports not selector(::-webkit-scrollbar) {
    #modal-task-content, #modal-settings .modal-panel { scrollbar-width: thin; scrollbar-color: rgba(100,116,139,.35) transparent; }
}

/* Nút Hủy / Xác nhận / Xoá: nảy nhẹ lên như các nút khác */
:is(#modal-task-content, #modal-custom-confirm-content) button:is([onclick="closeTaskModal()"], [onclick="submitTask()"], [onclick="closeConfirmModal()"], [onclick="handleConfirmYes()"]):not(.text-slate-400) {
    transition: transform .35s var(--ease-spring), box-shadow .25s ease, background-color .2s ease; }
:is(#modal-task-content, #modal-custom-confirm-content) button:is([onclick="closeTaskModal()"], [onclick="submitTask()"], [onclick="closeConfirmModal()"], [onclick="handleConfirmYes()"]):not(.text-slate-400):hover {
    transform: translateY(var(--lift)); box-shadow: 0 10px 18px -8px rgba(15,23,42,.35); }
:is(#modal-task-content, #modal-custom-confirm-content) button:is([onclick="closeTaskModal()"], [onclick="submitTask()"], [onclick="closeConfirmModal()"], [onclick="handleConfirmYes()"]):not(.text-slate-400):active {
    transform: scale(var(--press)); transition-duration: .1s; }
@media (prefers-reduced-motion: reduce) { :is(#modal-task-content, #modal-custom-confirm-content) button:hover { transform: none !important; } }

/* Menu nhạc Pomodoro và thông báo nổi */
.pomo-menu, .app-toast { border-color: rgba(255,255,255,.75);
    box-shadow: var(--elev-3), inset 1.5px 1.5px 0 rgba(255,255,255,.95), inset -1px -1px 0 rgba(255,255,255,.6); }
.app-toast { border-left-color: #6366f1; }
.app-toast.is-amber { border-left-color: #f59e0b; }
.app-toast.is-error { border-left-color: #e11d48; }
.app-toast.is-slate { border-left-color: #475569; }
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    .pomo-menu { background: rgba(255,255,255,var(--lg-regular-tint)); -webkit-backdrop-filter: blur(var(--lg-regular-blur)) saturate(var(--lg-saturation)); backdrop-filter: blur(var(--lg-regular-blur)) saturate(var(--lg-saturation)); }
    .app-toast { background: rgba(255,255,255,.76); -webkit-backdrop-filter: blur(18px) saturate(1.8); backdrop-filter: blur(18px) saturate(1.8); }
    /* Toast kéo thả vốn màu tối: dùng kính tối để chữ trắng vẫn rõ */
    .move-toast { background: rgba(15,23,42,.74); -webkit-backdrop-filter: blur(14px) saturate(1.6); backdrop-filter: blur(14px) saturate(1.6);
        box-shadow: var(--elev-3), inset 0 1px 0 rgba(255,255,255,.28), inset 0 0 0 .5px rgba(255,255,255,.18); }
}
.pomo-menu-item:hover:not(:disabled) { background: rgba(148,163,184,.18); }
@media (prefers-reduced-transparency: reduce) {
    .pomo-menu, .app-toast { background: #fff; -webkit-backdrop-filter: none; backdrop-filter: none; }
    .move-toast { background: #0f172a; -webkit-backdrop-filter: none; backdrop-filter: none; }
}

/* ===== Ngăn Ghi chú ngày ===== */
#note-drawer-panel { border-color: rgba(255,255,255,.75);
    box-shadow: -24px 0 56px -20px rgba(15,23,42,.30), inset 1.5px 1.5px 0 rgba(255,255,255,.95), inset 0 0 22px rgba(255,255,255,.45); }
@media (max-width: 639px) {
    #note-drawer-panel { box-shadow: 0 -20px 50px -20px rgba(15,23,42,.32), inset 0 1.5px 0 rgba(255,255,255,.95), inset 0 0 22px rgba(255,255,255,.45); }
}
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    #note-drawer-panel { background: rgba(255,255,255,.84); -webkit-backdrop-filter: blur(var(--lg-readable-blur)) saturate(var(--lg-saturation)); backdrop-filter: blur(var(--lg-readable-blur)) saturate(var(--lg-saturation)); }
    #note-drawer-panel > .bg-white { background: transparent; }
}
@media (prefers-reduced-transparency: reduce) {
    #note-drawer-panel, #note-drawer-panel > .bg-white { background: #fff; -webkit-backdrop-filter: none; backdrop-filter: none; }
}
/* ===== Tương phản nút / ô nhập trên nền kính ===== */
:is(#modal-task-content, #modal-settings .modal-panel, #modal-copy-content, #modal-custom-confirm-content, #modal-custom-alert-content, #modal-welcome .modal-panel, #note-drawer-panel) {
    --lg-edge: rgba(100,116,139,.34); --lg-lift: 0 1px 2px rgba(15,23,42,.10), 0 4px 10px -6px rgba(15,23,42,.28), inset 0 1px 0 #fff; }
/* Khung thông tin, ô nhập, nút phụ: trắng đặc, có viền và bóng để nổi khỏi kính */
:is(#modal-task-content, #modal-settings .modal-panel, #modal-copy-content, #modal-custom-confirm-content, #modal-custom-alert-content, #modal-welcome .modal-panel) :is(.bg-slate-50, button.bg-slate-100, input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea) {
    background-color: rgba(255,255,255,.96); border: 1px solid var(--lg-edge); }
:is(#modal-task-content, #modal-settings .modal-panel, #modal-copy-content, #modal-custom-confirm-content) :is(button.bg-slate-100, button[onclick^="close"]) {
    background-color: #fff; border: 1px solid var(--lg-edge); box-shadow: var(--lg-lift); color: #1e293b; }
:is(#modal-task-content, #modal-settings .modal-panel, #modal-copy-content, #modal-custom-confirm-content) :is(button.bg-slate-100, button[onclick^="close"]):hover { background-color: #e2e8f0; }
/* Nút X góc trên: nút tròn rõ ràng */
:is(#modal-task-content, #modal-settings .modal-panel, #modal-copy-content) button.text-slate-400[onclick^="close"] {
    width: 36px; height: 36px; flex: none; border-radius: 99px; color: #475569; }
#modal-task-subject-info .bg-slate-200 { background-color: #cbd5e1; color: #0f172a; }

/* ===== Khay môn học (dính khi cuộn) ===== */
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    #subject-palette-card { background: rgba(255,255,255,.62); border-color: rgba(255,255,255,.85);
        -webkit-backdrop-filter: blur(14px) saturate(1.7); backdrop-filter: blur(14px) saturate(1.7);
        box-shadow: 0 10px 28px -12px rgba(15,23,42,.26), 0 0 0 .5px rgba(15,23,42,.10), inset 1.5px 1.5px 0 #fff; }
}
@media (prefers-reduced-transparency: reduce) { #subject-palette-card { background: #fff; -webkit-backdrop-filter: none; backdrop-filter: none; } }
/* ===== Ngăn Ghi chú: các ô cùng một kiểu nổi trên kính ===== */
#note-drawer-panel .note-card, #note-drawer-panel #note-save-status:not(:empty), #note-drawer-panel button[onclick="closeDailyNotesPanel()"], #note-drawer-panel button[onclick="openNotifySettings()"] {
    background-color: rgba(255,255,255,.96); border: 1px solid rgba(100,116,139,.34); box-shadow: var(--lg-lift); }
#note-drawer-panel .note-card[data-priority="high"] { border-left: 3px solid #f59e0b; }
#note-drawer-panel .note-card[data-priority="medium"] { border-left: 3px solid #a5b4fc; }
#note-drawer-panel .note-card.is-expanded { border-color: #c7d2fe; box-shadow: var(--lg-lift); }
#note-drawer-panel .note-card.is-done { background-color: rgba(248,250,252,.92); }
#note-drawer-panel #note-save-status:not(:empty) { padding: 6px 10px; border-radius: 99px; color: #475569; }
#note-drawer-panel button[onclick="closeDailyNotesPanel()"] { border-radius: 99px; color: #475569; }
#note-drawer-panel button[onclick="openNotifySettings()"] { color: #334155; }
#note-drawer-panel button:is([onclick="closeDailyNotesPanel()"], [onclick="openNotifySettings()"]):hover { background-color: #e2e8f0; }
#note-drawer-panel #note-add-btn { box-shadow: 0 8px 16px -8px rgba(67,56,202,.65), inset 0 1px 0 rgba(255,255,255,.35); }
`;
    document.currentScript.before(style);
})();

/* Liquid Glass: bản đồ khúc xạ sinh theo hình dạng thật của thanh tab */
document.addEventListener('DOMContentLoaded', () => {
    const CFG = { maxShift: 16, bevel: 18, ior: 1.5, blur: 2.6, saturation: 1.3, specular: .7, lightX: -.55, lightY: -.83 };
    const nav = document.getElementById('main-tabs-container');
    const header = nav && nav.closest('header');
    if (!header || !window.ResizeObserver) return;
    header.classList.add('lg-host');
    // Chỉ Chromium vẽ được SVG filter trong backdrop-filter (Safari/Firefox nhận cú pháp nhưng không vẽ)
    const chromium = !!navigator.userAgentData?.brands?.some(b => b.brand === 'Chromium');
    let key = '', svg;
    const cache = new Map(); // tối đa 16 kích thước

    // Hình chữ nhật bo góc: khoảng cách tới mép (d) và pháp tuyến hướng ra ngoài (nx, ny)
    function edge(x, y, w, h, r) {
        const px = x - w / 2, py = y - h / 2, qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
        const sx = Math.sign(px), sy = Math.sign(py);
        if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); return [r - l, sx * qx / l, sy * qy / l]; }
        return qx > qy ? [r - qx, sx, 0] : [r - qy, 0, sy];
    }
    const glint = (f, main, back) => main * Math.max(0, f) ** 3 + back * Math.max(0, -f) ** 4;
    // [LG4] Thấu kính WebGL: vẽ lại chữ/icon của thanh rồi khúc xạ, phóng đại, tán sắc trên lớp nằm TRÊN các nút.
    // Không dùng backdrop-filter nên chạy được cả Safari. Không có WebGL thì giữ vật liệu cũ.
    const clear = matchMedia('(prefers-reduced-transparency: reduce)');
    const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        #else
        precision mediump float;
        #endif
        uniform sampler2D tex; uniform vec2 size, origin, nav; uniform float rad, lift, mag, dpr, alloc; uniform vec3 bg; uniform vec2 light; uniform float ior;
        float band(float d, float at, float wd) { float v = (d - at) / wd; return exp(-v * v); }
        void main() {
            vec2 p = vec2(gl_FragCoord.x, alloc - gl_FragCoord.y) / dpr, c = size * .5, q = p - c;
            vec2 a = abs(q) - (c - rad), m = max(a, 0.), sg = sign(q);
            float d = rad - length(m) - min(max(a.x, a.y), 0.);
            float cover = clamp(d * dpr + .5, 0., 1.);
            if (cover <= 0.) { gl_FragColor = vec4(0.); return; }
            // pháp tuyến mềm: không gãy ở đường chéo góc
            vec2 sn = max(abs(q) - (c - max(rad, min(c.x, c.y) * .85)), 0.);
            vec2 nv = sn * sg, n = nv / max(length(nv), .0001); // không normalize vector 0 (gây vạch ngang giữa kính)
            float bevel = min(size.y * .42, 16.), t = clamp(d / bevel, 0., 1.), e = (1. - t) * (1. - t);
            // Snell: mặt cong dốc dần về mép; chiết suất riêng cho R, G, B (chênh lệch được cường điệu)
            float th = 1.2 * e * lift, mz = mix(1., mag, smoothstep(0., bevel, d));
            vec3 dev = tan(vec3(th) - asin(sin(th) / (vec3(ior) + vec3(-.07, 0., .07))));
            vec2 base = origin + c + q / mz, off = n * min(size.y * .35, 13.);
            vec4 r = texture2D(tex, (base + off * dev.r) / nav), g = texture2D(tex, (base + off * dev.g) / nav), b = texture2D(tex, (base + off * dev.b) / nav);
            float ta = max(r.a, max(g.a, b.a));
            vec3 ink = max(vec3(r.r + (1. - r.a) * bg.r, g.g + (1. - g.a) * bg.g, b.b + (1. - b.a) * bg.b) - (1. - ta) * bg, 0.);
            // viền tán sắc: ba kênh lệch nhau theo phương vuông góc mép
            float face = dot(n, light), lit = max(face, 0.), back = max(-face, 0.);
            vec3 split = vec3(band(d, .5, .45), band(d, 1.05, .5), band(d, 1.65, .6));
            float ang = n.x * 2.3 + n.y * 1.1;
            vec3 tone = vec3(.25, .8, 1.) * (.25 + lit)
                + vec3(.6, .35, 1.) * pow(max(0., sin(ang + 2.2)), 3.)
                + vec3(.2, .95, .55) * pow(max(0., sin(ang - .4)), 4.) * .8
                + vec3(1., .66, .2) * pow(max(0., dot(n, vec2(.55, .83))), 3.);
            vec3 fringe = clamp(split * tone + (split - split.gbr) * .12, 0., 1.);
            // màu chỉ đậm ở cung hướng sáng và cung đối diện, hai hông gần như trong
            float arc = .04 + .7 * pow(abs(face), 4.) + .25 * pow(max(0., dot(n, vec2(.55, .83))), 6.);
            float fa = clamp(max(fringe.r, max(fringe.g, fringe.b)) * arc * lift, 0., .6);
            // Fresnel + đường phản xạ mảnh + ánh hội tụ ở mép dưới
            float spec = band(d, .8, .5) * (pow(lit, 6.) * .95 + pow(back, 9.) * .6);
            float f0 = pow((ior - 1.) / (ior + 1.), 2.), fres = (1. - f0) * pow(1. - cos(th), 5.) * 1.6 + band(d, 4., 2.5) * pow(max(n.y, 0.), 3.) * .25;
            float wa = clamp((spec + fres) * lift, 0., 1.);
            vec4 col = vec4(ink, ta);
            float sh = e * back * .12 * lift;
            col = vec4(0., 0., 0., sh) + col * (1. - sh);
            col = vec4(fringe / max(max(fringe.r, max(fringe.g, fringe.b)), .001) * fa, fa) + col * (1. - fa);
            col = vec4(wa) + col * (1. - wa);
            gl_FragColor = col * cover;
        }`;
    const icons = new Map(); // svg -> Image
    function createLens(pill) {
        const nav = pill.parentElement;
        if (!nav) return null;
        const cv = document.createElement('canvas');
        const gl = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false });
        if (!gl) return null;
        const U = {};
        function initGL() {
            const prog = gl.createProgram();
            for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 v; void main() { gl_Position = vec4(v, 0., 1.); }'], [gl.FRAGMENT_SHADER, FRAG]]) {
                const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
                if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.warn('[liquid-glass] lỗi biên dịch shader:', gl.getShaderInfoLog(sh)); return false; }
                gl.attachShader(prog, sh); gl.deleteShader(sh);
            }
            gl.bindAttribLocation(prog, 0, 'v'); // phải gọi trước khi link
            gl.linkProgram(prog);
            if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('[liquid-glass] lỗi link program:', gl.getProgramInfoLog(prog)); return false; }
            gl.useProgram(prog);
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
            gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); // hàng đầu của canvas = v 0, shader tính v từ trên xuống
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            for (const n of ['size', 'origin', 'nav', 'rad', 'lift', 'mag', 'dpr', 'alloc', 'bg', 'light', 'ior']) U[n] = gl.getUniformLocation(prog, n);
            return true;
        }
        if (!initGL()) return null;
        cv.className = 'lg-lens'; cv.setAttribute('aria-hidden', 'true');
        cv.style.cssText = 'position:absolute;left:0;top:0;margin:0;pointer-events:none;z-index:30;display:none';
        nav.appendChild(cv);
        const scene = document.createElement('canvas'), g = scene.getContext('2d'), tint = document.createElement('canvas');
        let sig = '', on = false, lost = false, args = null, ver = 0, raf = 0, px = 0, lx = -.57, stamp = 0, cost = 0, cap = 3;
        const masks = new Map(); // phần tử -> mask inline ban đầu
        const unmask = el => { const o = masks.get(el); if (o) { el.style.maskImage = o[0]; el.style.webkitMaskImage = o[1]; masks.delete(el); } };
        const schedule = () => { if (on && !raf) raf = requestAnimationFrame(() => { raf = 0; if (args) render(...args); }); };
        const dirty = () => { ver++; schedule(); };
        const parts = () => [...nav.querySelectorAll('button:not(#' + pill.id + '), .nav-divider')];
        function hide() {
            if (!on) return;
            on = false; sig = ''; cv.style.display = 'none';
            for (const el of [...masks.keys()]) unmask(el);
        }
        cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; hide(); });
        cv.addEventListener('webglcontextrestored', () => { lost = !initGL(); sig = ''; if (!lost && args) render(...args); });
        const onMove = e => { const r = nav.getBoundingClientRect(), pr = pill.getBoundingClientRect(); px = Math.max(-1, Math.min(1, (e.clientX - pr.left - pr.width / 2) / (r.width / 3))); schedule(); };
        nav.addEventListener('pointerdown', onMove, { passive: true }); nav.addEventListener('pointermove', onMove, { passive: true });
        const mo = new MutationObserver(list => { if (list.some(m => m.target !== cv && !pill.contains(m.target))) dirty(); });
        mo.observe(nav, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'd', 'src', 'fill', 'stroke', 'points'] });
        const theme = new MutationObserver(dirty);
        for (const el of [document.documentElement, document.body, nav.closest('header')]) if (el) theme.observe(el, { attributes: true, attributeFilter: ['class', 'data-theme'] });
        const ro = window.ResizeObserver && new ResizeObserver(dirty); ro?.observe(nav);
        document.fonts?.addEventListener('loadingdone', dirty); document.fonts?.ready.then(dirty);
        // màu nền thật: chồng màu nền (hoặc trung bình gradient) từ gốc trang tới pill
        function backdrop() {
            const chain = []; for (let el = nav; el; el = el.parentElement) chain.unshift(el);
            let out = [1, 1, 1];
            const over = m => { const a = m[3] === undefined ? 1 : +m[3]; out = out.map((v, i) => v * (1 - a) + m[i] / 255 * a); };
            const colors = str => [...str.matchAll(/rgba?\(([^)]+)\)/g)].map(m => m[1].split(/[\s,\/]+/).filter(Boolean).map(Number));
            for (const el of [...chain, pill]) {
                const cs = getComputedStyle(el);
                colors(cs.backgroundColor).forEach(over);
                const stops = colors(cs.backgroundImage);
                if (stops.length) over([0, 1, 2, 3].map(i => stops.reduce((t, c) => t + (c[i] ?? 1), 0) / stops.length));
            }
            return out;
        }

        function iconOf(svg, w, h) {
            const cs = getComputedStyle(svg), copy = svg.cloneNode(true);
            copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); copy.removeAttribute('class');
            copy.setAttribute('width', w * 3); copy.setAttribute('height', h * 3);
            const mono = /currentColor/i.test(svg.outerHTML) || cs.fill === cs.color || cs.stroke === cs.color;
            const paint = v => mono && v !== 'none' ? '#000' : v;
            copy.style.cssText = `color:#000;fill:${paint(cs.fill)};stroke:${paint(cs.stroke)};stroke-width:${cs.strokeWidth}`;
            const src = new XMLSerializer().serializeToString(copy);
            let img = icons.get(src);
            if (!img) {
                img = new Image(); img.onload = dirty;
                img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src); icons.set(src, img);
            }
            return { img, mono };
        }
        // Chụp chữ và icon của thanh vào canvas, đúng vị trí và màu hiện tại
        function paintScene(els, dpr) {
            const nr = nav.getBoundingClientRect(), k = nr.width / nav.offsetWidth || 1, ky = nr.height / nav.offsetHeight || 1;
            const box = r => [(r.left - nr.left) / k - nav.clientLeft, (r.top - nr.top) / ky - nav.clientTop, r.width / k, r.height / ky];
            scene.width = Math.round(nav.clientWidth * dpr); scene.height = Math.round(nav.clientHeight * dpr);
            g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textBaseline = 'middle';
            const visit = (el, alpha = 1) => {
                const cs = getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return;
                alpha *= +cs.opacity; g.globalAlpha = alpha;
                const [x, y, w, h] = box(el.getBoundingClientRect());
                if (el.classList.contains('nav-divider')) { g.fillStyle = cs.backgroundColor; g.fillRect(x, y, w, h); return; }
                if (el.tagName.toLowerCase() === 'svg') {
                    if (!w || !h) return;
                    const { img, mono } = iconOf(el, w, h);
                    if (!img.complete || !img.naturalWidth) return;
                    if (!mono) return g.drawImage(img, x, y, w, h);
                    tint.width = Math.ceil(w * dpr); tint.height = Math.ceil(h * dpr);
                    const t = tint.getContext('2d');
                    t.drawImage(img, 0, 0, tint.width, tint.height);
                    t.globalCompositeOperation = 'source-in'; t.fillStyle = cs.color; t.fillRect(0, 0, tint.width, tint.height);
                    return g.drawImage(tint, x, y, w, h);
                }
                if (el.tagName === 'IMG' || el.tagName === 'CANVAS') { try { g.drawImage(el, x, y, w, h); } catch {} return; }
                for (const [pseudo, side] of [['::before', 0], ['::after', 1]]) { // icon font, ký tự trang trí
                    const ps = getComputedStyle(el, pseudo), glyph = ps.content;
                    if (!/^".+"$/.test(glyph)) continue;
                    g.font = `${ps.fontWeight} ${ps.fontSize} ${ps.fontFamily}`; g.fillStyle = ps.color;
                    const text = glyph.slice(1, -1), gw = g.measureText(text).width;
                    g.fillText(text, el.childNodes.length ? (side ? x + w - gw : x) : x + (w - gw) / 2, y + h / 2);
                }
                for (const node of el.childNodes) {
                    if (node.nodeType === 1) { visit(node, alpha); continue; }
                    g.globalAlpha = alpha;
                    if (node.nodeType !== 3) continue;
                    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.fillStyle = cs.color;
                    if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
                    for (const word of node.data.matchAll(/\S+/g)) {
                        const range = document.createRange();
                        range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
                        const [wx, wy, ww, wh] = box(range.getBoundingClientRect());
                        const text = cs.textTransform === 'uppercase' ? word[0].toUpperCase() : word[0], drawn = g.measureText(text).width;
                        if (!drawn) continue;
                        g.save(); g.translate(wx, wy + wh / 2); g.scale(ww / drawn, 1); g.fillText(text, 0, 0); g.restore();
                    }
                }
            };
            els.forEach(el => visit(el));
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene);
        }
        function render(w, h, r, lift) {
            args = [w, h, r, lift];
            const a = Math.min(1, lift * 1.5);
            if (lost || clear.matches || a < .01 || !nav.offsetWidth) { hide(); return 0; }
            const t0 = performance.now();
            const dpr = Math.min(devicePixelRatio || 1, cap), ts = dpr * 1.25, els = parts(); // ts: chữ chụp nét hơn màn hình để bù phóng đại
            const next = [ver, dpr, ...els.map(el => getComputedStyle(el).color)].join();
            if (next !== sig) { sig = next; paintScene(els, ts); }
            const nr = nav.getBoundingClientRect(), pr = pill.getBoundingClientRect();
            const k = nr.width / nav.offsetWidth || 1, ky = nr.height / nav.offsetHeight || 1;
            const x = (pr.left - nr.left) / k - nav.clientLeft, y = (pr.top - nr.top) / ky - nav.clientTop;
            // canvas cấp theo nấc 16px để không cấp phát lại ở mỗi khung hình
            const cw = Math.ceil(w / 16) * 16, ch = Math.ceil(h / 16) * 16, pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
            if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; }
            gl.viewport(0, 0, pw, ph);
            gl.uniform2f(U.size, w, h); gl.uniform2f(U.origin, x, y); gl.uniform2f(U.nav, scene.width / ts, scene.height / ts);
            gl.uniform1f(U.rad, r); gl.uniform1f(U.lift, Math.min(lift, 1.1)); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.alloc, ph);
            gl.uniform1f(U.mag, 1 + lift * Math.max(.06, Math.min(.14, 4.2 / h)));
            // nguồn sáng trôi nhẹ theo ngón tay, làm mượt để không giật
            const now = performance.now(), goal = -.57 + px * .35;
            lx += (goal - lx) * (1 - Math.exp(-Math.min(now - stamp, 50) / 140)); stamp = now;
            gl.uniform2f(U.light, lx / Math.hypot(lx, .82), -.82 / Math.hypot(lx, .82));
            gl.uniform1f(U.ior, CFG.ior); gl.uniform3f(U.bg, ...backdrop());
            if (Math.abs(goal - lx) > .01) schedule();
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            cv.style.display = ''; cv.style.opacity = a; cv.style.transform = `translate(${x}px, ${y}px)`;
            on = true;
            // Khoét chữ/icon gốc đúng phần giao với pill; mask không đổi vùng bấm
            for (const el of els) {
                const er = el.getBoundingClientRect(), sx = er.width / el.offsetWidth || 1;
                const l = Math.max(0, (pr.left - er.left) / sx + 1), rr = Math.min(el.offsetWidth, (pr.right - er.left) / sx - 1);
                if (rr <= l || pr.bottom <= er.top || pr.top >= er.bottom) { unmask(el); continue; }
                if (!masks.has(el)) masks.set(el, [el.style.maskImage, el.style.webkitMaskImage]);
                const hole = `rgba(0,0,0,${(1 - a).toFixed(3)})`;
                el.style.maskImage = el.style.webkitMaskImage = `linear-gradient(90deg, #000 ${l}px, ${hole} ${l}px, ${hole} ${rr}px, #000 ${rr}px)`;
            }
            cost = cost * .9 + (performance.now() - t0) * .1;
            if (cost > 9) cap = 2; // máy chậm mới hạ độ nét
            return a;
        }
        parts().forEach(el => el.querySelectorAll('svg').forEach(svg => { const r = svg.getBoundingClientRect(); if (r.width) iconOf(svg, r.width, r.height); })); // nạp icon trước
        clear.addEventListener?.('change', hide);
        const safe = (...v) => { try { return render(...v); } catch (err) { console.warn('[liquid-glass] tắt thấu kính, dùng vật liệu cũ:', err); lost = true; hide(); return 0; } };
        return { render: safe, destroy() { cancelAnimationFrame(raf); mo.disconnect(); theme.disconnect(); ro?.disconnect(); document.fonts?.removeEventListener('loadingdone', dirty); nav.removeEventListener('pointerdown', onMove); nav.removeEventListener('pointermove', onMove); hide(); clear.removeEventListener?.('change', hide); cv.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
    }

    // Vật liệu viên chọn: vẽ lại theo đúng hình dạng hiện tại, dùng pháp tuyến của edge()
    window.createIndicatorMaterial = pill => {
        const cv = document.createElement('canvas'), g = cv.getContext('2d');
        cv.className = 'lg-mat'; cv.setAttribute('aria-hidden', 'true'); pill.appendChild(cv);
        let img, key = '', last = 0, slow = 0, lens;
        return {
            render(w, h, r, lift, force) {
                // [LG4] thấu kính tạo khi nhấc lần đầu, cập nhật mỗi khung hình theo lò xo
                if (lift > .005 && lens === undefined) lens = createLens(pill);
                const lensAlpha = lens?.render(w, h, r, lift) || 0;
                cv.style.opacity = lensAlpha ? 1 - lensAlpha : '';
                const start = performance.now();
                if (!force && start - last < 32) return;
                const dpr = Math.min(devicePixelRatio || 1, slow > 2 ? 1 : innerWidth < 700 ? 1.25 : 1.5), cw = Math.round(w * dpr), ch = Math.round(h * dpr);
                const k = [cw, ch, Math.round(r * 2), Math.round(lift * 20)].join();
                if (!g || k === key || cw < 2 || ch < 2) return;
                key = k;
                if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; img = g.createImageData(cw, ch); }
                const bevel = Math.min(h * .32, 11 + lift * 4), rimW = .9 + lift * .3, p = img.data;
                for (let j = 0, i = 0; j < ch; j++) for (let n = 0; n < cw; n++, i += 4) {
                    const [d, nx, ny] = edge((n + .5) / dpr, (j + .5) / dpr, w, h, r);
                    const cover = Math.min(Math.max(d * dpr + .5, 0), 1), facing = nx * CFG.lightX + ny * CFG.lightY;
                    const rim = Math.max(0, 1 - Math.max(d, 0) / rimW), t = Math.min(Math.max(d / bevel, 0), 1);
                    const depth = (1 - t) * (1 - t);
                    // ánh chính + phản xạ phụ (trắng), phía khuất sáng (tối)
                    const light = cover * Math.min(1, rim * glint(facing, .8, .22)
                        + depth * .14 * (1 + lift) * Math.max(0, facing) ** 2);
                    const shade = cover * depth * (.16 + .08 * lift) * Math.max(0, -facing);
                    const a = light + shade * (1 - light), c = a ? (255 * light + 15 * shade * (1 - light)) / a : 0;
                    p[i] = p[i + 1] = p[i + 2] = c; p[i + 3] = 255 * a;
                }
                g.putImageData(img, 0, 0);
                last = performance.now(); if (last - start > 6) slow++; // máy chậm: hạ độ nét
            },
            destroy() { lens?.destroy(); cv.remove(); }
        };
    };

    // Mặt kính lồi h(t) = 1-(1-t)^3 (độ dốc hữu hạn ở mép), độ lệch tia theo định luật Snell
    // [LG2] bảng tra 512 mẫu: không gọi lượng giác cho từng pixel
    const LUT = Float32Array.from({ length: 513 }, (_, i) => {
        const a = Math.atan((1 - i / 512) ** 2);
        return Math.tan(a - Math.asin(Math.sin(a) / CFG.ior));
    });
    const bend = t => LUT[Math.round(t * 512)];
    function buildFilter(w, h, r) {
        const dpr = Math.min(devicePixelRatio || 1, 2), bevel = Math.min(CFG.bevel, h * .34), shift = Math.min(CFG.maxShift, bevel * .45); // > 0.6 × bevel thì ảnh ở mép bị gập, gần 0.6 thì một vạch bị phóng thành mảng
        const c = document.createElement('canvas');
        c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
        const g = c.getContext('2d'), img = g.createImageData(c.width, c.height);
        const extra = () => { const cv = document.createElement('canvas'); cv.width = c.width; cv.height = c.height;
            const x = cv.getContext('2d'); return [cv, x, x.createImageData(c.width, c.height)]; };
        const [mc, mg, mask] = extra(), [sc, sg, spec] = extra();
        const peak = bend(0);
        for (let j = 0, k = 0; j < c.height; j++) for (let i = 0; i < c.width; i++, k += 4) {
            const [d, nx, ny] = edge((i + .5) / c.width * w, (j + .5) / c.height * h, w, h, r);
            const t = Math.min(Math.max(d / bevel, 0), 1);
            const m = bend(t) / peak;
            // Lấy mẫu lệch vào trong (thấu kính lồi) nên không bao giờ lấy ra ngoài mép
            img.data[k] = Math.round(128 - nx * m * 127);
            img.data[k + 1] = Math.round(128 - ny * m * 127);
            img.data[k + 2] = 128; img.data[k + 3] = 255;
            const s3 = 1 - t, facing = nx * CFG.lightX + ny * CFG.lightY;
            mask.data[k + 3] = Math.round(255 * s3 * s3 * (3 - 2 * s3));
            // cover: khử răng cưa, không tô sáng phần góc nằm ngoài hình bo
            const cover = Math.min(Math.max(d * dpr + .5, 0), 1), rim = cover * Math.max(0, 1 - Math.max(d, 0) / 2.2);
            const lit = glint(facing, 1, .35);
            spec.data.fill(255, k, k + 3); spec.data[k + 3] = Math.round(255 * CFG.specular * lit * rim);
        }
        g.putImageData(img, 0, 0); mg.putImageData(mask, 0, 0); sg.putImageData(spec, 0, 0);
        if (!svg) {
            svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
            svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
            document.body.appendChild(svg);
        }
        svg.innerHTML = `<filter id="lg-filter" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB">
            <feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
            <feDisplacementMap in="SourceGraphic" in2="map" scale="${shift * 2}" xChannelSelector="R" yChannelSelector="G" result="bent"/>
            <feGaussianBlur in="bent" stdDeviation="${CFG.blur}" edgeMode="duplicate" result="soft"/>
            <feImage href="${mc.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="edge"/>
            <feComposite in="bent" in2="edge" operator="in" result="clearEdge"/>
            <feComposite in="soft" in2="edge" operator="out" result="softCenter"/>
            <feComposite in="clearEdge" in2="softCenter" operator="arithmetic" k2="1" k3="1" result="glass"/>
            <feColorMatrix in="glass" type="saturate" values="${CFG.saturation}" result="tinted"/>
            <feImage href="${sc.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="light"/>
            <feMerge><feMergeNode in="tinted"/><feMergeNode in="light"/></feMerge></filter>`;
    }
    function update() {
        const w = nav.offsetWidth, h = nav.offsetHeight;
        if (!w || !h) return;
        const r = Math.min(parseFloat(getComputedStyle(nav).borderTopLeftRadius) || 0, w / 2, h / 2);
        const next = [w, h, r, devicePixelRatio].join();
        if (!chromium || next === key) return;
        key = next;
        const hit = cache.get(next);
        if (hit) { cache.delete(next); svg.innerHTML = hit; } else buildFilter(w, h, r);
        cache.set(next, hit || svg.innerHTML);
        if (cache.size > 16) cache.delete(cache.keys().next().value);
        nav.classList.add('lg-refract');
    }
    let frame = 0;
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; update(); }); };
    const ro = new ResizeObserver(schedule);
    [header, nav, document.getElementById('greeting-block')].forEach(el => el && ro.observe(el));
    addEventListener('resize', schedule);
    document.fonts?.ready.then(schedule);
});
/* Liquid Glass: viên chọn của cả 3 thanh có vật lý lò xo, nhấn giữ và kéo thả */
document.addEventListener('DOMContentLoaded', () => {
    const originalAnimate = window.animateActivePill;
    if (typeof originalAnimate !== 'function' || window.lgPills || !window.PointerEvent) return;
    const pills = window.lgPills = new Map();
    window.animateActivePill = function (pillId, btnId, instant = false) {
        const controller = pills.get(pillId);
        return controller ? controller.animate(btnId, instant) : originalAnimate.apply(this, arguments);
    };
    [
    // thanh, viên chọn, nút trong thanh, class chữ của nút đang chọn, bo góc
    ['main-tabs-container', 'main-tabs-pill', 'button[id^="tab-"]', 'text-white', 13],
    ['daily-chart-tabs-container', 'daily-chart-pill', 'button[id^="btn-chart-"]', 'text-slate-800', 10],
    ['pomo-mode-nav', 'pomo-mode-pill', 'button[id^="pomo-mode-"]', 'text-white', 999]
].forEach(([navId, pillId, buttons, activeClass, radius]) => {
    const nav = document.getElementById(navId), pill = document.getElementById(pillId);
    if (!nav || !pill) return;
    const material = window.createIndicatorMaterial?.(pill), abort = new AbortController(), signal = abort.signal;
    let currentId = '', prevV = 0, accel = 0;
    const PHY = { follow: [700, 48], settle: [380, 30], squash: [330, 17], lift: [420, 30],
        press: [300, 10], hold: [520, 48], calm: [330, 37], squeeze: .3, reach: 90, give: 10, giveReach: 60, pull: [520, 46], recoil: [320, 19], stretch: .22, brake: .0011, speedRef: 1600, slop: 6,
        // Nảy cả thanh khi bấm / giữ: grow = độ phóng to (.05 = 5%), minPress = thời gian phồng tối thiểu cho cú chạm nhanh (ms)
        pop: [420, 22], lag: .045, rebound: [420, 22], growX: .018, growY: .015, edgeGrow: .006, minPress: 140 };
    if (!document.getElementById('lg-pill-css')) {
    const css = document.createElement('style'); css.id = 'lg-pill-css';
    css.textContent = `
        :is(#main-tabs-container, #daily-chart-tabs-container, #pomo-mode-nav) { touch-action: pan-y; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
        :is(#main-tabs-pill, #daily-chart-pill, #pomo-mode-pill) { transition: background-color .2s ease, border-color .2s ease; }
        :is(#main-tabs-pill, #pomo-mode-pill) { background: rgba(28,25,23,.84); border-color: rgba(255,255,255,.10);
            box-shadow: 0 6px 14px -6px rgba(15,23,42,.45), inset 0 -6px 10px -8px rgba(0,0,0,.6); }
        .lg-mat { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: inherit; pointer-events: none; }
        @media (prefers-reduced-transparency: reduce) { .lg-mat { display: none; } }
        /* Khi nhấc lên: kính trong, mọi chữ chuyển tối để vẫn đọc được */
        :is(#main-tabs-container, #daily-chart-tabs-container, #pomo-mode-nav).lg-lifted :is(#main-tabs-pill, #daily-chart-pill, #pomo-mode-pill) { background: rgba(255,255,255,.42); border-color: rgba(148,163,184,.4);
            box-shadow: 0 12px 22px -8px rgba(15,23,42,.35), 0 1px 3px rgba(15,23,42,.12); }
        :is(#main-tabs-container, #daily-chart-tabs-container, #pomo-mode-nav).lg-lifted :is(button[id^="tab-"], button[id^="btn-chart-"], button[id^="pomo-mode-"]:not(#pomo-mode-pill)) { color: #1c1917 !important; }
        #main-tabs-container.lg-refract::before { background: linear-gradient(155deg, rgba(255,255,255,.35), transparent 35%, rgba(100,116,139,.2) 70%, rgba(255,255,255,.2)); }
        #main-tabs-container.lg-refract { box-shadow: 0 6px 18px -8px rgba(15,23,42,.20), 0 1px 3px rgba(15,23,42,.07), inset 0 0 0 .5px rgba(15,23,42,.09); }
        header:is(.xmas-night, .hal-night, .mid-night, .ny-night, .tet-bg, .hol-red) #main-tabs-container.lg-lifted :is(#main-tabs-pill, #daily-chart-pill, #pomo-mode-pill) { background: rgba(255,255,255,.16); }
        header:is(.xmas-night, .hal-night, .mid-night, .ny-night, .tet-bg, .hol-red) #main-tabs-container.lg-lifted :is(button[id^="tab-"], button[id^="btn-chart-"], button[id^="pomo-mode-"]:not(#pomo-mode-pill)) { color: #fff !important; }
        @media (prefers-reduced-transparency: reduce) { :is(#main-tabs-pill, #pomo-mode-pill) { background: #1c1917; }
            :is(#main-tabs-container, #daily-chart-tabs-container, #pomo-mode-nav).lg-lifted :is(#main-tabs-pill, #daily-chart-pill, #pomo-mode-pill) { background: #fff; }
            header:is(.xmas-night, .hal-night, .mid-night, .ny-night, .tet-bg, .hol-red) #main-tabs-container.lg-lifted :is(#main-tabs-pill, #daily-chart-pill, #pomo-mode-pill) { background: #334155; } }
        /* [LG3] viên tối trong dần theo độ nhấc; trình duyệt cũ vẫn đổi theo class .lg-lifted */
        @supports (color: color-mix(in srgb, red 50%, blue)) {
            :is(#main-tabs-container, #daily-chart-tabs-container, #pomo-mode-nav)[style*="--lg-l"] :is(#main-tabs-pill, #pomo-mode-pill) { transition: none;
                background: color-mix(in srgb, rgba(255,255,255,.42) calc(var(--lg-l) * 100%), rgba(28,25,23,.84));
                box-shadow: 0 calc(6px + var(--lg-l) * 6px) calc(14px + var(--lg-l) * 8px) -7px rgba(15,23,42,calc(.45 - var(--lg-l) * .1)); }
            :is(#main-tabs-container, #daily-chart-tabs-container, #pomo-mode-nav)[style*="--lg-l"] button.text-white:not(#_) { transition-property: transform;
                color: color-mix(in srgb, #1c1917 clamp(0%, calc((var(--lg-l) - .3) * 250%), 100%), #fff) !important; }
            header:is(.xmas-night, .hal-night, .mid-night, .ny-night, .tet-bg, .hol-red) #main-tabs-container[style*="--lg-l"] #main-tabs-pill { background: color-mix(in srgb, rgba(255,255,255,.16) calc(var(--lg-l) * 100%), rgba(28,25,23,.84)); }
            header:is(.xmas-night, .hal-night, .mid-night, .ny-night, .tet-bg, .hol-red) #main-tabs-container[style*="--lg-l"] button.text-white:not(#_) { color: #fff !important; }
            @media (prefers-reduced-transparency: reduce) {
                :is(#main-tabs-container, #daily-chart-tabs-container, #pomo-mode-nav)[style*="--lg-l"] :is(#main-tabs-pill, #pomo-mode-pill) { background: #1c1917; }
                :is(#main-tabs-container, #daily-chart-tabs-container, #pomo-mode-nav)[style*="--lg-l"].lg-lifted :is(#main-tabs-pill, #pomo-mode-pill) { background: #fff; }
                header:is(.xmas-night, .hal-night, .mid-night, .ny-night, .tet-bg, .hol-red) #main-tabs-container[style*="--lg-l"].lg-lifted #main-tabs-pill { background: #334155; }
            }
        }`;
    document.head.appendChild(css);
    }

    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const spring = x => ({ x, v: 0, to: x });
    const x = spring(0), w = spring(0), q = spring(0), lift = spring(0), p = spring(0), s = spring(0), z = spring(0), b = spring(0); // b: xung phanh; fv: vận tốc vật liệu cảm nhận; z: độ phồng của cả thanh khi bấm giữ; p: độ biến dạng (dương = đang nén, âm = đang dãn khi nảy lại); s: cả khung thanh bị kéo lệch (px)
    let side = 1, fv = 0; // mép đang tì: -1 trái, 1 phải
    // [LG2] reset tách theo ngữ cảnh (không đụng tới độ phồng khi đang giữ)
    const haltVelocity = () => { x.v = w.v = q.v = b.v = p.v = s.v = fv = prevV = accel = 0; };
    const resetDeform = () => { for (const m of [q, b, p, s]) m.x = m.v = m.to = 0; };
    const snapToRest = () => { haltVelocity(); resetDeform(); x.x = x.to; w.x = w.to; lift.x = lift.v = lift.to = 0; };
    let base = null, ro = null, frame = 0, last = 0, drag = null, holdTimer = 0, swallow = false;

    function step(s, [k, c], dt) { s.v += (k * (s.to - s.x) - c * s.v) * dt; s.x += s.v * dt; }
    function frameOf() { const r = nav.getBoundingClientRect(); return { r, k: r.width / nav.offsetWidth || 1, ky: r.height / nav.offsetHeight || 1 }; }
    // Trừ độ lệch của khung: toạ độ con trỏ tính theo vị trí nghỉ, nếu không khung chạy theo sẽ tự làm lực kéo yếu đi
    function toLocal(clientX) { const { r, k } = frameOf(); return (clientX - r.left) / k + s.x - nav.clientLeft; }
    function measure(btn) {
        const { r, k, ky } = frameOf(), b = btn.getBoundingClientRect();
        return { cx: (b.left + b.width / 2 - r.left) / k - nav.clientLeft, y: (b.top - r.top) / ky - nav.clientTop, w: b.width / k, h: b.height / ky };
    }
    function draw() {
        // Khung, viên chọn, chữ và nút bên trong cùng dịch theo hướng kéo (translate không đụng tới bố cục)
        nav.style.translate = s.x ? s.x + 'px 0' : '';
        nav.style.setProperty('--lg-l', Math.max(0, Math.min(1, lift.x)).toFixed(3));
        const edgeP = Math.max(0, p.x), cap = v => Math.min(1.025, v);
        nav.style.scale = z.x || edgeP ? `${cap(1 + PHY.growX * z.x + PHY.edgeGrow * edgeP)} ${cap(1 + PHY.growY * z.x)}` : '';
        // Nước gần như không nén được: diện tích viên bo góc (W·H − (4−π)r²) giữ nguyên, rộng giảm thì cao phải tăng
        const restW = w.x + lift.x * 8 + z.x * 4, restH = base.h + lift.x * 6 + z.x * 3; // viên chọn phồng thêm một chút theo thanh
        const want = Math.max(0, radius + lift.x * 8), k4 = 4 - Math.PI;
        const c0 = Math.min(want, restH / 2, restW / 2), area = restW * restH - k4 * c0 * c0;
        const full = restW * Math.max(.7, Math.min(1.35, 1 + q.x + b.x));
        const width = Math.max(8, full * (1 - PHY.squeeze * Math.max(-1, Math.min(p.x, 1)))), lost = full - width;
        // [LG2] lặp để bán kính góc khớp với chiều cao cuối cùng
        let height = area / width, corner = c0;
        for (let i = 0; i < 4; i++) {
            corner = Math.max(0, Math.min(want, width / 2, height / 2));
            height = (area + k4 * corner * corner) / width;
        }
        pill.style.width = width + 'px';
        pill.style.height = height + 'px';
        // Chốt chặn cuối: quán tính hay độ dãn cũng không đưa viên chọn ra khỏi khung thanh
        const left = Math.max(0, Math.min(x.x - full / 2, nav.clientWidth - full));
        const shifted = left + (side > 0 ? lost : 0); // mép đang tì đứng yên, mép còn lại bị ép vào
        pill.style.transform = `translate(${shifted}px, ${base.y - (height - base.h) / 2}px)`;
        const r = Math.min(corner, height / 2, width / 2);
        pill.style.borderRadius = r + 'px';
        material?.render(width, height, r, Math.max(0, lift.x), !frame);
    }
    function tick(now) {
        let left = Math.min((now - last) / 1000, 1 / 20); last = now;
        while (left > 0) {
            const dt = Math.min(left, 1 / 120); left -= dt;
            step(x, drag?.moved ? PHY.follow : PHY.settle, dt);
            // [LG2] giãn theo vận tốc có độ trễ; phanh gấp tạo xung riêng (cả khi đang kéo)
            fv += (x.v - fv) * (1 - Math.exp(-dt / PHY.lag));
            accel = (fv - prevV) / dt; prevV = fv;
            const braking = -accel * Math.sign(fv);
            if (!p.to && Math.abs(fv) > 120 && braking > 3000) b.v -= Math.min(braking, 20000) * dt * PHY.brake;
            step(w, PHY.settle, dt);
            q.to = p.to ? 0 : Math.min(Math.abs(fv) / PHY.speedRef, 1) * PHY.stretch;
            step(q, drag ? PHY.calm : PHY.squash, dt);
            step(b, PHY.rebound, dt);
            step(lift, PHY.lift, dt);
            step(s, drag ? PHY.pull : PHY.recoil, dt); // giữ: bám theo lực kéo; thả: bật về chỗ cũ
            step(p, drag ? PHY.hold : PHY.press, dt); // giữ: đứng yên; thả: lò xo tắt dần, nén càng mạnh nảy càng lớn
            step(z, PHY.pop, dt); // bấm: nảy lên; thả: nảy về kích thước ban đầu
        }
        draw();
        const moving = [x, w, q, b, lift, p, s, z].some(m => { const px = m === x || m === w || m === s; return Math.abs(m.v) > (px ? 1 : .01) || Math.abs(m.to - m.x) > (px ? .1 : .002); }) || Math.abs(fv) > 5;
        if (moving) frame = requestAnimationFrame(tick);
        else { // [LG2] đứng yên hẳn, giữ nguyên mục tiêu đang ép / đang giữ
            frame = 0; haltVelocity();
            for (const m of [x, w, q, b, lift, p, s, z]) m.x = m.to;
            draw();
        }
    }
    function run() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }

    function animate(btnId, instant) {
        currentId = btnId;
        const btn = document.getElementById(btnId);
        if (!btn || !btn.offsetWidth) return;
        const first = !base;
        base = measure(btn); x.to = base.cx; w.to = base.w;
        pill.currentAnimation?.cancel(); pill.dataset.ready = '1';
        if (first || instant || still.matches) {
            cancelAnimationFrame(frame); frame = 0;
            if (drag) { drag = null; clearTimeout(holdTimer); nav.classList.remove('lg-lifted'); }
            snapToRest(); if (still.matches) z.x = z.v = z.to = 0; draw();
            if (z.x !== z.to || z.v) run(); // đang nảy dở thì chạy tiếp
        } else run();
    }
    pills.set(pill.id, { animate, destroy() {
        abort.abort(); cancelAnimationFrame(frame); clearTimeout(holdTimer); clearTimeout(popTimer); ro?.disconnect(); frame = 0; drag = null;
        nav.style.scale = nav.style.translate = nav.style.transformOrigin = ''; nav.style.removeProperty('--lg-l'); nav.classList.remove('lg-lifted'); material?.destroy(); pills.delete(pill.id);
    } });

    const tabs = () => [...nav.querySelectorAll(buttons)];
    const activeTab = () => document.getElementById(currentId) || tabs().find(b => b.classList.contains(activeClass));
    const raise = on => { nav.classList.toggle('lg-lifted', on); lift.to = on ? 1 : 0; run(); };

    // Bấm vào tab nào cũng làm cả thanh nảy lên, và giữ nguyên cho tới khi thả tay
    let press = null, popTimer = 0;
    nav.addEventListener('pointerdown', e => {
        if (press || still.matches || e.button || !e.target.closest(buttons)) return;
        const btn = activeTab();
        if (!base && btn) base = measure(btn);
        if (!base) return;
        clearTimeout(popTimer);
        press = { id: e.pointerId, at: performance.now() };
        if (Math.abs(z.x) < .05) { const { r, k } = frameOf(); nav.style.transformOrigin = `${(e.clientX - r.left) / k}px 50%`; }
        z.to = .6; run(); // chạm nhanh phồng ít, giữ thì phồng đủ
        popTimer = setTimeout(() => { if (press) { z.to = 1; run(); } }, 180);
    }, { signal });
    function unpress(e) {
        if (!press || (e.pointerId !== undefined && e.pointerId !== press.id)) return;
        const wait = Math.max(0, PHY.minPress - (performance.now() - press.at)); // chạm rất nhanh vẫn thấy nảy
        press = null; clearTimeout(popTimer);
        popTimer = setTimeout(() => { z.to = 0; run(); }, wait);
    }
    addEventListener('pointerup', unpress, { signal });
    addEventListener('pointercancel', unpress, { signal });
    // [LG2] mất focus / ẩn tab: huỷ cả kéo lẫn giữ, không để viên kính kẹt ở trạng thái nhấc
    const cancelInteraction = () => { if (drag) release({ pointerId: drag.id }, true); unpress({}); };
    addEventListener('blur', cancelInteraction, { signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelInteraction(); }, { signal });
    still.addEventListener?.('change', () => { cancelInteraction(); const t = activeTab(); if (t) animate(t.id, true); }, { signal });
    nav.addEventListener('contextmenu', e => { if (press) e.preventDefault(); }, { signal });

    // Chỉ xử lý khi chính thanh mất capture (nút con nhả capture lúc bắt đầu kéo trên cảm ứng thì bỏ qua)
    nav.addEventListener('lostpointercapture', e => { if (e.target === nav) release(e, true); }, { signal });
    nav.addEventListener('pointerdown', e => {
        const btn = e.target.closest(buttons);
        swallow = false;
        if (drag || still.matches || e.button || !btn || btn !== activeTab()) return;
        base = measure(btn);
        drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, offset: toLocal(e.clientX) - x.x, moved: false, held: false };
        holdTimer = setTimeout(() => { if (drag) { drag.held = true; raise(true); } }, 180);
    }, { signal });
    addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        if (!drag.moved) {
            const dx = Math.abs(e.clientX - drag.startX), dy = Math.abs(e.clientY - drag.startY);
            if (Math.max(dx, dy) < PHY.slop) return;
            if (dy >= dx) return release(e, true); // cuộn dọc: huỷ, không nâng viên kính
            drag.moved = true; clearTimeout(holdTimer); raise(true);
            try { nav.setPointerCapture(e.pointerId); } catch {}
        }
        const list = tabs(), min = measure(list[0]).cx, max = measure(list[list.length - 1]).cx;
        let to = toLocal(e.clientX) - drag.offset;
        // Đàn hồi có giới hạn: kéo quá tab đầu / cuối bao xa thì viên chọn cũng chỉ nhích tối đa 6px
        const give = d => 6 * d / (Math.abs(d) + 30);
        const over = to < min ? to - min : to > max ? to - max : 0;
        if (over) side = Math.sign(over);
        p.to = Math.abs(over) / (Math.abs(over) + PHY.reach); // kéo càng xa nén càng mạnh, tăng chậm dần
        if (to < min) to = min + give(to - min);
        if (to > max) to = max + give(to - max);
        // Kéo quá mép: cả khung nhích theo, càng xa càng nặng, tối đa PHY.give px
        s.to = PHY.give * over / (Math.abs(over) + PHY.giveReach);
        x.to = to; run();
    }, { signal });
    function release(e, cancelled) {
        if (!drag || e.pointerId !== drag.id) return;
        const { moved, held } = drag; drag = null; clearTimeout(holdTimer);
        p.to = s.to = 0; run(); // thả tay: bung ra như lò xo
        if (held || moved) raise(false);
        if (!moved) return;
        const current = activeTab(), list = tabs();
        const gap = (measure(list[list.length - 1]).cx - measure(list[0]).cx) / Math.max(1, list.length - 1);
        const aim = x.x + Math.max(-.6 * gap, Math.min(.6 * gap, x.v * .1)); // flick tối đa hơn nửa tab
        const near = cancelled ? current : tabs().reduce((a, b) => Math.abs(measure(b).cx - aim) < Math.abs(measure(a).cx - aim) ? b : a);
        if (near !== current) near.click();
        else window.animateActivePill(pill.id, current.id);
        // chặn cú click thừa sinh ra sau khi thả (đặt sau near.click() để không chặn nhầm nó)
        swallow = true; setTimeout(() => { swallow = false; });
    }
    addEventListener('pointerup', e => release(e, false), { signal });
    addEventListener('pointercancel', e => release(e, true), { signal });
    nav.addEventListener('click', e => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, { capture: true, signal });

    const snap = () => { const b = activeTab(); if (b) window.animateActivePill(pill.id, b.id, true); };
    snap();
    document.fonts?.ready.then(snap);
    // [LG2] thanh hoặc tab đổi kích thước: đo lại, không cắt ngang thao tác kéo
    if (window.ResizeObserver) {
        ro = new ResizeObserver(() => {
            const t = activeTab(); if (!t || !t.offsetWidth || signal.aborted) return;
            if (drag || frame) { base = measure(t); if (!drag) { x.to = base.cx; w.to = base.w; } run(); } else snap();
        });
        [nav, ...tabs()].forEach(el => ro.observe(el));
    }
});
});