# 하위헌스-장애물 모형 Phase 1 구현 계획

> **에이전트 작업자용:** 이 계획은 `superpowers:subagent-driven-development`(권장) 또는
> `superpowers:executing-plans`로 과제 단위 실행한다. 각 단계는 체크박스(`- [ ]`)로 추적한다.

**목표:** 도선을 "파동이 나오지 않는 단순 장애물"로 취급하는 하위헌스-프레넬 대조군 앱
(`Faraday/huygens/`)을 만들고, §10-1 검증 10개 항목을 브라우저와 Node 양쪽에서 통과시킨다.

**구조:** 판정 로직은 `huygens/verify.js` 한 곳에만 둔다. `verify.js`는 `physics.js`에만
의존하고 DOM을 만지지 않는 순수 모듈이며, 이중 가드(`window.HuygensVerify` +
`module.exports`)로 브라우저와 Node가 **같은 코드**를 실행한다. `script.js`는 DOM·렌더·UI만
담당하고 검증 판정을 직접 구현하지 않는다.

**기술 스택:** 바닐라 JS (ES 모듈 아님, 클래식 `<script src>`), Canvas 2D, Node ≥ 18
(`assert` 모듈), 로컬 서버 `npx serve .`

---

## 기준 문서

- **설계 문서(유일한 기준)**: 바깥 저장소 `docs/superpowers/specs/2026-08-05-huygens-obstacle-design.md`
  (커밋 `01e5b5e`, 584행). 이 계획서와 설계 문서가 어긋나면 **설계 문서가 우선**이며,
  어긋난 곳을 발견하면 임의 판단하지 말고 보고한다.
- **세션 인계**: 바깥 저장소 `huygens_handoff_2026-08-05.md`

## Global Constraints

- **작업 저장소**: `Faraday/` (독립 git 저장소). 기본 브랜치는 **`main`** (`master` 아님).
  작업 브랜치 `feature/huygens-obstacle` (생성 완료, HEAD `0cf9519`).
- **원본 파일 무수정**: `Faraday/index.html`·`style.css`·`script.js`를 한 줄도 수정·삭제하지
  않는다. 유일한 예외는 `index.html`의 `</body>` 직전에
  `<script src="bridge.js"></script>` **한 줄 추가** (기존 `script.js` 태그 **뒤**).
- **물리 엔진 무수정**: `floquetZ`, `floquetField`, `solveComplex`, `besselJ0`, `besselY0`,
  `recompute`, `computeTransmittance`에 손대지 않는다.
- **모듈 방식**: ES 모듈·로컬 `fetch` 금지. `<link>`와 클래식 `<script src>`만 사용.
  신규 JS 파일은 전역 노출 + `module.exports` 가드(이중 가드).
- **코드 스타일**: `Faraday/script.js`를 따른다 — IIFE + `"use strict"` + `const`/`let`.
  (`phasor-figure/script.js`의 `var`는 그 파일만의 관례이므로 따르지 않는다.)
- **UI 문구·주석·콘솔 출력은 전부 한국어.**
- **로컬 서버 전제**: `Faraday/`에서 `npx serve .` → `http://localhost:3000`.
- **성능 측정은 조건별 프로세스 격리 필수.** 한 Node 프로세스에서 여러 조건을 연달아 재면
  V8 최적화 해제로 3배까지 왜곡된다(실측 328 ms → 1206 ms).
- **커밋**: 각 과제 끝에서 커밋한다. 커밋 메시지 끝에
  `Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>` 를 넣는다.
- **Phase 2(`compare/` 4개 파일)는 절대 손대지 않는다.**

## 설계 문서 §3에서 벗어나는 점 (사용자 승인 완료)

설계 §3은 `huygens/`를 4개 파일로 적었으나, §10-3(Node 테스트)과 충돌한다. 사용자 결정:

> §3의 "4개 파일"은 약속이 아니라 스케치이며 §10-3이 나중에 추가되며 생긴 불일치이므로
> **파일 수 쪽을 고친다**. 경계는 **"순수 물리만"** 한 번에 긋고 더 잘게 쪼개지 않는다.
> `canvas-stub` 방식(B안)은 쓰지 않는다 — `phasor-figure`는 *그리기 호출*을 검사하려던 것이고
> 여기서 검사할 대상은 *수치*라 목적이 다르다.
> **`verify.js`를 Node 테스트와 별도로 만들지 않는다.** 같은 판정을 두 번 구현하면 갈라진다.

## 파일 구조

```
Faraday/
  index.html              ← 수정: </body> 직전 <script src="bridge.js"></script> 1줄만
  script.js               ← 무수정
  style.css               ← 무수정
  bridge.js               ← 신규 · 두 앱 공유 · postMessage ↔ DOM 이벤트 (§7)
  shared/
    floquet-ref.js        ← 신규 · Floquet 해석식의 유일한 복사본 (§6)
    floquet-ref.test.js   ← 신규 · Node 전용 (§10-3). floquet-ref.js만 의존
  huygens/
    index.html            ← 신규 · ../style.css 를 link 재사용
    style.css             ← 신규 · 추가분만
    physics.js            ← 신규 · 순수 물리. DOM 무접촉. 이중 가드
    verify.js             ← 신규 · 순수 판정 모음. physics.js에만 의존. 이중 가드
    script.js             ← 신규 · DOM · 렌더 · UI. 판정 로직 없음
  HANDOFF.md              ← 신규 (§14)
```

**의존 방향 (단방향, 순환 없음)**

```
physics.js  ←  verify.js  ←  script.js
                            ↖ floquet-ref.js (참고 T 표시용)
```

`verify.js`가 `floquet-ref.js`를 의존하지 **않는다** — 사용자 지시("physics.js에만 의존").
`floquet-ref.js`의 검증은 `shared/floquet-ref.test.js`가 따로 맡는다. 이는 판정 중복이
아니다: 두 파일이 검사하는 대상 모듈이 서로 다르다.

## 실행 진입점

| 명령 | 하는 일 |
|---|---|
| `node huygens/verify.js` | §10-1 항목 0~10 전부. 항목 10은 "참고값" 표시 |
| `node huygens/verify.js --perf` | 항목 0·10만. **성능 수치의 유일한 권위 있는 출처** |
| `node shared/floquet-ref.test.js` | §11 표 `T(실제, Floquet)` 8조건 재현 |
| 브라우저 `http://localhost:3000/huygens/` | `script.js`가 실측 env를 넣어 같은 `verify.js` 실행 |

---

## Task 1: `physics.js` 골격 + 베셀 J₁/Y₁/hankel1, `verify.js` 골격 + 항목 1

**Files:**
- Create: `Faraday/huygens/physics.js`
- Create: `Faraday/huygens/verify.js`

**Interfaces:**
- Produces:
  - `HuygensPhysics.besselJ1(x: number) -> number`
  - `HuygensPhysics.besselY1(x: number) -> number`  (x > 0)
  - `HuygensPhysics.hankel1(x: number) -> {re: number, im: number}`
  - `HuygensPhysics.sinc(u: number) -> number`
  - 상수: `HUYGENS_SIGN`, `HUYGENS_M`, `GRID_W_INF`, `GRID_W_FINITE`, `USE_Y_SYMMETRY`,
    `WIRE_DRAW_EXAGGERATION`, `VERIFY_N_ODD`, `EVANESCENT_EPS`, `A_RATIO_MAX`,
    `FLOQUET_YW`, `N_MAX_INF`, `T_MEAS_X`, `T_MEAS_YHALF`, `T_MEAS_SAMPLES`, `T_NS_FIXED`
  - `HuygensVerify.run(env) -> {pass: boolean, lines: string[], results: Array}`
  - `HuygensVerify.NODE_DEFAULT_ENV`

- [ ] **Step 1: `verify.js` 골격과 항목 1 판정을 먼저 쓴다 (실패하는 테스트)**

`Faraday/huygens/verify.js`:

```js
// 하위헌스-장애물 모형 — 순수 판정 모음 (설계 문서 §10-1)
// physics.js 에만 의존한다. DOM 을 만지지 않는다.
// 브라우저와 Node 가 같은 코드를 실행한다 (이중 가드).
(function (root, factory) {
  "use strict";
  const P = (typeof module !== "undefined" && module.exports)
    ? require("./physics.js")
    : root.HuygensPhysics;
  const api = factory(P);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.HuygensVerify = api;
})(typeof self !== "undefined" ? self : this, function (P) {
  "use strict";

  // 브라우저 창이 없을 때(Node) 쓸 기본 기하.
  // 설계 §9-1 실측 창(gridW=360 → gridH=113, gridW=240 → gridH=75)을 그대로 재현한다.
  const NODE_DEFAULT_ENV = {
    label: "Node 기본 기하 (설계 §9-1 실측 창 재현)",
    aspect: 113 / 360,
    cssW: null, cssH: null,
    recomputeMs: null,
  };

  function fmt(x, n) { return Number(x).toExponential(n === undefined ? 2 : n); }

  // ── 항목 1. 베셀 J₁/Y₁ 기준값 ──────────────────────────────────────
  function check1() {
    const cases = [
      ["J₁(1)", P.besselJ1(1), 0.440051],
      ["Y₁(1)", P.besselY1(1), -0.781213],
      ["J₁(5)", P.besselJ1(5), -0.327579],
    ];
    let worst = 0;
    const detail = cases.map(function (c) {
      const err = Math.abs(c[1] - c[2]);
      if (err > worst) worst = err;
      return c[0] + "=" + c[1].toFixed(6) + "(기대 " + c[2].toFixed(6) + ")";
    }).join("  ");
    return {
      no: 1, name: "베셀 J₁/Y₁ 기준값",
      pass: worst < 1e-5,
      detail: detail + "  최대 절대오차 " + fmt(worst) + " (기준 <1e-5)",
    };
  }

  const CHECKS = [check1];

  function run(env) {
    const e = env || NODE_DEFAULT_ENV;
    const lines = [];
    const results = [];
    let allPass = true;
    for (let i = 0; i < CHECKS.length; i++) {
      const r = CHECKS[i](e);
      results.push(r);
      if (!r.pass) allPass = false;
      lines.push("[검증] " + r.no + ". " + r.name + " … " +
        (r.pass ? "PASS" : "FAIL") + "  " + r.detail);
    }
    return { pass: allPass, lines: lines, results: results };
  }

  return { run: run, NODE_DEFAULT_ENV: NODE_DEFAULT_ENV };
});

// Node 직접 실행: node huygens/verify.js
if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  const V = module.exports;
  const out = V.run(V.NODE_DEFAULT_ENV);
  out.lines.forEach(function (l) { console.log(l); });
  console.log(out.pass ? "[검증] 전 항목 PASS" : "[검증] FAIL 항목 있음");
  process.exit(out.pass ? 0 : 1);
}
```

- [ ] **Step 2: 실패를 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: FAIL — `Cannot find module './physics.js'`

- [ ] **Step 3: `physics.js` 를 만든다 (상수 + 베셀 J₁/Y₁ + hankel1)**

`Faraday/huygens/physics.js`:

