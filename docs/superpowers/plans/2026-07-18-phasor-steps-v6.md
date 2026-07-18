# phasor-steps v6 (3단계 스텝 코르누) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** v5(`Faraday/phasor/`)의 물리·자가테스트 골격을 재사용해, λ·d 독립 슬라이더 + 3단계 스텝(이전/다음) + 좌(실공간)/우(복소평면) 세로배열 UI로 v6 스펙(`phasor_steps_spec_v6.md`)을 새 폴더 `Faraday/phasor-steps/`에 구현한다.

**Architecture:** 순수 물리·복소·자가테스트 함수(v5 §1~4)를 그대로 복사하되, λ 고정 상수(`LAM`/`K`)를 상태에서 파생되게 바꾼다. 렌더는 3개의 단계 그리기 함수(`drawStep1/2/3`)로 새로 짜고, 단계 라우터가 현재 단계에 맞는 패널·슬라이더만 보인다. "자가 테스트 PASS 전 렌더 금지" 게이트를 유지한다.

**Tech Stack:** 바닐라 JS(ES 모듈·fetch 금지, 클래식 `<script src>`), HTML5 Canvas 2D, 검증은 Playwright + Chrome(headless 스크린샷). 더블클릭으로 열림.

## Global Constraints

- **a = 0.5 mm 고정** (`A_WIRE = 0.0005`), 조작 불가·라벨로만 표시.
- **λ 슬라이더 10~300 mm, d 슬라이더 1~60 mm.** λ/d 값 상단 대형 상시 표시.
- **`FLOQUET_M = 200`** (v6 §8). **N 슬라이더 1~500**(1단계만), **L 슬라이더**(2단계만, 하한: 격자로부터 수 파장 이상).
- ES 모듈·`fetch` 금지 — `<link>`·클래식 `<script src>`로만 연결(더블클릭 실행). CLAUDE.md §8.
- 기존 `Faraday/phasor/`(v5)·`Faraday/`(정답지)는 **한 줄도 수정 금지**.
- 스타일: 배경 순백, 글자 ≥16px·#111·라벨 굵게, 모든 축 라벨+눈금, 동적값(λ·d·λ/d·N·L·|I|·|s₀|·T) 상시 표기.
- 색: 도선·화살표 그라데이션 주황(진→옅), 자체 산란 파랑 `#2471A3`, 입사파 회색, 합/수렴점 검정 `#111111`, 경고 빨강 `#C0392B`.
- 용어: '자기항' 금지 → **자체 산란(self term)**. '우드 이상' 단독 금지 → 문턱 설명문(v6 §6) 또는 짧은 라벨 + **(Wood anomaly)** 병기.
- **게이트**: `runSelfTest()`의 FAIL이 하나라도 있으면 렌더 중단(v6 §8, 핸드오프 §8). 물리 7건(핸드오프 §4)은 되돌리지 않는다.

## 재사용 원본 (v5) 함수 시그니처 — 그대로 복사

`Faraday/phasor/script.js`에서 아래를 복사한다(줄 번호는 원본 기준):

- 복소: `cAdd,cMul,cScale,cInv,cExp(t),mag(u),relErr(u,v)` (L64–70)
- 베셀/한켈: `besselJ0(x),besselY0(x),hankel0(x)→{re,im}` (L30–59)
- 물리(모두 순수, `k`를 인자로 받음 — λ 독립화의 핵심):
  - `denomPartials(k,a,d,N)` → `[Z_self, Z_self+c_1, …, D_N]` 부분합 배열 (L77–87)
  - `floquetZ(k,a,d)`, `denomExact(k,a,d)`, `currentExact(k,a,d)`, `s0Exact(k,a,d)` (L90–110)
  - `cornuPartials(k,a,d,L,nMax)` → 정면 진행파 프레임 부분합 배열 (L113–124)
  - `forwardExact(k,a,d,L)` → 나선 수렴점 (L128–140)
  - `nOpenOrders(dOverLam)`, `powers(k,a,d)→{T,R,open,s0}` (L142–161)
  - `pad(v,n)` (L279)

**걷어낼 것**: 모듈 상수 `LAM`, `K`, `PRESETS`(λ/d 목록), `VIEW_A`. (물리 함수는 `k`를 인자로 받으므로 영향 없음.)
**유지할 상수**: `TWO_PI`, `FLOQUET_M`(200으로), `A_WIRE`, `CORNU_HALF`(3000), 색 상수.

---

## Task 1: 스캐폴드 + 물리 코어 + 자가 테스트 게이트 (headless PASS)

**Files:**
- Create: `Faraday/phasor-steps/script.js`
- Create: `Faraday/phasor-steps/index.html` (최소 골격: 게이트 배지 + 접이식 로그만)
- Create: `Faraday/phasor-steps/style.css` (최소)

**Interfaces:**
- Produces: 위 "재사용 원본" 전체 함수 + `k(lam)` 헬퍼(`function k(lam){return TWO_PI/lam;}`), `runSelfTest()→{pass,fail,text}`, 프리셋 상수 `PRESET_PAIRS = [[60,3],[60,14],[60,26],[60,46],[48,60],[18,60]]` (mm 단위 [λ,d]).
- Consumes: 없음(최초 작업).

