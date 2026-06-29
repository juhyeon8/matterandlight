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

  var API = { waveNumber: waveNumber, cutoffInfo: cutoffInfo, theoryCurve: theoryCurve };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else { global.WG = global.WG || {}; Object.assign(global.WG, API); }
})(typeof globalThis !== 'undefined' ? globalThis : this);
