(function () {
  'use strict';
  var W = window.WG;
  var Nx = 520, Ny = 220, y0 = 110, x0Const = 130;

  // 전파 모드 기본값: λ=156mm(78셀) < 2a=416mm(208셀) → 전파 ✓
  var state = { lambda: 78, a: 104, N: 10, phase: 0, dPhi: 0.15, paused: false };

  var table = null;
  var incident = null, scattered = null, total = null, scale = 1;
  var lastN = 0;           // scattered에 반영된 N
  var cachedExt = null;    // 외부 띠 평균 |E|(x)
  var internalMax = 1e-9;  // 내부 최대값 (정규화 기준)
  var isActive = false, initialized = false;
  var cvInc, cvScat, cvTot, cvExt, gInc, gScat, gTot, gExt, wraps;

  function el(id) { return document.getElementById(id); }
  function geom() { return { Nx: Nx, Ny: Ny, y0: y0, a: state.a, x0: x0Const, mmPerCell: 2 }; }

  // ── 필드 계산 ─────────────────────────────────────────────────────────────

  // λ·a 변경 시: N=1000 커버 테이블 한 번 생성 후 전체 재계산
  function recomputeFull() {
    var k = 2 * Math.PI / state.lambda;
    var rMax = Math.hypot(Nx + x0Const, Ny + 1000 * state.a) + 10;
    table = W.buildHankelTable(k, rMax);
    incident = W.computeField(W.makeField(Nx, Ny), [{ x: x0Const, y: y0, sign: 1 }], table);
    scattered = W.makeField(Nx, Ny);
    lastN = 0;
    addImages(1, state.N);
    afterFieldsSet();
  }

  function addImages(fromM, toM) {
    for (var m = fromM; m <= toM; m++) {
      var sign = (m % 2 === 0) ? 1 : -1;
      W.addOneSource(scattered, { x: x0Const, y: y0 + m * state.a, sign: sign }, table);
      W.addOneSource(scattered, { x: x0Const, y: y0 - m * state.a, sign: sign }, table);
    }
    lastN = toM;
  }

  // ── 분석 ──────────────────────────────────────────────────────────────────

  // 도파관 바깥 띠(5~30셀) 평균 |E|(x)
  function computeExternalStrip(field) {
    var re = field.re, im = field.im;
    var jTop = Math.round(y0 + state.a / 2);
    var jBot = Math.round(y0 - state.a / 2);
    var out = new Float32Array(Nx);
    for (var i = 0; i < Nx; i++) {
      var s = 0, cnt = 0;
      for (var db = 5; db <= 30; db++) {
        var j1 = jTop + db;
        if (j1 < Ny) { var r1 = i*Ny+j1; s += Math.sqrt(re[r1]*re[r1]+im[r1]*im[r1]); cnt++; }
        var j2 = jBot - db;
        if (j2 >= 0)  { var r2 = i*Ny+j2; s += Math.sqrt(re[r2]*re[r2]+im[r2]*im[r2]); cnt++; }
      }
      out[i] = cnt > 0 ? s / cnt : 0;
    }
    return out;
  }

  function afterFieldsSet() {
    total = W.addComplex(W.makeField(Nx, Ny), incident, scattered);
    var re = total.re, im = total.im;
    var jBot = Math.round(y0 - state.a / 2), jTop = Math.round(y0 + state.a / 2);

    // 내부 최대값 산출 (정규화 기준)
    internalMax = 1e-9;
    var intSum = 0, intCnt = 0;
    for (var i = 0; i < Nx; i++) {
      for (var j = jBot; j <= jTop; j++) {
        var idx = i * Ny + j;
        var amp = Math.sqrt(re[idx]*re[idx] + im[idx]*im[idx]);
        if (amp > internalMax) internalMax = amp;
        if (i >= x0Const) { intSum += amp; intCnt++; }
      }
    }
    scale = internalMax * 0.55;
    cachedExt = computeExternalStrip(total);

    // 외부/내부 평균 (x0 이후 구간)
    var extSum = 0, extCnt = 0;
    for (var xi = x0Const; xi < Nx; xi++) { extSum += cachedExt[xi]; extCnt++; }
    var extAvg = extCnt > 0 ? extSum / extCnt : 0;
    var intAvg = intCnt > 0 ? intSum / intCnt : 0;

    el('s2ExtInfo').textContent = '도파관 외부 |E| 평균: ' + (extAvg / internalMax).toFixed(4) + '  (N↑ → 0에 수렴)';
    el('s2IntInfo').textContent = '도파관 내부 |E| 평균: ' + (intAvg / internalMax).toFixed(4) + '  (내부는 유지)';
    W.updateOverlays(wraps, geom());
    syncLabels();
  }

  function syncLabels() {
    var lamMm = state.lambda * 2, aMm = state.a * 2;
    el('s2LambdaVal').textContent = lamMm + ' mm';
    el('s2AVal').textContent = aMm + ' mm  (2a = ' + (aMm * 2) + ' mm)';
    el('s2NVal').textContent = state.N + ' 쌍';
    var freqHz = 3e11 / lamMm;
    var freqStr = freqHz >= 1e9
      ? (freqHz / 1e9).toFixed(2) + ' GHz'
      : Math.round(freqHz / 1e6) + ' MHz';
    el('s2FreqInfo').textContent = '자유공간 주파수 f = c/λ:  ' + freqStr;
    var info = W.cutoffInfo(state.lambda, state.a);
    el('s2CutoffBadge').textContent = info.evanescent
      ? '차단: λ > 2a → 지수 감쇠'
      : '전파: λ < 2a → 모드 진행';
    el('s2KappaInfo').textContent = info.evanescent
      ? '이론 κ = ' + (info.kappa / 2).toFixed(4) + ' /mm'
      : 'k_guide = ' + (info.kguide / 2).toFixed(4) + ' /mm';
  }

  // ── 그리기 ────────────────────────────────────────────────────────────────

  function drawExternalGraph(ctx, extArr, intMax, x0pos, g) {
    var GW = g.Nx, H = 120;
    ctx.clearRect(0, 0, GW, H);
    if (!extArr || intMax < 1e-10) return;

    function toY(v) {
      var c = v < 0 ? 0 : v > 1.1 ? 1.1 : v;
      return (H - 18) - c / 1.1 * (H - 30);
    }

    // N=∞ 목표: 0 기준선 (노란 점선)
    ctx.strokeStyle = '#ffd479'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(0, toY(0)); ctx.lineTo(GW, toY(0)); ctx.stroke();
    ctx.setLineDash([]);

    // x0 수직 마커
    ctx.strokeStyle = 'rgba(255,212,121,0.30)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(x0pos, 2); ctx.lineTo(x0pos, H - 18); ctx.stroke();
    ctx.setLineDash([]);

    // 외부 |E|(x) 실선 (내부 최대값으로 정규화)
    ctx.strokeStyle = '#7fd6ff'; ctx.lineWidth = 1.8; ctx.beginPath();
    var first = true;
    for (var i = 0; i < GW; i++) {
      var v = extArr[i] / intMax;
      if (first) { ctx.moveTo(i, toY(v)); first = false; } else ctx.lineTo(i, toY(v));
    }
    ctx.stroke();

    // 눈금 (①②③과 동일 x 위치)
    ctx.strokeStyle = '#3a4270'; ctx.lineWidth = 1;
    for (var cx = 0; cx < GW; cx += 50) {
      ctx.beginPath(); ctx.moveTo(cx, H - 13); ctx.lineTo(cx, H - 5); ctx.stroke();
    }
  }

  function render() {
    if (!isActive) return;
    if (!state.paused) state.phase += state.dPhi;
    W.drawField(gInc, incident, scale, state.phase);
    W.drawField(gScat, scattered, scale, state.phase);
    W.drawField(gTot, total, scale, state.phase);
    var g = geom();
    W.drawPlates(gInc, g); W.drawPlates(gScat, g); W.drawPlates(gTot, g);

    // 최대 40쌍만 점으로 표시 (N>40이면 fade-out)
    var dispN = Math.min(state.N, 40), imgs = [];
    for (var m = 1; m <= dispN; m++) {
      var sign = (m % 2 === 0) ? 1 : -1;
      var alpha = Math.max(0.05, 1 - m / 41);
      imgs.push({ x: x0Const, y: y0 + m * state.a, sign: sign, alpha: alpha });
      imgs.push({ x: x0Const, y: y0 - m * state.a, sign: sign, alpha: alpha });
    }
    var orig = { x: x0Const, y: y0 };
    W.drawSourceDots(gInc, [], orig, g);
    W.drawSourceDots(gScat, imgs, null, g);
    W.drawSourceDots(gTot, imgs, orig, g);
    drawExternalGraph(gExt, cachedExt, internalMax, x0Const, g);
    requestAnimationFrame(render);
  }

  // ── 이벤트 ────────────────────────────────────────────────────────────────

  function setupListeners() {
    el('s2Lambda').addEventListener('input', function (e) {
      state.lambda = +e.target.value / 2; recomputeFull();
    });
    el('s2AGap').addEventListener('input', function (e) {
      state.a = +e.target.value / 2; recomputeFull();
    });
    el('s2NImg').addEventListener('input', function (e) {
      var newN = +e.target.value;
      state.N = newN;
      if (newN < lastN) {
        // N 감소: scattered 초기화 후 재계산 (테이블은 유지)
        scattered = W.makeField(Nx, Ny);
        lastN = 0;
        addImages(1, newN);
      } else if (newN > lastN) {
        // N 증가: 새 영상 쌍만 증분 추가
        addImages(lastN + 1, newN);
      }
      afterFieldsSet();
    });
    el('s2Speed').addEventListener('input', function (e) {
      state.dPhi = +e.target.value;
      el('s2SpeedVal').textContent = (+e.target.value).toFixed(2) + ' rad/f';
    });
    el('s2PauseBtn').addEventListener('click', function () {
      state.paused = !state.paused;
      el('s2PauseBtn').textContent = state.paused ? '▶ 재개' : '⏸ 일시정지';
    });
  }

  // ── 초기화 (탭 첫 활성화 시 1회) ────────────────────────────────────────

  function init() {
    if (initialized) return;
    initialized = true;
    cvInc  = el('s2CvInc');  cvScat = el('s2CvScat');
    cvTot  = el('s2CvTot');  cvExt  = el('s2CvExt');
    [cvInc, cvScat, cvTot].forEach(function (c) { c.width = Nx; c.height = Ny; });
    cvExt.width = Nx; cvExt.height = 120;
    gInc  = cvInc.getContext('2d');  gScat = cvScat.getContext('2d');
    gTot  = cvTot.getContext('2d');  gExt  = cvExt.getContext('2d');
    wraps = {
      inc: cvInc.parentNode, scat: cvScat.parentNode,
      tot: cvTot.parentNode, graph: cvExt.parentNode
    };
    setupListeners();
    recomputeFull();
  }

  window.ShieldTab = {
    activate: function () {
      isActive = true;
      if (!initialized) init();
      requestAnimationFrame(render);
    },
    deactivate: function () { isActive = false; }
  };
})();