```js
// 하위헌스-프레넬 장애물 모형 — 순수 물리.
// DOM 을 만지지 않는다. 브라우저(window.HuygensPhysics)와 Node(module.exports) 공용.
// 설계 문서: docs/superpowers/specs/2026-08-05-huygens-obstacle-design.md (커밋 01e5b5e)
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.HuygensPhysics = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const TWO_PI = Math.PI * 2;

  // ── 상수·토글 (설계 §12) ────────────────────────────────────────────
  // HUYGENS_SIGN 은 토글이 아니라 고정 상수다. 유도:
  //   2차원 각스펙트럼 임펄스 응답  K = −2·∂G/∂x,  G = (i/4)H₀⁽¹⁾(kr)
  //   (H₀)' = −H₁  ⇒  K = +(ik/2)·H₁⁽¹⁾(kr)·(x/r)
  //   열린 부분 투과함수 τ = 1 − B (B = 막힘 지시함수) 를 대입하면
  //   전 평면 항이 e^{ikx} 를 주고, 막힌 항에 − 가 붙는다.
  // 경사인자 x/r 도 토글로 만들지 않는다. 키르히호프 경사인자 (1+cosθ)/2 로 바꾸면
  // 해석해 t_m 대조(검증의 핵심 축)가 성립하지 않기 때문이다. RS-1종 경사인자가
  // 해석해 대조의 전제다.
  const HUYGENS_SIGN = -1;
  const HUYGENS_M = 200;      // 해석급수 모드 수 (원본 FLOQUET_M=50 과 분리)
  const GRID_W_INF = 360;     // Tab 0 격자 폭
  const GRID_W_FINITE = 240;  // Tab 1 격자 폭 (설계 §9-3 절차로 확정)
  const USE_Y_SYMMETRY = true;
  const WIRE_DRAW_EXAGGERATION = 5;
  const VERIFY_N_ODD = 401;   // 검증 전용 배열 크기 — 반드시 홀수
  const EVANESCENT_EPS = 1e-7;

  // 원본 앱과 동일해야 하는 값
  const A_RATIO_MAX = 0.30;
  const FLOQUET_YW = 0.090;   // 반높이 [m]
  const N_MAX_INF = 80;

  // 유한 배열 T 측정 레시피 (원본 computeTransmittance 와 동일)
  const T_MEAS_X = 0.030;             // 측정 x [m]
  const T_MEAS_YHALF = FLOQUET_YW * 0.25;  // 22.5 mm
  const T_MEAS_SAMPLES = 41;
  const T_NS_FIXED = 64;              // T 전용 고정 표본 수 (화면 렌더와 별개 — §8-3)

  // ── 베셀 1차 (Abramowitz & Stegun 9.4.4–9.4.6) ─────────────────────
  // 원본 script.js 의 besselJ0/besselY0 과 같은 스타일.
  function besselJ1(x) {
    const ax = Math.abs(x);
    if (ax < 3) {
      const y = (x / 3) * (x / 3);
      return x * (0.5 + y * (-0.56249985 + y * (0.21093573 + y * (-0.03954289 +
        y * (0.00443319 + y * (-0.00031761 + y * 0.00001109))))));
    }
    const z = 3 / ax;
    const f = 0.79788456 + z * (0.00000156 + z * (0.01659667 + z * (0.00017105 +
      z * (-0.00249511 + z * (0.00113653 + z * (-0.00020033))))));
    const t = ax - 2.35619449 + z * (0.12499612 + z * (0.00005650 + z * (-0.00637879 +
      z * (0.00074348 + z * (0.00079824 + z * (-0.00029166))))));
    const r = f / Math.sqrt(ax) * Math.cos(t);
    return x < 0 ? -r : r;
  }

  function besselY1(x) {
    if (x < 3) {
      const y = (x / 3) * (x / 3);
      const poly = -0.6366198 + y * (0.2212091 + y * (2.1682709 + y * (-1.3164827 +
        y * (0.3123951 + y * (-0.0400976 + y * 0.0027873)))));
      return (2 / Math.PI) * Math.log(x / 2) * besselJ1(x) + poly / x;
    }
    const z = 3 / x;
    const f = 0.79788456 + z * (0.00000156 + z * (0.01659667 + z * (0.00017105 +
      z * (-0.00249511 + z * (0.00113653 + z * (-0.00020033))))));
    const t = x - 2.35619449 + z * (0.12499612 + z * (0.00005650 + z * (-0.00637879 +
      z * (0.00074348 + z * (0.00079824 + z * (-0.00029166))))));
    return f / Math.sqrt(x) * Math.sin(t);
  }

  // H₁⁽¹⁾(x) = J₁(x) + i·Y₁(x).
  // x ≥ 3 구간에서 f·t·sqrt 를 J₁·Y₁ 이 공유한다 (설계 §4-3 커널).
  function hankel1(x) {
    if (x < 3) return { re: besselJ1(x), im: besselY1(x) };
    const z = 3 / x;
    const f = 0.79788456 + z * (0.00000156 + z * (0.01659667 + z * (0.00017105 +
      z * (-0.00249511 + z * (0.00113653 + z * (-0.00020033))))));
    const t = x - 2.35619449 + z * (0.12499612 + z * (0.00005650 + z * (-0.00637879 +
      z * (0.00074348 + z * (0.00079824 + z * (-0.00029166))))));
    const s = f / Math.sqrt(x);
    return { re: s * Math.cos(t), im: s * Math.sin(t) };
  }

  function sinc(u) { return u === 0 ? 1 : Math.sin(u) / u; }

  return {
    TWO_PI: TWO_PI,
    HUYGENS_SIGN: HUYGENS_SIGN, HUYGENS_M: HUYGENS_M,
    GRID_W_INF: GRID_W_INF, GRID_W_FINITE: GRID_W_FINITE,
    USE_Y_SYMMETRY: USE_Y_SYMMETRY,
    WIRE_DRAW_EXAGGERATION: WIRE_DRAW_EXAGGERATION,
    VERIFY_N_ODD: VERIFY_N_ODD, EVANESCENT_EPS: EVANESCENT_EPS,
    A_RATIO_MAX: A_RATIO_MAX, FLOQUET_YW: FLOQUET_YW, N_MAX_INF: N_MAX_INF,
    T_MEAS_X: T_MEAS_X, T_MEAS_YHALF: T_MEAS_YHALF,
    T_MEAS_SAMPLES: T_MEAS_SAMPLES, T_NS_FIXED: T_NS_FIXED,
    besselJ1: besselJ1, besselY1: besselY1, hankel1: hankel1, sinc: sinc,
  };
});
```

- [ ] **Step 4: 통과를 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: PASS. 출력에 `1. 베셀 J₁/Y₁ 기준값 … PASS` 와 `최대 절대오차 2.1e-6` 근처 값.
(수기 검산: `J₁(1)=0.4400505`, `Y₁(1)=−0.7812128`, `J₁(5)=−0.3275811`)

- [ ] **Step 5: 커밋**

```bash
git add huygens/physics.js huygens/verify.js
git commit -m "추가: 하위헌스 physics.js 베셀 J1/Y1/hankel1 + verify.js 골격(항목 1)"
```

---

## Task 2: 기하·회절차수·무한 배열 투과율 + 항목 3·6·7

**Files:**
- Modify: `Faraday/huygens/physics.js`
- Modify: `Faraday/huygens/verify.js`

**Interfaces:**
- Consumes: Task 1의 `sinc`, 상수 전부
- Produces:
  - `gridGeom(gridW, aspect) -> {gridW, gridH, Xw, Yw, dx_m, dy_m}`
  - `aEffMm(a_mm, d_mm) -> number`
  - `wireYs(N, d_m) -> Float64Array`
  - `nSampleFor(a_m, lam_m, dx_m) -> number`
  - `tOrder(m, d_m, a_m) -> number`
  - `kappaOf(m, k, d_m) -> {alpha, kappa, g, prop}`
  - `T_inf_huygens(lam_cm, d_mm, a_mm) -> {T, R, orders: [{m, Tm}]}`

- [ ] **Step 1: 항목 3·6·7 판정을 `verify.js` 에 먼저 추가한다**

`verify.js` 의 `check1` 아래에 넣고 `CHECKS` 배열에 `check3, check6, check7` 을 추가한다
(항목 번호는 설계 §10-1 을 그대로 따르므로 2·4·5 는 뒤 과제에서 채운다):

```js
  // ── 항목 3. t₀ = 1 − 2a/d ──────────────────────────────────────────
  function check3() {
    const cases = [[10, 0.5], [10, 3], [30, 1], [3, 0.5], [60, 3]];
    let worst = 0;
    cases.forEach(function (c) {
      const d_mm = c[0], a_mm = c[1];
      const aEff = P.aEffMm(a_mm, d_mm);
      const got = P.tOrder(0, d_mm / 1000, aEff / 1000);
      const want = 1 - 2 * (aEff / 1000) / (d_mm / 1000);
      const err = Math.abs(got - want);
      if (err > worst) worst = err;
    });
    return {
      no: 3, name: "t₀ = 1 − 2a/d",
      pass: worst < 1e-9,
      detail: "5조건 최대 절대오차 " + fmt(worst) + " (기준 <1e-9)",
    };
  }

  // ── 항목 6. λ 무관성 시그니처 ──────────────────────────────────────
  function check6() {
    const t15 = P.T_inf_huygens(15, 10, 0.5).T;
    const t25 = P.T_inf_huygens(25, 10, 0.5).T;
    const diff = Math.abs(t15 - t25);
    return {
      no: 6, name: "λ 무관성 (d=10 mm)",
      pass: diff < 1e-6,
      detail: "T(15cm)=" + (t15 * 100).toFixed(4) + "%  T(25cm)=" + (t25 * 100).toFixed(4) +
        "%  차이 " + fmt(diff) + " (기준 <1e-6)",
    };
  }

  // ── 항목 7. §11 참고 수치표 T_하위헌스 8조건 ────────────────────────
  // [λ cm, d mm, a mm, 기대 T %]
  const TABLE11 = [
    [12.2, 10, 0.5, 81.0], [25, 10, 0.5, 81.0], [5, 10, 0.5, 81.0], [2, 10, 0.5, 81.0],
    [12.2, 10, 3, 16.0], [12.2, 30, 1, 87.1], [1, 30, 1, 88.6], [12.2, 3, 0.5, 44.4],
  ];
  function check7() {
    let worst = 0, worstLabel = "";
    const parts = TABLE11.map(function (c) {
      const got = P.T_inf_huygens(c[0], c[1], c[2]).T * 100;
      const err = Math.abs(got - c[3]);
      if (err > worst) { worst = err; worstLabel = "λ" + c[0] + "/d" + c[1] + "/a" + c[2]; }
      return "λ" + c[0] + "→" + got.toFixed(2) + "%";
    });
    return {
      no: 7, name: "§11 표 T_하위헌스 8조건",
      pass: worst < 0.05,
      detail: parts.join(" ") + "  최대 편차 " + worst.toFixed(4) + " %p (" + worstLabel +
        ", 기준 <0.05 %p)",
    };
  }
```

> **주의 — 항목 7의 여유가 매우 좁다.** 표의 기댓값이 소수점 1자리로 반올림된 값이라
> `λ=12.2/d=3/a=0.5` 조건은 실제 `44.4444 %` vs 표 `44.4 %` → 편차 `0.0444 %p` 로
> 기준 `0.05 %p` 에 아슬아슬하게 통과한다. 이는 정상이다. 실패한다면 `t₀` 계산이 아니라
> `aEffMm` 클램프(`min(a, 0.30·d)`)를 빠뜨린 것이다 — `a=0.5, d=3` 이면 상한 `0.9` 이므로
> `aEff = 0.5` 가 맞다.

- [ ] **Step 2: 실패를 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: FAIL — `P.aEffMm is not a function`

- [ ] **Step 3: `physics.js` 에 기하·차수·T 함수를 추가한다**

`sinc` 아래에 추가하고 반환 객체에 전부 등록한다:

```js
  // ── 기하 ───────────────────────────────────────────────────────────
  // aspect = bandH / bandW (원본 script.js 의 layout 과 동일 의미)
  function gridGeom(gridW, aspect) {
    const Yw = FLOQUET_YW;
    const gridH = Math.max(40, Math.round(gridW * aspect));
    const Xw = Yw / aspect;
    return {
      gridW: gridW, gridH: gridH, Xw: Xw, Yw: Yw,
      dx_m: 2 * Xw / gridW, dy_m: 2 * Yw / gridH,
    };
  }
  // 격자 셀 중심 좌표 (원본과 동일 규약)
  function cellX(gi, g) { return -g.Xw + (gi + 0.5) * g.dx_m; }
  function cellY(gj, g) { return g.Yw - (gj + 0.5) * g.dy_m; }

  function aEffMm(a_mm, d_mm) { return Math.min(a_mm, A_RATIO_MAX * d_mm); }

  function wireYs(N, d_m) {
    const ys = new Float64Array(N);
    for (let n = 0; n < N; n++) ys[n] = (n - (N - 1) / 2) * d_m;
    return ys;
  }

  // 도선당 적분 표본 수 (설계 §4-3). 화면 렌더 전용.
  function nSampleFor(a_m, lam_m, dx_m) {
    const step = Math.min(lam_m / 20, dx_m / 4);
    const n = Math.ceil(2 * a_m / step);
    return Math.max(6, Math.min(64, n));
  }

  // ── 회절차수 ───────────────────────────────────────────────────────
  // t_m = δ_{m0} − (2a/d)·sinc(α_m a)
  function tOrder(m, d_m, a_m) {
    const alpha = TWO_PI * m / d_m;
    return (m === 0 ? 1 : 0) - (2 * a_m / d_m) * sinc(alpha * a_m);
  }
  // κ_m = sqrt(k²−α_m²) (전파) / i·g_m (소멸)
  function kappaOf(m, k, d_m) {
    const alpha = TWO_PI * m / d_m;
    const kk = k * k - alpha * alpha;
    if (kk > 0) return { alpha: alpha, kappa: Math.sqrt(kk), g: 0, prop: true };
    return { alpha: alpha, kappa: 0, g: Math.sqrt(-kk), prop: false };
  }

  // ── 무한 배열 투과율 (해석식) ──────────────────────────────────────
  // T = Σ_전파차수 (κ_m/k)·|t_m|²,  R = 0
  // κ_m ≈ 0 인 스치는 차수(Rayleigh anomaly)는 원본 computeTransmittance 와 같은
  // 상대 임계 1e-9·k² 로 제외한다.
  function T_inf_huygens(lam_cm, d_mm, a_mm) {
    const lam_m = lam_cm / 100;
    const d_m = d_mm / 1000;
    const a_m = aEffMm(a_mm, d_mm) / 1000;
    const k = TWO_PI / lam_m;
    const thr = 1e-9 * k * k;
    const mMax = Math.ceil(d_m / lam_m) + 1;
    let T = 0;
    const orders = [];
    for (let m = -mMax; m <= mMax; m++) {
      const alpha = TWO_PI * m / d_m;
      const kk = k * k - alpha * alpha;
      if (kk <= thr) continue;
      const kappa = Math.sqrt(kk);
      const t = tOrder(m, d_m, a_m);
      const Tm = (kappa / k) * t * t;
      T += Tm;
      orders.push({ m: m, Tm: Tm });
    }
    return { T: T, R: 0, orders: orders };
  }
```

- [ ] **Step 4: 통과를 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: 항목 1·3·6·7 전부 PASS. 항목 7의 최대 편차가 `0.0444 %p` 근처,
`λ=1/d=30` 조건의 전파차수가 **5개**(m=±3 은 κ=0 이라 제외)여야 한다.

- [ ] **Step 5: 전파차수 개수를 눈으로 확인한다**

Run:
```bash
cd Faraday && node -e "const P=require('./huygens/physics.js');const r=P.T_inf_huygens(1,30,1);console.log('전파차수',r.orders.length,'T=',(r.T*100).toFixed(4)+'%');"
```
Expected: `전파차수 5 T= 88.5616%`

- [ ] **Step 6: 커밋**

```bash
git add huygens/physics.js huygens/verify.js
git commit -m "추가: 하위헌스 기하·회절차수·무한배열 T + 검증 항목 3·6·7"
```

---

## Task 3: Tab 0 해석급수 필드 (점 · 격자)

**Files:**
- Modify: `Faraday/huygens/physics.js`
- Modify: `Faraday/huygens/verify.js`

**Interfaces:**
- Consumes: Task 2의 `tOrder`, `kappaOf`, `gridGeom`, `cellX`, `cellY`
- Produces:
  - `analyticDiffAt(wx, wy, k, d_m, a_m) -> {re, im}` — 차이장 `E_total − E_inc`
  - `analyticDiffGrid(g, k, d_m, a_m) -> {re: Float32Array, im: Float32Array}`
    (길이 `g.gridW*g.gridH`, 행 우선. 인덱스 `gj*gridW + gi`)

