(function (global) {
  'use strict';

  function colorForValue(v, scale) {
    var t = v / scale;
    if (t > 1) t = 1; else if (t < -1) t = -1;
    if (t >= 0) {
      var c = Math.round(255 * (1 - t));
      return { r: 255, g: c, b: c };       // 흰→빨강
    }
    var d = Math.round(255 * (1 + t));
    return { r: d, g: d, b: 255 };          // 흰→파랑
  }

  function centerlineAmplitude(field, j) {
    var Nx = field.Nx, Ny = field.Ny, re = field.re, im = field.im;
    var out = new Float32Array(Nx);
    for (var i = 0; i < Nx; i++) {
      var idx = i * Ny + j;
      out[i] = Math.sqrt(re[idx] * re[idx] + im[idx] * im[idx]);
    }
    return out;
  }

  // 복소장 → 캔버스: 인스턴스값 = re·cosφ + im·sinφ (외향파 규약: φ 증가시 파면이 바깥으로)
  // j 뒤집기: 화면 y는 위로 증가하도록 (j=0이 화면 아래)
  function drawField(ctx, field, scale, phase) {
    var Nx = field.Nx, Ny = field.Ny, re = field.re, im = field.im;
    var img = ctx.createImageData(Nx, Ny);
    var d = img.data, c = Math.cos(phase), s = Math.sin(phase);
    for (var i = 0; i < Nx; i++) {
      for (var j = 0; j < Ny; j++) {
        var idx = i * Ny + j;
        var v = re[idx] * c + im[idx] * s;
        var col = colorForValue(v, scale);
        var p = ((Ny - 1 - j) * Nx + i) * 4;   // j 뒤집기
        d[p] = col.r; d[p + 1] = col.g; d[p + 2] = col.b; d[p + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function drawPlates(ctx, geom) {
    var Ny = geom.Ny, y0 = geom.y0, a = geom.a;
    var jTop = Ny - 1 - (y0 + a / 2), jBot = Ny - 1 - (y0 - a / 2);
    ctx.strokeStyle = '#9aa6d8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, jTop); ctx.lineTo(geom.Nx, jTop);
    ctx.moveTo(0, jBot); ctx.lineTo(geom.Nx, jBot); ctx.stroke();
  }

  function drawSourceDots(ctx, sources, original, geom) {
    var Ny = geom.Ny;
    function dot(x, y, fill) {
      if (x < 0 || x >= geom.Nx) return;
      ctx.fillStyle = fill; ctx.beginPath();
      ctx.arc(x, Ny - 1 - y, 3, 0, Math.PI * 2); ctx.fill();
    }
    for (var i = 0; i < sources.length; i++) {
      dot(sources[i].x, sources[i].y, sources[i].sign > 0 ? '#ff6b6b' : '#5b9bff');
    }
    if (original) dot(original.x, original.y, '#ffd479');
  }

  // fitInterval = {xStart, xEnd} | null,  kappaThy = κ(셀⁻¹) | null
  function drawGraph(ctx, amp, fitInterval, kappaThy, geom) {
    var W = geom.Nx, H = 120;
    ctx.clearRect(0, 0, W, H);
    if (!amp) return;

    var xS, xE, baseline;
    if (fitInterval && kappaThy) {
      // 차단 모드: fitInterval 기준으로 정규화
      xS = fitInterval.xStart;
      xE = Math.min(fitInterval.xEnd + 40, amp.length - 1);
      baseline = amp[xS];
    } else {
      // 전파 모드: x0부터 전체 진폭 표시
      xS = geom.x0; xE = amp.length - 1;
      baseline = 1e-9;
      for (var k = xS; k <= xE; k++) if (amp[k] > baseline) baseline = amp[k];
    }
    if (baseline < 1e-10) return;

    var xRange = Math.max(xE - xS, 1);
    function toX(x) { return (x - xS) / xRange * W; }
    function toY(v) { var c = v < 0 ? 0 : v > 1 ? 1 : v; return H - 6 - c * (H - 16); }

    // 이론 곡선 (점선) — 차단 모드에서만
    if (fitInterval && kappaThy) {
      ctx.strokeStyle = '#ffd479'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (var t = xS; t <= xE; t++) {
        var tv = Math.exp(-kappaThy * (t - xS));
        if (t === xS) ctx.moveTo(toX(t), toY(tv));
        else ctx.lineTo(toX(t), toY(tv));
      }
      ctx.stroke(); ctx.setLineDash([]);
    }

    // 측정 곡선 (실선)
    ctx.strokeStyle = '#7fd6ff'; ctx.lineWidth = 1.8; ctx.beginPath();
    var first = true;
    for (var m = xS; m <= xE; m++) {
      var mv = amp[m] / baseline;
      if (first) { ctx.moveTo(toX(m), toY(mv)); first = false; }
      else ctx.lineTo(toX(m), toY(mv));
    }
    ctx.stroke();
  }

  var API = { colorForValue: colorForValue, centerlineAmplitude: centerlineAmplitude,
              drawField: drawField, drawPlates: drawPlates,
              drawSourceDots: drawSourceDots, drawGraph: drawGraph };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else { global.WG = global.WG || {}; Object.assign(global.WG, API); }
})(typeof globalThis !== 'undefined' ? globalThis : this);
