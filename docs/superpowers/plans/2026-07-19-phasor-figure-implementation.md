# phasor-figure 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `Faraday/phasor-figure/` 독립 페이지를 만든다 — phasor-steps의 물리 코어와 2단계 렌더 함수를 복사해, 논문 삽입용으로 설명 텍스트 없이 축·그래픽만 남긴 2단계(좌·우) 그림을 1×/2×/3× PNG로 캡처한다.

**Architecture:** 정적 3파일(index.html/style.css/script.js), ES 모듈·fetch 없음, 더블클릭으로 열림. `script.js`는 단일 IIFE 안에 물리 코어 → 캔버스 도우미 → 레이아웃 상수·순수 헬퍼(N/gate/파일명) → `drawStep2Left`/`drawStep2Right`(canvas 엘리먼트를 인자로 받도록 리팩터링, `state.captureMode`로 텍스트 생략 분기) → 상태/바인딩/캡처 흐름 순으로 쌓는다. 순수 헬퍼(`shownPairsFor`/`buildFilename`/`needsLGuardConfirm`)는 `typeof module !== "undefined"`일 때만 `module.exports`로 내보내 Node로 실제 단위 테스트를 돌린다(브라우저에서는 이 분기가 그냥 무시됨).

**Tech Stack:** Vanilla JS(ES5 스타일, `var`, 문자열 접합 — 원본 phasor-steps와 동일 스타일 유지), HTML5 Canvas, Node.js(순수 함수 테스트 실행용, 런타임 의존성 아님).

## Global Constants

- 파일 위치: `Faraday/phasor-figure/index.html`, `Faraday/phasor-figure/style.css`, `Faraday/phasor-figure/script.js` (신규 폴더, `Faraday/phasor-steps/`는 미수정)
- 캔버스 논리 크기: `STAGE_W=620`, `STAGE_H=640` (phasor-steps의 canvas2L/2R과 동일 크기)
- 좌측 밴드: `PLOT_TOP=60`, `PLOT_BOTTOM=STAGE_H-90=550`
- `PX_PER_MM=1.3` — phasor-steps의 `3`이 아니라 **새로 정한 값**. 이유: 검증 3조건(d=30/15/15mm, N=5) 모두 밴드 안에 5쌍 이상 들어가야 하는데(`## 검증` 게이트), `PX_PER_MM=3`이면 d=30mm에서 rankMax=2로 부족함. `PX_PER_MM=1.3`이면 d=30mm→spacing=39px→rankMax=floor(245/39)=6≥5로 통과.
- `LEFT_PAIR_CAP=20`, `WIRE_PAIRS_SHOWN=10`(색 램프 정규화, phasor-steps와 동일 값 유지 — 표시 개수 상한과는 별개)
- `L_GUARD_LAMBDAS=5`, `S0_VIEW=1.152`, `A_WIRE=0.0005`, `FLOQUET_M=200`
- 파일명 패턴: `lam{λmm}_d{dmm}_L{Lm, '.'→'p'}_N{N}_{left|right}_x{1|2|3}.png`
- 슬라이더 기본값: λ=60mm, d=15mm, L=1.00m, N=5, 배율=2×(검증 조건 B와 동일값)
- 논문 검증 3조건: A(λ=60,d=30,N=5) / B(λ=60,d=15,N=5) / C(λ=120,d=15,N=5)

---

## 파일 개요

| 파일 | 역할 |
|---|---|
| `Faraday/phasor-figure/index.html` | 조작부(4슬라이더+배율버튼+캡처버튼) + canvas2L/canvas2R |
| `Faraday/phasor-figure/style.css` | 조작부·캔버스·배율버튼 스타일 |
| `Faraday/phasor-figure/script.js` | 물리 코어 + 캔버스 도우미 + 레이아웃 상수/순수 헬퍼 + draw 함수 2개 + 상태/바인딩/캡처 |

---

### Task 1: 폴더 스캐폴드 + 물리 코어 복사

**Files:**
- Create: `Faraday/phasor-figure/script.js`
- Create: `Faraday/phasor-figure/index.html`
- Create: `Faraday/phasor-figure/style.css`

**Interfaces:**
- Produces: `TWO_PI`, `FLOQUET_M`, `A_WIRE`, `PX_PER_MM`(임시로 소스값 유지, Task 3에서 1.3으로 재정의), `C_RED`/`C_BLUE`/`C_INK`/`C_GREY`, `k(lam)`, `besselJ0(x)`, `besselY0(x)`, `hankel0(x)`, `cAdd`/`cMul`/`cScale`/`cInv`/`cExp`/`mag`/`relErr`, `denomPartials(k,a,d,N)`, `floquetZ(k,a,d)`, `denomExact`/`currentExact`/`s0Exact`, `cornuPartials(k,a,d,L,nMax)`, `forwardExact(k,a,d,L)`, `nOpenOrders(dOverLam)` — 이후 모든 태스크가 이 함수들을 그대로 사용.

- [ ] **Step 1: `Faraday/phasor-steps/script.js`의 물리 코어 범위를 정확히 재확인**

```bash
sed -n '12,141p' "C:/dev/01-task/Faraday/phasor-steps/script.js" | grep -n "PRESET_PAIRS\|^  function\|^  var"
```

Expected: `var PRESET_PAIRS = ...` 한 줄이 보이고(이번 복사에서 제외할 유일한 줄 — 이 페이지엔 프리셋 버튼이 없어 죽은 데이터가 되므로), 나머지 `function`/`var` 선언 목록이 besselJ0부터 nOpenOrders까지 이어짐을 확인한다.

- [ ] **Step 2: `script.js` 작성 — 물리 코어(PRESET_PAIRS 한 줄만 제외하고 나머지는 소스 12~141행과 완전히 동일)**