**핵심 정식화 (± 쌍 묶기).** 설계 §4-2의 급수는

```
E_total(x>0) = Σ_{m=−M}^{M} t_m · e^{i(α_m y + κ_m x)}
```

인데 `t_m` 과 `κ_m` 은 `m` 의 우함수이고 `α_{−m} = −α_m` 이므로 ± 쌍을 묶으면

```
E_total = t₀·e^{ikx} + Σ_{m=1}^{M} 2·t_m·cos(α_m y)·e^{iκ_m x}
E_diff  = (t₀ − 1)·e^{ikx} + Σ_{m=1}^{M} 2·t_m·cos(α_m y)·e^{iκ_m x}
```

가 된다. 계산량이 절반이고 `y → −y` 대칭이 부동소수점 수준에서 정확해진다. 행방향 인자
`2 t_m cos(α_m y)`(길이 `gridH`)와 열방향 인자 `e^{iκ_m x}`(길이 `gridW`)로 **분리가능**하다.

- [ ] **Step 1: `physics.js` 에 해석급수를 추가한다**

```js
  // ── Tab 0: 해석급수 (무한 배열) ────────────────────────────────────
  // 차이장 E_total − E_inc.  x ≤ 0 에서는 정확히 0 (이 모형에는 반사가 없다).
  function analyticDiffAt(wx, wy, k, d_m, a_m) {
    if (wx <= 0) return { re: 0, im: 0 };
    let re = 0, im = 0;
    // m = 0 : (t₀ − 1)·e^{ikx}
    const t0 = tOrder(0, d_m, a_m) - 1;
    re += t0 * Math.cos(k * wx);
    im += t0 * Math.sin(k * wx);
    for (let m = 1; m <= HUYGENS_M; m++) {
      const t = tOrder(m, d_m, a_m);
      const kp = kappaOf(m, k, d_m);
      let cr, ci;
      if (kp.prop) {
        cr = Math.cos(kp.kappa * wx); ci = Math.sin(kp.kappa * wx);
      } else {
        const amp = Math.exp(-kp.g * wx);
        // 열별 조기종료: 감쇠한 소멸차수는 건너뛴다. g_m 은 m 에 대해 증가하므로
        // 여기서 끊기면 더 큰 m 도 전부 죽는다.
        if (Math.abs(t) * amp < EVANESCENT_EPS) break;
        cr = amp; ci = 0;
      }
      const w = 2 * t * Math.cos(kp.alpha * wy);
      re += w * cr; im += w * ci;
    }
    return { re: re, im: im };
  }

  // 격자 전체. 분리가능 계산 + 열별 조기종료.
  function analyticDiffGrid(g, k, d_m, a_m) {
    const n = g.gridW * g.gridH;
    const outRe = new Float32Array(n), outIm = new Float32Array(n);
    const colRe = new Float64Array(g.gridW), colIm = new Float64Array(g.gridW);
    const rowW = new Float64Array(g.gridH);

    for (let m = 0; m <= HUYGENS_M; m++) {
      const t = (m === 0) ? (tOrder(0, d_m, a_m) - 1) : tOrder(m, d_m, a_m);
      if (t === 0) continue;
      const kp = (m === 0)
        ? { alpha: 0, kappa: k, g: 0, prop: true }
        : kappaOf(m, k, d_m);

      // 열방향 인자 e^{iκ_m x} (x ≤ 0 이면 0)
      let anyAlive = false;
      for (let gi = 0; gi < g.gridW; gi++) {
        const wx = cellX(gi, g);
        if (wx <= 0) { colRe[gi] = 0; colIm[gi] = 0; continue; }
        if (kp.prop) {
          colRe[gi] = Math.cos(kp.kappa * wx);
          colIm[gi] = Math.sin(kp.kappa * wx);
          anyAlive = true;
        } else {
          const amp = Math.exp(-kp.g * wx);
          if (Math.abs(t) * amp < EVANESCENT_EPS) { colRe[gi] = 0; colIm[gi] = 0; continue; }
          colRe[gi] = amp; colIm[gi] = 0;
          anyAlive = true;
        }
      }
      // 소멸차수가 전 열에서 죽었으면 더 큰 m 도 전부 죽는다.
      if (!anyAlive) { if (!kp.prop) break; else continue; }

      // 행방향 인자 (m=0 은 1배, m≥1 은 2·cos(α_m y))
      for (let gj = 0; gj < g.gridH; gj++) {
        rowW[gj] = (m === 0) ? t : 2 * t * Math.cos(kp.alpha * cellY(gj, g));
      }

      for (let gj = 0; gj < g.gridH; gj++) {
        const w = rowW[gj];
        if (w === 0) continue;
        const base = gj * g.gridW;
        for (let gi = 0; gi < g.gridW; gi++) {
          const cr = colRe[gi];
          if (cr === 0 && colIm[gi] === 0) continue;
          outRe[base + gi] += w * cr;
          outIm[base + gi] += w * colIm[gi];
        }
      }
    }
    return { re: outRe, im: outIm };
  }
```

> **주의 — `break` 의 조건.** 전파차수(`kp.prop`)에서는 절대 `break` 하지 않는다.
> `d/λ` 가 크면 `m` 이 커도 전파차수가 계속 나온다. 소멸차수에서만 `break` 한다.

- [ ] **Step 2: 점 함수와 격자 함수가 일치하는지 확인한다 (임시 스모크 체크)**

Run:
```bash
cd Faraday && node -e "
const P=require('./huygens/physics.js');
const g=P.gridGeom(360,113/360), k=2*Math.PI/0.122, d=0.010, a=0.0005;
const G=P.analyticDiffGrid(g,k,d,a);
let worst=0;
for(let gj=0;gj<g.gridH;gj+=7)for(let gi=0;gi<g.gridW;gi+=11){
  const p=P.analyticDiffAt(-g.Xw+(gi+0.5)*g.dx_m, g.Yw-(gj+0.5)*g.dy_m, k,d,a);
  const i=gj*g.gridW+gi;
  worst=Math.max(worst, Math.hypot(G.re[i]-p.re, G.im[i]-p.im));
}
console.log('점↔격자 최대 편차', worst.toExponential(2));"
```
Expected: `1e-7` 이하 (Float32Array 저장 정밀도 한계)

- [ ] **Step 3: 커밋**

```bash
git add huygens/physics.js
git commit -m "추가: 하위헌스 Tab 0 해석급수 필드(점·격자, ± 쌍 묶기·열별 조기종료)"
```

---

## Task 4: Tab 1 RS 수치 적분 (점 · 격자, y 대칭) + 항목 2·5·8·9

**Files:**
- Modify: `Faraday/huygens/physics.js`
- Modify: `Faraday/huygens/verify.js`

**Interfaces:**
- Consumes: Task 1의 `hankel1`, Task 2의 `wireYs`·`nSampleFor`, Task 3의 `analyticDiffGrid`
- Produces:
  - `rsDiffAt(wx, wy, k, wiresY, a_m, nS) -> {re, im}`
  - `rsDiffGrid(g, k, wiresY, a_m, nS, useSymmetry) -> {re: Float32Array, im: Float32Array}`
  - `TAU_FOR_POL(polParallel) -> 1` (항상 1 — 스칼라 이론)

**정식화.** 설계 §4-1:

```
E_diff(x>0, y) = HUYGENS_SIGN · (ik/2) · Σ_n Σ_s H₁⁽¹⁾(k r)·(x/r)·Δ'
r = sqrt(x² + (y − y')²),  y' = y_n − a + (s + 0.5)·Δ',  Δ' = 2a/nS
```

복소 전개 (`HUYGENS_SIGN = −1`):

```
(ik/2)(H₁ᵣ + i H₁ᵢ)(x/r)Δ' = (k/2)(x/r)Δ' · (−H₁ᵢ + i H₁ᵣ)
× (−1)  ⇒  Δre = +(k/2)(x/r)Δ'·H₁ᵢ ,  Δim = −(k/2)(x/r)Δ'·H₁ᵣ
```

- [ ] **Step 1: 항목 2·5·8·9 판정을 `verify.js` 에 먼저 추가한다**

`CHECKS` 배열을 `[check1, check2, check3, check5, check6, check7, check8, check9]` 로 만든다
(항목 번호 순서대로 출력되게 한다):

```js
  // 조건에서 격자·파수·도선 배열을 만드는 공용 헬퍼
  function setup(env, gridW, lam_cm, d_mm, a_mm, N) {
    const g = P.gridGeom(gridW, env.aspect);
    const k = P.TWO_PI / (lam_cm / 100);
    const d_m = d_mm / 1000;
    const a_m = P.aEffMm(a_mm, d_mm) / 1000;
    const nS = P.nSampleFor(a_m, lam_cm / 100, g.dx_m);
    return { g: g, k: k, d_m: d_m, a_m: a_m, nS: nS, wiresY: P.wireYs(N, d_m) };
  }

  // ── 항목 2. a = 0 이면 차이장이 전 격자에서 0 ──────────────────────
  function check2(env) {
    const s0 = setup(env, P.GRID_W_INF, 12.2, 10, 0, 30);
    const A = P.analyticDiffGrid(s0.g, s0.k, s0.d_m, 0);
    const s1 = setup(env, P.GRID_W_FINITE, 12.2, 10, 0, 30);
    const R = P.rsDiffGrid(s1.g, s1.k, s1.wiresY, 0, s1.nS, P.USE_Y_SYMMETRY);
    let wa = 0, wr = 0;
    for (let i = 0; i < A.re.length; i++) wa = Math.max(wa, Math.hypot(A.re[i], A.im[i]));
    for (let i = 0; i < R.re.length; i++) wr = Math.max(wr, Math.hypot(R.re[i], R.im[i]));
    const worst = Math.max(wa, wr);
    return {
      no: 2, name: "a=0 → |③−①| = 0",
      pass: worst < 1e-3,
      detail: "해석급수 " + fmt(wa) + " / RS적분 " + fmt(wr) + " (기준 <1e-3·A)",
    };
  }

  // ── 항목 5. x < 0 전 영역에서 차이장이 정확히 0 ────────────────────
  function check5(env) {
    const s0 = setup(env, P.GRID_W_INF, 12.2, 10, 0.5, 30);
    const A = P.analyticDiffGrid(s0.g, s0.k, s0.d_m, s0.a_m);
    const s1 = setup(env, P.GRID_W_FINITE, 12.2, 10, 0.5, 30);
    const R = P.rsDiffGrid(s1.g, s1.k, s1.wiresY, s1.a_m, s1.nS, P.USE_Y_SYMMETRY);
    let bad = 0, cells = 0;
    function scan(g, F) {
      for (let gj = 0; gj < g.gridH; gj++) {
        for (let gi = 0; gi < g.gridW; gi++) {
          if (-g.Xw + (gi + 0.5) * g.dx_m >= 0) continue;
          cells++;
          const i = gj * g.gridW + gi;
          if (F.re[i] !== 0 || F.im[i] !== 0) bad++;
        }
      }
    }
    scan(s0.g, A); scan(s1.g, R);
    return {
      no: 5, name: "x<0 차이장 ≡ 0 (정확히)",
      pass: bad === 0,
      detail: "x<0 셀 " + cells + "개 중 0 이 아닌 셀 " + bad + "개",
    };
  }

  // ── 항목 8. USE_Y_SYMMETRY on/off 일치 ─────────────────────────────
  function check8(env) {
    const s = setup(env, P.GRID_W_FINITE, 12.2, 10, 0.5, 30);
    const on = P.rsDiffGrid(s.g, s.k, s.wiresY, s.a_m, s.nS, true);
    const off = P.rsDiffGrid(s.g, s.k, s.wiresY, s.a_m, s.nS, false);
    let mx = 0, worst = 0;
    for (let i = 0; i < on.re.length; i++) mx = Math.max(mx, Math.hypot(off.re[i], off.im[i]));
    for (let i = 0; i < on.re.length; i++) {
      worst = Math.max(worst, Math.hypot(on.re[i] - off.re[i], on.im[i] - off.im[i]));
    }
    const rel = mx > 0 ? worst / mx : 0;
    return {
      no: 8, name: "USE_Y_SYMMETRY on/off 일치",
      pass: rel < 1e-9,
      detail: "상대오차 " + fmt(rel) + " (기준 <1e-9)",
    };
  }

  // ── 항목 9. 편광을 뒤집어도 결과 비트 동일 (스칼라 이론) ───────────
  function check9(env) {
    const tPar = P.TAU_FOR_POL(true), tPerp = P.TAU_FOR_POL(false);
    const s = setup(env, P.GRID_W_FINITE, 12.2, 10, 0.5, 30);
    const F = P.rsDiffGrid(s.g, s.k, s.wiresY, s.a_m, s.nS, P.USE_Y_SYMMETRY);
    let identical = true;
    for (let i = 0; i < F.re.length; i++) {
      // script.js 의 렌더 경로와 동일하게 τ 를 곱한 값끼리 비교한다.
      if (F.re[i] * tPar !== F.re[i] * tPerp || F.im[i] * tPar !== F.im[i] * tPerp) {
        identical = false; break;
      }
    }
    return {
      no: 9, name: "편광 무관 (스칼라 이론)",
      pass: tPar === 1 && tPerp === 1 && identical,
      detail: "τ(E∥)=" + tPar + " τ(E⊥)=" + tPerp + " · 전 격자 비트 동일=" + identical,
    };
  }
```

- [ ] **Step 2: 실패를 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: FAIL — `P.rsDiffGrid is not a function`

- [ ] **Step 3: `physics.js` 에 RS 적분을 추가한다**