- [ ] **Step 1: script.js에 물리 코어를 복사하고 λ 고정 상수를 제거**

`Faraday/phasor/script.js` L9~161, L279(`pad`)를 새 `Faraday/phasor-steps/script.js`의 IIFE 안에 복사한다. 단 상단 상수 블록을 아래로 교체(‌`LAM`/`K`/`PRESETS`/`VIEW_A` 삭제):

```js
"use strict";
var TWO_PI = Math.PI * 2;
var FLOQUET_M = 200;
var A_WIRE = 0.0005;           // 0.5 mm 고정
var CORNU_HALF = 3000;
var C_RED = "#C0392B", C_BLUE = "#2471A3", C_INK = "#111111", C_GREY = "#8A9199", C_ORANGE = "#E67E22";
function k(lam) { return TWO_PI / lam; }
var PRESET_PAIRS = [[60,3],[60,14],[60,26],[60,46],[48,60],[18,60]];  // [λ,d] mm
```

- [ ] **Step 2: 자가 테스트를 λ 독립판으로 포팅 + 신규 "다각형 닫힘" 테스트 추가**

v5 `runSelfTest()`(L166–277)를 복사하되 (a) 내부 테스트점을 (λ,d) 쌍으로 명시하고, (b) 테스트 [0]의 프리셋 표를 `PRESET_PAIRS` 기반으로 바꾸고 **각 프리셋의 실제 |s₀|를 출력**(아래 [0b])하고, (c) 아래 **테스트 [6] 다각형 닫힘**을 추가한다. 나머지 그룹 [1]~[5]는 각자 자기 λ를 정해 호출(예: 기존처럼 λ=60mm 기준으로 d를 정하면 됨 — 수학 게이트는 UI와 무관):

```js
// [0b] 프리셋 6종 실제 |s₀| 분포 — Task 5의 S0_VIEW(2단계 고정축 반경)를 이 값으로 정한다.
//      임의값(1.2) 금지: 관측된 최대 |s₀|에 여유를 곱해 확정한다.
say(""); say("[0b] 프리셋 6종 |s₀| 분포 (S0_VIEW 확정 근거)");
say("      λ(mm)  d(mm)   λ/d     |s₀|");
var s0max = 0;
PRESET_PAIRS.forEach(function (pr) {
  var lam = pr[0] / 1000, d = pr[1] / 1000, kk = k(lam);
  var s0 = mag(s0Exact(kk, A_WIRE, d));
  s0max = Math.max(s0max, s0);
  say("   " + pad(pr[0], 5) + "  " + pad(pr[1], 5) + "   " + pad((pr[0]/pr[1]).toFixed(2), 5) + "   " + s0.toFixed(4));
});
say("   → max|s₀| = " + s0max.toFixed(4) + "  ⇒ 권장 S0_VIEW ≈ " + (s0max * 1.15).toFixed(3) + " (max×1.15)");
```

```js
// [6] 다각형 닫힘 — 실제 전기장 합이 원점으로 닫힘 (v6 §8-6)
// 입사(+1) + I·Z_self + Σ_{n≤N} I·2H₀(knd) + I·(D_exact − D_N) = 1 + I·D_exact = 0
say(""); say("[6] 다각형 닫힘 — 실제 전기장 합 = 0 (기계 정밀도)");
[[0.060,0.017],[0.060,0.026],[0.048,0.060]].forEach(function (c) {   // [λ,d] m, 비정수 d/λ
  var kk = k(c[0]), d = c[1];
  var I = currentExact(kk, A_WIRE, d);
  var N = 300;
  var Dn = denomPartials(kk, A_WIRE, d, N)[N];         // Z_self + Σ_{n≤N} 2H₀
  var Dex = denomExact(kk, A_WIRE, d);
  var residual = { re: Dex.re - Dn.re, im: Dex.im - Dn.im };
  // 누적: 입사 + I·(Dn + residual)
  var z = cAdd({ re: 1, im: 0 }, cMul(I, cAdd(Dn, residual)));
  var closeErr = mag(z);
  say("   λ/d=" + (c[0]/c[1]).toFixed(2) + "  닫힘오차 |Σ| = " + closeErr.toExponential(2));
  ok(closeErr <= 1e-12, "λ/d=" + (c[0]/c[1]).toFixed(2) + "  다각형 닫힘 " + closeErr.toExponential(1) + " ≤ 1e-12");
});
```

- [ ] **Step 3: 최소 index.html + style.css + 게이트 시작부**

`index.html`(더블클릭 실행 — `<script src="script.js"></script>` 클래식 로드):

```html
<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>층 1+다리 — 3단계 (v6)</title>
<link rel="stylesheet" href="style.css"></head><body>
<div id="gateBadge" class="badge">…</div>
<details id="gateDetails"><summary>자가 테스트 로그</summary>
<pre id="gateLog"></pre></details>
<script src="script.js"></script></body></html>
```

`style.css`(최소): `body{background:#fff;color:#111;font:16px system-ui,sans-serif}` `.badge{padding:8px 12px;font-weight:700;border-radius:6px}` `.badge.pass{background:#e8f6ec;color:#1e7e34}` `.badge.fail{background:#fdecec;color:#c0392b}` `pre{white-space:pre-wrap}`