```javascript
/* =====================================================================
 * Faraday/phasor-figure — 논문 그림 전용 2단계 캡처 페이지 (phasor-steps와 완전 독립)
 * 물리 코어는 Faraday/phasor-steps/script.js 12~141행에서 그대로 복사(PRESET_PAIRS 제외 — 이 페이지엔
 * 프리셋 버튼이 없다). drawStep2Left/drawStep2Right도 같은 파일에서 복사해 캔버스 인자를 받도록
 * 리팩터링한다. phasor-steps 원본은 미수정.
 * ===================================================================== */
(function () {
  "use strict";

  // ===================================================================
  // 0. 상수 (v6: λ 고정 제거 — k(lam)을 인자로 받는다)
  // ===================================================================
  var TWO_PI = Math.PI * 2;
  var FLOQUET_M = 200;
  var A_WIRE = 0.0005;           // 0.5 mm 고정
  var CORNU_HALF = 3000;         // 이 페이지에서는 우측 나선 항 수를 N으로 대체하므로 미사용(Task 7)
  var PX_PER_MM = 3;             // TODO(Task 3): 1.3으로 재정의 — 검증 게이트 통과용
  var C_RED = "#C0392B", C_BLUE = "#2471A3", C_INK = "#111111", C_GREY = "#8A9199", C_ORANGE = "#E67E22";
  function k(lam) { return TWO_PI / lam; }

  // ===================================================================
  // 1. 베셀/한켈 — Faraday/script.js 그대로 (A&S 9.4 다항 근사)
  // ===================================================================
  function besselJ0(x) {
    var ax = Math.abs(x), y, z, f, t;
    if (ax < 3) {
      y = (x / 3) * (x / 3);
      return 1 + y * (-2.2499997 + y * (1.2656208 + y * (-0.3163866 +
        y * (0.0444479 + y * (-0.0039444 + y * 0.0002100)))));
    }
    z = 3 / ax;
    f = 0.79788456 + z * (-0.00000077 + z * (-0.00552740 + z * (-0.00009512 +
      z * (0.00137237 + z * (-0.00072805 + z * 0.00014476)))));
    t = ax - 0.78539816 + z * (-0.04166397 + z * (-0.00003954 + z * (0.00262573 +
      z * (-0.00054125 + z * (-0.00029333 + z * 0.00013558)))));
    return f / Math.sqrt(ax) * Math.cos(t);
  }
  function besselY0(x) {
    var y, z, f, t, poly;
    if (x < 3) {
      y = (x / 3) * (x / 3);
      poly = 0.36746691 + y * (0.60559366 + y * (-0.74350384 + y * (0.25300117 +
        y * (-0.04261214 + y * (0.00427916 + y * (-0.00024846))))));
      return (2 / Math.PI) * Math.log(x / 2) * besselJ0(x) + poly;
    }
    z = 3 / x;
    f = 0.79788456 + z * (-0.00000077 + z * (-0.00552740 + z * (-0.00009512 +
      z * (0.00137237 + z * (-0.00072805 + z * 0.00014476)))));
    t = x - 0.78539816 + z * (-0.04166397 + z * (-0.00003954 + z * (0.00262573 +
      z * (-0.00054125 + z * (-0.00029333 + z * 0.00013558)))));
    return f / Math.sqrt(x) * Math.sin(t);
  }
  function hankel0(x) { return { re: besselJ0(x), im: besselY0(x) }; }

  // ===================================================================
  // 2. 복소 도우미
  // ===================================================================
  function cAdd(u, v) { return { re: u.re + v.re, im: u.im + v.im }; }
  function cMul(u, v) { return { re: u.re * v.re - u.im * v.im, im: u.re * v.im + u.im * v.re }; }
  function cScale(u, s) { return { re: u.re * s, im: u.im * s }; }
  function cInv(u) { var g = u.re * u.re + u.im * u.im; return { re: u.re / g, im: -u.im / g }; }
  function cExp(t) { return { re: Math.cos(t), im: Math.sin(t) }; }
  function mag(u) { return Math.hypot(u.re, u.im); }
  function relErr(u, v) { return Math.hypot(u.re - v.re, u.im - v.im) / mag(v); }

  // ===================================================================
  // 3. 물리
  // ===================================================================
  function denomPartials(k, a, d, N) {
    var pts = new Array(N + 1);
    var D = hankel0(k * a);
    pts[0] = D;
    for (var n = 1; n <= N; n++) {
      var h = hankel0(k * n * d);
      D = cAdd(D, { re: 2 * h.re, im: 2 * h.im });
      pts[n] = D;
    }
    return pts;
  }

  function floquetZ(k, a, d) {
    var tpd = TWO_PI / d, sRe = 0, sIm = 0;
    for (var m = -FLOQUET_M; m <= FLOQUET_M; m++) {
      var al = m * tpd, kk = k * k - al * al, krRe, krIm;
      if (kk >= 0) { krRe = Math.sqrt(kk); krIm = 0; } else { krRe = 0; krIm = Math.sqrt(-kk); }
      var g = krRe * krRe + krIm * krIm;
      if (g < 1e-30) continue;
      var ikRe = krRe / g, ikIm = -krIm / g;
      var ex = Math.exp(-krIm * a);
      var eRe = ex * Math.cos(krRe * a), eIm = ex * Math.sin(krRe * a);
      sRe += ikRe * eRe - ikIm * eIm;
      sIm += ikRe * eIm + ikIm * eRe;
    }
    var f = 2 / d;
    return { re: -f * sIm, im: f * sRe };
  }

  function denomExact(k, a, d) { return cMul({ re: 0, im: -1 }, floquetZ(k, a, d)); }
  function currentExact(k, a, d) { return cMul({ re: 0, im: -1 }, cInv(floquetZ(k, a, d))); }
  function s0Exact(k, a, d) { return cScale(currentExact(k, a, d), 2 / (d * k)); }

  function cornuPartials(k, a, d, L, nMax) {
    var I = currentExact(k, a, d);
    var rot = cExp(-k * L);
    var pts = new Array(2 * nMax + 2);
    var s = { re: 0, im: 0 };
    pts[0] = { re: 0, im: 0 };
    for (var i = 0, n = -nMax; n <= nMax; n++, i++) {
      s = cAdd(s, cMul(I, hankel0(k * Math.hypot(L, n * d))));
      pts[i + 1] = cMul(s, rot);
    }
    return pts;
  }

  function forwardExact(k, a, d, L) {
    var I = currentExact(k, a, d), tpd = TWO_PI / d;
    var s = { re: 0, im: 0 };
    for (var m = -FLOQUET_M; m <= FLOQUET_M; m++) {
      var al = m * tpd, kk = k * k - al * al, kr, ki;
      if (kk >= 0) { kr = Math.sqrt(kk); ki = 0; } else { kr = 0; ki = Math.sqrt(-kk); }
      var g = kr * kr + ki * ki; if (g < 1e-30) continue;
      var ex = Math.exp(-ki * L);
      s = cAdd(s, cMul({ re: kr / g, im: -ki / g },
        { re: ex * Math.cos(kr * L), im: ex * Math.sin(kr * L) }));
    }
    return cMul(cMul(I, cScale(s, 2 / d)), cExp(-k * L));
  }

  function nOpenOrders(dOverLam) { return 2 * Math.floor(dOverLam + 1e-9) + 1; }

})();
```

- [ ] **Step 3: 구문 검사**

Run: `node --check "C:/dev/01-task/Faraday/phasor-figure/script.js"`
Expected: 출력 없음(성공).

- [ ] **Step 4: 물리 코어 복사가 정확한지 diff로 확인(PRESET_PAIRS 줄만 다르면 정상)**

```bash
diff <(sed -n '12,141p' "C:/dev/01-task/Faraday/phasor-steps/script.js" | grep -v PRESET_PAIRS) \
     <(sed -n '/0. 상수/,/nOpenOrders/p' "C:/dev/01-task/Faraday/phasor-figure/script.js" | sed -n '1,131p')
```

Expected: 완전히 동일한 로직이면 의미 있는 차이 없음(들여쓰기/줄 범위 오차는 눈으로 확인해 무시 가능 — 함수 바디 텍스트가 한 글자도 안 바뀌었는지가 핵심).

- [ ] **Step 5: `index.html` 최소 스켈레톤 작성**

```html
<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>phasor-figure — 논문 그림 캡처</title>
<link rel="stylesheet" href="style.css"></head><body>
<script src="script.js"></script></body></html>
```

- [ ] **Step 6: `style.css` 빈 파일로 생성**

```css
body{background:#fff;color:#111;font:16px system-ui,sans-serif}
```

- [ ] **Step 7: 브라우저로 더블클릭해 열어 콘솔 에러 없는지 확인**

`Faraday/phasor-figure/index.html`을 더블클릭 → 빈 흰 화면, 개발자도구 콘솔에 에러 없음.

- [ ] **Step 8: 커밋**

```bash
cd "C:/dev/01-task/Faraday" && git add phasor-figure && git commit -m "추가: phasor-figure 폴더 스캐폴드 + 물리 코어 복사"
```

---

### Task 2: 캔버스 도우미 복사(+ `prep`에 `forceScale` 인자 추가)

**Files:**
- Modify: `Faraday/phasor-figure/script.js` (Task 1의 `})();` 앞에 삽입)

**Interfaces:**
- Consumes: Task 1의 `TWO_PI`, `C_RED`/`C_BLUE`/`C_INK`/`C_GREY`, `mag`
- Produces: `prep(cv, forceScale)`, `niceStep(range, target)`, `arrow(ctx,x1,y1,x2,y2,color,width,head)`, `complexPlane(ctx,W,H,top,bottomReserve,R)`, `clipToPlot(ctx,map)`, `backdrop(ctx,x,y,w,h)`, `fmtTick(t)`, `dottedTarget(ctx,W,p,color,label)`, `panelTitle(ctx,W,text,sub)`, `readout(ctx,W,y,rows)`, `notes(ctx,W,H,rows)`, `WIRE_PAIRS_SHOWN`, `wireColor(rank,total)`, `arrowLabel(ctx,W,x,y,text,color)` — Task 4~8이 이 전부를 사용.

`fitRadius`(자동 축척, 이 페이지는 `S0_VIEW` 고정이라 미사용)와 `curvedArrow`(1단계 전용, `drawStep2Left`는 호출 안 함)는 죽은 코드가 되므로 복사에서 제외한다.

- [ ] **Step 1: `Faraday/phasor-steps/script.js` 407~644행에서 `prep`/`fitRadius`/`curvedArrow`/`view` 위치를 재확인**

```bash
grep -n "^  function prep\|^  function fitRadius\|^  function curvedArrow\|^  var view" "C:/dev/01-task/Faraday/phasor-steps/script.js"
```

Expected: `prep`(407), `fitRadius`(437), `curvedArrow`(465), `var view`(405) 근처 줄번호가 나온다(정확한 줄번호는 이전 편집 여부에 따라 달라질 수 있으니 실제 출력 기준으로 삼는다).

- [ ] **Step 2: `script.js`의 `})();` 바로 앞에 아래 블록 삽입 (`prep`은 `forceScale` 인자를 추가하도록 수정, 나머지는 소스 그대로)**