```js
  // ── Tab 1: RS-1종 수치 적분 (유한 배열) ────────────────────────────
  // 막힌 부분만 적분하는 바비네 뒤집기이므로 a = 0 이면 기여가 정확히 0 이다.
  // (Δ' = 0 이 되어 r 클램프가 0 이 되므로 반드시 먼저 걸러야 한다.)
  function rsDiffAt(wx, wy, k, wiresY, a_m, nS) {
    if (wx <= 0 || a_m <= 0) return { re: 0, im: 0 };
    const dPrime = 2 * a_m / nS;
    const rMin = dPrime / 2;
    const pref = 0.5 * k * dPrime;
    let sr = 0, si = 0;
    for (let n = 0; n < wiresY.length; n++) {
      const y0 = wiresY[n] - a_m;
      for (let s = 0; s < nS; s++) {
        const dy = wy - (y0 + (s + 0.5) * dPrime);
        let r = Math.sqrt(wx * wx + dy * dy);
        if (r < rMin) r = rMin;          // 특이점 가드
        const h = hankel1(k * r);
        const w = pref * (wx / r);
        sr += w * h.im;                  // HUYGENS_SIGN = −1 을 전개한 결과
        si -= w * h.re;
      }
    }
    return { re: sr, im: si };
  }

  // 격자 전체. USE_Y_SYMMETRY 는 근사가 아니다:
  // 도선 배열 y_n = (n−(N−1)/2)·d 와 표본 오프셋이 둘 다 y=0 대칭이므로
  // E(x,−y) = E(x,y) 가 정확히 성립한다.
  function rsDiffGrid(g, k, wiresY, a_m, nS, useSymmetry) {
    const n = g.gridW * g.gridH;
    const outRe = new Float32Array(n), outIm = new Float32Array(n);
    if (a_m <= 0) return { re: outRe, im: outIm };
    const half = useSymmetry ? Math.ceil(g.gridH / 2) : g.gridH;
    for (let gj = 0; gj < half; gj++) {
      const wy = cellY(gj, g);
      const base = gj * g.gridW;
      const mirror = g.gridH - 1 - gj;
      const mbase = mirror * g.gridW;
      for (let gi = 0; gi < g.gridW; gi++) {
        const wx = cellX(gi, g);
        if (wx <= 0) continue;
        const v = rsDiffAt(wx, wy, k, wiresY, a_m, nS);
        outRe[base + gi] = v.re; outIm[base + gi] = v.im;
        if (useSymmetry && mirror !== gj) {
          outRe[mbase + gi] = v.re; outIm[mbase + gi] = v.im;
        }
      }
    }
    return { re: outRe, im: outIm };
  }

  // 하위헌스-장애물 모형은 스칼라 이론이라 편광을 구별하지 못한다.
  // 원본 앱의 τ 자리를 대체하되 항상 1 을 준다.
  function TAU_FOR_POL(polParallel) { return 1; }
```

- [ ] **Step 4: 통과를 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: 항목 1·2·3·5·6·7·8·9 PASS. 항목 8의 상대오차는 `0.0e+0` 이어야 한다
(대칭 복사는 같은 값을 그대로 쓰므로 비트 동일).

- [ ] **Step 5: 커밋**

```bash
git add huygens/physics.js huygens/verify.js
git commit -m "추가: 하위헌스 Tab 1 RS 수치적분(y 대칭) + 검증 항목 2·5·8·9"
```

---

## Task 5: 유한 배열 T + 항목 4 (해석급수 ↔ 수치 대조, 401↔801 배증)

**Files:**
- Modify: `Faraday/huygens/physics.js`
- Modify: `Faraday/huygens/verify.js`

**Interfaces:**
- Consumes: Task 3의 `analyticDiffAt`, Task 4의 `rsDiffAt`
- Produces: `T_fin_huygens(lam_cm, d_mm, a_mm, N) -> number`

**항목 4는 이 계획서에서 가장 무거운 판정이다.** 설계 §10-1 4번을 그대로 옮기면:

1. **점 대조** — 2조건 × 2지점(`x = 30 mm`, 최근접 열 `x = Δx₁/2`), `y = 0`
2. **Tab 1 ↔ Tab 0 상호 검증** — `VERIFY_N_ODD` 로 RS 적분을 돌리고, **Tab 1 격자의
   x 좌표 전체(x>0) × `|y| ≤ 22.5 mm` 인 행**에서 해석급수와 대조
3. **401 ↔ 801 배증 시험** — 같은 영역에서 `|E₈₀₁ − E₄₀₁| / max|E₄₀₁| < 1e-3`

지켜야 할 함정 셋:

- **반드시 홀수 N.** 짝수면 도선이 `±d/2` 에 놓여 `e^{−iα_m d/2} = (−1)^m` 때문에
  홀수 차수의 부호가 뒤집힌다 (다차수 조건에서 상대오차 3.4e-1 로 나타난다).
- **물리 좌표로 정렬한다.** Tab 0(`gridW=360`)과 Tab 1(`GRID_W_FINITE`)은 최근접 열의 x가
  다르다. **Tab 1 의 (x, y) 물리 좌표를 해석급수에 그대로 넣어** 대조한다. 격자 인덱스끼리
  비교하면 안 된다.
- **다차수 조건은 λ=1.2 cm 를 쓴다.** λ=1 cm·d=30 mm 는 `d/λ = 3.000` 인 Rayleigh
  특이점이라 유한 배열이 무한 배열로 원리적으로 수렴하지 않는다 (`N=3001` 에서도 1.5e-2).

**상대오차의 정의 (구현 판단 — 보고 대상).** 격자 영역 대조에서 점별
`|Δ| / |E_해석(그 점)|` 을 쓰면 마디(node, `|E| ≈ 0`)에서 분모가 0에 가까워져 판정이
무의미해진다. 설계 §10-1 4번의 배증 시험이 스스로 `max|E₄₀₁|` 로 정규화하고 있으므로,
**영역 대조도 같은 방식(`|Δ| / max|E_해석|`)으로 통일**한다. 점 대조(`x=30 mm`, 최근접 열)는
설계 단계 참고 실측값(1.3e-4 / 4.4e-5 등)과 맞추기 위해 **그 점의 `|E|` 로 나눈다.**

- [ ] **Step 1: 항목 4 판정을 `verify.js` 에 추가한다**

```js
  // ── 항목 4. 수치 필드 vs 해석급수 대조 ─────────────────────────────
  // 조건: [라벨, λ cm, d mm, a mm]
  const COND4 = [
    ["단일차수 λ=12.2cm d=10mm a=0.5mm", 12.2, 10, 0.5],
    ["다차수5개 λ=1.2cm d=30mm a=1mm", 1.2, 30, 1],
  ];

  // Tab 1 격자의 x>0 열 목록 × |y| ≤ 22.5 mm 행 목록
  function region4(g) {
    const xs = [], ys = [], rows = [];
    for (let gi = 0; gi < g.gridW; gi++) {
      const wx = -g.Xw + (gi + 0.5) * g.dx_m;
      if (wx > 0) xs.push(wx);
    }
    for (let gj = 0; gj < g.gridH; gj++) {
      const wy = g.Yw - (gj + 0.5) * g.dy_m;
      if (Math.abs(wy) <= P.T_MEAS_YHALF) { ys.push(wy); rows.push(gj); }
    }
    return { xs: xs, ys: ys, rows: rows };
  }

  // 영역 위 RS 필드. y ≥ 0 만 계산하고 y < 0 은 대칭 복사한다(정확).
  function rsRegion(reg, k, wiresY, a_m, nS) {
    const nx = reg.xs.length, ny = reg.ys.length;
    const re = new Float64Array(nx * ny), im = new Float64Array(nx * ny);
    const cache = {};
    for (let j = 0; j < ny; j++) {
      const key = Math.abs(reg.ys[j]).toExponential(12);
      const hit = cache[key];
      for (let i = 0; i < nx; i++) {
        if (hit !== undefined) {
          re[j * nx + i] = re[hit * nx + i]; im[j * nx + i] = im[hit * nx + i];
        } else {
          const v = P.rsDiffAt(reg.xs[i], reg.ys[j], k, wiresY, a_m, nS);
          re[j * nx + i] = v.re; im[j * nx + i] = v.im;
        }
      }
      if (hit === undefined) cache[key] = j;
    }
    return { re: re, im: im, nx: nx, ny: ny };
  }

  function check4(env) {
    const gT = P.gridGeom(P.GRID_W_FINITE, env.aspect);
    const xNear = gT.dx_m / 2;      // Tab 1 최근접 열
    let worstPoint = 0, worstRegion = 0, worstDouble = 0;
    const notes = [];

    COND4.forEach(function (c) {
      const lam_cm = c[1], d_mm = c[2], a_mm = c[3];
      const k = P.TWO_PI / (lam_cm / 100);
      const d_m = d_mm / 1000;
      const a_m = P.aEffMm(a_mm, d_mm) / 1000;
      const nS = P.nSampleFor(a_m, lam_cm / 100, gT.dx_m);
      const wires401 = P.wireYs(P.VERIFY_N_ODD, d_m);

      // (a) 점 대조 — x = 30 mm 와 최근접 열, y = 0
      [P.T_MEAS_X, xNear].forEach(function (wx) {
        const num = P.rsDiffAt(wx, 0, k, wires401, a_m, nS);
        const ana = P.analyticDiffAt(wx, 0, k, d_m, a_m);
        // 전체장끼리 비교한다 (차이장은 마디 근처에서 분모가 0 이 될 수 있다)
        const tn = { re: num.re + Math.cos(k * wx), im: num.im + Math.sin(k * wx) };
        const ta = { re: ana.re + Math.cos(k * wx), im: ana.im + Math.sin(k * wx) };
        const rel = Math.hypot(tn.re - ta.re, tn.im - ta.im) / Math.hypot(ta.re, ta.im);
        if (rel > worstPoint) worstPoint = rel;
        notes.push(c[0] + " x=" + (wx * 1000).toFixed(2) + "mm rel=" + fmt(rel));
      });

      // (b) 영역 대조 — Tab 1 격자 x>0 전체 × |y| ≤ 22.5 mm
      const reg = region4(gT);
      const num = rsRegion(reg, k, wires401, a_m, nS);
      let mx = 0, dmax = 0;
      for (let j = 0; j < reg.ys.length; j++) {
        for (let i = 0; i < reg.xs.length; i++) {
          const a = P.analyticDiffAt(reg.xs[i], reg.ys[j], k, d_m, a_m);
          const p = j * reg.xs.length + i;
          mx = Math.max(mx, Math.hypot(a.re, a.im));
          dmax = Math.max(dmax, Math.hypot(num.re[p] - a.re, num.im[p] - a.im));
        }
      }
      const relR = mx > 0 ? dmax / mx : 0;
      if (relR > worstRegion) worstRegion = relR;

      // (c) 401 ↔ 801 배증 시험
      const num801 = rsRegion(reg, k, P.wireYs(2 * P.VERIFY_N_ODD - 1, d_m), a_m, nS);
      let mx401 = 0, dd = 0;
      for (let p = 0; p < num.re.length; p++) {
        mx401 = Math.max(mx401, Math.hypot(num.re[p], num.im[p]));
        dd = Math.max(dd, Math.hypot(num801.re[p] - num.re[p], num801.im[p] - num.im[p]));
      }
      const relD = mx401 > 0 ? dd / mx401 : 0;
      if (relD > worstDouble) worstDouble = relD;
      notes.push(c[0] + " 영역 rel=" + fmt(relR) + " 배증(401↔801) rel=" + fmt(relD) +
        " nS=" + nS);
    });

    return {
      no: 4, name: "수치 ↔ 해석급수 대조 (N=" + P.VERIFY_N_ODD + ", 홀수)",
      pass: worstPoint < 1e-3 && worstRegion < 1e-3 && worstDouble < 1e-3,
      detail: "점 " + fmt(worstPoint) + " · 영역 " + fmt(worstRegion) +
        " · 배증 " + fmt(worstDouble) + " (기준 <1e-3)\n        " + notes.join("\n        "),
    };
  }
```

`CHECKS` 배열에 `check4` 를 `check3` 과 `check5` 사이에 넣는다.

> **배증 시험의 후속 절차 (설계 §10-1 4번 3·4항).** 배증 rel 이 `1e-3` 미만이면 401 이
> 충분하다는 뜻이므로 **401 을 채택**하고 실측한 최대 편차를 콘솔과 `HANDOFF.md` 에 근거로
> 남긴다. 실패하면 `VERIFY_N_ODD` 를 801 로 올려 1601 과 같은 시험을 반복한다.
> **이때도 §12 의 `VERIFY_N_ODD` 값만 바꾸고 재설계하지 않는다.**

- [ ] **Step 2: 실패를 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: `P.T_MEAS_YHALF` 는 이미 있으므로 항목 4가 **실행은 되지만** 시간이 오래 걸린다.
이 단계에서 FAIL 이 나면 부호·짝수 N·좌표 정렬 중 하나가 틀린 것이다. 아래 진단표를 쓴다:

| 증상 | 원인 |
|---|---|
| 점·영역 rel 이 모두 `~2` 근처 | `HUYGENS_SIGN` 부호가 뒤집혔다 |
| 단일차수는 통과, 다차수만 `3.4e-1` | N 이 짝수다 |
| 최근접 열만 크게 어긋남 | Tab 0 격자의 x 를 썼다 (Tab 1 의 x 를 넣어야 함) |
| 다차수가 `1.5e-2` 에서 멈춤 | λ=1 cm 를 썼다 (λ=1.2 cm 여야 함) |

- [ ] **Step 3: `physics.js` 에 `T_fin_huygens` 를 추가한다**