script.js 끝(IIFE 안)에 게이트 시작부(v5 L838–853과 동일하되 render 호출은 아직 없음):

```js
var res = runSelfTest();
console.log(res.text);
document.getElementById("gateLog").textContent = res.text;
var badge = document.getElementById("gateBadge");
if (res.fail === 0) {
  badge.className = "badge pass";
  badge.textContent = "자가 테스트 PASS " + res.pass + " / FAIL 0 — 렌더 진행";
  // (렌더는 Task 2 이후)
} else {
  badge.className = "badge fail";
  badge.textContent = "자가 테스트 FAIL " + res.fail + " — 렌더 중단";
  document.getElementById("gateDetails").open = true;
}
```

- [ ] **Step 4: Playwright로 게이트 PASS 확인**

`node scratch/verify.js` (스크래치패드에 작성):

```js
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const p = await b.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("file:///C:/dev/01-task/Faraday/phasor-steps/index.html");
  await p.waitForTimeout(500);
  console.log("BADGE:", await p.locator("#gateBadge").textContent());
  console.log("PAGEERRORS:", errs);
  await b.close();
})();
```

Expected: `BADGE: 자가 테스트 PASS <n> / FAIL 0 …`, `PAGEERRORS: []`. FAIL이 있으면 로그를 읽어 물리 오류를 수치로 제시하고 멈춘다(게이트 철칙).

- [ ] **Step 5: |s₀| 분포 보고 (S0_VIEW 확정 전 체크포인트)**

게이트 로그의 `[0b]` 표(프리셋 6종 |s₀| + max|s₀| + 권장 S0_VIEW)를 **선생님께 보고하고 S0_VIEW 값을 확정받는다.** Task 5는 이 확정값을 쓴다(임의값 1.2 사용 금지). 확정 전에는 Task 5로 진행하지 않는다.

- [ ] **Step 6: Commit**

```bash
git add Faraday/phasor-steps/
git commit -m "기능: phasor-steps v6 스캐폴드·물리 코어·자가테스트 게이트(다각형 닫힘·|s₀| 분포 출력)"
```

---

## Task 2: 공통 셸 — 조작부 + 단계 라우터 + 캔버스 레이아웃

**Files:**
- Modify: `Faraday/phasor-steps/index.html` (조작부·3단계 패널 골격)
- Modify: `Faraday/phasor-steps/style.css` (좌우 분할 레이아웃)
- Modify: `Faraday/phasor-steps/script.js` (상태·라우터·캔버스 도우미 복사·stub draw)

**Interfaces:**
- Consumes: Task 1의 물리·게이트.
- Produces: `state = { lamMM, dMM, N, L, step }`, `render()`(현재 step만 그림), `gotoStep(n)`, 캔버스 도우미 `prep,niceStep,fitRadius,arrow,complexPlane,clipToPlot,backdrop,fmtTick,dottedTarget,panelTitle,readout,notes`(v5 L291–473 복사), 그리고 각 단계 캔버스 id `#canvas1L #canvas1R #canvas2L #canvas2R #canvas3`.

- [ ] **Step 1: 캔버스 도우미 복사**

v5 `script.js` L291–473(§6 캔버스 도우미 전체)을 그대로 복사한다. `view` 객체(L285)도 복사(`var view = {};` 후 `fitRadius`가 키별로 채움).

- [ ] **Step 2: 상태 + 라우터 + 조작부 바인딩**

```js
var state = { lamMM: 60, dMM: 3, N: 200, L: 1.0, step: 1 };
function lamM() { return state.lamMM / 1000; }
function dM()   { return state.dMM / 1000; }
function ld()   { return state.lamMM / state.dMM; }

function syncLabels() {
  document.getElementById("lamVal").textContent = state.lamMM.toFixed(0) + " mm";
  document.getElementById("dVal").textContent   = state.dMM.toFixed(0) + " mm";
  document.getElementById("ldBig").textContent  = "λ/d = " + ld().toFixed(1);
  document.getElementById("nVal").textContent   = state.N;
  document.getElementById("lVal").textContent   = state.L.toFixed(2) + " m";
  document.getElementById("stepVal").textContent = state.step + "/3";
}
function gotoStep(n) {
  state.step = Math.min(3, Math.max(1, n));
  ["panel1","panel2","panel3"].forEach(function (id, i) {
    document.getElementById(id).hidden = (i + 1 !== state.step);
  });
  document.getElementById("nWrap").hidden = state.step !== 1;
  document.getElementById("lWrap").hidden = state.step !== 2;
  render();
}
function render() {
  if (state.step === 1) drawStep1();
  else if (state.step === 2) drawStep2();
  else drawStep3();
  syncLabels();
}
function bind() {
  document.getElementById("lamSlider").addEventListener("input", function(){ state.lamMM = +this.value; render(); });
  document.getElementById("dSlider").addEventListener("input", function(){ state.dMM = +this.value; render(); });
  document.getElementById("nSlider").addEventListener("input", function(){ state.N = +this.value; render(); });
  document.getElementById("lSlider").addEventListener("input", function(){ state.L = +this.value; render(); });
  document.getElementById("prevBtn").addEventListener("click", function(){ gotoStep(state.step - 1); });
  document.getElementById("nextBtn").addEventListener("click", function(){ gotoStep(state.step + 1); });
}
```