```javascript
  // ===================================================================
  // 6. 캔버스 도우미 (phasor-steps script.js 그대로 — prep()만 forceScale 인자 추가:
  //    캡처 시 오프스크린 캔버스를 devicePixelRatio가 아니라 선택한 배율로 그리기 위함)
  // ===================================================================
  function prep(cv, forceScale) {
    var dpr = forceScale || window.devicePixelRatio || 1;
    if (cv.dataset.ready !== "1") {
      cv.style.width = cv.width + "px";
      cv.dataset.logicalW = cv.width; cv.dataset.logicalH = cv.height;
      cv.dataset.ready = "1";
    }
    var W = +cv.dataset.logicalW, H = +cv.dataset.logicalH;
    var needW = Math.round(W * dpr), needH = Math.round(H * dpr);
    if (cv.width !== needW || cv.height !== needH) {
      cv.width = needW;
      cv.height = needH;
    }
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, W, H);
    return { ctx: ctx, W: W, H: H };
  }

  function niceStep(range, target) {
    var raw = range / target;
    var m = Math.pow(10, Math.floor(Math.log10(raw)));
    var n = raw / m;
    return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * m;
  }

  function arrow(ctx, x1, y1, x2, y2, color, width, head) {
    var dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    if (len < head * 1.2) return;
    var a = Math.atan2(dy, dx);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(a - 0.42), y2 - head * Math.sin(a - 0.42));
    ctx.lineTo(x2 - head * Math.cos(a + 0.42), y2 - head * Math.sin(a + 0.42));
    ctx.closePath(); ctx.fill();
  }

  function complexPlane(ctx, W, H, top, bottomReserve, R) {
    var padX = 34;
    var size = Math.min(W - padX * 2, H - top - bottomReserve);
    var cx = W / 2, cy = top + size / 2;
    var sc = (size / 2) / R;
    var step = niceStep(R * 2, 5);
    var t;

    ctx.save();
    ctx.strokeStyle = "#EDF0F3"; ctx.lineWidth = 1;
    for (var g = -Math.floor(R / step) * step; g <= R + 1e-9; g += step) {
      var gx = cx + g * sc, gy = cy - g * sc;
      ctx.beginPath(); ctx.moveTo(gx, cy - size / 2); ctx.lineTo(gx, cy + size / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - size / 2, gy); ctx.lineTo(cx + size / 2, gy); ctx.stroke();
    }
    ctx.strokeStyle = "#9AA3AB"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx - size / 2, cy); ctx.lineTo(cx + size / 2, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - size / 2); ctx.lineTo(cx, cy + size / 2); ctx.stroke();
    ctx.font = "13px system-ui, sans-serif"; ctx.fillStyle = "#666";
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (t = -Math.floor(R / step) * step; t <= R + 1e-9; t += step) {
      if (Math.abs(t) < 1e-9) continue;
      ctx.fillText(fmtTick(t), cx + t * sc, cy + 5);
    }
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    for (t = -Math.floor(R / step) * step; t <= R + 1e-9; t += step) {
      if (Math.abs(t) < 1e-9) continue;
      ctx.fillText(fmtTick(t), cx - 5, cy - t * sc);
    }
    ctx.fillStyle = C_INK; ctx.font = "bold 15px system-ui, sans-serif";
    ctx.textAlign = "right"; ctx.textBaseline = "bottom";
    ctx.fillText("Re", cx + size / 2, cy - 5);
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText("Im", cx + 6, cy - size / 2);
    ctx.fillStyle = "#666";
    ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, TWO_PI); ctx.fill();
    ctx.restore();

    var map = function (z) { return [cx + z.re * sc, cy - z.im * sc]; };
    map.box = { x: cx - size / 2, y: cy - size / 2, w: size, h: size };
    return map;
  }

  function clipToPlot(ctx, map) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(map.box.x, map.box.y, map.box.w, map.box.h);
    ctx.clip();
  }

  function backdrop(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  function fmtTick(t) {
    var a = Math.abs(t);
    if (a >= 1000 || (a < 0.01 && a > 0)) return t.toExponential(0);
    return String(Math.round(t * 1000) / 1000);
  }

  function dottedTarget(ctx, W, p, color, label) {
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(p[0], p[1], 9, 0, TWO_PI); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(p[0] - 13, p[1]); ctx.lineTo(p[0] + 13, p[1]);
    ctx.moveTo(p[0], p[1] - 13); ctx.lineTo(p[0], p[1] + 13);
    ctx.stroke();
    if (label) {
      ctx.font = "bold 16px system-ui, sans-serif";
      var w = ctx.measureText(label).width;
      var lx = Math.min(Math.max(p[0], w / 2 + 6), W - w / 2 - 6);
      backdrop(ctx, lx - w / 2 - 3, p[1] - 32, w + 6, 17);
      ctx.fillStyle = color; ctx.textBaseline = "bottom"; ctx.textAlign = "center";
      ctx.fillText(label, lx, p[1] - 16);
    }
    ctx.restore();
  }

  function panelTitle(ctx, W, text, sub) {
    ctx.save();
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.fillStyle = C_INK; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText(text, 10, 8);
    if (sub) {
      ctx.font = "13px system-ui, sans-serif"; ctx.fillStyle = "#666";
      ctx.fillText(sub, 10, 29);
    }
    ctx.restore();
  }

  function readout(ctx, W, y, rows) {
    ctx.save();
    ctx.font = "bold 16px system-ui, sans-serif";
    var wmax = 0;
    rows.forEach(function (r) { wmax = Math.max(wmax, ctx.measureText(r[0] + " " + r[1]).width); });
    backdrop(ctx, W - 14 - wmax, y - 3, wmax + 10, rows.length * 20 + 4);
    ctx.textAlign = "right"; ctx.textBaseline = "top";
    rows.forEach(function (r, i) {
      ctx.fillStyle = r[2] || C_INK;
      ctx.fillText(r[0] + " " + r[1], W - 8, y + i * 20);
    });
    ctx.restore();
  }

  function notes(ctx, W, H, rows) {
    ctx.save();
    ctx.font = "bold 16px system-ui, sans-serif";
    var wmax = 0;
    rows.forEach(function (r) { wmax = Math.max(wmax, ctx.measureText(r[0]).width); });
    var y0 = H - rows.length * 18 - 8;
    backdrop(ctx, 6, y0 - 3, wmax + 10, rows.length * 18 + 6);
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    rows.forEach(function (r, i) {
      ctx.fillStyle = r[1] || "#555";
      ctx.fillText(r[0], 10, y0 + i * 18);
    });
    ctx.restore();
  }

  // ===================================================================
  // 7. 색 문법 — 1단계와 동일 램프. WIRE_PAIRS_SHOWN(색 정규화용, =10)은
  //    좌측 표시 쌍 수 상한(LEFT_PAIR_CAP=20, Task 3)과 별개 상수다.
  // ===================================================================
  var WIRE_PAIRS_SHOWN = 10;
  function wireColor(rank, total) {
    var t = Math.min(1, rank / Math.max(1, total));
    var r = Math.round(123 + (245 - 123) * t);
    var g = Math.round(45 + (197 - 45) * t);
    var b = Math.round(0 + (66 - 0) * t);
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function arrowLabel(ctx, W, x, y, text, color) {
    ctx.save();
    ctx.font = "bold 16px system-ui, sans-serif";
    var w = ctx.measureText(text).width;
    var lx = Math.min(Math.max(x, 4), W - w - 4);
    backdrop(ctx, lx - 3, y - 9, w + 6, 16);
    ctx.fillStyle = color; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    ctx.fillText(text, lx, y);
    ctx.restore();
  }
```

- [ ] **Step 3: 구문 검사**

Run: `node --check "C:/dev/01-task/Faraday/phasor-figure/script.js"`
Expected: 출력 없음.

- [ ] **Step 4: 브라우저로 다시 열어 콘솔 에러 없는지 확인**(아직 화면엔 아무것도 안 그려짐 — 정상)

- [ ] **Step 5: 커밋**

```bash
cd "C:/dev/01-task/Faraday" && git add phasor-figure && git commit -m "추가: phasor-figure 캔버스 도우미 복사 (prep에 forceScale 인자 추가)"
```

---

### Task 3: 레이아웃 상수 + 순수 헬퍼 함수(Node로 테스트) + 논문 조건 콘솔 게이트

**Files:**
- Modify: `Faraday/phasor-figure/script.js`
- Create: `Faraday/phasor-figure/test-helpers.js` (임시 Node 테스트 스크립트 — 이 태스크 안에서만 사용, 삭제하지 않고 남겨 회귀 확인용으로 유지)