```js
  // ── 유한 배열 투과율 (수치) ────────────────────────────────────────
  // 원본 computeTransmittance 와 동일한 측정 레시피:
  //   x = 30 mm, 측정창 반높이 22.5 mm, 41 표본, 평균 |E|²
  // 도선당 적분 표본은 화면 렌더용 nS 와 별개로 T_NS_FIXED = 64 고정 (§8-3).
  // 이유: 화면 렌더의 nS 는 격자 Δx 가 표현할 수 있는 해상도에 맞춘 값이라 창 크기에 따라
  // 6까지 내려가지만, T 는 논문에 싣는 수치이므로 화면 해상도와 무관하게 고정된
  // 최대 정밀도로 계산해야 한다.
  function T_fin_huygens(lam_cm, d_mm, a_mm, N) {
    const k = TWO_PI / (lam_cm / 100);
    const d_m = d_mm / 1000;
    const a_m = aEffMm(a_mm, d_mm) / 1000;
    const wires = wireYs(N, d_m);
    let sum = 0;
    for (let s = 0; s < T_MEAS_SAMPLES; s++) {
      const wy = -T_MEAS_YHALF + (s / (T_MEAS_SAMPLES - 1)) * 2 * T_MEAS_YHALF;
      const dv = rsDiffAt(T_MEAS_X, wy, k, wires, a_m, T_NS_FIXED);
      const tr = Math.cos(k * T_MEAS_X) + dv.re;
      const ti = Math.sin(k * T_MEAS_X) + dv.im;
      sum += tr * tr + ti * ti;
    }
    return sum / T_MEAS_SAMPLES;
  }
```

- [ ] **Step 4: 전 항목 통과를 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: 항목 1~9 전부 PASS. 항목 4의 배증 편차는 설계 단계 참고 실측
(`x=30 mm, y=0` 에서 단일차수 `N=401 → 1.3e-4`, 다차수 `N=401 → 4.4e-5`)과 같은 자릿수여야
한다. **이 실행에서 나온 배증 최대 편차를 적어 둔다** — `HANDOFF.md` §6-1 의 근거가 된다.

- [ ] **Step 5: `T_fin_huygens` 가 λ > d 구간에서 `T_inf_huygens` 에 가까운지 확인한다**

Run:
```bash
cd Faraday && node -e "
const P=require('./huygens/physics.js');
[30,60].forEach(N=>console.log('N='+N,
  'T_fin='+(P.T_fin_huygens(12.2,10,0.5,N)*100).toFixed(2)+'%',
  'T_inf='+(P.T_inf_huygens(12.2,10,0.5).T*100).toFixed(2)+'%'));"
```
Expected: `T_inf = 81.00 %`, `T_fin` 은 그와 10 %p 이내 (설계 §10-2 7번, 설계 단계 실측
최대 편차 1.4 %p). 크게 벗어나면 측정창 구현 오류다.

- [ ] **Step 6: 커밋**

```bash
git add huygens/physics.js huygens/verify.js
git commit -m "추가: 하위헌스 유한배열 T + 검증 항목 4(해석↔수치 대조·401↔801 배증)"
```

---

## Task 6: 항목 0(환경 기록) · 항목 10(성능) + `--perf` 프로세스 격리

**Files:**
- Modify: `Faraday/huygens/verify.js`

**Interfaces:**
- Consumes: Task 4의 `rsDiffGrid`
- Produces: `HuygensVerify.run(env)` 가 `env.perfOnly`, `env.recomputeMs`, `env.cssW/cssH` 를
  해석한다.

**항목 0 이 필요한 이유.** `nS` 가 `Δx/4` 에 묶여 있어 브라우저 창 크기에 따라 달라진다.
논문 그림 캡처 시의 값을 `HANDOFF.md` 에 남길 수 있도록 매번 기록한다:
`캔버스 CSS 크기(W×H), gridW, gridH, Δx [mm], nS, Δ' [mm]`

**항목 10 의 측정 격리 (인계 문서 §5 주의).** 한 Node 프로세스에서 여러 조건을 연달아 재면
V8 최적화 해제로 같은 코드가 3배까지 느리게 나온다(실측 328 ms → 1206 ms). 항목 1~9 를
먼저 돌린 뒤 재는 값도 같은 이유로 신뢰할 수 없다. 따라서:

- `node huygens/verify.js` (기본) — 항목 10 을 재긴 하지만 **"같은 프로세스 측정 — 참고값"**
  으로 표시한다.
- `node huygens/verify.js --perf` — **항목 0·10 만** 돌린다. 이 값이 Node 성능 수치의
  **유일한 권위 있는 출처**다. 완료 보고에는 이 값을 쓴다.

- [ ] **Step 1: 항목 0·10 을 `verify.js` 에 추가한다**

```js
  // ── 항목 0. 환경 기록 (항상 출력, 판정 없음) ───────────────────────
  function check0(env) {
    const g0 = P.gridGeom(P.GRID_W_INF, env.aspect);
    const g1 = P.gridGeom(P.GRID_W_FINITE, env.aspect);
    // 기본 조건(λ=12.2 cm, d=10 mm, a=0.5 mm)의 화면 렌더용 표본 수
    const a_m = P.aEffMm(0.5, 10) / 1000;
    const nS0 = P.nSampleFor(a_m, 0.122, g0.dx_m);
    const nS1 = P.nSampleFor(a_m, 0.122, g1.dx_m);
    const css = (env.cssW && env.cssH)
      ? env.cssW.toFixed(0) + "×" + env.cssH.toFixed(0) + " px"
      : "(브라우저 아님 — " + env.label + ")";
    return {
      no: 0, name: "환경 기록",
      pass: true,
      detail: "캔버스 CSS " + css + "\n" +
        "        Tab0  gridW=" + g0.gridW + " gridH=" + g0.gridH +
        " Δx=" + (g0.dx_m * 1000).toFixed(4) + "mm nS=" + nS0 +
        " Δ'=" + (2 * a_m * 1000 / nS0).toFixed(4) + "mm\n" +
        "        Tab1  gridW=" + g1.gridW + " gridH=" + g1.gridH +
        " Δx=" + (g1.dx_m * 1000).toFixed(4) + "mm nS=" + nS1 +
        " Δ'=" + (2 * a_m * 1000 / nS1).toFixed(4) + "mm",
    };
  }

  // ── 항목 10. 최악 조건 소요시간 < 300 ms ───────────────────────────
  // 최악 조건: λ=1 cm, d=10 mm, a=3 mm(=0.3·d 상한), N=60, Tab 1
  function check10(env) {
    let ms, src;
    if (env.recomputeMs !== null && env.recomputeMs !== undefined) {
      ms = env.recomputeMs;
      src = "브라우저 recompute() 실측";
    } else {
      const g = P.gridGeom(P.GRID_W_FINITE, env.aspect);
      const k = P.TWO_PI / 0.01;
      const a_m = P.aEffMm(3, 10) / 1000;
      const nS = P.nSampleFor(a_m, 0.01, g.dx_m);
      const wires = P.wireYs(60, 0.010);
      const t0 = Date.now();
      P.rsDiffGrid(g, k, wires, a_m, nS, P.USE_Y_SYMMETRY);
      ms = Date.now() - t0;
      src = env.perfOnly
        ? "Node 격리 프로세스 측정 (권위 있는 값)"
        : "Node 같은 프로세스 측정 — 참고값 (V8 최적화 해제로 최대 3배 왜곡 가능)";
    }
    return {
      no: 10, name: "최악 조건 소요시간 (λ=1cm d=10mm a=3mm N=60)",
      pass: ms < 300,
      detail: ms + " ms · " + src + " (기준 <300 ms)",
    };
  }
```

`run()` 을 다음과 같이 고친다:

```js
  const CHECKS = [check0, check1, check2, check3, check4, check5,
                  check6, check7, check8, check9, check10];

  function run(env) {
    const e = env || NODE_DEFAULT_ENV;
    const list = e.perfOnly ? [check0, check10] : CHECKS;
    const lines = [];
    const results = [];
    let allPass = true;
    for (let i = 0; i < list.length; i++) {
      const r = list[i](e);
      results.push(r);
      if (!r.pass) allPass = false;
      lines.push("[검증] " + r.no + ". " + r.name + " … " +
        (r.pass ? "PASS" : "FAIL") + "\n        " + r.detail);
    }
    return { pass: allPass, lines: lines, results: results };
  }
```

Node 진입점도 `--perf` 를 읽게 고친다:

```js
if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  const V = module.exports;
  const perf = process.argv.indexOf("--perf") !== -1;
  const env = Object.assign({}, V.NODE_DEFAULT_ENV, { perfOnly: perf });
  if (perf) console.log("[검증] --perf 모드: 항목 0·10 만 실행 (조건별 프로세스 격리)");
  const out = V.run(env);
  out.lines.forEach(function (l) { console.log(l); });
  console.log(out.pass ? "[검증] 전 항목 PASS" : "[검증] FAIL 항목 있음");
  process.exit(out.pass ? 0 : 1);
}
```

- [ ] **Step 2: 기본 실행이 11개 항목을 내는지 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: 항목 0~10 이 순서대로 출력되고 전부 PASS. 항목 0 은
`Tab0 gridW=360 gridH=113`, `Tab1 gridW=240 gridH=75` 여야 한다 (설계 §9-1 실측 창 재현).

- [ ] **Step 3: 격리 프로세스 성능 측정**

Run: `cd Faraday && node huygens/verify.js --perf`
Expected: 항목 0·10 만 출력. 소요시간이 설계 §9-1 의 `gridW=240 → 155~201 ms` 범위 근처.

- [ ] **Step 4: 같은 명령을 3회 반복해 최소값을 적어 둔다**

Run:
```bash
cd Faraday && for i in 1 2 3; do node huygens/verify.js --perf | grep "10\."  -A1; done
```
Expected: 3회 값 기록. **최소값**을 완료 보고에 쓴다.

- [ ] **Step 5: 커밋**

```bash
git add huygens/verify.js
git commit -m "추가: 하위헌스 검증 항목 0(환경 기록)·10(성능) + --perf 프로세스 격리"
```

---

## Task 7: `shared/floquet-ref.js` + Node 테스트

**Files:**
- Create: `Faraday/shared/floquet-ref.js`
- Create: `Faraday/shared/floquet-ref.test.js`

**Interfaces:**
- Produces: `FloquetRef.T_inf_grid(lam_cm, d_mm, a_mm) -> {T, R, orders: [{m, Tm}]}`

**절대 원칙.** Floquet 해석식 복사본은 **프로젝트 전체에서 단 하나만** 둔다. `huygens/` 와
(Phase 2의) `compare/` 가 같은 파일을 `<script src>` 로 공유한다. 내부는 원본 `script.js` 의
`floquetZ` + `computeTransmittance` 의 Floquet 분기를 **그대로** 옮긴다 — 개선하지 않는다.

- [ ] **Step 1: Node 테스트를 먼저 쓴다**

`Faraday/shared/floquet-ref.test.js`:

```js
// shared/floquet-ref.js 가 설계 문서 §11 표의 T(실제, Floquet) 를 재현하는지 확인한다.
// 설계 §10-2 4번의 수용 기준이 "소수점 1자리까지 일치" 이므로 toFixed(1) 로 비교한다.
const assert = require("assert");
const R = require("./floquet-ref.js");

// [λ cm, d mm, a mm, 기대 T %]
const TABLE11 = [
  [12.2, 10, 0.5, "3.5"], [25, 10, 0.5, "0.8"], [5, 10, 0.5, "18.2"], [2, 10, 0.5, "64.2"],
  [12.2, 10, 3, "1.6"], [12.2, 30, 1, "38.2"], [1, 30, 1, "83.3"], [12.2, 3, 0.5, "0.0"],
];

TABLE11.forEach(function (c) {
  const got = R.T_inf_grid(c[0], c[1], c[2]).T * 100;
  assert.strictEqual(
    got.toFixed(1), c[3],
    "λ=" + c[0] + "cm d=" + c[1] + "mm a=" + c[2] + "mm : " +
    got.toFixed(3) + "% (기대 " + c[3] + "%) — 복사본이 원본에서 어긋났을 수 있음"
  );
  console.log("PASS λ=" + c[0] + "cm d=" + c[1] + "mm a=" + c[2] + "mm → T=" + got.toFixed(1) + "%");
});

// λ=1cm d=30mm 는 d/λ=3.000 이라 m=±3 이 κ=0 으로 제외되어 전파차수가 5개여야 한다.
assert.strictEqual(R.T_inf_grid(1, 30, 1).orders.length, 5, "전파차수는 5개여야 함");
console.log("PASS 전파차수 5개 (m=±3 은 κ=0 제외)");

console.log("PASS floquet-ref.test.js — " + (TABLE11.length + 1) + "건 통과");
```

- [ ] **Step 2: 실패를 확인한다**

Run: `cd Faraday && node shared/floquet-ref.test.js`
Expected: FAIL — `Cannot find module './floquet-ref.js'`

- [ ] **Step 3: `shared/floquet-ref.js` 를 만든다**

첫 줄 주석은 설계 §6 이 요구하는 추적 고리다. **문구를 그대로 쓴다:**

