(function () {
  'use strict';
  var W = window.WG;
  var Nx = 520, Ny = 220, y0 = 110;
  var X0 = { A: 130, B: 70 };

  var state = { lambda: 160, a: 64, N: 12, geometry: 'A', phase: 0, playing: false };

  // 캐시
  var table = null, incident = null, scattered = null, total = null, scale = 1, theoryArr = null;

  var el = function (id) { return document.getElementById(id); };
  var cvInc = el('cvInc'), cvScat = el('cvScat'), cvTot = el('cvTot'), cvGraph = el('cvGraph');
  [cvInc, cvScat, cvTot].forEach(function (c) { c.width = Nx; c.height = Ny; });
  cvGraph.width = Nx; cvGraph.height = 120;
  var gInc = cvInc.getContext('2d'), gScat = cvScat.getContext('2d'),
      gTot = cvTot.getContext('2d'), gGraph = cvGraph.getContext('2d');

  function x0() { return X0[state.geometry]; }
  function geom() { return { Nx: Nx, Ny: Ny, y0: y0, a: state.a, geometry: state.geometry }; }

  function rebuildTable() {
    var k = 2 * Math.PI / state.lambda;
    var rMax = Math.hypot(Nx + x0(), Ny + state.N * state.a) + 10;
    table = W.buildHankelTable(k, rMax);
  }

  function recomputeAll() {
    rebuildTable();
    incident = W.computeField(W.makeField(Nx, Ny), [{ x: x0(), y: y0, sign: 1 }], table);
    scattered = W.computeField(W.makeField(Nx, Ny),
      W.generateImages(state.geometry, state.N, x0(), y0, state.a), table);
    recomputeTotal();
  }

  function recomputeTotal() {
    total = W.addComplex(W.makeField(Nx, Ny), incident, scattered);
    var amp = W.centerlineAmplitude(total, y0);
    var max = 1e-9;
    for (var i = 0; i < amp.length; i++) if (amp[i] > max) max = amp[i];
    scale = max * 0.55;
    var xs = []; for (var t = 0; t < Nx; t++) xs.push(t);
    theoryArr = W.theoryCurve(state.lambda, state.a, x0(), xs);
    syncLabels();
  }

  function syncLabels() {
    el('lambdaVal').textContent = state.lambda + ' 셀';
    el('aVal').textContent = state.a + ' 셀 (2a=' + (2 * state.a) + ')';
    el('nVal').textContent = state.N + ' 쌍';
    var info = W.cutoffInfo(state.lambda, state.a);
    el('cutoffBadge').textContent = info.evanescent
      ? '차단: λ > 2a → 도파관 따라 지수 감쇠'
      : '전파: λ < 2a → 모드 진행';
    el('kappaInfo').textContent = info.evanescent
      ? '이론 감쇠상수 κ = ' + info.kappa.toFixed(4) + ' /셀'
      : '도파관 파수 k_guide = ' + info.kguide.toFixed(4) + ' /셀';
  }

  function render() {
    state.phase += 0.15;
    W.drawField(gInc, incident, scale, state.phase);
    W.drawField(gScat, scattered, scale, state.phase);
    W.drawField(gTot, total, scale, state.phase);
    var g = geom();
    W.drawPlates(gInc, g); W.drawPlates(gScat, g); W.drawPlates(gTot, g);
    var imgs = W.generateImages(state.geometry, state.N, x0(), y0, state.a);
    var orig = { x: x0(), y: y0 };
    W.drawSourceDots(gInc, [], orig, g);
    W.drawSourceDots(gScat, imgs, null, g);
    W.drawSourceDots(gTot, imgs, orig, g);
    W.drawGraph(gGraph, W.centerlineAmplitude(total, y0), theoryArr, x0(), g);
    requestAnimationFrame(render);
  }

  function setGeometry(gname) {
    state.geometry = gname;
    el('tabA').classList.toggle('active', gname === 'A');
    el('tabB').classList.toggle('active', gname === 'B');
    recomputeAll();
  }
  el('tabA').addEventListener('click', function () { setGeometry('A'); });
  el('tabB').addEventListener('click', function () { setGeometry('B'); });

  el('lambda').addEventListener('input', function (e) {
    state.lambda = +e.target.value; recomputeAll();
  });
  el('aGap').addEventListener('input', function (e) {
    state.a = +e.target.value; recomputeAll();
  });
  el('nImg').addEventListener('input', function (e) {
    state.N = +e.target.value; recomputeAll(); el('nImg').value = state.N;
  });

  var playTimer = null;
  el('playBtn').addEventListener('click', function () {
    if (state.playing) {
      clearInterval(playTimer); state.playing = false;
      el('playBtn').textContent = '▶ 영상 누적 재생'; return;
    }
    state.playing = true; el('playBtn').textContent = '⏸ 정지';
    state.N = 0; el('nImg').value = 0; recomputeAll();
    playTimer = setInterval(function () {
      if (state.N >= 40) {
        clearInterval(playTimer); state.playing = false;
        el('playBtn').textContent = '▶ 영상 누적 재생'; return;
      }
      state.N += 1; el('nImg').value = state.N;
      if (state.geometry === 'A') {
        var m = state.N, sign = (m % 2 === 0) ? 1 : -1;
        W.addOneSource(scattered, { x: x0(), y: y0 + m * state.a, sign: sign }, table);
        W.addOneSource(scattered, { x: x0(), y: y0 - m * state.a, sign: sign }, table);
        recomputeTotal();
      } else {
        recomputeAll();
      }
    }, 250);
  });

  setGeometry('A');
  requestAnimationFrame(render);
})();