**Interfaces:**
- Consumes: Task 1의 `k`(사용 안 함, 참고용)
- Produces: `STAGE_W`, `STAGE_H`, `PLOT_TOP`, `PLOT_BOTTOM`, `PX_PER_MM=1.3`(재정의), `LEFT_PAIR_CAP`, `L_GUARD_LAMBDAS`, `S0_VIEW`, `shownPairsFor(N, dMM)`, `buildFilename(lamMM, dMM, Lm, N, side, scale)`, `needsLGuardConfirm(Lm, lamM)`, `runPaperConditionsGate()` — Task 6(좌측 draw)이 `shownPairsFor`를, Task 8(캡처)이 `buildFilename`/`needsLGuardConfirm`을 사용.

- [ ] **Step 1: 실패하는 Node 테스트 먼저 작성**

`Faraday/phasor-figure/test-helpers.js`:
```javascript
var assert = require("assert");
var h = require("./script.js");

// shownPairsFor: 논문 검증 3조건 — d=30mm·d=15mm 모두 N=5 그대로 나와야 한다
assert.strictEqual(h.shownPairsFor(5, 30), 5, "조건A(d=30mm,N=5) 좌측 5쌍이어야 함");
assert.strictEqual(h.shownPairsFor(5, 15), 5, "조건B/C(d=15mm,N=5) 좌측 5쌍이어야 함");
// 20 상한
assert.strictEqual(h.shownPairsFor(200, 3), 20, "N=200,d=3mm → 밴드에 20쌍 넘게 들어가도 상한 20");
// N이 상한보다 작으면 N 그대로
assert.strictEqual(h.shownPairsFor(3, 3), 3, "N=3 < 20이면 정확히 3쌍");

// buildFilename
assert.strictEqual(
  h.buildFilename(60, 15, 1.00, 5, "left", 2),
  "lam60_d15_L1p00_N5_left_x2.png"
);
assert.strictEqual(
  h.buildFilename(120, 3, 0.30, 200, "right", 3),
  "lam120_d3_L0p30_N200_right_x3.png"
);

// needsLGuardConfirm: L < 5λ 일 때만 true
assert.strictEqual(h.needsLGuardConfirm(0.2, 0.06), true, "L=0.2m < 5*0.06m=0.3m → 경고 필요");
assert.strictEqual(h.needsLGuardConfirm(1.0, 0.06), false, "L=1.0m >= 0.3m → 경고 불필요");

console.log("PASS test-helpers.js — " + 7 + "건 통과");
```

- [ ] **Step 2: 테스트 실행해 실패 확인**

Run: `node "C:/dev/01-task/Faraday/phasor-figure/test-helpers.js"`
Expected: `TypeError: h.shownPairsFor is not a function` (아직 `module.exports`가 없어 `require`가 빈 객체를 반환하므로 실패).

- [ ] **Step 3: `script.js`의 `})();` 바로 앞에 상수/순수 헬퍼/게이트/export 블록 삽입**

```javascript
  // ===================================================================
  // 8. 레이아웃 상수 + 순수 헬퍼 (Node로 단위 테스트 가능 — DOM 의존 없음)
  // ===================================================================
  var STAGE_W = 620, STAGE_H = 640;
  var PLOT_TOP = 60, PLOT_BOTTOM = STAGE_H - 90;
  var LEFT_PAIR_CAP = 20;
  var L_GUARD_LAMBDAS = 5;
  var S0_VIEW = 1.152;
  PX_PER_MM = 1.3;   // Task 1에서 3으로 임시 선언했던 것을 재정의 — 검증 3조건 게이트 통과용(아래 주석 참조)
  // PX_PER_MM=1.3 근거: 좌측 밴드 halfBand=(PLOT_BOTTOM-PLOT_TOP)/2=245px. 논문 검증조건 A(d=30mm)에서
  // rankMax=floor(245/(30*PX_PER_MM))가 5 이상이어야 한다. PX_PER_MM=3이면 rankMax=2로 미달, 1.3이면
  // rankMax=6으로 통과(runPaperConditionsGate가 이 값들을 렌더 전에 콘솔로 재확인한다).

  function shownPairsFor(N, dMM) {
    var spacing = dMM * PX_PER_MM;
    var halfBand = (PLOT_BOTTOM - PLOT_TOP) / 2;
    var rankMax = Math.max(0, Math.floor(halfBand / spacing));
    return Math.min(N, LEFT_PAIR_CAP, rankMax);
  }

  function fmtLForFilename(Lm) {
    return Lm.toFixed(2).replace(".", "p");
  }

  function buildFilename(lamMM, dMM, Lm, N, side, scale) {
    return "lam" + Math.round(lamMM) + "_d" + Math.round(dMM) + "_L" + fmtLForFilename(Lm) +
      "_N" + Math.round(N) + "_" + side + "_x" + scale + ".png";
  }

  function needsLGuardConfirm(Lm, lam) {
    return Lm < L_GUARD_LAMBDAS * lam;
  }

  function runPaperConditionsGate() {
    var conditions = [
      { lam: 60, d: 30, N: 5, label: "조건A (λ/d=2)" },
      { lam: 60, d: 15, N: 5, label: "조건B (λ/d=4)" },
      { lam: 120, d: 15, N: 5, label: "조건C (λ/d=8)" }
    ];
    var allOk = true;
    conditions.forEach(function (c) {
      var shown = shownPairsFor(c.N, c.d);
      var ok = shown === c.N;
      if (!ok) allOk = false;
      console.log((ok ? "PASS " : "FAIL ") + c.label + " N=" + c.N + " d=" + c.d + "mm → 좌측 표시 " +
        shown + "쌍" + (ok ? "" : " (기대 " + c.N + "쌍, rankMax 부족 — PX_PER_MM 또는 밴드 높이 조정 필요)"));
    });
    return allOk;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      shownPairsFor: shownPairsFor,
      buildFilename: buildFilename,
      needsLGuardConfirm: needsLGuardConfirm,
      runPaperConditionsGate: runPaperConditionsGate
    };
  }
```

- [ ] **Step 4: 테스트 재실행해 통과 확인**

Run: `node "C:/dev/01-task/Faraday/phasor-figure/test-helpers.js"`
Expected: `PASS test-helpers.js — 7건 통과`

- [ ] **Step 5: 구문 검사 + 브라우저 확인**

Run: `node --check "C:/dev/01-task/Faraday/phasor-figure/script.js"` → 출력 없음.
브라우저로 `index.html` 열어 콘솔 에러 없는지 확인(아직 `runPaperConditionsGate()` 호출부는 없음 — Task 9에서 부트스트랩과 함께 연결).

- [ ] **Step 6: 커밋**

```bash
cd "C:/dev/01-task/Faraday" && git add phasor-figure && git commit -m "추가: phasor-figure 레이아웃 상수·순수 헬퍼(Node 테스트)·논문조건 게이트"
```

---

### Task 4: 조작부 HTML/CSS (슬라이더 4개 + 배율 버튼 + 캡처 버튼)

**Files:**
- Modify: `Faraday/phasor-figure/index.html`
- Modify: `Faraday/phasor-figure/style.css`

**Interfaces:**
- Produces: DOM 엘리먼트 id — `lamSlider`/`dSlider`/`lSlider`/`nSlider`(값), `lamVal`/`dVal`/`lVal`/`nVal`(라벨), `scaleBtns`(배율 버튼 컨테이너, 자식 `button[data-scale]`), `captureBtn`, `canvas2L`/`canvas2R`(620×640) — Task 5(상태/바인딩)가 전부 참조.

- [ ] **Step 1: `index.html` 전체를 아래로 교체**

```html
<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>phasor-figure — 논문 그림 캡처</title>
<link rel="stylesheet" href="style.css"></head><body>

<section id="controlBar" class="controlbar">
  <div class="ctl">
    <label for="lamSlider">λ <span class="val" id="lamVal">60 mm</span></label>
    <input type="range" id="lamSlider" min="10" max="300" step="1" value="60">
  </div>
  <div class="ctl">
    <label for="dSlider">d <span class="val" id="dVal">15 mm</span></label>
    <input type="range" id="dSlider" min="1" max="60" step="1" value="15">
  </div>
  <div class="ctl">
    <label for="lSlider">L <span class="val" id="lVal">1.00 m</span></label>
    <input type="range" id="lSlider" min="0.3" max="3" step="0.01" value="1">
  </div>
  <div class="ctl">
    <label for="nSlider">N <span class="val" id="nVal">5</span></label>
    <input type="range" id="nSlider" min="1" max="200" step="1" value="5">
  </div>
  <div class="ctl" id="scaleWrap">
    <label>캡처 해상도</label>
    <div id="scaleBtns" class="segbtns">
      <button type="button" data-scale="1">1×</button>
      <button type="button" data-scale="2" class="active">2×</button>
      <button type="button" data-scale="3">3×</button>
    </div>
  </div>
  <div class="ctl">
    <label>&nbsp;</label>
    <button type="button" id="captureBtn" class="captureBtn">캡처 (PNG 저장)</button>
  </div>
</section>

<section id="panel2" class="stage">
  <div class="col"><canvas id="canvas2L" width="620" height="640"></canvas></div>
  <div class="col"><canvas id="canvas2R" width="620" height="640"></canvas></div>
</section>

<script src="script.js"></script></body></html>
```