```js
// 원본 Faraday/script.js 에서 복사, 원본 무수정.
// 복사 시점 커밋(Faraday) = 0cf9519  (브랜치 feature/huygens-obstacle 의 생성 시점 HEAD)
// 설계 문서 = docs/superpowers/specs/2026-08-05-huygens-obstacle-design.md
// 설계 문서 커밋(바깥 저장소) = 5f5c564
//
// 두 저장소가 분리되어 있으므로 이 주석이 복사본 ↔ 원본 ↔ 설계 문서를 잇는 유일한
// 추적 고리다. 원본 script.js 가 나중에 바뀌면 이 해시로 어느 시점의 복사본인지 판별한다.
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FloquetRef = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const TWO_PI = Math.PI * 2;
  const FLOQUET_M = 50;      // 원본 script.js 와 동일
  const A_RATIO_MAX = 0.30;  // 원본 script.js 와 동일

  // 원본 script.js 의 floquetZ 를 그대로 옮긴 것 (개선하지 않는다)
  function floquetZ(k, a_m, d_m) {
    const tpd = TWO_PI / d_m;
    let sRe = 0, sIm = 0;
    for (let m = -FLOQUET_M; m <= FLOQUET_M; m++) {
      const al = m * tpd;
      const kk = k * k - al * al;
      let krRe, krIm;
      if (kk >= 0) { krRe = Math.sqrt(kk); krIm = 0; }
      else { krRe = 0; krIm = Math.sqrt(-kk); }
      const mag2 = krRe * krRe + krIm * krIm;
      if (mag2 < 1e-30) continue;
      const ikRe = krRe / mag2, ikIm = -krIm / mag2;
      const ex = Math.exp(-krIm * a_m);
      const eRe = ex * Math.cos(krRe * a_m);
      const eIm = ex * Math.sin(krRe * a_m);
      sRe += ikRe * eRe - ikIm * eIm;
      sIm += ikRe * eIm + ikIm * eRe;
    }
    const f = 2 / d_m;
    return { re: -f * sIm, im: f * sRe };
  }

  // 원본 computeTransmittance 의 Floquet 분기를 그대로 옮긴 것
  function T_inf_grid(lam_cm, d_mm, a_mm) {
    const lam_m = lam_cm / 100;
    const d_m = d_mm / 1000;
    const a_m = Math.min(a_mm, A_RATIO_MAX * d_mm) / 1000;
    const k = TWO_PI / lam_m;

    const Zf = floquetZ(k, a_m, d_m);
    const Zden = Zf.re * Zf.re + Zf.im * Zf.im;
    const cRe = -Zf.re / Zden;
    const cIm = Zf.im / Zden;

    const tpd = TWO_PI / d_m;
    const thr = 1e-9 * k * k;
    let T = 0, R = 0;
    const orders = [];
    for (let m = -FLOQUET_M; m <= FLOQUET_M; m++) {
      const al = m * tpd;
      const kk = k * k - al * al;
      if (kk <= thr) continue;
      const kappa = Math.sqrt(kk);
      const pref = 2 / (d_m * kappa);
      const sRe = pref * (-cIm);
      const sIm = pref * (cRe);
      let tRe = sRe, tIm = sIm;
      if (m === 0) tRe += 1;
      const w = kappa / k;
      const Tm = w * (tRe * tRe + tIm * tIm);
      T += Tm;
      R += w * (sRe * sRe + sIm * sIm);
      orders.push({ m: m, Tm: Tm });
    }
    return { T: T, R: R, orders: orders };
  }

  return { T_inf_grid: T_inf_grid };
});
```

- [ ] **Step 4: 통과를 확인한다**

Run: `cd Faraday && node shared/floquet-ref.test.js`
Expected: 9건 전부 PASS.

> **불일치가 나오면 즉시 보고한다** (설계 §6·§10-2 4번). 복사본이 원본에서 어긋났다는
> 뜻이므로 임의로 값을 맞추지 말 것.

- [ ] **Step 5: 커밋**

```bash
git add shared/floquet-ref.js shared/floquet-ref.test.js
git commit -m "추가: shared/floquet-ref.js (원본 script.js 복사, 0cf9519) + Node 테스트"
```

---

## Task 8: `huygens/index.html` + `huygens/style.css`

**Files:**
- Create: `Faraday/huygens/index.html`
- Create: `Faraday/huygens/style.css`

**id 는 원본과 똑같이 쓴다.** `bridge.js` 가 두 앱을 id 로 제어하므로(§7),
`a0Slider`·`d0Slider`·`a1Slider`·`d1Slider`·`n1Slider`·`lamSlider`·`ampSlider`·
`phaseSlider`·`playBtn`·`polPar`·`polPerp`·`tabBtn`·`infoBox`·`lamVal`·`canvas`·`panel` 등을
**원본과 동일한 id/클래스로** 만든다. 슬라이더 범위·step·초기값도 원본 `index.html` 과
완전히 동일하게 유지한다 (설계 §5 표).

원본에 있으나 **여기엔 넣지 않는 것**: `mechanismWrap`·`mechanismBtn`·`mechanismHint`
(원본 앱 전용 phasor-steps 링크).

- [ ] **Step 1: `huygens/index.html` 을 만든다**

```html
<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<title>차폐 대조군 - 하위헌스-프레넬 장애물 모형</title>
<link rel="stylesheet" href="../style.css">
<link rel="stylesheet" href="style.css">
</head>
<body>
<div id="app">
  <div id="canvasWrap"><canvas id="canvas"></canvas></div>
  <div id="panel">
    <h1>하위헌스-프레넬 장애물 모형 (대조군)</h1>
    <div class="sub">도선을 유도전류가 흐르는 산란체가 아니라, 파동이 전혀 나오지 않는 단순
      장애물로 가정합니다. 열린 틈에서만 2차 구면파가 나온다는 하위헌스-프레넬 그림을 그대로
      구현한 대조군입니다.</div>

    <div id="tabBar">
      <button class="tabBtn active" data-tab="0">무한 배열</button>
      <button class="tabBtn" data-tab="1">유한 배열</button>
    </div>

    <div class="tabPane active" id="pane0">
      <div class="sub">무한 주기 배열의 해석급수로 그립니다. 화면의 도선 원은 표시 전용이며
        계산에 N이 들어가지 않습니다.</div>
      <h2>도선 설정</h2>
      <div class="row">
        <label style="width:48px">반지름 a</label>
        <input type="range" id="a0Slider" min="0.05" max="3" step="0.05" value="0.5">
        <span class="valbox" id="a0Val"></span>
      </div>
      <div class="row">
        <label style="width:48px">간격 d</label>
        <input type="range" id="d0Slider" min="3" max="60" step="0.5" value="10">
        <span class="valbox" id="d0Val"></span>
      </div>
      <div class="autoN">도선 수 N: 자동 (현재 <b id="autoNVal">—</b>개, 표시 전용)</div>
    </div>

    <div class="tabPane" id="pane1">
      <div class="sub">도선 수 N을 직접 지정하고, 레일리-좀머펠트 적분을 화면 격자에서
        직접 수행합니다.</div>
      <h2>도선 설정</h2>
      <div class="row">
        <label style="width:48px">반지름 a</label>
        <input type="range" id="a1Slider" min="0.05" max="3" step="0.05" value="0.5">
        <span class="valbox" id="a1Val"></span>
      </div>
      <div class="row">
        <label style="width:48px">간격 d</label>
        <input type="range" id="d1Slider" min="1" max="60" step="0.5" value="10">
        <span class="valbox" id="d1Val"></span>
      </div>
      <div class="row">
        <label style="width:48px">개수 N</label>
        <input type="range" id="n1Slider" min="2" max="60" step="1" value="30">
        <span class="valbox" id="n1Val"></span>
      </div>
    </div>

    <h2>파동 설정</h2>
    <div class="row">
      <label style="width:48px">파장 λ</label>
      <input type="range" id="lamSlider" min="1" max="30" step="0.1" value="12.2">
      <span class="valbox" id="lamVal"></span>
    </div>
    <div class="row">
      <label style="width:48px">진폭 A</label>
      <input type="range" id="ampSlider" min="0" max="2" step="0.05" value="1">
      <span class="valbox" id="ampVal"></span>
    </div>

    <h2>편광 (전기장 방향)</h2>
    <div class="segbtns">
      <button id="polPar" class="active" disabled>E∥wire (평행)</button>
      <button id="polPerp" disabled>E⊥wire (수직)</button>
    </div>
    <div class="legend" id="polLegend">하위헌스-장애물 모형은 스칼라 이론이므로 편광을
      구별하지 못합니다. E∥·E⊥ 결과가 동일합니다.</div>

    <h2>애니메이션</h2>
    <div class="ctrlrow">
      <button class="std" id="playBtn">‖ 일시정지</button>
    </div>
    <div class="row" id="phaseWrap">
      <label style="width:48px">위상</label>
      <input type="range" id="phaseSlider" min="0" max="360" step="1" value="0">
      <span class="valbox" id="phaseVal">0°</span>
    </div>
    <div class="hint" id="phaseHint" style="display:none">
      전자기파는 시간에 따라 진동합니다. <b>위상(0°→360°)</b>은 한 주기 안의 '시각'입니다.
    </div>

    <h2>현재 상태</h2>
    <div class="info" id="infoBox"></div>

    <div class="hint">
      ① 입사파 &nbsp;② 차이장(전체 − 입사) &nbsp;③ 전체장.
      세 칸은 같은 색 스케일이라 ①+②를 눈으로 더하면 ③이 됩니다.
      색: <b>빨강(+E)</b> · 흰(0) · <span style="color:#2f6feb">파랑(−E)</span>.
    </div>
  </div>
</div>
<script src="../shared/floquet-ref.js"></script>
<script src="physics.js"></script>
<script src="verify.js"></script>
<script src="script.js"></script>
<script src="../bridge.js" data-app="huygens"></script>
</body>
</html>
```

- [ ] **Step 2: `huygens/style.css` 를 만든다 (추가분만)**

`../style.css` 를 먼저 `link` 로 읽으므로 여기엔 **덮어쓸 것만** 넣는다.

```css
/* 하위헌스 대조군 앱 — ../style.css 에 얹는 추가분만 */

/* 비활성 편광 버튼: 회색으로 고정 */
.segbtns button[disabled] {
  background: #f0f0f3;
  color: var(--muted);
  border-color: var(--border);
  cursor: not-allowed;
  opacity: .7;
}
.segbtns button[disabled].active {
  background: #e4e4e8;
  color: var(--muted);
  border-color: var(--border);
}

/* 대조군임을 한눈에 구분하는 제목 색 */
#panel h1 { color: #7a1fa0; }

/* 정보란의 에너지 비보존 경고 */
.info .warn { color: #b5651d; }
```

- [ ] **Step 3: 슬라이더 사양이 원본과 같은지 대조한다**

Run:
```bash
cd Faraday && node -e "
const fs=require('fs');
function grab(p){return (fs.readFileSync(p,'utf8').match(/<input type=\"range\"[^>]*>/g)||[])
  .map(s=>s.replace(/\s+/g,' '));}
const a=grab('index.html'), b=grab('huygens/index.html');
a.forEach((s,i)=>console.log((s===b[i]?'같음  ':'다름! ')+s+(s===b[i]?'':'\n      '+b[i])));"
```
Expected: 7개 슬라이더 전부 `같음`.

- [ ] **Step 4: 커밋**

```bash
git add huygens/index.html huygens/style.css
git commit -m "추가: 하위헌스 앱 index.html·style.css (원본과 동일한 id·슬라이더 사양)"
```

---

## Task 9: `huygens/script.js` — DOM · 렌더 · UI

**Files:**
- Create: `Faraday/huygens/script.js`

**Interfaces:**
- Consumes: `window.HuygensPhysics`, `window.HuygensVerify`, `window.FloquetRef`
- Produces: 없음 (IIFE, 전역 노출 없음)

**구조는 원본 `script.js` 를 그대로 따른다.** 다르게 하는 곳만 적는다:

| 항목 | 원본 | 하위헌스 앱 |
|---|---|---|
| 밴드 이름 | `["① 입사파","② 산란파","③ 중첩 (입사 + 산란)"]` | `["① 입사파","② 차이장 (전체 − 입사)","③ 전체장"]` |
| 두 번째 배열 | `scRe/scIm` (산란파) | `diffRe/diffIm` (차이장) |
| `layout.gridW` | 항상 360 | Tab 0 = `GRID_W_INF`, Tab 1 = `GRID_W_FINITE` |
| Tab 0 계산 | Floquet MoM | `analyticDiffGrid` |
| Tab 1 계산 | MoM `solveComplex` | `rsDiffGrid` |
| `tau` | 편광에 따라 1 또는 `min(0.35, 2k²a²)` | `TAU_FOR_POL()` = 항상 1 |
| 도선 과장 | 하드코딩 5 | `WIRE_DRAW_EXAGGERATION` 상수 |
| `selfCheck()` | 인라인 콘솔 로그 | `HuygensVerify.run(env)` 호출 |

**밴드 캡션 (설계 §5 — 구현 판단, 보고 대상).** 설계는 "② 칸 하단 캡션", "②③ 칸 하단
캡션"이라고 적었다. 밴드 제목이 캔버스에 그려지므로 **캡션도 캔버스의 밴드 하단에** 그린다
(제목은 좌측 하단, 캡션은 그 위 줄). 10 px `#6b6b72`. 밴드 폭이 좁아 넘칠 때를 대비해
`ctx.measureText` 로 재고 넘치면 그리지 않는다.

- [ ] **Step 1: `huygens/script.js` 를 만든다 — 상태·레이아웃·recompute**

원본 `script.js` 의 0~6절 구조를 따르되 물리는 전부 `HuygensPhysics` 에 위임한다.

