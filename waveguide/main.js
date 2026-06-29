(function () {
  'use strict';
  var W = window.WG;
  var Nx = 520, Ny = 220, y0 = 110;
  var x0Const = 130;

  var state = { lambda: 160, a: 64, N: 12, phase: 0, dPhi: 0.15, paused: false };

  var table = null, incident = null, scattered = null, total = null, scale = 1;
  var cachedAmp = null, fitInterval = null, measKappa = null;

  var el = function (id) { return document.getElementById(id); };
  var cvInc = el('cvInc'), cvScat = el('cvScat'), cvTot = el('cvTot'), cvGraph = el('cvGraph');
  [cvInc, cvScat, cvTot].forEach(function (c) { c.width = Nx; c.height = Ny; });
  cvGraph.width = Nx; cvGraph.height = 120;
  var gInc = cvInc.getContext('2d'), gScat = cvScat.getContext('2d'),
      gTot = cvTot.getContext('2d'), gGraph = cvGraph.getContext('2d');

  function geom() { return { Nx: Nx, Ny: Ny, y0: y0, a: state.a, x0: x0Const }; }

  function plateWallAvg(field, y0pos, aCell, x0pos) {
    var fNy = field.Ny, re = field.re, im = field.im;
    var jTop = Math.round(y0pos + aCell / 2);
    var jBot = Math.round(y0pos - aCell / 2);
    var s = 0, cnt = 0;
    var xFrom = Math.max(0, x0pos - 10), xTo = Math.min(field.Nx - 1, x0pos + 10);
    for (var xi = xFrom; xi <= xTo; xi++) {
      var idxT = xi * fNy + jTop, idxB = xi * fNy + jBot;
      s += Math.sqrt(re[idxT] * re[idxT] + im[idxT] * im[idxT]);
      s += Math.sqrt(re[idxB] * re[idxB] + im[idxB] * im[idxB]);
      cnt += 2;
    }
    return cnt > 0 ? s / cnt : 0;
  }

  function computeFitInterval(amp, x0pos, aCell, lambdaCell) {
    var xStart = x0pos + Math.max(aCell, Math.floor(lambdaCell / 2));
    if (xStart >= amp.length - 1) return null;
    var baseline = amp[xStart];
    if (baseline < 1e-10) return null;
    var threshold = baseline * 0.05;
    var xEnd = xStart;
    for (var x = xStart + 1; x < amp.length; x++) {
      if (amp[x] >= threshold) xEnd = x; else break;
    }
    return { xStart: xStart, xEnd: xEnd, valid: (xEnd - xStart) >= 10 };
  }

  function rebuildTable() {
    var k = 2 * Math.PI / state.lambda;
    var rMax = Math.hypot(Nx + x0Const, Ny + state.N * state.a) + 10;
    table = W.buildHankelTable(k, rMax);
  }

  function recomputeAll() {
    rebuildTable();
    incident = W.computeField(W.makeField(Nx, Ny), [{ x: x0Const, y: y0, sign: 1 }], table);
    scattered = W.computeField(W.makeField(Nx, Ny),
      W.generateImages('A', state.N, x0Const, y0, state.a), table);
    recomputeTotal();
  }

  function recomputeTotal() {
    total = W.addComplex(W.makeField(Nx, Ny), incident, scattered);
    cachedAmp = W.centerlineAmplitude(total, y0);
    var max = 1e-9;
    for (var i = 0; i < cachedAmp.length; i++) if (cachedAmp[i] > max) max = cachedAmp[i];
    scale = max * 0.55;

    var info = W.cutoffInfo(state.lambda, state.a);
    if (info.evanescent) {
      fitInterval = computeFitInterval(cachedAmp, x0Const, state.a, state.lambda);
      measKappa = (fitInterval && fitInterval.valid)
        ? W.fitExponential(cachedAmp, fitInterval.xStart, fitInterval.xEnd)
        : null;
    } else {
      fitInterval = null;
      measKappa = null;
    }

    var wallAvg = plateWallAvg(total, y0, state.a, x0Const);
    el('plateInfo').textContent = '도체판 위 |E| 평균: ' + wallAvg.toFixed(4) + '  (N ↑ → 0에 수렴)';

    syncLabels();
  }

  function syncLabels() {
    var lamMm = state.lambda * 2, aMm = state.a * 2;
    el('lambdaVal').textContent = lamMm + ' mm';
    el('aVal').textContent = aMm + ' mm  (2a = ' + (aMm * 2) + ' mm)';
    el('nVal').textContent = state.N + ' 쌍';

    var freqHz = 3e11 / lamMm;
    var freqStr = freqHz >= 1e9
      ? (freqHz / 1e9).toFixed(2) + ' GHz'
      : Math.round(freqHz / 1e6) + ' MHz';
    el('freqInfo').textContent = '자유공간 주파수 f = c/λ:  ' + freqStr;

    var info = W.cutoffInfo(state.lambda, state.a);
    el('cutoffBadge').textContent = info.evanescent
      ? '차단: λ > 2a → 지수 감쇠'
      : '전파: λ < 2a → 모드 진행';
    el('kappaInfo').textContent = info.evanescent
      ? '이론 κ = ' + (info.kappa / 2).toFixed(4) + ' /mm'
      : 'k_guide = ' + (info.kguide / 2).toFixed(4) + ' /mm';

    if (info.evanescent) {
      if (!fitInterval) {
        el('kappaCompare').textContent = '(구간 범위 밖 — λ 또는 a 조정 필요)';
        el('kappaCompare').style.color = '';
      } else if (!fitInterval.valid) {
        el('kappaCompare').textContent = '⚠ 구간 불충분 (< 10셀) — N 증가 권장';
        el('kappaCompare').style.color = '#f4a261';
      } else if (measKappa !== null) {
        var ratio = measKappa / info.kappa;
        var pct = (ratio * 100).toFixed(1);
        var measStr = (measKappa / 2).toFixed(4);
        el('kappaCompare').textContent = '측정 κ = ' + measStr + ' /mm  (' + pct + '%)';
        el('kappaCompare').style.color = (ratio >= 0.80 && ratio <= 1.20) ? '' : '#f4a261';
        if (ratio < 0.80 || ratio > 1.20)
          el('kappaCompare').textContent += '  ⚠ N 증가 권장';
      }
    } else {
      el('kappaCompare').textContent = '';
      el('kappaCompare').style.color = '';
    }
  }

  function render() {
    if (!state.paused) state.phase += state.dPhi;
    W.drawField(gInc, incident, scale, state.phase);
    W.drawField(gScat, scattered, scale, state.phase);
    W.drawField(gTot, total, scale, state.phase);
    var g = geom();
    W.drawPlates(gInc, g); W.drawPlates(gScat, g); W.drawPlates(gTot, g);
    var imgs = W.generateImages('A', state.N, x0Const, y0, state.a);
    var orig = { x: x0Const, y: y0 };
    W.drawSourceDots(gInc, [], orig, g);
    W.drawSourceDots(gScat, imgs, null, g);
    W.drawSourceDots(gTot, imgs, orig, g);
    var info = W.cutoffInfo(state.lambda, state.a);
    W.drawGraph(gGraph, cachedAmp, fitInterval, info.evanescent ? info.kappa : null, g);
    requestAnimationFrame(render);
  }

  el('lambda').addEventListener('input', function (e) {
    state.lambda = +e.target.value / 2;  // mm → 셀
    recomputeAll();
  });
  el('aGap').addEventListener('input', function (e) {
    state.a = +e.target.value / 2;       // mm → 셀
    recomputeAll();
  });
  el('nImg').addEventListener('input', function (e) {
    state.N = +e.target.value; recomputeAll(); el('nImg').value = state.N;
  });
  el('speed').addEventListener('input', function (e) {
    state.dPhi = +e.target.value;
    el('speedVal').textContent = (+e.target.value).toFixed(2) + ' rad/f';
  });
  el('pauseBtn').addEventListener('click', function () {
    state.paused = !state.paused;
    el('pauseBtn').textContent = state.paused ? '▶ 재개' : '⏸ 일시정지';
  });

  recomputeAll();
  requestAnimationFrame(render);
})();