게이트 성공 분기에 `bind(); gotoStep(1);` 추가.

- [ ] **Step 3: index.html 조작부 + 3단계 패널 골격**

상단 고정 바: λ 슬라이더(min=10 max=300 value=60), d 슬라이더(min=1 max=60 value=3), `a = 0.5 mm 고정` 라벨, `#ldBig` 대형 표시, 이전/다음 버튼 + `#stepVal`, `#nWrap`(N 슬라이더 min=1 max=500), `#lWrap`(L 슬라이더). 본문:

```html
<section id="panel1" class="stage"><div class="col"><canvas id="canvas1L" width="620" height="640"></canvas></div>
  <div class="col"><canvas id="canvas1R" width="620" height="640"></canvas></div></section>
<section id="panel2" class="stage" hidden>… canvas2L / canvas2R …</section>
<section id="panel3" class="stage" hidden><canvas id="canvas3" width="1000" height="720"></canvas></section>
```

- [ ] **Step 4: stub draw 함수 (패널 제목만)**

```js
function drawStep1(){ var c=prep(document.getElementById("canvas1L")); panelTitle(c.ctx,c.W,"1단계 (좌) 실공간","stub");
                      var r=prep(document.getElementById("canvas1R")); panelTitle(r.ctx,r.W,"1단계 (우) 닫힌 다각형","stub"); }
function drawStep2(){ var c=prep(document.getElementById("canvas2L")); panelTitle(c.ctx,c.W,"2단계 (좌) 경로","stub");
                      var r=prep(document.getElementById("canvas2R")); panelTitle(r.ctx,r.W,"2단계 (우) 나선","stub"); }
function drawStep3(){ var c=prep(document.getElementById("canvas3")); panelTitle(c.ctx,c.W,"3단계 곡선","stub"); }
```

- [ ] **Step 5: Playwright로 라우팅·라벨 확인**

`scratch/verify.js`를 갱신: 페이지 로드 → `#ldBig` 텍스트 확인 → λ 슬라이더를 90으로 바꿔 `#ldBig`가 `λ/d = 30.0`인지 → '다음' 클릭 후 `#panel2`가 보이고 `#panel1`이 hidden인지, `#lWrap` 노출·`#nWrap` 숨김인지 확인.

```js
await p.$eval("#lamSlider",(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));},"90");
console.log("LD:", await p.locator("#ldBig").textContent());        // λ/d = 30.0
await p.locator("#nextBtn").click();
console.log("P1 hidden:", await p.locator("#panel1").getAttribute("hidden"));  // ""(hidden)
console.log("P2 hidden:", await p.locator("#panel2").getAttribute("hidden"));  // null
```

Expected: LD = `λ/d = 30.0`, P1 hidden 존재, P2 hidden 없음, PAGEERRORS 빈 배열.

- [ ] **Step 6: Commit**

```bash
git add Faraday/phasor-steps/
git commit -m "기능: 공통 조작부(λ·d 독립)·3단계 라우터·캔버스 도우미"
```

---

## Task 3: 1단계 렌더 — 실공간 세로 배열 + 실제 전기장 닫힌 다각형

**Files:**
- Modify: `Faraday/phasor-steps/script.js` (`drawStep1` 구현 + `wireColor` 헬퍼)

**Interfaces:**
- Consumes: `denomPartials,currentExact,denomExact,hankel0,cMul,cAdd,cScale,mag`, 캔버스 도우미, `state`.
- Produces: `wireColor(rank, total)` → 거리 rank(0=중앙)별 주황 그라데이션 색 문자열. **2단계와 공유**(색 문법 통일, v6 §1-6).

- [ ] **Step 1: 색 문법 헬퍼**

```js
// rank 0 = 중앙(진함) → 멀수록 옅은 주황. 실공간 도선색 = 복소평면 화살표색.
function wireColor(rank, total) {
  var f = 1 - 0.72 * Math.min(1, rank / Math.max(1, total));
  return "rgba(230,126,34," + (0.30 + 0.70 * f).toFixed(3) + ")";
}
```

- [ ] **Step 2: 왼쪽 실공간 (세로 도선 배열 + 입사파 + A로 향하는 화살선)**

`canvas1L`에 그린다(v6 §2 왼쪽). 요구:
- 세로축(y) 방향으로 간격 `d`(픽셀 간격은 캔버스에 맞게 스케일; 실물 스케일 바 병기)로 도선점을 8~12쌍 + 바깥은 점점이 암시.
- 가운데 도선 A는 굵은 검정. 이웃 ±rank쌍은 `wireColor(rank, shown)`.
- 화면 왼쪽에서 오른쪽으로 진행하는 회색 평면파 파면 + "평면파 입사" 라벨.
- 각 이웃 → A로 향하는 가는 화살선(`arrow`, 해당 이웃 색).
- 좌하단: "간격 d = XX mm" + 스케일 바(`notes`/직접).

**중요(색 대응)**: rank별 색을 오른쪽 다각형의 같은 이웃 화살표와 **동일하게** 쓴다.

- [ ] **Step 3: 오른쪽 실제 전기장 닫힌 다각형**