```js
(function () {
  "use strict";

  const P = window.HuygensPhysics;
  const V = window.HuygensVerify;
  const R = window.FloquetRef;

  const C_LIGHT = 2.99792458e8;
  const TWO_PI = Math.PI * 2;
  const VMAX = 1.5;

  const shared = { lam_cm: 12.2, amp: 1.0, playing: true, phase: 0 };
  const tabState = [
    { d_mm: 10, a_mm: 0.5, N: 0 },
    { d_mm: 10, a_mm: 0.5, N: 30 },
  ];
  let activeTab = 0;

  const solver = {
    k: 0, aEff_m: 0, wiresY: [], nS: 0,
    gridW: 0, gridH: 0, Xw: 0, Yw: 0,
    incRe: null, incIm: null, diffRe: null, diffIm: null,
    tau: 1, lastRecomputeMs: 0,
  };
  let transmittance = 0;
  let tInfo = null;   // 정보란에 쓸 부가 정보

  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const offscreen = document.createElement("canvas");
  const offctx = offscreen.getContext("2d");

  const layout = {
    cssW: 0, cssH: 0, marginL: 12, marginR: 12, marginT: 10, marginB: 10,
    gap: 14, bandX: 0, bandW: 0, bandH: 0, bandY: [0, 0, 0],
  };

  const BAND_TITLES = ["① 입사파", "② 차이장 (전체 − 입사)", "③ 전체장"];
  const BAND_CAPTIONS = [
    "",
    "실제 모형의 '산란파'에 대응하는 자리. 이 모형에서는 장애물이 제거한 하위헌스 " +
      "자파(子波)들의 합이며, 도선 왼쪽에는 아무것도 없습니다.",
    "",
  ];
  const WIRE_CAPTION = "도선 굵기는 표시상 " + P.WIRE_DRAW_EXAGGERATION +
    "배 과장 (계산은 실제 a)";

  function recompute() {
    if (!layout.bandW || !layout.bandH) return;
    const t0 = (typeof performance !== "undefined" ? performance.now() : Date.now());

    const ts = tabState[activeTab];
    const lam_m = shared.lam_cm / 100;
    const d_m = ts.d_mm / 1000;
    const aEff_m = P.aEffMm(ts.a_mm, ts.d_mm) / 1000;
    const k = TWO_PI / lam_m;
    const aspect = layout.bandH / layout.bandW;
    const gridW = activeTab === 0 ? P.GRID_W_INF : P.GRID_W_FINITE;
    const g = P.gridGeom(gridW, aspect);

    let N;
    if (activeTab === 0) {
      // 표시 전용 — 계산에 N 이 들어가지 않는다 (설계 §4-2)
      N = Math.min(P.N_MAX_INF, Math.max(4, Math.floor(2 * g.Yw / d_m)));
      ts.N = N;
      const el = document.getElementById("autoNVal");
      if (el) el.textContent = N;
    } else {
      N = ts.N;
    }
    const wiresY = P.wireYs(N, d_m);
    const nS = P.nSampleFor(aEff_m, lam_m, g.dx_m);

    const n = g.gridW * g.gridH;
    const incRe = new Float32Array(n), incIm = new Float32Array(n);
    for (let gj = 0; gj < g.gridH; gj++) {
      for (let gi = 0; gi < g.gridW; gi++) {
        const wx = -g.Xw + (gi + 0.5) * g.dx_m;
        const idx = gj * g.gridW + gi;
        const ph = k * wx;
        incRe[idx] = Math.cos(ph); incIm[idx] = Math.sin(ph);
      }
    }

    const D = activeTab === 0
      ? P.analyticDiffGrid(g, k, d_m, aEff_m)
      : P.rsDiffGrid(g, k, wiresY, aEff_m, nS, P.USE_Y_SYMMETRY);

    Object.assign(solver, {
      k: k, aEff_m: aEff_m, wiresY: wiresY, nS: nS,
      gridW: g.gridW, gridH: g.gridH, Xw: g.Xw, Yw: g.Yw,
      incRe: incRe, incIm: incIm, diffRe: D.re, diffIm: D.im,
      tau: P.TAU_FOR_POL(true),
    });

    if (activeTab === 0) {
      const r = P.T_inf_huygens(shared.lam_cm, ts.d_mm, ts.a_mm);
      transmittance = r.T;
      tInfo = { orders: r.orders, ref: R.T_inf_grid(shared.lam_cm, ts.d_mm, ts.a_mm).T };
    } else {
      transmittance = P.T_fin_huygens(shared.lam_cm, ts.d_mm, ts.a_mm, N);
      tInfo = null;
    }

    solver.lastRecomputeMs =
      (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
    updateInfo();
  }
```

- [ ] **Step 2: 렌더 (`drawFrame`·`drawOverlay`) 를 쓴다**

원본의 `colorFor`·`drawFrame`·`worldToBand`·`drawOverlay` 를 그대로 옮기되
`solver.scRe/scIm` → `solver.diffRe/diffIm`, 도선 과장 `5` → `P.WIRE_DRAW_EXAGGERATION`,
편광 표시기(`drawPolIndicator`) 호출은 **삭제**한다(편광 개념이 없음). 밴드 하단 캡션을
`drawOverlay` 끝에 추가한다:

```js
    // 밴드 제목 (좌측 하단)
    ctx.font = "bold 13px sans-serif"; ctx.textAlign = "left";
    ctx.fillStyle = "#10193a";
    ctx.fillText(BAND_TITLES[band], bx + 10, by + bh - 10);

    // 밴드 하단 캡션 (제목 위 줄) — 넘치면 그리지 않는다
    ctx.font = "10px sans-serif"; ctx.fillStyle = "#6b6b72";
    const caps = [];
    if (BAND_CAPTIONS[band]) caps.push(BAND_CAPTIONS[band]);
    if (band !== 0) caps.push(WIRE_CAPTION);
    for (let ci = 0; ci < caps.length; ci++) {
      const txt = caps[caps.length - 1 - ci];
      if (ctx.measureText(txt).width > bw - 20) continue;
      ctx.fillText(txt, bx + 10, by + bh - 26 - ci * 13);
    }
```

- [ ] **Step 3: 정보란 (`updateInfo`) 을 쓴다 (설계 §5)**

```js
  function updateInfo() {
    const ts = tabState[activeTab];
    const lam_m = shared.lam_cm / 100;
    const dlam = (ts.d_mm / 1000) / lam_m;
    const f_GHz = C_LIGHT / lam_m / 1e9;
    const aEff = P.aEffMm(ts.a_mm, ts.d_mm);
    const head =
      `[${activeTab === 0 ? "무한 배열" : "유한 배열"}] &nbsp;N = <b>${ts.N}` +
      `${activeTab === 0 ? " (표시 전용)" : ""}</b><br>` +
      `파장 λ = <b>${shared.lam_cm.toFixed(1)} cm</b> &nbsp;(f ≈ <b>${f_GHz.toFixed(2)} GHz</b>)<br>` +
      `간격 d = <b>${(ts.d_mm / 10).toFixed(2)} cm</b> · 반지름 a = <b>${(aEff / 10).toFixed(3)} cm</b><br>` +
      `<b>d/λ = ${dlam.toFixed(3)}</b><br>`;

    let body;
    if (activeTab === 0) {
      const byAbs = {};
      (tInfo.orders || []).forEach(function (o) {
        const am = Math.abs(o.m);
        if (byAbs[am] === undefined) byAbs[am] = o.Tm;
      });
      const parts = Object.keys(byAbs).map(Number).sort(function (x, y) { return x - y; })
        .map(function (am) {
          const p = (byAbs[am] * 100).toFixed(1);
          return am === 0 ? `m=0: ${p}%` : `m=±${am}: 각 ${p}%`;
        });
      body =
        `전력 투과율 <b>T = ${(transmittance * 100).toFixed(1)} %</b>` +
        `<br>전파차수 <b>${(tInfo.orders || []).length}개</b> &nbsp;· &nbsp;${parts.join(", ")}` +
        `<br><span class="warn">R = 0 % (이 모형에는 반사가 없음) → T + R ≠ 1 : 에너지 비보존</span>` +
        `<br>참고 — 동일 조건 실제 모형(Floquet) T = <b>${(tInfo.ref * 100).toFixed(1)} %</b>`;
    } else {
      body =
        `전력 투과율 <b>T = ${(transmittance * 100).toFixed(1)} %</b>` +
        `<br><span style="font-size:11px">측정 정의: x = 30 mm, 측정창 반높이 22.5 mm, ` +
        `41 표본 평균 |E|², 도선당 적분 표본 ${P.T_NS_FIXED} 고정</span>`;
    }
    document.getElementById("infoBox").innerHTML = head + body;
  }
```

- [ ] **Step 4: UI 바인딩·애니메이션 루프·시작부를 쓴다**

원본 9~10절을 그대로 옮기되 **편광 버튼 리스너는 달지 않는다**(`disabled` 이므로). 시작부:

```js
  syncLabels();
  window.addEventListener("resize", resize);
  resize();          // layout 확정 + recompute + drawFrame
  runVerification(); // 같은 verify.js 를 브라우저에서 실행
  recompute();       // 검증이 상태를 건드렸을 수 있으므로 복원
  drawFrame();
  requestAnimationFrame(loop);

  // 판정은 verify.js 한 곳에만 있다. 여기서는 실측 env 를 넣어 부르기만 한다.
  function runVerification() {
    const saved = { tab: activeTab, lam: shared.lam_cm, d: tabState[1].d_mm,
                    a: tabState[1].a_mm, N: tabState[1].N };
    // 항목 10 용 최악 조건 recompute() 실측 — λ=1cm, d=10mm, a=3mm, N=60, Tab 1
    activeTab = 1;
    shared.lam_cm = 1; tabState[1].d_mm = 10; tabState[1].a_mm = 3; tabState[1].N = 60;
    recompute();
    const worstMs = solver.lastRecomputeMs;
    activeTab = saved.tab; shared.lam_cm = saved.lam;
    tabState[1].d_mm = saved.d; tabState[1].a_mm = saved.a; tabState[1].N = saved.N;

    const out = V.run({
      label: "브라우저 실측",
      aspect: layout.bandH / layout.bandW,
      cssW: layout.cssW, cssH: layout.cssH,
      recomputeMs: worstMs,
      perfOnly: false,
    });
    out.lines.forEach(function (l) { console.log(l); });
    console.log(out.pass ? "[검증] 전 항목 PASS" : "[검증] FAIL 항목 있음");
  }
})();
```

- [ ] **Step 5: 브라우저에서 확인한다**

```bash
cd Faraday && npx serve . &
```
`http://localhost:3000/huygens/` 를 열고 콘솔을 본다.
Expected: `[검증] 0.` ~ `[검증] 10.` 전부 PASS, 에러 0건. 화면에 3밴드가 그려지고
② 칸의 `x<0` 영역이 완전한 흰색.

- [ ] **Step 6: 커밋**

```bash
git add huygens/script.js
git commit -m "추가: 하위헌스 앱 script.js (DOM·렌더·UI, 판정은 verify.js 위임)"
```

---

## Task 10: `bridge.js` + 원본 `index.html` 한 줄 추가

**Files:**
- Create: `Faraday/bridge.js`
- Modify: `Faraday/index.html` (`</body>` 직전 **1줄만**)

**왜 Phase 1 인가.** Phase 1 완료 조건에 `git diff main -- index.html style.css script.js`
결과 확인이 들어 있고, 그 diff 가 정확히 이 한 줄이어야 하기 때문이다. `bridge.js` 의
실제 사용처(비교 페이지)는 Phase 2 다.

**설계 §7 에서 반드시 지킬 것**

- 기존 `script.js` 는 IIFE 라 내부 상태에 외부 접근이 불가능하다. **DOM 이벤트로만** 제어한다.
  값 설정 후 `new Event("input", {bubbles:true})` 또는 `click()` 을 발생시킨다.
- **T 는 보고하지 않는다.** 원본 프롬프트의 `MutationObserver` + `/T\s*=\s*([\d.]+)\s*%/`
  정규식 파싱은 **전부 넣지 않는다** (하단 정량 패널이 iframe 값을 쓰지 않으므로 불필요).
- 값 설정 순서: **탭 전환 → 탭별 슬라이더(a, d, N) → 공유 슬라이더(λ) → 재생/위상.**
  기존 코드에 60 ms 디바운스가 있으므로 상태 회신 전 **120 ms 대기**한다.
- **편광을 매번 명시적으로 E∥로 고정한다** — `#polPar` 를 `click()` 한다. 기본값이 E∥ 이지만
  의존하지 않는다. (하위헌스 앱에서는 `disabled` 라 `click()` 이 무시되므로 안전하다.)
- `?embed=1` 은 `#panel { display:none }` 을 **런타임 스타일 주입**으로 처리한다
  (CSS 파일 수정 아님). 주입 **직후 `window.dispatchEvent(new Event("resize"))` 를 반드시
  호출한다** — 기존 `resize()` 는 `window.resize` 로만 불리므로 없으면 캔버스 내부 해상도가
  옛 크기로 남는다.

- [ ] **Step 1: `bridge.js` 를 만든다**

