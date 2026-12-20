/* Leitor de QR/código de barras e utilitários da chave de acesso (NF-e/NFC-e). */
(function (root) {
  'use strict';

  var UF = {11:'RO',12:'AC',13:'AM',14:'RR',15:'PA',16:'AP',17:'TO',21:'MA',22:'PI',23:'CE',24:'RN',25:'PB',26:'PE',27:'AL',28:'SE',29:'BA',31:'MG',32:'ES',33:'RJ',35:'SP',41:'PR',42:'SC',43:'RS',50:'MS',51:'MT',52:'GO',53:'DF'};

  function luminancia(rgba, w, h) {
    var lum = new Uint8ClampedArray(w * h);
    for (var i = 0, j = 0; i < lum.length; i++, j += 4) {
      lum[i] = (rgba[j] * 299 + rgba[j + 1] * 587 + rgba[j + 2] * 114) / 1000;
    }
    return lum;
  }

  function decodificar(Z, lum, w, h, formatos) {
    var hints = new Map();
    var fmts = (formatos || ['QR_CODE', 'CODE_128', 'ITF']).map(function (n) { return Z.BarcodeFormat[n]; });
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, fmts);
    hints.set(Z.DecodeHintType.TRY_HARDER, true);
    var fonte = new Z.RGBLuminanceSource(lum, w, h);
    var bins = [Z.HybridBinarizer, Z.GlobalHistogramBinarizer];
    for (var i = 0; i < bins.length; i++) {
      try {
        var leitor = new Z.MultiFormatReader();
        leitor.setHints(hints);
        var r = leitor.decode(new Z.BinaryBitmap(new bins[i](fonte)));
        return { formato: Z.BarcodeFormat[r.getBarcodeFormat()], texto: r.getText() };
      } catch (e) { /* tenta o próximo */ }
    }
    return null;
  }

  function soDigitos(s) { return String(s || '').replace(/\D/g, ''); }

  function dvChave(c43) {
    var soma = 0, peso = 2;
    for (var i = 42; i >= 0; i--) {
      soma += Number(c43.charAt(i)) * peso;
      peso = peso === 9 ? 2 : peso + 1;
    }
    var resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  }

  function validarChave(c) {
    return /^\d{44}$/.test(c) && dvChave(c.slice(0, 43)) === Number(c.charAt(43));
  }

  function parseChave(c) {
    if (!/^\d{44}$/.test(c)) return null;
    var m = c.slice(20, 22);
    return {
      uf: UF[Number(c.slice(0, 2))] || c.slice(0, 2),
      ano: '20' + c.slice(2, 4),
      mes: c.slice(4, 6),
      cnpj: c.slice(6, 20),
      modelo: m,
      modeloNome: m === '55' ? 'NF-e (modelo 55)' : m === '65' ? 'NFC-e (modelo 65)' : 'Modelo ' + m,
      serie: Number(c.slice(22, 25)),
      numero: Number(c.slice(25, 34)),
      valida: validarChave(c)
    };
  }

  function formatarCnpj(d) {
    d = soDigitos(d);
    return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : d;
  }

  function formatarChave(c) { return soDigitos(c).slice(0, 44).replace(/(\d{4})(?=\d)/g, '$1 '); }

  // Recebe o texto lido (URL do QR code ou dígitos do código de barras).
  function interpretar(texto) {
    var t = String(texto || '').trim();
    var ehUrl = /^https?:\/\//i.test(t);
    var chave = null;
    if (ehUrl) {
      var m = t.match(/[?&](?:p|chNFe)=(\d{44})/i) || t.match(/(\d{44})/);
      chave = m ? m[1] : null;
    } else {
      var d = soDigitos(t);
      for (var i = 0; i + 44 <= d.length; i++) {
        var cand = d.substr(i, 44);
        if (validarChave(cand)) { chave = cand; break; }
      }
      if (!chave && d.length >= 44) chave = d.slice(0, 44);
    }
    return { chave: chave, qrUrl: ehUrl ? t : null };
  }


  /* ---------- boletos ---------- */
  function mod10(s) {
    var soma = 0, peso = 2;
    for (var i = s.length - 1; i >= 0; i--) {
      var p = Number(s.charAt(i)) * peso;
      soma += p > 9 ? p - 9 : p;
      peso = peso === 2 ? 1 : 2;
    }
    return (10 - (soma % 10)) % 10;
  }
  function dvBoleto(c43) {
    var soma = 0, peso = 2;
    for (var i = 42; i >= 0; i--) { soma += Number(c43.charAt(i)) * peso; peso = peso === 9 ? 2 : peso + 1; }
    var r = 11 - (soma % 11);
    return (r === 0 || r === 10 || r === 11) ? 1 : r;
  }
  function dataDoFator(f, hoje) {
    if (!f) return null;
    var a = Date.UTC(1997, 9, 7) + f * 864e5;                    // base antiga (fator 1000 = 03/07/2000)
    var b = f >= 1000 ? Date.UTC(2025, 1, 22) + (f - 1000) * 864e5 : a; // nova base (fator 1000 = 22/02/2025)
    var h = (hoje || new Date()).getTime();
    return new Date(Math.abs(a - h) <= Math.abs(b - h) ? a : b).toISOString().slice(0, 10);
  }
  // Aceita código de barras (44), linha digitável de boleto bancário (47) ou de convênio (48).
  function parseBoleto(texto, hoje) {
    var d = soDigitos(texto), codigo, linhaOk = null;
    if (d.length === 47) {
      linhaOk = mod10(d.slice(0, 9)) === Number(d.charAt(9)) && mod10(d.slice(10, 20)) === Number(d.charAt(20)) && mod10(d.slice(21, 31)) === Number(d.charAt(31));
      codigo = d.slice(0, 4) + d.charAt(32) + d.slice(33, 47) + d.slice(4, 9) + d.slice(10, 20) + d.slice(21, 31);
    } else if (d.length === 48) {
      codigo = d.slice(0, 11) + d.slice(12, 23) + d.slice(24, 35) + d.slice(36, 47);
    } else if (d.length === 44) {
      codigo = d;
    } else return null;
    if (codigo.charAt(0) === '8') {
      var real = codigo.charAt(2) === '6' || codigo.charAt(2) === '7';
      return { tipo: 'convenio', codigo: codigo, valor: real ? Number(codigo.slice(4, 15)) / 100 : null, vencimento: null, valido: null, linhaOk: null };
    }
    var valor = Number(codigo.slice(9, 19)) / 100;
    var okDv = dvBoleto(codigo.slice(0, 4) + codigo.slice(5)) === Number(codigo.charAt(4));
    return { tipo: 'bancario', codigo: codigo, valor: valor > 0 ? valor : null, vencimento: dataDoFator(Number(codigo.slice(5, 9)), hoje), valido: okDv && linhaOk !== false, linhaOk: linhaOk };
  }

  var api = { parseBoleto: parseBoleto, mod10: mod10, dvBoleto: dvBoleto, dataDoFator: dataDoFator, luminancia: luminancia, decodificar: decodificar, soDigitos: soDigitos, validarChave: validarChave,
              parseChave: parseChave, formatarCnpj: formatarCnpj, formatarChave: formatarChave, interpretar: interpretar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Leitor = api;
})(typeof self !== 'undefined' ? self : this);