`canvas1R`에 그린다(v6 §2 오른쪽, 축은 거의 고정·입사파=1 기준). 순서대로 꼬리–머리 연결:

```js
var kk = k(lamM()), d = dM(), N = state.N;
var I = currentExact(kk, A_WIRE, d);
var P = denomPartials(kk, A_WIRE, d, N);   // P[0]=Z_self, …, P[N]=D_N
var Dex = denomExact(kk, A_WIRE, d);
// 실제 전기장 누적점: z0=입사(1,0); 이후 각 단계는 I×(부분합) 을 입사에 더한 위치
// 화살표들:  입사(회색,1) → I·Z_self(파랑) → I·2H₀ 이웃들(색) → 잔여(옅은 회색) → 원점
var pts = [{re:1, im:0}];                                  // 입사 머리
for (var n = 0; n <= N; n++) pts.push(cAdd({re:1,im:0}, cMul(I, P[n])));  // 자기항 + 이웃 누적
var residual = { re: Dex.re - P[N].re, im: Dex.im - P[N].im };
pts.push(cAdd({re:1,im:0}, cMul(I, cAdd(P[N], residual))));   // = 원점(0,0)
```

- 첫 화살표(원점→(1,0)): 입사파, 회색, 라벨 "입사파 (=1)".
- (1,0)→pts[1]: 자기항, 파랑 `C_BLUE`, 라벨 **"도선 자신이 만든 전기장 (I × self term)"**.
- pts[1]→pts[2]→…→pts[N+1]: 이웃 사슬, `wireColor(rank,…)` 앞쪽 몇 개만 화살촉(v5 drawA 방식), 색은 왼쪽 도선과 대응.
- 마지막(pts[N+1]→원점): 잔여, 옅은 회색, 라벨 "먼 이웃들의 나머지". `residual` 크기가 곧 이 화살표 길이.
- readout: `λ/d`, `N`, `|I|`(입사=1 기준). 축은 입사파=1을 담는 거의 고정 프레임(예 반경 1.6~2.0; 사슬이 크게 나가면 clip 허용). **문턱 부근에서 잔여가 커져 다각형이 잘 안 닫히는 건 숨기지 말 것**(v6 §5).
- 캡션(패널 하단 또는 HTML): v6 §2 "도선 표면에서는 …" 전문 그대로.

- [ ] **Step 4: Playwright — 임의 (λ,d)에서 닫힘 + N↑에 잔여 축소**

`scratch/verify.js`: 1단계에서 (λ=60,d=17)·(λ=48,d=60) 두 조합으로 `canvas1R` 스크린샷 저장. 이어 N을 20→400으로 바꿔가며 두 장 저장(잔여 회색 화살표가 눈에 띄게 짧아지는지 육안 확인). 콘솔 PAGEERRORS 빈 배열.

```js
await p.$eval("#nSlider",(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));},"20");
await p.locator("#canvas1R").screenshot({ path: "scratch/s1_N20.png" });
await p.$eval("#nSlider",(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));},"400");
await p.locator("#canvas1R").screenshot({ path: "scratch/s1_N400.png" });
```

Expected(육안): 두 조합 모두 다각형이 원점으로 닫힘. N=400의 회색 잔여 화살표가 N=20보다 짧음. 왼쪽 도선 색과 오른쪽 이웃 화살표 색이 rank별로 일치.

- [ ] **Step 5: Commit**

```bash
git add Faraday/phasor-steps/
git commit -m "기능: 1단계 렌더(실공간 세로배열·실제 전기장 닫힌 다각형·색 대응)"
```

---

## Task 4: 1단계 접이식 상세보기 — D 조립 + Floquet 표적

**Files:**
- Modify: `Faraday/phasor-steps/index.html` (`<details>` + `#canvasDetail`)
- Modify: `Faraday/phasor-steps/script.js` (`drawDetail()` + `render`에서 1단계일 때 호출)

**Interfaces:**
- Consumes: `denomPartials,denomExact,mag`, `dottedTarget`, 캔버스 도우미.
- Produces: `drawDetail()` (전류 1단위당 D 조립도, **자동 스케일**).

- [ ] **Step 1: HTML — v6 §7 전문 삽입 + 상세 캔버스**

1단계 패널 안(또는 아래)에:

```html
<details id="detail1"><summary>전류값은 정확히 어떻게 계산되나 ▸</summary>
  <div class="prose"><!-- v6 §7 전문 4문단 그대로 --></div>
  <canvas id="canvasDetail" width="620" height="520"></canvas>
</details>
```

`.prose` 문단은 v6 §7의 4개 문단("왜 이걸 구하나" / "아래 그림이 그 괄호 안의 합" / "점선 과녁(정답 표적)은 무엇인가" — 플로케 설명 포함 / "요약")을 **그대로** 넣는다.

- [ ] **Step 2: drawDetail — 전류 1단위당 D 조립 (자동 스케일)**

이건 v5 `drawA`(L478–550)의 복소평면 조립도와 사실상 동일하다(축만 고정 대신 **자동 스케일** `fitRadius("detail", need)`). 파란 화살표=`Z_self`(전류 1단위당, 라벨 **"자체 산란(self term): 전류 1단위당 자기 표면 전기장"**), 빨강 사슬=`2·H₀(k·n·d)`, 검정 D 화살표, `dottedTarget(ctx,W,map(denomExact),C_BLUE,"Floquet 정확값")`. N↑에 사슬 끝이 과녁으로 감겨든다.