- [ ] **Step 2: `style.css` 전체를 아래로 교체**

```css
body{background:#fff;color:#111;font:16px system-ui,sans-serif}

.controlbar{
  display:flex;flex-wrap:wrap;align-items:flex-end;gap:18px;
  margin:16px;padding:12px 16px;
  border:1px solid #D5DBE1;border-radius:6px;
}
.ctl{display:flex;flex-direction:column;gap:4px;min-width:150px}
.ctl label{font-weight:700;font-size:15px}
.ctl .val{color:#C0392B;font-variant-numeric:tabular-nums}
.ctl input[type=range]{width:100%;accent-color:#2471A3}

.segbtns{display:flex;gap:6px}
.segbtns button{font:inherit;font-size:15px;padding:4px 12px;border:1px solid #2471A3;
  background:#fff;color:#2471A3;border-radius:4px;cursor:pointer}
.segbtns button.active{background:#2471A3;color:#fff}
.segbtns button:hover{background:#EAF2F8}
.segbtns button.active:hover{background:#1c5a80}

.captureBtn{font:inherit;font-size:15px;font-weight:700;padding:6px 16px;
  border:1px solid #C0392B;background:#C0392B;color:#fff;border-radius:4px;cursor:pointer}
.captureBtn:hover{background:#a5301f}

.stage{display:flex;gap:18px;margin:0 16px}
.stage .col{flex:1;min-width:0}
canvas{width:100%;height:auto;display:block;background:#fff;border:1px solid #D5DBE1;border-radius:6px}
```

- [ ] **Step 3: 브라우저로 열어 확인**

`index.html` 더블클릭 → 슬라이더 4개(λ/d/L/N), 배율 버튼 3개(2×가 강조 표시), 캡처 버튼, 빈 캔버스 2개가 보인다. 슬라이더를 움직여도 아직 아무 반응 없음(정상 — Task 5에서 연결).

- [ ] **Step 4: 커밋**

```bash
cd "C:/dev/01-task/Faraday" && git add phasor-figure && git commit -m "추가: phasor-figure 조작부 HTML/CSS (슬라이더·배율버튼·캡처버튼)"
```

---

### Task 5: 상태 + 슬라이더/배율 바인딩 (draw는 아직 no-op)

**Files:**
- Modify: `Faraday/phasor-figure/script.js`

**Interfaces:**
- Consumes: Task 4의 DOM id 전부
- Produces: `state`(`{lamMM,dMM,L,N,scale,captureMode}`), `lamM()`, `dM()`, `syncLabels()`, `render()`(현재는 `drawLeftPlaceholder`/`drawRightPlaceholder` 호출 — Task 6/7에서 실제 draw로 교체), `bind()` — Task 6·7이 `render()` 내부 호출을 `drawStep2Left`/`drawStep2Right`로 바꿔치기한다.

- [ ] **Step 1: `script.js`의 `})();` 바로 앞에 상태/바인딩 블록 삽입**

```javascript
  // ===================================================================
  // 9. 상태 + 조작부 바인딩
  // ===================================================================
  var state = { lamMM: 60, dMM: 15, L: 1.00, N: 5, scale: 2, captureMode: false };
  function lamM() { return state.lamMM / 1000; }
  function dM() { return state.dMM / 1000; }

  function syncLabels() {
    document.getElementById("lamVal").textContent = state.lamMM.toFixed(0) + " mm";
    document.getElementById("dVal").textContent = state.dMM.toFixed(0) + " mm";
    document.getElementById("lVal").textContent = state.L.toFixed(2) + " m";
    document.getElementById("nVal").textContent = state.N;
  }

  // Task 6/7에서 각각 drawStep2Left(document.getElementById("canvas2L"))와
  // drawStep2Right(document.getElementById("canvas2R"))로 교체된다.
  function drawLeftPlaceholder() {}
  function drawRightPlaceholder() {}

  function render() {
    drawLeftPlaceholder();
    drawRightPlaceholder();
    syncLabels();
  }

  function bind() {
    document.getElementById("lamSlider").addEventListener("input", function () { state.lamMM = +this.value; render(); });
    document.getElementById("dSlider").addEventListener("input", function () { state.dMM = +this.value; render(); });
    document.getElementById("lSlider").addEventListener("input", function () { state.L = +this.value; render(); });
    document.getElementById("nSlider").addEventListener("input", function () { state.N = +this.value; render(); });

    var scaleBtns = document.querySelectorAll("#scaleBtns button");
    scaleBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        state.scale = +b.dataset.scale;
        scaleBtns.forEach(function (x) { x.classList.toggle("active", x === b); });
      });
    });
  }

  if (typeof document !== "undefined") {
    bind();
    render();
  }
```

- [ ] **Step 2: 구문 검사**

Run: `node --check "C:/dev/01-task/Faraday/phasor-figure/script.js"`
Expected: 출력 없음.

- [ ] **Step 3: Node 테스트가 여전히 통과하는지 확인 (`document` 가드가 잘 동작하는지)**

Run: `node "C:/dev/01-task/Faraday/phasor-figure/test-helpers.js"`
Expected: `PASS test-helpers.js — 7건 통과` (require 시점에 `document`가 없어 `bind()`/`render()`가 실행되지 않고 조용히 넘어가야 한다 — 만약 `ReferenceError: document is not defined`가 뜨면 가드 누락이므로 Step 1의 `if (typeof document !== "undefined")` 블록을 확인).

- [ ] **Step 4: 브라우저로 열어 확인**

슬라이더를 움직이면 옆의 숫자(λ/d/L/N 라벨)가 즉시 바뀐다. 배율 버튼을 클릭하면 강조(active) 표시가 옮겨간다. 캔버스는 아직 비어 있음(정상).

- [ ] **Step 5: 커밋**

```bash
cd "C:/dev/01-task/Faraday" && git add phasor-figure && git commit -m "추가: phasor-figure 상태·슬라이더·배율버튼 바인딩"
```

---

### Task 6: `drawStep2Left` 이식 (실척 유지, min(N,20,rankMax) 상한, ⋮, captureMode 텍스트 생략)

**Files:**
- Modify: `Faraday/phasor-figure/script.js`

**Interfaces:**
- Consumes: Task 1~3의 물리/도우미/상수 전부, Task 5의 `state`
- Produces: `drawStep2Left(cv, forceScale)` — Task 8(캡처)이 오프스크린 캔버스로 호출한다.

- [ ] **Step 1: `script.js`에서 `drawLeftPlaceholder` 정의를 아래 `drawStep2Left`로 교체하고, `render()`의 `drawLeftPlaceholder()` 호출을 `drawStep2Left(document.getElementById("canvas2L"))`로 바꾼다**

