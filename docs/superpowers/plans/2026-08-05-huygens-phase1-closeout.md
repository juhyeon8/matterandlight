# 하위헌스 Phase 1 마무리 계획

> **에이전트 작업자용:** `superpowers:executing-plans` 로 과제 단위 실행한다.
> 각 단계는 체크박스(`- [ ]`)로 추적한다.

**목표:** 검토 지적 2건(항목 2의 창 의존성, 스크래치 인자의 순수성 근거)을 처리하고,
구현·설계 문서·계획서를 커밋해 Phase 1 을 닫는다.

**구조:** 판정은 `huygens/verify.js` 한 곳에만 둔다. 물리적으로 실재하는 것을 판정에서
빼야 할 때는 **삭제하지 않고 [기록]으로 강등**한다 — Phase 1 에서 세 번 쓴 방식이다
(근거리 표본 `nS`, 무효한 성능 측정, 그리고 이번의 소멸파 국소 교란).

**기술 스택:** 바닐라 JS, Node ≥ 18 (`assert`), 로컬 서버 `npx serve .`

---

## 기준 문서

- **설계 문서(유일한 기준)**: `docs/superpowers/specs/2026-08-05-huygens-obstacle-design.md`
- **선행 계획서**: `docs/superpowers/plans/2026-08-05-huygens-obstacle-phase1.md`
- **직전 구현 커밋(Faraday)**: `8275e3e`

## Global Constraints

- 작업 저장소 `Faraday/`, 브랜치 `feature/huygens-obstacle`, 기본 브랜치는 **`main`**
- **원본 파일 무수정** — `index.html` 의 `<script src="bridge.js"></script>` 한 줄 외에
  `index.html`·`style.css`·`script.js` 를 건드리지 않는다
- **`physics.js` 는 DOM 접근 0, 모듈 전역 상태 0, 순수 함수만** (설계 §3-1)
- **`verify.js` 는 `physics.js` 에만 의존하고 DOM 을 만지지 않는다**
- UI 문구·주석·콘솔 출력은 **한국어**
- 성능 측정은 **조건별 프로세스 격리** (설계 §9-4)
- 커밋 메시지 끝에 `Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>`
- **Phase 2(`compare/`)는 손대지 않는다**

## 지시 해석 하나 — 보고 대상

지시는 "항목 2를 `0 < x ≤ 30 mm` 로 한정"이었으나, **그것만으로는 항목 2가 달라지지 않는다.**
항목 4와 달리 항목 2의 최댓값은 먼 x 가 아니라 **최근접 열 `x = Δx/2`** 에서 나오고,
그 열은 30 mm 안에 있다. 실측(`a = 0.001 mm`, 전체 vs `x ≤ 30 mm`):

| aspect | 전체 | `x ≤ 30 mm` | 최근접 열 제외 | 최댓값 위치 |
|---|---|---|---|---|
| 0.167 (실제 창) | 4.14e-4 | 4.14e-4 | 2.23e-4 | x = 1.50 mm (최근접) |
| 0.314 (Node 기본) | 8.17e-4 | 8.17e-4 | 3.15e-4 | x = 0.80 mm (최근접) |
| 0.440 | **1.12e-3** | **1.12e-3** | 4.08e-4 | x = 0.57 mm (최근접) |