```js
function drawDetail() {
  if (document.getElementById("detail1").open !== true) return;  // 닫혀 있으면 skip
  var c = prep(document.getElementById("canvasDetail")), ctx=c.ctx, W=c.W, H=c.H;
  var kk=k(lamM()), d=dM(), N=state.N;
  var P = denomPartials(kk, A_WIRE, d, N), D=P[N], Dex=denomExact(kk,A_WIRE,d);
  var need=0; for (var i=0;i<=N;i++) need=Math.max(need, mag(P[i])); need=Math.max(need, mag(Dex));
  var R = fitRadius("detail", need);
  // …complexPlane(ctx,W,H,50,64,R) → 자기항/이웃 사슬/D/dottedTarget… (v5 drawA 본문 이식)
}
```

`render()`의 1단계 분기에 `drawDetail()` 추가. `<details>` `toggle` 이벤트에도 `drawDetail` 바인딩.

- [ ] **Step 3: Playwright — 상세 펼침 + 사슬 수렴**

상세를 열고(`await p.locator("#detail1 summary").click()`) N=30·N=400에서 `#canvasDetail` 스크린샷. 육안: N↑에 빨강 사슬 끝이 파란 점선 과녁으로 수렴.

- [ ] **Step 4: Commit**

```bash
git add Faraday/phasor-steps/
git commit -m "기능: 1단계 접이식 상세보기(§7 전문·D 조립·Floquet 과녁·자동 스케일)"
```

---

## Task 5: 2단계 렌더 — 경로선 + 고정축(s₀ 기준) 색깔 나선 + 인셋

**Files:**
- Modify: `Faraday/phasor-steps/script.js` (`drawStep2` + 상수 `S0_VIEW`)
- Modify: `Faraday/phasor-steps/index.html` (L 슬라이더 하한 가드 문구)

**Interfaces:**
- Consumes: `cornuPartials,forwardExact,s0Exact,currentExact,nOpenOrders,mag,relErr`, `wireColor`, 캔버스 도우미, `state.L`.
- Produces: `drawStep2()`. 상수 `S0_VIEW` (2단계 **전역 고정 축 반경**, E-field 단위 — 설계 결정: 프리셋 간 |s₀| 비교). **값은 Task 1 [0b]가 출력한 프리셋 6종 max|s₀|에 근거해 확정받은 수치**(권장 = max×1.15). 임의값 1.2 하드코딩 금지.

- [ ] **Step 1: 왼쪽 경로선 (세로 배열 + 관측점 P + 경로 길이 대비)**

`canvas2L`(v6 §3 왼쪽): 1단계와 같은 세로 도선 배열 + 왼쪽 입사파. 오른쪽으로 거리 L 떨어진 **정면 관측점 P** 마커. 각 도선 → P 경로선(도선 색). **바깥 도선일수록 경로가 길어지는 것**을 시각적으로(경로 길이 수치 2~3개 병기 `R_n=√(L²+(nd)²)`). L 슬라이더 하한 미만이면 "너무 가까움: 이 그림 부적용" 표시.

- [ ] **Step 2: 오른쪽 고정축 색깔 나선 + 수렴점 + 인셋 + 참고 막대**

`canvas2R`(v6 §3 오른쪽). **축은 전역 고정** `R = S0_VIEW`(자동 스케일 아님 — 설계 결정):

```js
var kk=k(lamM()), d=dM(), dl=state.dMM/state.lamMM;   // dl = d/λ
var pts = cornuPartials(kk, A_WIRE, d, state.L, CORNU_HALF);
var target = forwardExact(kk, A_WIRE, d, state.L);
var s0 = s0Exact(kk, A_WIRE, d);
var open = nOpenOrders(dl);   // ★ 인자는 d/λ(dl). λ/d를 넘기면 수렴점 라벨이 뒤집힘
var map = complexPlane(ctx, W, H, 50, 126, S0_VIEW);           // 고정!
clipToPlot(ctx, map);   // 나선 몸통이 S0_VIEW를 넘으면 clip 허용
```

- 나선: `cornuPartials` 궤적을 가운데 도선(index M)부터 **색 순서**(`wireColor`)로 이어 그림. 가까운 도선 직선부 → 먼 도선 소용돌이.
- 수렴점 표적: `dottedTarget(ctx,W,map(target),C_RED, open>1 ? "수렴점 G∞ (≠ s₀)" : "수렴점 = s₀")`.
- **인셋**(작은 비교): 입사파 화살표(길이 1, 회색)와 s₀ 화살표를 나란히(입사파=1 고정 눈금). λ≫d에서 s₀가 입사파와 크기 같고 방향 반대에 가까워짐.
- 참고 막대(v5 drawB L601–624 이식): "다 동위상이라면 |I|·(λ/d)" vs "실제 |s₀|" → π배 대비.
- readout: `L`(m, λ 환산), `|s₀|`, `open`, 나선 오차.
- **주의(핸드오프 §4-6)**: 정면 진행파 기준 프레임(`cornuPartials`가 이미 ×e^{−ikL} 적용) 유지. λ<d(open>1)면 수렴점은 s₀ 아님 — 라벨 구분.