```javascript
  // ===================================================================
  // 10. 좌측 — 실공간 경로선 (phasor-steps drawStep2Left 이식)
  //     차이점: (a) 인자로 canvas 엘리먼트·forceScale을 받는다(캡처용) (b) 실척 유지 +
  //     min(N,20,rankMax) 상한 + "⋮" 글리프로 통일(원본의 "옅어지는 점 2개" 대신)
  //     (c) state.captureMode일 때 설명 텍스트를 생략한다.
  // ===================================================================
  function drawStep2Left(cv, forceScale) {
    var c = prep(cv, forceScale);
    var ctx = c.ctx, W = c.W, H = c.H;
    var captureMode = state.captureMode;

    if (!captureMode) {
      panelTitle(ctx, W, "2단계 (좌) 실공간 — 정면 관측점 P까지 경로",
        "왼쪽: 평면파 입사(파면 간격 = λ, 치수 참조) · 오른쪽: P까지 경로(압축, 실척 아님)");
    }

    var plotTop = PLOT_TOP, plotBottom = PLOT_BOTTOM;
    var cyA = (plotTop + plotBottom) / 2;
    var wireX = 200;
    var Lm = state.L, dm = dM(), lam = lamM();
    var guardL = L_GUARD_LAMBDAS * lam;

    var noteRows = null;
    if (!captureMode) {
      noteRows = [["● 도선(가운데 A 굵은 검정, 이웃 진한→옅은 주황)", C_INK]];
      if (Lm >= guardL) {
        noteRows.push(["경로선 색 = 오른쪽 나선과 동일 색 문법(거리→색)", "rgba(230,126,34,0.85)"]);
        noteRows.push(["바깥 도선일수록 P까지 경로가 길다 (R_n 수치 참조)", "#555"]);
      } else {
        noteRows.push(["L이 너무 가까워 경로선·P·R_n 표시를 생략함", "#555"]);
      }
      noteRows.push(["회색 점선 = 입사 평면파의 파면 (간격 = 파장 λ)", C_GREY]);
    }

    var spacing = state.dMM * PX_PER_MM;
    var nShownActual = shownPairsFor(state.N, state.dMM);
    var dotR = Math.min(5, 0.42 * spacing);

    var WAVE_PX = 40, WAVE_COUNT = 3;
    var waveXs = [];
    for (var wi = 0; wi < WAVE_COUNT; wi++) waveXs.push(wireX - 40 - wi * WAVE_PX);
    ctx.save();
    ctx.strokeStyle = "#C3C9CF"; ctx.lineWidth = 1.4; ctx.setLineDash([2, 5]);
    waveXs.forEach(function (wx) {
      ctx.beginPath(); ctx.moveTo(wx, plotTop); ctx.lineTo(wx, plotBottom); ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();

    // λ 치수선 — 화살표(그래픽)와 숫자 라벨 모두 유지(축 스케일 정보로 간주, captureMode에서도 유지)
    var dimX1 = waveXs[0], dimX2 = waveXs[1], dimY = cyA + 60, dimMidX = (dimX1 + dimX2) / 2;
    arrow(ctx, dimMidX, dimY, dimX1, dimY, C_INK, 1.4, 7);
    arrow(ctx, dimMidX, dimY, dimX2, dimY, C_INK, 1.4, 7);
    ctx.save();
    ctx.font = "bold 16px system-ui, sans-serif";
    var lamLabel = "λ = " + state.lamMM + " mm";
    var lamLabelW = ctx.measureText(lamLabel).width;
    backdrop(ctx, dimMidX - lamLabelW / 2 - 4, dimY - 24, lamLabelW + 8, 18);
    ctx.fillStyle = C_INK; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
    ctx.fillText(lamLabel, dimMidX, dimY - 8);
    ctx.restore();

    if (!captureMode) {
      arrow(ctx, 16, plotTop + 16, 155, plotTop + 16, C_GREY, 3, 10);
      ctx.save();
      ctx.font = "bold 16px system-ui, sans-serif"; ctx.fillStyle = C_GREY;
      ctx.textAlign = "left"; ctx.textBaseline = "bottom";
      ctx.fillText("평면파 입사", 16, plotTop + 6);
      ctx.restore();
    } else {
      // 화살표 그래픽 자체는 유지(그래픽 요소는 남긴다는 원칙), 라벨 텍스트만 생략
      arrow(ctx, 16, plotTop + 16, 155, plotTop + 16, C_GREY, 3, 10);
    }

    if (Lm >= guardL) {
      var pixelL = 260 + (Lm - 0.3) / (3 - 0.3) * 120;
      var Px = wireX + pixelL, Py = cyA;

      ctx.save();
      ctx.lineWidth = 1.3;
      for (var rank = nShownActual; rank >= 0; rank--) {
        ctx.strokeStyle = wireColor(rank, WIRE_PAIRS_SHOWN);
        if (rank === 0) {
          ctx.beginPath(); ctx.moveTo(wireX, cyA); ctx.lineTo(Px, Py); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(wireX, cyA - rank * spacing); ctx.lineTo(Px, Py); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(wireX, cyA + rank * spacing); ctx.lineTo(Px, Py); ctx.stroke();
        }
      }
      ctx.restore();

      ctx.save();
      ctx.fillStyle = C_RED;
      ctx.beginPath(); ctx.arc(Px, Py, 6, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(Px, Py, 6, 0, TWO_PI); ctx.stroke();
      ctx.restore();

      var pLabelText = "P (정면 관측점)";
      var pLabelX = 520;
      var pLabelY = plotBottom + 23;
      if (!captureMode) {
        ctx.save();
        ctx.font = "bold 16px system-ui, sans-serif";
        var pLabelW = ctx.measureText(pLabelText).width;
        backdrop(ctx, pLabelX - pLabelW / 2 - 6, pLabelY - 9, pLabelW + 12, 16);
        ctx.fillStyle = C_RED; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(pLabelText, pLabelX, pLabelY);
        ctx.restore();
      }

      // 빨간 안내 점선 — captureMode에서도 유지(그래픽 요소)
      ctx.save();
      ctx.strokeStyle = C_RED; ctx.lineWidth = 1; ctx.globalAlpha = 0.55; ctx.setLineDash([3, 3]);
      var dropY = pLabelY - 8;
      ctx.beginPath();
      ctx.moveTo(Px, Py + 7);
      ctx.lineTo(Px, dropY);
      ctx.lineTo(pLabelX, dropY);
      ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.restore();

      if (!captureMode) {
        var rnRanks = [];
        [0, Math.round(nShownActual / 2), nShownActual].forEach(function (rk) {
          if (rnRanks.indexOf(rk) === -1) rnRanks.push(rk);
        });
        rnRanks.forEach(function (rk) {
          var Rn = Math.hypot(Lm, rk * dm);
          var yPix = cyA - rk * spacing;
          arrowLabel(ctx, W, wireX + 26, yPix, "R_" + rk + " = " + Rn.toFixed(3) + " m", C_INK);
        });
      }

      if (!captureMode) {
        var breakX = (wireX + Px) / 2;
        ctx.save();
        ctx.font = "bold 16px system-ui, sans-serif"; ctx.fillStyle = C_INK;
        ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        var legendTop = H - noteRows.length * 18 - 8 - 3;
        var captionY = legendTop - 8;
        ctx.fillText("⫽  L = " + Lm.toFixed(2) + " m  (" + (Lm / lam).toFixed(1) + " λ)", breakX, captionY);
        ctx.restore();
      }
    } else if (!captureMode) {
      ctx.save();
      ctx.font = "bold 18px system-ui, sans-serif";
      var msg = "너무 가까움: 이 그림 부적용";
      var mw = ctx.measureText(msg).width;
      backdrop(ctx, W / 2 - mw / 2 - 8, cyA - 26, mw + 16, 30);
      ctx.fillStyle = C_RED; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(msg, W / 2, cyA - 11);
      ctx.font = "13px system-ui, sans-serif";
      var sub = "(L = " + Lm.toFixed(2) + " m < " + L_GUARD_LAMBDAS + "λ = " + guardL.toFixed(2) + " m)";
      var sw = ctx.measureText(sub).width;
      backdrop(ctx, W / 2 - sw / 2 - 6, cyA + 4, sw + 12, 18);
      ctx.fillStyle = "#8A9199";
      ctx.fillText(sub, W / 2, cyA + 13);
      ctx.restore();
    }

    // 도선 점 — 이웃(색) + 가운데 A(굵은 검정)
    for (var n = 1; n <= nShownActual; n++) {
      ctx.fillStyle = wireColor(n, WIRE_PAIRS_SHOWN);
      ctx.beginPath(); ctx.arc(wireX, cyA - n * spacing, dotR, 0, TWO_PI); ctx.fill();
      ctx.beginPath(); ctx.arc(wireX, cyA + n * spacing, dotR, 0, TWO_PI); ctx.fill();
    }
    ctx.fillStyle = C_INK;
    ctx.beginPath(); ctx.arc(wireX, cyA, 7.5, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(wireX, cyA, 7.5, 0, TWO_PI); ctx.stroke();

    // "⋮" — 표시가 N에 못 미칠 때(20 상한이든 밴드 물리 한계든) 배열이 계속됨을 표시. captureMode에서도 유지.
    if (nShownActual < state.N) {
      ctx.save();
      ctx.font = "16px system-ui, sans-serif"; ctx.fillStyle = "#9AA3AB";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("⋮", wireX, plotTop + 8);
      ctx.fillText("⋮", wireX, plotBottom - 8);
      ctx.restore();
    }

    if (!captureMode) {
      notes(ctx, W, H, noteRows);
    }
  }
```

`render()` 함수 안 `drawLeftPlaceholder();`를 `drawStep2Left(document.getElementById("canvas2L"));`로 교체.

- [ ] **Step 2: 구문 검사 + Node 테스트**

Run: `node --check "C:/dev/01-task/Faraday/phasor-figure/script.js"` → 출력 없음.
Run: `node "C:/dev/01-task/Faraday/phasor-figure/test-helpers.js"` → `PASS test-helpers.js — 7건 통과`.