```js
// 두 앱(원본 격자 모형 · 하위헌스 대조군)이 공유하는 부모↔iframe 다리.
// 기존 script.js 는 IIFE 라 내부 상태에 접근할 수 없으므로 DOM 이벤트로만 제어한다.
// 이 방식이면 script.js 를 0줄 수정한다.
//
// 프로토콜
//   부모 → iframe : { type:"setParams", lam_cm, a_mm, d_mm, N, tab, playing, phase_deg }
//                   { type:"requestState" }
//   iframe → 부모 : { type:"state", app:"grid"|"huygens", lam_cm, d_mm, a_mm, N, tab }
//
// T 는 보고하지 않는다. 비교 페이지의 하단 정량 패널이 iframe 값을 쓰지 않기 때문이다.
(function () {
  "use strict";

  const APP = (document.currentScript && document.currentScript.dataset.app) || "grid";
  const SETTLE_MS = 120;   // 기존 script.js 의 60 ms 디바운스보다 넉넉하게

  function $(id) { return document.getElementById(id); }

  function fire(el, type) {
    if (!el) return;
    el.dispatchEvent(new Event(type, { bubbles: true }));
  }

  function setSlider(id, value) {
    const el = $(id);
    if (!el || value === undefined || value === null) return;
    el.value = String(value);
    fire(el, "input");
  }

  function setTab(tab) {
    if (tab === undefined || tab === null) return;
    const btns = document.querySelectorAll(".tabBtn");
    const btn = btns[tab];
    if (btn && !btn.classList.contains("active")) btn.click();
  }

  function currentTab() {
    const btns = document.querySelectorAll(".tabBtn");
    for (let i = 0; i < btns.length; i++) if (btns[i].classList.contains("active")) return i;
    return 0;
  }

  function applyParams(m) {
    // 순서가 중요하다: 탭 전환 → 탭별 슬라이더 → 공유 슬라이더 → 재생/위상
    setTab(m.tab);
    const t = (m.tab === undefined || m.tab === null) ? currentTab() : m.tab;
    if (t === 0) {
      setSlider("a0Slider", m.a_mm);
      setSlider("d0Slider", m.d_mm);
    } else {
      setSlider("a1Slider", m.a_mm);
      setSlider("d1Slider", m.d_mm);
      setSlider("n1Slider", m.N);
    }
    setSlider("lamSlider", m.lam_cm);

    // 편광은 매번 명시적으로 E∥ 로 고정한다 (기본값에 의존하지 않는다).
    // 하위헌스 앱에서는 disabled 라 click() 이 무시된다.
    const par = $("polPar");
    if (par && !par.disabled && !par.classList.contains("active")) par.click();

    if (m.playing !== undefined && m.playing !== null) {
      const btn = $("playBtn");
      const nowPlaying = btn && btn.textContent.indexOf("일시정지") !== -1;
      if (btn && nowPlaying !== m.playing) btn.click();
    }
    if (m.phase_deg !== undefined && m.phase_deg !== null) {
      setSlider("phaseSlider", m.phase_deg);
    }
  }

  function readState() {
    const t = currentTab();
    const a = $(t === 0 ? "a0Slider" : "a1Slider");
    const d = $(t === 0 ? "d0Slider" : "d1Slider");
    const n = $("n1Slider");
    return {
      type: "state", app: APP,
      lam_cm: parseFloat(($("lamSlider") || {}).value),
      d_mm: d ? parseFloat(d.value) : null,
      a_mm: a ? parseFloat(a.value) : null,
      N: (t === 1 && n) ? parseInt(n.value, 10) : null,
      tab: t,
    };
  }

  function reply(src, origin) {
    if (!src) return;
    src.postMessage(readState(), origin || "*");
  }

  window.addEventListener("message", function (ev) {
    const m = ev.data;
    if (!m || typeof m !== "object") return;
    if (m.type === "setParams") {
      applyParams(m);
      setTimeout(function () { reply(ev.source, ev.origin); }, SETTLE_MS);
    } else if (m.type === "requestState") {
      reply(ev.source, ev.origin);
    }
  });

  // ?embed=1 : 패널을 숨겨 캔버스만 보이게 한다. CSS 파일은 건드리지 않는다.
  if (/[?&]embed=1(&|$)/.test(location.search)) {
    const st = document.createElement("style");
    st.textContent = "#panel { display:none !important; }";
    document.head.appendChild(st);
    // 기존 resize() 는 window.resize 로만 불린다. 이 줄이 없으면 캔버스 내부 해상도가
    // 패널이 있던 시절 크기로 남는다.
    window.dispatchEvent(new Event("resize"));
  }
})();
```

- [ ] **Step 2: 원본 `index.html` 에 한 줄만 추가한다**

`Faraday/index.html` 115행 `<script src="script.js"></script>` **바로 다음 줄**에 넣는다:

```html
<script src="bridge.js"></script>
```

- [ ] **Step 3: diff 가 정확히 한 줄인지 확인한다**

Run: `cd Faraday && git diff main -- index.html style.css script.js`
Expected: `index.html` 에 `+<script src="bridge.js"></script>` 한 줄만. `style.css` 와
`script.js` 는 출력 없음. **이 출력을 그대로 완료 보고에 넣는다.**

- [ ] **Step 4: 원본 앱 회귀가 없는지 확인한다**

`http://localhost:3000/` 을 열고 콘솔을 본다.
Expected: 기존 `[검증]` 출력이 작업 전과 동일, 에러 0건, 화면 정상. `?embed=1` 을 붙이면
패널이 사라지고 캔버스가 전폭으로 다시 그려진다.

- [ ] **Step 5: 커밋**

```bash
git add bridge.js index.html
git commit -m "추가: bridge.js (postMessage↔DOM 이벤트) + index.html 에 script 태그 1줄"
```

---

## Task 11: 브라우저 실측으로 `GRID_W_FINITE` 확정 + `HANDOFF.md`

**Files:**
- Modify: `Faraday/huygens/physics.js` (필요할 때만 `GRID_W_FINITE` 값 하나)
- Create: `Faraday/HANDOFF.md`

**설계 §9-3 절차를 그대로 따른다. 재설계하지 않는다.**

1. `GRID_W_FINITE = 240` 으로 구현되어 있다.
2. `verify.js` 항목 10(브라우저 내 최악 조건 `recompute()` 시간)을 먼저 돌린다.
3. **300 ms 를 넘으면 200 으로 한 단계 더 낮춘 뒤 재측정**한다.
4. **재설계하지 않는다.** `gridW` 만 조정한다.
5. Node 값과 브라우저 값을 **나란히 보고**한다.

Tab 0 은 해석급수이므로 이 절차의 대상이 아니며 `GRID_W_INF = 360` 을 유지한다.

- [ ] **Step 1: 브라우저 항목 10 을 읽는다**

`http://localhost:3000/huygens/` 콘솔에서 `[검증] 10.` 줄을 읽는다.
Expected: `NNN ms · 브라우저 recompute() 실측 (기준 <300 ms)`

- [ ] **Step 2: 300 ms 를 넘으면 값만 낮춘다**

`physics.js` 의 `const GRID_W_FINITE = 240;` → `200` 으로 바꾸고 새로고침해 재측정한다.
그 외에는 아무것도 바꾸지 않는다. 200 으로도 넘으면 **거기서 멈추고 보고**한다.

- [ ] **Step 3: 항목 0 의 환경 값을 그대로 받아 적는다**

콘솔의 `[검증] 0. 환경 기록` 블록 전문을 복사한다. `HANDOFF.md` §6 에 그대로 붙인다.

- [ ] **Step 4: `HANDOFF.md` 를 만든다 (설계 §14 의 7개 항목)**

`Faraday/HANDOFF.md` 에 다음 순서로 쓴다. **§14 의 번호를 그대로 쓴다.**

1. **하위헌스-장애물 모형의 정식화** — 바비네 뒤집기, RS-1종, `HUYGENS_SIGN = −1` 의 유도
   (`physics.js` 머리 주석과 같은 내용)
2. **이 모형이 표현하지 못하는 것** — 반사(`R = 0`), 편광 의존성, 에너지 보존(`T + R ≠ 1`)
3. **Tab 0 = 해석급수 / Tab 1 = 수치 적분** 의 이원 구조와 그 이유
   (유한개 도선만 합산하면 가장자리 회절이 화면에 들어와 정보란의 해석식 T 와 그림이 서로
   다른 물리가 된다. 이 설계로 두 앱의 탭 의미가 일대일 대응한다.)
4. **§11 참고 수치표** (무한·유한 양쪽) — 설계 문서에서 그대로 옮긴다
5. **§12 토글 목록과 기본값** — `HUYGENS_SIGN(-1, 고정)`, `HUYGENS_M(200)`,
   `GRID_W_FINITE(확정값)`, `USE_Y_SYMMETRY(true)`, `WIRE_DRAW_EXAGGERATION(5)`,
   `VERIFY_N_ODD(401)`, `EVANESCENT_EPS(1e-7)`
6. **논문 그림 캡처 시의 환경 값** — 항목 0 출력 전문 (캔버스 CSS 크기, `gridW`, `gridH`,
   `Δx`, `nS`, `Δ'`)
   - `T_fin_huygens` 는 여기 적힌 화면 렌더용 `nS` 가 아니라 **`nS = 64` 고정**을 쓴다 (§8-3)
6-1. **`VERIFY_N_ODD = 401` 채택 근거** — Task 5 Step 4 에서 적어 둔 401↔801 배증 시험의
   최대 상대편차 실측값
7. **Rayleigh anomaly** — 논문에 쓸 소재
   - `d/λ` 가 정수일 때 `κ_m = 0` 인 **스치는 차수**가 생긴다. 그 파는 스크린을 따라
     진행하므로 먼 도선의 기여가 거리에 따라 줄지 않는다.
   - 그래서 **유한 배열이 무한 배열로 수렴하지 않는다.** 실측: `d/λ = 3.000`(λ=1 cm,
     d=30 mm)에서 상대오차가 `N=101 → 8.3e-2`, `N=401 → 4.2e-2`, `N=1001 → 2.6e-2`,
     `N=3001 → 1.5e-2` 로 머문다.
   - 반면 `d/λ = 2.5`(λ=1.2 cm)는 `N=101` 에서 이미 `3.6e-4` 로 수렴한다.
   - 그래서 검증 4번의 다차수 조건을 λ=1 cm 에서 **λ=1.2 cm 로 교체**했다. 원래 조건은
     T 해석식 검증(§10-1 7번)에는 그대로 남는다.

끝에 **실행 방법** 절을 덧붙인다:

```markdown
## 실행 방법

로컬 서버가 필요하다. `file://` 로 열면 Phase 2 의 iframe 통신이 막힌다.

    npx serve .
    http://localhost:3000/           원본 격자 모형
    http://localhost:3000/huygens/   하위헌스 대조군

브라우저 없이 검증만:

    node huygens/verify.js          §10-1 항목 0~10
    node huygens/verify.js --perf   항목 0·10 만 (성능은 반드시 이 명령으로 — 프로세스 격리)
    node shared/floquet-ref.test.js §11 표 T(실제, Floquet) 재현
```

- [ ] **Step 5: 최종 확인 3종을 다시 돌린다**

```bash
cd Faraday && node huygens/verify.js && node shared/floquet-ref.test.js && \
  node huygens/verify.js --perf && git diff main -- index.html style.css script.js
```
Expected: 앞의 셋 전부 종료코드 0, diff 는 한 줄.

- [ ] **Step 6: 커밋**

```bash
git add huygens/physics.js HANDOFF.md
git commit -m "문서: HANDOFF.md (정식화·한계·토글·캡처 환경값·401 채택 근거·Rayleigh anomaly)"
```

---

## Phase 1 완료 보고 (인계 문서 §6) — 이 5개를 보고한 뒤 **반드시 멈춘다**

**Phase 2(비교 페이지)로 넘어가지 않는다. `compare/` 4개 파일은 손대지 않는다.**

- [ ] 1. `verify.js` 콘솔 출력 **전문** (항목 0~10 PASS/FAIL)
- [ ] 2. 브라우저 실측 `recompute()` 소요시간, **Node 값과 나란히**
       (Node 값은 `--perf` 격리 프로세스 3회 중 최소값)
- [ ] 3. 캔버스 CSS 크기, `gridW`, `gridH`, `Δx[mm]`, `nS`, `Δ'[mm]` 실효값 (항목 0 출력)
- [ ] 4. `git diff main -- index.html style.css script.js` 결과
       (bridge.js script 태그 1줄 외의 변경이 없어야 함 — **`master` 가 아니라 `main`**)
- [ ] 5. 커밋 해시

추가로 함께 보고할 것 (사용자 결정에 따라 완료 조건에 포함):

- [ ] 6. Node 테스트 출력 전문 — `node huygens/verify.js` 와 `node shared/floquet-ref.test.js`

---

## 자체 점검 (계획 작성자 기록)

**설계 문서 대응표**

| 설계 절 | 담당 과제 |
|---|---|
| §2 절대 준수 사항 | Global Constraints · Task 10 |
| §3 파일 구조 | 파일 구조 절 (§3 4개 파일 → 5개, 사용자 승인) |
| §4-1 부호·경사인자·베셀 | Task 1 · Task 4 |
| §4-2 Tab 0 해석급수 | Task 3 |
| §4-3 Tab 1 수치 적분 | Task 4 |
| §4-4 T 두 정의 | Task 2(무한) · Task 5(유한) |
| §5 UI | Task 8 · Task 9 |
| §6 floquet-ref | Task 7 |
| §7 bridge | Task 10 |
| §8 비교 페이지 | **Phase 2 — 범위 밖** |
| §9 성능 | Task 6 · Task 11 |
| §10-1 검증 0~10 | Task 1~6 |
| §10-2 Playwright | 1·2·3·9 는 Task 9·10 에서 브라우저 육안·콘솔로 대체 확인. 4~8 은 `compare/` 의존이라 **Phase 2** |
| §10-3 Node 테스트 | Task 1~7 (`verify.js` 이중 가드 + `floquet-ref.test.js`) |
| §11 참고 수치 | Task 2 항목 7 · Task 7 |
| §12 토글 목록 | Task 1 상수 블록 · `HANDOFF.md` |
| §13 산출물 1·3·4·5·6·7 | Task 7~11 (산출물 2 `compare/` 는 Phase 2) |
| §14 HANDOFF | Task 11 |

**임의로 정한 것 (설계 문서에 없어 판단한 것 — 완료 보고에서 언급할 것)**

1. **영역 대조의 상대오차 정의** = `|Δ| / max|E_해석|`. 점별 나눗셈은 마디에서 발산한다.
   설계의 배증 시험이 이미 같은 정규화를 쓰므로 통일했다. (Task 5)
2. **밴드 캡션을 캔버스에 그린다.** 설계 §5 의 "칸 하단 캡션" 을 밴드 제목과 같은 층으로
   읽었다. 폭이 모자라면 그리지 않는다. (Task 9)
3. **Node 기본 기하** `aspect = 113/360`. 설계 §9-1 실측 창(360→113, 240→75)을 재현하는
   값이다. 브라우저에서는 실측 `aspect` 를 넣으므로 이 값은 Node 전용이다. (Task 1)
4. **`shared/floquet-ref.test.js` 를 따로 둔다.** `verify.js` 는 사용자 지시대로
   `physics.js` 에만 의존해야 하므로, 대상 모듈이 다른 검사를 같은 파일에 넣지 않았다.
   판정 중복이 아니다.
5. **`bridge.js` 의 앱 식별**을 `<script src="../bridge.js" data-app="huygens">` 의
   `dataset` 으로 한다. 원본 `index.html` 은 한 줄만 추가할 수 있어 속성 없이 기본값
   `"grid"` 가 된다.