- [ ] **Step 3: Playwright — L 변경 시 수렴점 불변 + 프리셋 간 |s₀| 비교**

2단계에서 (λ=60,d=14, λ/d=4.3)로 L=0.3·1.0·3.0 세 값 스크린샷 → 수렴점(빨강 과녁) 화면 위치 동일(나선 감김만 변함) 육안 확인. 이어 프리셋 P1(60,3)·P4(60,46) 스크린샷 → 고정축이라 s₀ 원 크기가 프리셋별로 확연히 다름(P1 큼, P4 작음) 확인.

```js
["0.3","1.0","3.0"].forEach... // L 슬라이더 조작 후 screenshot scratch/s2_L{v}.png
```

Expected: 수렴점 위치 L 3값에서 동일. |s₀| 원 크기 프리셋별 비교 가능. 나선 몸통 clip은 허용(오류 아님). s₀ 원이 너무 작으면 로그에 남기고 `S0_VIEW` 재검토를 제안(설계서 §2).

- [ ] **Step 4: Commit**

```bash
git add Faraday/phasor-steps/
git commit -m "기능: 2단계 렌더(경로선·고정축 s₀기준 색깔 나선·인셋·π배 대비)"
```

---

## Task 6: 3단계 곡선 + 경고 배지 3종

**Files:**
- Modify: `Faraday/phasor-steps/script.js` (`drawStep3` + `buildCurves` + `warnBadges`)
- Modify: `Faraday/phasor-steps/index.html` (`#warnBar` + 우드 설명 hover 영역)
- Modify: `Faraday/phasor-steps/style.css` (경고 배지 스타일, 회색 처리 클래스)

**Interfaces:**
- Consumes: `currentExact,s0Exact,powers,mag`, `plotCurve`(v5 L707–790 이식), `state`.
- Produces: `buildCurves()`(λ/d 축 곡선, 최초 1회), `drawStep3()`, `warnBadges()`(3종 판정 → DOM 갱신, 위험 시 수치 회색).

- [ ] **Step 1: buildCurves + drawStep3 (두 곡선 + 현재 마커 + 우드 세로선)**

v5 `buildCurves`(L643–658)·`drawT`(L660–705)·`plotCurve`(L707–790)를 이식하되: 위 그래프 `|I| vs λ/d`, 아래 `|s₀| vs λ/d` + `T` 점선 겹치기, 현재 (λ,d) 마커, 정수 λ/d 세로 점선 + 짧은 라벨 **"λ=d 문턱 — 모든 이웃이 같은 위상으로 도착, 전류가 0으로 눌림 (Wood anomaly)"**. 우드 세로선 클릭/호버 시 v6 §6 문턱 설명문 전문 표시.

- [ ] **Step 2: 경고 배지 3종 (v6 §5)**

```js
function warnBadges() {
  var kk=k(lamM()), d=dM(), dl=state.dMM/state.lamMM;   // dl = d/λ
  var ka = kk*A_WIRE, ad = A_WIRE/d;
  var nearInt = Math.abs(dl - Math.round(dl));
  var W = [];
  if (ka > 0.3)  W.push("⚠ 가는 도선 근사를 벗어남 — 이 영역의 수치는 부정확합니다");
  if (ad > 0.3)  W.push("⚠ 간격에 비해 도선이 굵음 — 모형 적용 한계");
  // 우드 이상은 '정수 d/λ'(1,2,3,…)에서만 발생(핸드오프 §4-2). 정수 문턱만 방어하는 것이 의도.
  // Math.round(dl)>=1 은 d/λ→0(λ≫d, 우드 없음)을 배제 — 본진 차폐 구간을 오검출하지 않기 위함.
  if (Math.round(dl) >= 1 && nearInt < 0.02)
    W.push("⚠ λ=d 문턱 부근 — 모든 이웃의 산란 전기장이 같은 위상으로 도착해 되먹임 합이 한없이 커지는 구간입니다. 전류가 0으로 눌리는 경계라 수치가 불안정합니다 (Wood anomaly)");
  var bar = document.getElementById("warnBar");
  bar.innerHTML = W.map(function(t){return "<div class='warn'>"+t+"</div>";}).join("");
  document.body.classList.toggle("risky", W.length > 0);   // .risky 시 수치 회색
  return W.length;
}
```

`render()` 끝에서 `warnBadges()` 호출. css: `.warn{background:#fdecec;color:#C0392B;font-weight:700;padding:6px 10px;margin:4px 0;border-radius:6px}` `body.risky .readnum{color:#8A9199}` (수치 span에 `.readnum` 부여, 회색 처리는 §5).

- [ ] **Step 3: Playwright — 배지 임계 동작**

- (λ=10, d=1): ka=0.314>0.3 **와** a/d=0.5>0.3 → 경고 2개.
- (λ=60, d=60): d/λ=1.0 정수 → Wood 배지.
- (λ=60, d=3): 경고 0개.