- [ ] **Step 3: 브라우저로 열어 확인 (기본값 λ=60,d=15,L=1.00,N=5)**

- 좌측 패널에 도선 5쌍(위 5개+아래 5개)+가운데 A, 실척 간격(빽빽하지 않고 넓게 퍼짐), P점·경로선·R_n 라벨·범례·제목 모두 보임(captureMode=false 상태이므로 아무것도 생략 안 됨).
- N 슬라이더를 200으로, d를 3mm로 낮추면 도선이 20쌍(상한)+"⋮"으로 표시됨.
- d를 60mm로 올리면 (N=200이어도) 밴드에 물리적으로 들어가는 쌍 수가 20보다 적어지고 "⋮"가 뜬다(의도된 동작).
- L을 0.2m로 낮추면(λ=60mm, 5λ=0.3m) "너무 가까움" 경고 텍스트가 뜬다.

- [ ] **Step 4: 커밋**

```bash
cd "C:/dev/01-task/Faraday" && git add phasor-figure && git commit -m "추가: phasor-figure drawStep2Left 이식 (실척 유지, N 상한, captureMode 텍스트 생략)"
```

---

### Task 7: `drawStep2Right` 이식 (nMax=N, captureMode 텍스트 생략, 수렴점 라벨만 제거)

**Files:**
- Modify: `Faraday/phasor-figure/script.js`

**Interfaces:**
- Consumes: Task 1~3의 물리/도우미/상수, Task 5의 `state`
- Produces: `drawStep2Right(cv, forceScale)` — Task 8이 오프스크린 캔버스로 호출한다.

- [ ] **Step 1: `drawRightPlaceholder` 정의를 아래 `drawStep2Right`로 교체하고, `render()`의 `drawRightPlaceholder()` 호출을 `drawStep2Right(document.getElementById("canvas2R"))`로 바꾼다**

```javascript
  // ===================================================================
  // 11. 우측 — 위상자 나선 (phasor-steps drawStep2Right 이식)
  //     차이점: (a) 인자로 canvas 엘리먼트·forceScale (b) nMax = CORNU_HALF(3000, 원본 고정값)
  //     대신 state.N — 나선이 정확히 N항까지만 더해진다 (c) captureMode 텍스트 생략,
  //     수렴점 라벨은 dottedTarget에 null을 넘겨 마커만 남긴다.
  // ===================================================================
  function drawStep2Right(cv, forceScale) {
    var c = prep(cv, forceScale);
    var ctx = c.ctx, W = c.W, H = c.H;
    var captureMode = state.captureMode;
    var kk = k(lamM()), d = dM(), dl = state.dMM / state.lamMM;
    var nMax = state.N;
    var pts = cornuPartials(kk, A_WIRE, d, state.L, nMax);
    var end = pts[pts.length - 1];
    var target = forwardExact(kk, A_WIRE, d, state.L);
    var s0 = s0Exact(kk, A_WIRE, d);
    var open = nOpenOrders(dl);

    if (!captureMode) {
      panelTitle(ctx, W, "정면 관측점 P에서의 산란파 합", "복소평면 (S0_VIEW=" + S0_VIEW + " 전역 고정) · 정면 진행파 기준 위상");
    }
    var map = complexPlane(ctx, W, H, 50, 126, S0_VIEW);
    var O = map({ re: 0, im: 0 });
    clipToPlot(ctx, map);

    ctx.save();
    ctx.lineWidth = 1.5; ctx.lineJoin = "round";
    function farBatch(iStart, iEnd) {
      if (iEnd <= iStart) return;
      ctx.strokeStyle = wireColor(WIRE_PAIRS_SHOWN + 1, WIRE_PAIRS_SHOWN);
      ctx.beginPath();
      for (var i = iStart; i <= iEnd; i++) {
        var p = map(pts[i]);
        if (i === iStart) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
      }
      ctx.stroke();
    }
    farBatch(0, nMax - WIRE_PAIRS_SHOWN);
    farBatch(nMax + WIRE_PAIRS_SHOWN + 1, 2 * nMax + 1);
    for (var i2 = Math.max(0, nMax - WIRE_PAIRS_SHOWN); i2 <= Math.min(2 * nMax, nMax + WIRE_PAIRS_SHOWN); i2++) {
      var n2 = i2 - nMax, rank2 = Math.abs(n2);
      var p0 = map(pts[i2]), p1 = map(pts[i2 + 1]);
      ctx.strokeStyle = wireColor(rank2, WIRE_PAIRS_SHOWN);
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    }
    ctx.restore();
    ctx.restore();

    var pe = map(end);
    arrow(ctx, O[0], O[1], pe[0], pe[1], C_INK, 2.4, 9);
    dottedTarget(ctx, W, map(target), C_RED, captureMode ? null : (open > 1 ? "수렴점 G∞ (≠ s₀)" : "수렴점 = s₀"));

    var ux = 100, uy = 96, unit = 62;
    if (!captureMode) {
      ctx.save();
      ctx.font = "bold 16px system-ui, sans-serif";
      var headTxt = "인셋: 입사파(회색·=1)  vs  s₀(빨강)";
      var hw = ctx.measureText(headTxt).width;
      backdrop(ctx, ux - 16, uy - 40, hw + 10, 18);
      ctx.fillStyle = C_INK; ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText(headTxt, ux - 11, uy - 38);
      ctx.restore();
    }
    arrow(ctx, ux, uy, ux + unit, uy, C_GREY, 3, 9);
    if (!captureMode) {
      arrowLabel(ctx, W, ux + unit + 8, uy, "=1", C_GREY);
    }
    var sAng = Math.atan2(s0.im, s0.re), sLen = unit * mag(s0);
    var sx = ux + sLen * Math.cos(sAng), sy = uy - sLen * Math.sin(sAng);
    arrow(ctx, ux, uy, sx, sy, C_RED, 3, 9);

    if (!captureMode) {
      var err = relErr(end, target);
      var rows = [["L =", state.L.toFixed(2) + " m  (" + (state.L / lamM()).toFixed(1) + " λ)", C_BLUE]];
      if (open > 1) rows.push(["|G∞| =", mag(target).toFixed(4), C_INK]);
      rows.push(["|s₀| =", mag(s0).toFixed(4), C_RED]);
      rows.push(["전파 차수 =", String(open)]);
      rows.push(["나선 오차 =", (err * 100).toFixed(2) + " %"]);
      readout(ctx, W, 52, rows);

      var s0DefRow = ["s₀ = 모든 도선의 산란 전기장을 P에서 더한 값 (입사파 = 1 기준)", C_INK];
      if (open > 1) {
        notes(ctx, W, H, [
          s0DefRow,
          ["전파 차수 " + open + "개 — 수렴점이 s₀ 하나로 안 읽힌다", C_RED],
          ["L을 바꾸면 도착점이 움직인다 (층 2 이음매)", "#555"]
        ]);
      } else {
        notes(ctx, W, H, [
          s0DefRow,
          ["전파 차수 1개 (λ > d) — 수렴점 = s₀", "#555"],
          ["L을 바꿔도 도착점은 제자리 (s₀는 L에 무관)", C_BLUE]
        ]);
      }
    }
  }
```

`render()` 함수 안 `drawRightPlaceholder();`를 `drawStep2Right(document.getElementById("canvas2R"));`로 교체. 이제 `drawLeftPlaceholder`/`drawRightPlaceholder` 빈 함수 정의는 죽은 코드이므로 삭제한다.

- [ ] **Step 2: 구문 검사 + Node 테스트**

Run: `node --check "C:/dev/01-task/Faraday/phasor-figure/script.js"` → 출력 없음.
Run: `node "C:/dev/01-task/Faraday/phasor-figure/test-helpers.js"` → `PASS test-helpers.js — 7건 통과`.

- [ ] **Step 3: 브라우저로 열어 확인**

- 우측 패널에 Re/Im 축·눈금, 나선(N=5개 항이라 짧게 끊긴 모습), 검정 결과 벡터, 빨간 점선 수렴점 마커+"수렴점 = s₀" 라벨, 인셋(회색 "=1" 화살표 + 빨간 s₀ 화살표), 우측 상단 수치 박스, 하단 범례가 모두 보임.
- N을 200으로 올리면 나선이 훨씬 길어지고(λ/d>1 프리셋이면) 수렴점 마커에 거의 닿는다.
- λ=120,d=15(λ/d=8, 조건 C)로 두면 "전파 차수 1개" 문구가 보임.

- [ ] **Step 4: 커밋**

```bash
cd "C:/dev/01-task/Faraday" && git add phasor-figure && git commit -m "추가: phasor-figure drawStep2Right 이식 (나선 항수=N, captureMode 텍스트 생략)"
```

