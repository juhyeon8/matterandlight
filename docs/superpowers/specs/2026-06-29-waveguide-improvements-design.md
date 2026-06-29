# 도파관 영상법 시뮬레이션 개선 설계 (v2)

**날짜:** 2026-06-29  
**대상 파일:** `waveguide/` 하위 (main.js, index.html, style.css, physics.js)

---

## 삭제 항목

- **탭 B (왼쪽 끝벽 도파관)** 완전 삭제 — index.html 탭 버튼·탭 전환 로직·tabB 관련 코드 제거
- **영상 누적 재생 버튼** 삭제 — playBtn, playTimer, savedN, reset 로직 전부 제거

---

## 물리 단위 변환

### 기준: 1셀 = 2mm (마이크로파 교육용)

**근거:** λ = 500mm = 250셀 → 격자 폭 520셀 안에 수용. 1셀=1mm이면 λ_max≈격자 전폭으로 의미 없어짐.

**변환 식:** `mm = cell × 2`, `cell = mm / 2`

### 슬라이더 범위

슬라이더 value·min·max·step을 **mm 단위**로 설정하고, 내부 계산 전에 `cell = mm / 2`로 변환.

| 항목 | HTML 범위 (mm) | step | 기본값 | 내부(셀) |
|------|--------------|------|--------|---------|
| λ   | 48~500       | 2    | 320    | 160     |
| a   | 96~320       | 4    | 128    | 64      |
| N   | 0~40 쌍      | 1    | 12     | —       |

**추가 표시:**
- `자유공간 주파수 f = c/λ` — f < 1000 MHz이면 MHz, 이상이면 GHz
- 차단 파장 `2a = X mm`

---

## 컨트롤 패널

### 속도 슬라이더

- ID: `#speed`, 범위 0.05~0.50, step 0.05, 기본 0.15
- `state.dPhi`에 연결, render 루프에서 `state.phase += state.dPhi`

### 일시정지 버튼

- ID: `#pauseBtn`, 기본 "⏸ 일시정지"
- `state.paused` 토글 → render 루프에서 paused 시 phase 증가 건너뜀
- 토글 텍스트: "▶ 재개"

### N 슬라이더 아래 단서 문구 (고정 텍스트)

```
※ 영상 개수 N은 수학적 수렴 과정입니다.
   영상이 시간 순서로 하나씩 생겨나는 물리적 과정이 아니며,
   실제 도체는 경계조건을 한 번에 만족시킵니다.
```

---

## κ 정량 비교 및 그래프 수정 (최우선)

### 비교 구간 정의 (물리 기반)

근접장(원통파 기하학적 감쇠)이 가라앉은 이후 구간만 사용:

```
x_fit_start = x0 + max(a_cells, floor(lambda_cells / 2))
x_fit_end   = 마지막 x where amp[x] > 0.05 × amp[x_fit_start]
```

- `a_cells = a_mm / 2`, `lambda_cells = lambda_mm / 2`
- `(x_fit_end - x_fit_start) < 10` 이면 측정 κ 대신 "구간 불충분 — N 증가 권장" 표시

### fitExponential 함수 (physics.js)

```
fitExponential(ampArr, xStart, xEnd) → number  (측정 κ, 셀⁻¹)
```

log(amp[x]) vs x 선형회귀, xStart~xEnd 구간. 음수 기울기를 κ로 반환.  
기존 테스트(x0+30~70 구간)는 이 함수를 구체적 인수로 호출하는 방식으로 유지.

### 그래프 정규화 수정

현재 문제: 전체 최댓값(근접장 봉우리)으로 정규화 → 이론·측정 곡선 기준점 불일치.

**수정 후:**
- 두 곡선 모두 `x_fit_start`의 측정 진폭을 기준(= 1)으로 정규화
- 측정 곡선: `amp[x] / amp[x_fit_start]` (x ≥ x_fit_start부터 그림)
- 이론 곡선: `exp(-κ_theory × (x - x_fit_start))` (같은 시작점에서 1 출발)
- 두 곡선이 같은 기준점에서 시작하므로 κ 차이가 기울기 차이로 직접 보임

### κ 비교 표시 (info 패널, 차단 상태일 때만)

```
자유공간 주파수: 937 MHz
이론 κ = 0.0148 /mm   측정 κ = 0.0141 /mm   (95.5%)
```

- 일치율 < 80%: 주황색 + "N 증가 권장"
- 구간 불충분: 주황색 + "구간 불충분 — N 증가 권장"
- 단위 변환: κ_mm = κ_cell / 2

---

## 인과 언어 보강

### 패널 ② 제목 변경

```
② 산란파 — 경계조건(E=0)을 만족하는 영상들의 합
```

### 도체판 위 평균 |E| 표시

`plateWallAvg(field, y0, a, x0)`: 도선 주변(x0−10 ~ x0+10) 위·아래 도체판(j = y0 ± a/2)의 |E| 평균.

info 패널 하단:
```
도체판 위 |E| 평균: 0.023  (N ↑ → 0에 수렴)
```

---

## 외향파 부호 확인

**이론적 근거 (render.js):** `v = re·cosφ + im·sinφ`. H₀⁽¹⁾ 점근식에서 φ 증가 시 파면 반경 증가 → 외향파 ✓

**구현 중 시각 확인:** Playwright로 φ=0과 φ=0.3 두 프레임을 캡처해 파면이 소스로부터 바깥으로 이동했는지 확인. 내향파이면 im 부호 반전.

---

## 수정 파일 목록

| 파일 | 변경 요약 |
|------|-----------|
| `waveguide/physics.js` | `fitExponential(ampArr, xStart, xEnd)` 추가 + API 등록 |
| `waveguide/main.js` | 탭B·재생버튼 삭제, mm↔cell 변환, dPhi/paused, κ 피트, plateWallAvg, 그래프 정규화 수정 |
| `waveguide/index.html` | 탭B 삭제, 슬라이더 mm 단위, 속도·일시정지 버튼, κ표시·plateWallAvg 영역, ②캡션 변경, N단서 추가 |
| `waveguide/style.css` | 경고색(주황), 버튼 추가 |

---

## 수정하지 않는 것

- 산란파가 입사파보다 진폭 큰 것 — 물리적으로 정확하므로 공통 스케일 유지
- 격자(Nx=520, Ny=220), 소스 위치(x0=130, y0=110), 영상 부호 규약
- 기존 17개 단위 테스트 — physics.js에 fitExponential 테스트 1개 추가