```js
async function warnCount(lam,d){ await set("#lamSlider",lam); await set("#dSlider",d);
  return p.locator("#warnBar .warn").count(); }
console.log("10/1 →", await warnCount("10","1"));   // 2
console.log("60/60 →", await warnCount("60","60")); // 1 (Wood)
console.log("60/3 →", await warnCount("60","3"));   // 0
```

Expected: 2 / 1 / 0. 3단계 곡선·마커 스크린샷 육안 확인(|s₀|와 T가 반대로 감).

- [ ] **Step 4: Commit**

```bash
git add Faraday/phasor-steps/
git commit -m "기능: 3단계 곡선(|I|·|s₀|·T)·경고 배지 3종·우드 문턱 설명"
```

---

## Task 7: 스타일 다듬기 + 캡처 프리셋 + 최종 몽타주

**Files:**
- Modify: `Faraday/phasor-steps/index.html` (프리셋 버튼 6종)
- Modify: `Faraday/phasor-steps/script.js` (프리셋 바인딩)
- Modify: `Faraday/phasor-steps/style.css` (논문 캡처용 마감)

**Interfaces:**
- Consumes: `PRESET_PAIRS`, `state`, `render`.
- Produces: 프리셋 버튼(‌`(λ,d)` 설정), 최종 스타일.

- [ ] **Step 1: 캡처 프리셋 6종 버튼 (v6 §9)**

```js
var box = document.getElementById("presetBtns");
PRESET_PAIRS.forEach(function (pr) {
  var b = document.createElement("button");
  b.textContent = "λ" + pr[0] + "/d" + pr[1];
  b.addEventListener("click", function () {
    state.lamMM = pr[0]; state.dMM = pr[1];
    document.getElementById("lamSlider").value = pr[0];
    document.getElementById("dSlider").value = pr[1];
    render();
  });
  box.appendChild(b);
});
```

- [ ] **Step 2: 용어·스타일 감사 (v6 §6 금지어 전체)**

v6 §6 금지어 **전체 목록**을 코드·HTML **그리고 삽입된 캡션·프로즈 전문**(v6 §2 캡션, §3 캡션, §7 4문단, 우드 설명문)까지 검사한다. 글자 ≥16px, 라벨 굵게, 동적값 상시 표기, 배경 순백, 색 상수 준수(파랑 self, 주황 그라데이션, 빨강 경고)도 확인.

```bash
# 삽입 텍스트가 HTML/JS 어디에 있든 걸리도록 두 파일형 모두 검사
grep -nE "자기항|우드 이상|복사파|evanescent|증발장|경로차|상쇄가 (차단|차폐)" Faraday/phasor-steps/*.js Faraday/phasor-steps/*.html
```

Expected(기본): 매치 없음.
- **'우드 이상'** 단독 금지 → 반드시 문턱 설명문 또는 짧은 라벨 + **(Wood anomaly)** 병기(단독 매치면 위반).
- **'경로차'**는 z-전파 문맥에서만 금지 — 매치가 나오면 **수동 확인**: "관측점 P까지의 실제 경로 길이 차이" 서술이면 허용(v6 §6 예외), 그 외엔 교체.
- **"상쇄가 차단/차폐를 일으킨다"류** 인과 축약 매치는 교체.
- 위반 발견 시 v6 §6 용어(자체 산란(self term)·되받아침·되먹임·감쇠파·정면 산란)로 교체 후 재검사.

- [ ] **Step 3: 최종 몽타주 — 프리셋 6종 × 3단계 캡처**

`scratch/montage.js`: 각 프리셋 6종에 대해 1·2·3단계를 순회하며 좌우 캔버스 스크린샷 저장(파일명 `p{λ}_{d}_step{n}.png`). 콘솔 PAGEERRORS 전부 빈 배열 확인. 저장 위치는 스크래치패드(논문용으로 별도 보관 권장 — 핸드오프 §7d에서 소실 경험).

- [ ] **Step 4: 게이트 최종 확인 + Commit**

Playwright로 `#gateBadge`가 여전히 PASS인지 재확인(회귀 방지) 후:

```bash
git add Faraday/phasor-steps/
git commit -m "기능: 캡처 프리셋 6종·논문 캡처용 스타일 마감·용어 감사"
```

---

## Self-Review (작성자 점검 완료)

- **스펙 커버리지**: v6 §1(조작부)→T2, §2(1단계)→T3, §7 상세→T4, §3(2단계)→T5, §4(3단계)+§5(경고)+§6(용어/우드)→T6, §8(수학·자가테스트)→T1(+T5 L-불변성 검증), §9(스타일/프리셋)→T7, §10(게이트 순서)→전 Task 순서. 누락 없음.
- **플레이스홀더**: stub draw(T2)는 T3~T6에서 실제 구현으로 대체됨(명시). "TODO/TBD" 없음.
- **타입 일관성**: `wireColor(rank,total)` T3 정의→T5 사용, `S0_VIEW` T5 정의, `state`(lamMM/dMM/N/L/step) 전 Task 공통, 물리 함수 시그니처는 v5 원본과 동일(`k,a,d` 인자).
- **정직성 주석**: 캔버스 시각은 단위 assert가 아니라 Playwright 스크린샷으로 게이트(이 프로젝트의 확립된 방식, 핸드오프 §3). 수학은 headless 자가 테스트로 게이트.