---

### Task 8: 캡처 흐름 (L 경고 → 오프스크린 렌더 → PNG 저장)

**Files:**
- Modify: `Faraday/phasor-figure/script.js`

**Interfaces:**
- Consumes: Task 3의 `buildFilename`/`needsLGuardConfirm`, Task 6/7의 `drawStep2Left`/`drawStep2Right`, Task 5의 `state`
- Produces: `doCapture()`(캡처 버튼에 연결), `saveCanvas(cv, filename)`

- [ ] **Step 1: `script.js`의 `})();` 바로 앞(Task 5의 `bind()` 정의 이후, 부트스트랩 호출부 이전)에 삽입, `bind()`의 캡처 버튼 리스너도 함께 추가**

```javascript
  // ===================================================================
  // 12. 캡처 — L 유효성 confirm → 오프스크린 고해상도 렌더 → PNG 2장 저장
  // ===================================================================
  function saveCanvas(cv, filename) {
    cv.toBlob(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }, "image/png");
  }

  function doCapture() {
    if (needsLGuardConfirm(state.L, lamM())) {
      var msg = "현재 관측 거리 L(" + state.L.toFixed(2) + "m)이 파장 λ(" + state.lamMM +
        "mm)의 5배보다 짧습니다. 이 조건에서는 2단계(좌) 경로 그림이 물리적으로 부적용이며, " +
        "논문 그림으로 부적절할 수 있습니다. 그래도 캡처할까요?";
      if (!window.confirm(msg)) return;
    }

    state.captureMode = true;
    var offL = document.createElement("canvas"); offL.width = STAGE_W; offL.height = STAGE_H;
    var offR = document.createElement("canvas"); offR.width = STAGE_W; offR.height = STAGE_H;
    drawStep2Left(offL, state.scale);
    drawStep2Right(offR, state.scale);
    state.captureMode = false;
    render();   // 화면 캔버스를 정상(텍스트 포함) 상태로 재렌더

    saveCanvas(offL, buildFilename(state.lamMM, state.dMM, state.L, state.N, "left", state.scale));
    saveCanvas(offR, buildFilename(state.lamMM, state.dMM, state.L, state.N, "right", state.scale));
  }
```

`bind()` 함수 안, `scaleBtns.forEach(...)` 블록 뒤에 아래 한 줄 추가:
```javascript
    document.getElementById("captureBtn").addEventListener("click", doCapture);
```

- [ ] **Step 2: 구문 검사 + Node 테스트**

Run: `node --check "C:/dev/01-task/Faraday/phasor-figure/script.js"` → 출력 없음.
Run: `node "C:/dev/01-task/Faraday/phasor-figure/test-helpers.js"` → `PASS test-helpers.js — 7건 통과`.

- [ ] **Step 3: 브라우저로 열어 캡처 동작 확인 (기본값 λ=60,d=15,L=1.00,N=5,2×)**

- 캡처 버튼 클릭 → L=1.00m ≥ 5λ=0.3m이므로 confirm 없이 바로 `lam60_d15_L1p00_N5_left_x2.png`, `lam60_d15_L1p00_N5_right_x2.png` 두 파일이 다운로드된다.
- 다운로드된 PNG를 열어 확인: 제목·범례·수치박스·"평면파 입사"/"P (정면 관측점)"/R_n 라벨/"⫽ L=…" 캡션/"수렴점=s₀" 라벨/인셋 제목·"=1" 라벨이 전부 없고, 도선 점·경로선·P점·빨간 점선·λ치수선(숫자 포함)·Re/Im축과 눈금·나선·결과 벡터·수렴점 마커·인셋 화살표는 남아 있다.
- 캡처 후 화면(스크린) 캔버스는 원래대로 제목·범례가 다시 보이는 상태로 복귀했는지 확인.
- L을 0.2m로 낮추고 캡처 버튼 클릭 → confirm 경고창이 뜬다. 취소 → 파일 다운로드 안 됨. 다시 클릭 후 확인 → 두 PNG가 저장됨.
- 배율을 1×/3×로 바꿔가며 캡처 → 파일명에 `_x1`/`_x3`이 반영되고, 3×가 1×보다 픽셀 크기가 3배 크다(다운로드 폴더에서 이미지 속성으로 확인).

- [ ] **Step 4: 커밋**

```bash
cd "C:/dev/01-task/Faraday" && git add phasor-figure && git commit -m "추가: phasor-figure 캡처 흐름 (L 경고 confirm, 오프스크린 고해상도 PNG 저장)"
```

---

### Task 9: 논문조건 게이트 부트스트랩 연결 + 전체 설계 문서 검증 체크리스트 통과 + 최종 커밋

**Files:**
- Modify: `Faraday/phasor-figure/script.js`

**Interfaces:**
- Consumes: Task 3의 `runPaperConditionsGate`

- [ ] **Step 1: `script.js` 맨 끝 부트스트랩 블록을 아래로 교체(게이트 호출 추가)**

```javascript
  if (typeof document !== "undefined") {
    bind();
    render();
    if (!runPaperConditionsGate()) {
      console.warn("phasor-figure: 논문 검증 3조건 중 일부가 좌측 상한(N)을 못 채웁니다 — PX_PER_MM 또는 밴드 높이 조정 필요");
    }
  }
```

- [ ] **Step 2: 구문 검사 + Node 테스트**

Run: `node --check "C:/dev/01-task/Faraday/phasor-figure/script.js"` → 출력 없음.
Run: `node "C:/dev/01-task/Faraday/phasor-figure/test-helpers.js"` → `PASS test-helpers.js — 7건 통과`.

- [ ] **Step 3: 브라우저 콘솔에서 게이트 로그 확인**

`index.html` 열고 개발자도구 콘솔 확인 → `PASS 조건A (λ/d=2) N=5 d=30mm → 좌측 표시 5쌍`, `PASS 조건B (λ/d=4) N=5 d=15mm → 좌측 표시 5쌍`, `PASS 조건C (λ/d=8) N=5 d=15mm → 좌측 표시 5쌍` 3줄이 보이고 `console.warn`이 없어야 한다.

- [ ] **Step 4: 설계 문서(`docs/superpowers/specs/2026-07-19-phasor-figure-design.md`)의 "## 검증" 절 전체를 항목별로 실제 브라우저에서 재확인**

이미 Task 6~8에서 개별 확인한 항목들(N=5 실척 5쌍, N=200·d=3→20+⋮, d=60·N=200→20 미만, 우 캡처 텍스트 생략, 파일명 일치, 좌우 N 일치, 1×/2×/3× 픽셀비 1:2:3, L<5λ confirm, L≥5λ 무경고)을 빠짐없이 한 번 더 순서대로 훑어 전부 통과하는지 확인한다. 하나라도 어긋나면 해당 Task로 돌아가 수정한다.

- [ ] **Step 5: `test-helpers.js`를 남겨둘지 확인**

이 파일은 개발용 회귀 테스트이므로 삭제하지 않고 `Faraday/phasor-figure/test-helpers.js`로 유지한다(더블클릭 실행 대상이 아니므로 index.html 동작에 영향 없음).

- [ ] **Step 6: 최종 커밋**

```bash
cd "C:/dev/01-task/Faraday" && git add phasor-figure && git commit -m "완료: phasor-figure 논문조건 게이트 부트스트랩 연결 + 전체 검증 통과"
```

---

## Self-Review 결과

- **스펙 커버리지**: 설계 문서의 목적/독립성, 파일 구조, 재사용/신규, 조작부, 좌측(실척+20상한+⋮), 우측(nMax=N), 캡처 텍스트 생략 규칙(완전 생략/유지 목록 전부), 배율 선택(1×/2×/3×, 오프스크린, 파일명 반영), 파일명 생성, L 유효성 confirm, 논문 3조건 게이트, 검증 항목 전부 — Task 1~9에 1:1로 대응됨을 확인.
- **플레이스홀더 스캔**: "TBD"/"나중에" 등 없음. 모든 Step에 실행 가능한 완전한 코드/명령이 있음.
- **타입/시그니처 일관성**: `drawStep2Left(cv, forceScale)`/`drawStep2Right(cv, forceScale)` 시그니처가 Task 6·7 정의와 Task 8 호출부에서 동일. `shownPairsFor(N, dMM)`/`buildFilename(lamMM,dMM,Lm,N,side,scale)`/`needsLGuardConfirm(Lm, lam)`가 Task 3 정의·Node 테스트·Task 6/8 사용처에서 인자 순서·이름 일치. `state.captureMode`를 Task 5에서 선언하고 Task 6·7·8에서만 읽고 씀(재선언 없음).
