(function (global) {
  'use strict';

  function waveNumber(lambda) { return 2 * Math.PI / lambda; }

  function cutoffInfo(lambda, a) {
    var cutoffLambda = 2 * a;
    var evanescent = lambda > cutoffLambda;
    var k = 2 * Math.PI / lambda;
    var kc = Math.PI / a;
    var kappa = null, kguide = null;
    if (evanescent) kappa = Math.sqrt(kc * kc - k * k);
    else kguide = Math.sqrt(k * k - kc * kc);
    return { cutoffLambda: cutoffLambda, evanescent: evanescent,
             kappa: kappa, kguide: kguide };
  }

  function theoryCurve(lambda, a, x0, xs) {
    var info = cutoffInfo(lambda, a);
    var out = [];
    for (var i = 0; i < xs.length; i++) {
      var dx = xs[i] - x0;
      out.push(info.evanescent ? Math.exp(-info.kappa * dx) : 1);
    }
    return out;
  }

  function fitExponential(ampArr, xStart, xEnd) {
    var sumXX = 0, sumXY = 0, sumX = 0, sumY = 0, cnt = 0;
    for (var x = xStart; x <= xEnd; x++) {
      if (ampArr[x] < 1e-10) continue;
      var lv = Math.log(ampArr[x]);
      sumXX += x * x; sumXY += x * lv; sumX += x; sumY += lv; cnt++;
    }
    if (cnt < 2) return 0;
    var denom = cnt * sumXX - sumX * sumX;
    if (Math.abs(denom) < 1e-12) return 0;
    var slope = (cnt * sumXY - sumX * sumY) / denom;
    return -slope;
  }

  var API = { waveNumber: waveNumber, cutoffInfo: cutoffInfo, theoryCurve: theoryCurve,
              fitExponential: fitExponential };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else { global.WG = global.WG || {}; Object.assign(global.WG, API); }
})(typeof globalThis !== 'undefined' ? globalThis : this);