지시의 **목표**("판정이 창 크기에 좌우되면 안 된다" + "근거리 물리를 사라지게 하지 마라")는
**최근접 열을 판정에서 빼고 기록으로 남길 때** 달성된다. 지시의 문구("최근접 열까지
포함했을 때의 실측 편차를 나란히 출력")도 판정 영역이 최근접 열을 **제외**함을 전제한다.

따라서 판정 영역을 **`Δx < x ≤ 30 mm`(최근접 열을 뺀 측정면까지)** 로 정한다.
`x ≤ 30 mm` 상한은 지시대로 유지한다.

---

## Task 1: 항목 2 — 판정 영역 한정 + 최근접 열 기록

**Files:**
- Modify: `Faraday/huygens/verify.js` (`check2`)
- Modify: `docs/superpowers/specs/2026-08-05-huygens-obstacle-design.md` (§10-1 2번, §15)

**Interfaces:**
- Consumes: `P.analyticDiffGrid`, `P.rsDiffGrid`, `P.cellX`, `P.T_MEAS_X`, `P.gridGeom`
- Produces: `check2(env)` 가 `{no:2, pass, detail}` 을 돌려주되, `detail` 에 판정값과
  **[기록] 최근접 열 편차**를 나란히 담는다

- [ ] **Step 1: 판정이 최근접 열 제외로 바뀌는지 확인할 임시 측정**

Run:
```bash
cd Faraday && node -e "
const P=require('./huygens/physics.js');
const g=P.gridGeom(P.GRID_W_INF,0.440);
const F=P.analyticDiffGrid(g,P.TWO_PI/0.122,0.010,0.000001);
let all=0,ex=0;
for(let gj=0;gj<g.gridH;gj++)for(let gi=0;gi<g.gridW;gi++){
  const wx=P.cellX(gi,g); if(wx<=0||wx>P.T_MEAS_X)continue;
  const v=Math.hypot(F.re[gj*g.gridW+gi],F.im[gj*g.gridW+gi]);
  all=Math.max(all,v); if(wx>g.dx_m)ex=Math.max(ex,v);}
console.log('aspect=0.440  최근접 포함 '+all.toExponential(2)+'  제외 '+ex.toExponential(2));"
```
Expected: `최근접 포함 1.12e-3  제외 4.08e-4` — 포함하면 기준 `1e-3` 초과, 제외하면 통과.

- [ ] **Step 2: `check2` 를 고쳐 쓴다**

`verify.js` 의 `check2` 를 통째로 아래로 바꾼다.

```js
  // ── 항목 2. a → 0 이면 차이장이 0 ──────────────────────────────────
  // a = 0 을 그대로 쓰면 자명하게 통과한다 — Tab 0 은 t_m = δ_{m0} 이라 급수가 통째로
  // 사라지고, Tab 1 은 적분 폭이 0 이라 조기 반환된다. 즉 적분 경로가 한 번도 안 돈다.
  // a = 0.001 mm 로 두어 두 경로가 실제로 돌게 한다.
  //
  // 판정 영역은 Δx < x ≤ 30 mm (최근접 열을 뺀 측정면까지)다.
  // 최근접 열 x = Δx/2 는 창 크기에 따라 도선 평면에 얼마나 가까워지는지가 달라져
  // (실측 aspect 0.167/0.314/0.440 → 1.50/0.80/0.57 mm) 소멸파 합이 그만큼 커진다.
  // 그 열로 판정하면 판정 정밀도가 창 크기에 좌우된다 — §10-1 4번에서 x 범위와 nS 를
  // 창과 무관하게 만든 것과 같은 이유다.
  //
  // 다만 여기서 잘라내는 것은 오차가 아니라 물리다. a = 0.001 mm 에서도 도선 평면
  // 바로 뒤에는 소멸파에 의한 국소 교란이 실제로 존재한다. 판정에서 뺄 뿐 사라지게
  // 하지 않는다 — 최근접 열을 포함한 편차를 [기록]으로 함께 출력한다.
  const A_TINY_MM = 0.001;
  function check2(env) {
    const out = [];
    let worstJudged = 0, worstAll = 0;

    [["Tab0 해석급수", P.GRID_W_INF], ["Tab1 RS적분", P.GRID_W_FINITE]].forEach(function (t) {
      const s = setup(env, t[1], 12.2, 10, A_TINY_MM, 30);
      const F = (t[1] === P.GRID_W_INF)
        ? P.analyticDiffGrid(s.g, s.k, s.d_m, s.a_m)
        : P.rsDiffGrid(s.g, s.k, s.wiresY, s.a_m, s.nS, P.USE_Y_SYMMETRY);
      let judged = 0, all = 0;
      for (let gj = 0; gj < s.g.gridH; gj++) {
        for (let gi = 0; gi < s.g.gridW; gi++) {
          const wx = P.cellX(gi, s.g);
          if (wx <= 0 || wx > P.T_MEAS_X) continue;
          const v = Math.hypot(F.re[gj * s.g.gridW + gi], F.im[gj * s.g.gridW + gi]);
          if (v > all) all = v;
          if (wx > s.g.dx_m && v > judged) judged = v;   // 최근접 열 제외
        }
      }
      if (judged > worstJudged) worstJudged = judged;
      if (all > worstAll) worstAll = all;
      out.push(t[0] + " 판정 " + fmt(judged) + " · 최근접 열(x=" +
        (s.g.dx_m / 2 * 1000).toFixed(2) + "mm) 포함 " + fmt(all));
    });

    return {
      no: 2, name: "a→0 (a=" + A_TINY_MM + "mm) → |③−①| ≈ 0",
      pass: worstJudged < 1e-3,
      detail: "판정 " + fmt(worstJudged) + " (기준 <1e-3·A)\n" +
        "        판정 영역 Δx < x ≤ " + (P.T_MEAS_X * 1000).toFixed(0) +
        "mm(최근접 열을 뺀 측정면까지) · 적분 경로가 실제로 도는 조건\n        " +
        out.join("\n        ") +
        "\n        [기록·판정 아님] 최근접 열까지 포함하면 " + fmt(worstAll) + ".\n" +
        "        이는 구현 오차가 아니라 도선 평면 바로 뒤 소멸파의 실재를 반영한 값이다.",
    };
  }
```

- [ ] **Step 3: Node 에서 통과를 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: 항목 2 PASS. `판정 3.15e-4` 근처, `[기록] … 8.17e-4` 근처 (Node 기본 aspect).

- [ ] **Step 4: 창 크기에 무관해졌는지 확인한다**

Run:
```bash
cd Faraday && node -e "
const V=require('./huygens/verify.js');
[0.167,0.314,0.350,0.400,0.440,0.450,0.500].forEach(a=>{
  const r=V.run({label:'',aspect:a}).results.find(x=>x.no===2);
  console.log('aspect='+a.toFixed(3)+' '+(r.pass?'PASS':'FAIL')+'  '+r.detail.split('\n')[0]);});"
```
Expected: 7개 aspect 전부 PASS. 이전에 FAIL 이던 `0.440` 포함.

- [ ] **Step 5: 설계 문서 §10-1 2번을 갱신한다**

기존의 `2. **a = 0.001 mm** 로 두고 …` 블록 전체를 아래로 바꾼다.

````markdown
2. **`a = 0.001 mm`** 로 두고 **`Δx < x ≤ 30 mm`**(최근접 열을 뺀 측정면까지)에서
   `max|③ − ①| < 1e-3 · A` (2026-08-05 갱신)

   > 원안의 `a = 0` 은 **자명하게 통과한다.** Tab 0 은 `t_m = δ_{m0}` 이라 급수가 통째로
   > 사라지고, Tab 1 은 적분 폭이 0 이라 조기 반환된다 — 적분 경로가 한 번도 돌지 않는다.
   >
   > **판정 영역에서 최근접 열을 뺀다.** `x = Δx/2` 는 창 크기에 따라 도선 평면에
   > 얼마나 가까워지는지가 달라지고(실측 `aspect` 0.167 / 0.314 / 0.440 →
   > 1.50 / 0.80 / 0.57 mm) 소멸파 합이 그만큼 커진다. 그 열로 판정하면 판정 정밀도가
   > 창 크기에 좌우된다 — §10-1 4번에서 x 범위와 `nS` 를 창과 무관하게 만든 것과 같은
   > 이유다. `x ≤ 30 mm` 상한만으로는 부족하다: 최댓값이 언제나 최근접 열에서 나오므로
   > 상한을 걸어도 값이 변하지 않는다(실측 — 아래 §15-13).
   >
   > **잘라내되 사라지게 하지 않는다.** 여기서 판정에서 빼는 것은 오차가 아니라
   > **물리**다. `a = 0.001 mm` 에서도 도선 평면 바로 뒤에는 소멸파에 의한 국소 교란이
   > 실제로 존재한다. **최근접 열까지 포함한 편차를 [기록]으로 함께 출력한다**
   > (판정 아님).
````

- [ ] **Step 6: 설계 문서 §15 에 근거를 보존한다**

§15 표 끝에 행을 추가한다.

```markdown
| 13 | 검증 2를 `a = 0`, 전 격자에서 | **`a = 0.001 mm`**, `Δx < x ≤ 30 mm` | `a=0` 은 적분 경로가 한 번도 안 돌아 자명하게 통과. 판정 영역에서 최근접 열을 빼는 이유는 판정이 창 크기에 좌우되기 때문이다. **실측(`a=0.001 mm`, 최근접 열 포함): `aspect` 0.167 → 4.14e-4, 0.314 → 8.17e-4, 0.440 → 1.12e-3 **FAIL**, 0.450 → 5.85e-4 PASS.** 격자 행이 도선 중심에 얼마나 가까이 떨어지느냐에 따라 튀어 `aspect` 에 **단조롭지 않다**. `x ≤ 30 mm` 상한만으로는 값이 전혀 바뀌지 않는다(최댓값이 언제나 최근접 열에 있음). 최근접 열을 빼면 2.23e-4 / 3.15e-4 / 4.08e-4 로 안정. 뺀 값은 [기록]으로 남긴다 — 소멸파 국소 교란은 실재하는 물리다 |
```

- [ ] **Step 7: 커밋하지 않는다 (Task 3 에서 함께 커밋)**

---

## Task 2: 항목 11 — 스크래치 인자의 참조 투명성

**Files:**
- Modify: `Faraday/huygens/verify.js` (`check11` 추가, `CHECKS` 에 등록)
- Modify: `docs/superpowers/specs/2026-08-05-huygens-obstacle-design.md` (§3-1 예외 조항, §10-1)

**Interfaces:**
- Consumes: `P.rsDiffAt`
- Produces: `check11(env)` → `{no:11, pass, detail}`

**왜 필요한가.** `physics.js` 는 "모듈 전역 상태 0, 순수 함수만"이 원칙인데, `rsDiffAt` 만
`Float64Array(2)` 를 선택 인자 `scratch` 로 받는다(§3-1 예외). "호출자 소유라서 순수하다"는
**주장**이므로 근거가 필요하다. 두 가지를 검사한다:

1. **스크래치를 넘긴 경우와 넘기지 않은 경우가 비트 동일** — 인자 유무가 결과를 바꾸지 않는다
2. **같은 스크래치를 재사용해 연속 호출해도 첫 호출과 동일** — 잔여 상태가 다음 호출로 새지 않는다

- [ ] **Step 1: 판정을 먼저 쓴다 (실패하는 테스트)**

`verify.js` 의 `check9` 아래에 넣는다.

```js
  // ── 항목 11. 스크래치 인자의 참조 투명성 ───────────────────────────
  // physics.js 는 모듈 전역 상태를 두지 않는 것이 원칙이고, rsDiffAt 의 scratch 인자가
  // 유일한 예외다 (설계 §3-1). "호출자 소유라 순수하다"는 주장의 근거를 여기서 만든다.
  function check11(env) {
    const s = setup(env, P.GRID_W_FINITE, 12.2, 10, 0.5, 30);
    const pts = [];
    for (let i = 1; i <= 12; i++) {
      pts.push([s.g.dx_m * i * 0.7, s.g.dy_m * (i - 6) * 1.3]);
    }

    // (a) 스크래치 유무가 결과를 바꾸지 않는가
    let mismatchA = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = P.rsDiffAt(pts[i][0], pts[i][1], s.k, s.wiresY, s.a_m, s.nS);
      const b = P.rsDiffAt(pts[i][0], pts[i][1], s.k, s.wiresY, s.a_m, s.nS,
        new Float64Array(2));
      if (a.re !== b.re || a.im !== b.im) mismatchA++;
    }

    // (b) 같은 스크래치를 재사용해도 첫 호출과 같은가 (잔여 상태 누출 검사)
    // 사이사이에 다른 조건으로 호출해 스크래치를 일부러 더럽힌다.
    const shared = new Float64Array(2);
    let mismatchB = 0;
    const first = [];
    for (let i = 0; i < pts.length; i++) {
      first.push(P.rsDiffAt(pts[i][0], pts[i][1], s.k, s.wiresY, s.a_m, s.nS, shared));
    }
    for (let i = 0; i < pts.length; i++) {
      P.rsDiffAt(0.030, 0.001 * i, s.k, s.wiresY, s.a_m, 64, shared);   // 더럽히기
      const again = P.rsDiffAt(pts[i][0], pts[i][1], s.k, s.wiresY, s.a_m, s.nS, shared);
      if (again.re !== first[i].re || again.im !== first[i].im) mismatchB++;
    }

    return {
      no: 11, name: "스크래치 인자의 참조 투명성 (설계 §3-1 예외)",
      pass: mismatchA === 0 && mismatchB === 0,
      detail: "스크래치 유무 비트 동일: " + (pts.length - mismatchA) + "/" + pts.length +
        " · 스크래치 재사용 후에도 첫 호출과 동일: " + (pts.length - mismatchB) + "/" +
        pts.length + " (둘 다 전부 일치해야 함)",
    };
  }
```

`CHECKS` 배열 끝에 `check11` 을 추가한다:

```js
  const CHECKS = [check1, check2, check3, check4, check5,
                  check6, check7, check8, check9, check11];
```

- [ ] **Step 2: 통과를 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: 항목 11 PASS, `12/12 · 12/12`.

- [ ] **Step 3: 일부러 깨뜨려 검사가 실제로 잡는지 확인한다**

`physics.js` 의 `rsDiffAt` 첫 줄 `const h = scratch || new Float64Array(2);` 를
`const h = scratch || new Float64Array(2); if (scratch) { sr = scratch[0]; }` 처럼
잔여 상태를 결과에 새게 하는 코드로 **임시로** 바꾼다(문법이 맞도록 `let sr` 선언 뒤에 둘 것).

Run: `cd Faraday && node huygens/verify.js`
Expected: 항목 11 **FAIL**. 확인 후 **즉시 원래대로 되돌린다.**

- [ ] **Step 4: 되돌린 뒤 다시 통과를 확인한다**

Run: `cd Faraday && node huygens/verify.js`
Expected: 전 항목 PASS, 종료코드 0.

- [ ] **Step 5: 설계 문서 §3-1 예외 조항에 근거를 명시한다**

§3-1 의 `> **순수 함수의 예외 하나 — 스크래치 인자.**` 블록 끝에 아래를 덧붙인다.

```markdown
>
> **이 주장은 §10-1 항목 11 이 근거를 만든다.** 두 가지를 검사한다:
> (a) 스크래치를 넘긴 경우와 넘기지 않은 경우의 결과가 **비트 동일**,
> (b) 같은 스크래치를 다른 조건 호출로 더럽힌 뒤 재사용해도 **첫 호출과 동일**
> (잔여 상태가 다음 호출로 새지 않음). 둘 중 하나라도 어긋나면 예외를 철회하고
> 스크래치를 없앤다.
```

- [ ] **Step 6: 설계 문서 §10-1 에 항목 11 을 추가한다**

`10. 최악 조건 recompute() …` 줄 아래에 추가한다.

```markdown
11. **스크래치 인자의 참조 투명성** (2026-08-05 추가) — `physics.js` 의 유일한
    모듈 전역 상태 예외(§3-1)에 대한 근거. (a) 스크래치 유무의 결과가 비트 동일,
    (b) 스크래치를 더럽힌 뒤 재사용해도 첫 호출과 동일. `verify.js` 에서 판정한다.
```

- [ ] **Step 7: 커밋하지 않는다 (Task 3 에서 함께 커밋)**

---

## Task 3: 커밋 — 구현 → 문서 → 추적 주석 (3단계)

**Files:**
- Modify: `Faraday/shared/floquet-ref.js` (첫 줄 주석의 설계 문서 커밋 해시)
- Modify: `docs/superpowers/specs/2026-08-05-huygens-obstacle-design.md` (추적성 표)

**순서가 중요하다.** 설계 문서 커밋 해시가 `floquet-ref.js` 주석에 들어가야 하므로
`문서 → 주석` 순이고, 문서 커밋 메시지는 구현 커밋을 참조하므로 `구현 → 문서` 순이다.

- [ ] **Step 1: 설계 문서 추적성 표에 구현 커밋을 기록한다**

머리말의 **구현 저장소 추적성** 표 아래에 덧붙인다.

```markdown
| 구현 커밋 (Phase 1) | `8275e3e` — 설계 갱신 6건 반영 시점 |

이 문서의 2026-08-05 갱신분은 위 구현 커밋과 짝이다. `shared/floquet-ref.js` 첫 줄
주석의 "설계 문서 커밋" 해시는 이 문서를 커밋한 뒤 그 해시로 갱신한다 (§6).
```

- [ ] **Step 2: 구현을 먼저 커밋한다 (Faraday)**

```bash
cd Faraday && git add huygens/verify.js && git commit -m "$(cat <<'EOF'
검증: 항목 2 판정 영역에서 최근접 열 제외 + 항목 11(스크래치 참조 투명성)

1. 항목 2 판정 영역을 Δx < x ≤ 30mm 로 한정.
   최댓값이 언제나 최근접 열 x=Δx/2 에서 나오는데, 그 열이 도선 평면에
   얼마나 가까운지가 창 크기에 좌우된다(aspect 0.167/0.314/0.440 →
   1.50/0.80/0.57 mm). 그대로 두면 판정이 창에 좌우되고 실제로
   aspect=0.440 에서 1.12e-3 으로 기준을 넘었다. x≤30mm 상한만으로는
   값이 전혀 바뀌지 않는다 — 최댓값이 그 안에 있기 때문이다.
   잘라낸 것은 오차가 아니라 물리이므로(도선 평면 바로 뒤 소멸파의
   국소 교란은 실재한다) 최근접 열 포함 편차를 [기록]으로 함께 찍는다.

2. 항목 11 추가 — physics.js 의 유일한 모듈 전역 상태 예외인
   rsDiffAt 의 scratch 인자에 대한 근거.
   (a) 스크래치 유무 결과가 비트 동일
   (b) 스크래치를 더럽힌 뒤 재사용해도 첫 호출과 동일

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)" && git rev-parse --short HEAD
```

**이 해시를 적어 둔다** — 아래 Step 3 의 문서 커밋 메시지에 넣는다. (`구현 커밋 = A`)

- [ ] **Step 3: 설계 문서와 계획서를 커밋한다 (바깥 저장소)**

`phasor/`·`phasor-steps/*.md` 등 **기존 미추적 파일을 함께 넣지 않는다.** 경로를 명시해
스테이지한다.

```bash
cd "C:/dev/01-task(faraday cage)" && \
git add docs/superpowers/specs/2026-08-05-huygens-obstacle-design.md \
        docs/superpowers/plans/2026-08-05-huygens-obstacle-phase1.md \
        docs/superpowers/plans/2026-08-05-huygens-phase1-closeout.md && \
git status --short && \
git commit -m "$(cat <<'EOF'
기획: 하위헌스 설계 문서를 Phase 1 구현 실측에 맞춰 갱신 + 계획서 2건

구현 커밋(Faraday) 8275e3e 및 A 와 짝이다. 구현과 문서가 어긋난 상태를 해소한다.

설계 문서 갱신:
- §3-1 신설 — huygens/ 를 5개 파일로. physics.js 는 DOM 접근 0 ·
  모듈 전역 상태 0 · 순수 함수만. 유일한 예외인 스크래치 인자와 그
  근거(항목 11) 명시. §10-3 · §12-1 · §13-1 도 함께 갱신.
- §6-1 신설 — floquet-ref 가 원본과 같은 특이점 가드를 써야 하는 이유.
  §11 의 1cm/30mm 행(T=83.3 %)이 그 가드에 의존한다.
- §7 — bridge.js 는 최상위 프레임이면 즉시 반환.
- §9-1 — M 근거표를 EVANESCENT_EPS=1e-10 기준으로 재측정. 기존 표는
  조기종료를 끈 상태 값이라 출하 설정에서 성립하지 않았다.
- §10-1 2번 — a=0.001mm, 판정 영역 Δx < x ≤ 30mm, 최근접 열은 기록.
- §10-1 4번 — 영역을 측정면까지로 한정, 판정 nS=64 고정, --converge.
- §10-1 11번 신설 — 스크래치 참조 투명성.
- §10-2 3번 — "평균 밝기" 를 |E| 평균으로 확정. RGB 로는 판정이 무너진다.
- §11 — 1cm/30mm 행 주의. §12 — EVANESCENT_EPS 1e-10, T_NS_FIXED.
- §15 — 5번 갱신, 13번 추가(항목 2 창 의존성 실측·비단조성).

계획서 2건: Phase 1 구현 계획, Phase 1 마무리 계획.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)" && git rev-parse --short HEAD
```

**이 해시를 적어 둔다** (`설계 문서 커밋 = B`).

- [ ] **Step 4: `floquet-ref.js` 의 추적 주석을 새 해시로 갱신한다**

`Faraday/shared/floquet-ref.js` 첫 줄 주석의

```
// 설계 문서 커밋(바깥 저장소) = 5f5c564
```

를 아래로 바꾼다 (`B` 는 Step 3 의 해시).

```
// 설계 문서 커밋(바깥 저장소) = 5f5c564 → B  (2026-08-05 Phase 1 실측 반영본)
```

원래 해시 `5f5c564` 를 지우지 않는다 — 복사 시점의 기준이 그것이었기 때문이다.

- [ ] **Step 5: `HANDOFF.md` 에도 같은 갱신을 반영한다**

`HANDOFF.md` 머리말의 `설계 문서:` 줄에 커밋 해시 `B` 를 병기한다.

- [ ] **Step 6: 커밋한다 (Faraday)**

```bash
cd Faraday && git add shared/floquet-ref.js HANDOFF.md && git commit -m "$(cat <<'EOF'
문서: floquet-ref 추적 주석의 설계 문서 커밋 해시 갱신

설계 문서가 Phase 1 실측 반영으로 갱신되어 커밋 해시가 바뀌었다.
복사본 ↔ 원본 ↔ 설계 문서를 잇는 유일한 추적 고리이므로 함께 갱신한다.
원래 해시 5f5c564 는 복사 시점 기준이라 지우지 않고 병기한다.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)" && git rev-parse --short HEAD
```

**이 해시를 적어 둔다** (`추적 주석 커밋 = C`).

---

## Task 4: Phase 1 완료 보고

**Files:** 없음 (보고만)

전부 **실제로 실행한 출력**을 붙인다. 기억이나 추정으로 쓰지 않는다.

- [ ] **Step 1: Node 검증 전문을 받는다**

```bash
cd Faraday && node huygens/verify.js; echo "종료코드=$?"
```

- [ ] **Step 2: Node 테스트 전문을 받는다**

```bash
cd Faraday && node shared/floquet-ref.test.js; echo "종료코드=$?"
```

- [ ] **Step 3: Node 성능을 격리 프로세스로 3회 받는다**

```bash
cd Faraday && for i in 1 2 3; do node huygens/verify.js --perf | sed -n 2p; done
```

- [ ] **Step 4: 브라우저 콘솔 전문을 받는다**

`npx serve .` 후 `http://localhost:3000/huygens/` 를 **탭이 보이는 상태로** 연다.
캐시가 남을 수 있으므로 강제 새로고침(`Ctrl+Shift+R`)한다.
Expected: `[검증] 0.` → `1~9, 11` → `[검증] 10.` → `[검증] 전 항목 PASS`

- [ ] **Step 5: 브라우저와 Node 의 PASS/FAIL 을 항목별로 대조한다**

같은 `verify.js` 를 두 환경에서 돌린 결과이므로 **항목별 판정이 일치해야 한다.**
값은 창 기하가 달라 다를 수 있으나 PASS/FAIL 은 같아야 한다. 표로 만든다.

| 항목 | Node | 브라우저 | 일치 |
|---|---|---|---|
| 1 … 9, 11 | | | |

- [ ] **Step 6: `git diff` 와 커밋 해시를 받는다**

```bash
cd Faraday && git diff main -- index.html style.css script.js
cd Faraday && git log --oneline main..HEAD
cd "C:/dev/01-task(faraday cage)" && git log --oneline -3
```

- [ ] **Step 7: 아래 7개를 보고하고 멈춘다**

1. `verify.js` 콘솔 출력 **전문** (항목 0 → 1~9, 11 → 10)
2. Node 테스트 **실행 명령과 출력 전문**
3. `verify.js` 가 **브라우저와 Node 에서 동일한 PASS/FAIL** 을 내는지 대조표
4. 브라우저 `recompute()` 실측, **Node 값과 나란히**
5. 캔버스 CSS 크기, `gridW`, `gridH`, `Δx`, `nS`, `Δ'` 실효값
6. `git diff main -- index.html style.css script.js`
7. 커밋 해시 — **구현 저장소(A, C) / 바깥 저장소(B) 양쪽**

**Phase 2(`compare/`) 계획은 세우지 않는다.** 사용자가 완료 보고를 검토한 뒤 따로 세운다.

---

## 자체 점검 (계획 작성자 기록)

**지시 대응표**

| 지시 | 담당 |
|---|---|
| 1. 항목 2 를 x 범위로 한정 | Task 1 (해석 보고 포함 — 최근접 열 제외가 실제 해법) |
| 1. 한정 후 판정값 + 최근접 열 포함 편차 나란히 | Task 1 Step 2 |
| 1. §10-1 2번에 "잘라내되 사라지게 하지 않는다" 명시 | Task 1 Step 5 |
| 1. aspect 실측·비단조성을 §15 에 보존 | Task 1 Step 6 |
| 2. 스크래치 순수성 검사 2건 | Task 2 Step 1 |
| 2. §3-1 예외 조항 옆에 근거 명시 | Task 2 Step 5 |
| 3. 설계 문서·계획서 커밋 | Task 3 Step 3 |
| 3. 커밋 메시지에 구현 커밋 참조 | Task 3 Step 3 |
| 3. 추적성 표에 기록 | Task 3 Step 1 |
| 3. floquet-ref 주석 해시 갱신 | Task 3 Step 4 |
| 4. 완료 보고 7항목 | Task 4 |

**임의로 정한 것 (보고 대상)**

1. **판정 영역의 하한을 `Δx`(최근접 열 제외)로 정했다.** 지시의 문구는
   `0 < x ≤ 30 mm` 였으나 그것만으로는 항목 2 가 전혀 달라지지 않는다(실측). 지시의
   목표와 "최근접 열까지 포함했을 때"라는 표현이 최근접 열 제외를 전제하므로 그렇게 읽었다.
2. **스크래치 검사를 항목 11 로 번호를 붙였다.** §10-1 이 0~10 이었으므로 11 은 신설이다.
3. **`5f5c564` 를 지우지 않고 병기한다.** 복사 시점의 기준이 그 해시이므로 추적 고리를
   끊지 않기 위해서다.