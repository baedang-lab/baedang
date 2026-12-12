/* 배당설계 — 계산 엔진 + 화면 (외부 라이브러리 없음) */
(function () {
  'use strict';

  // ── 기준값 ───────────────────────────────
  var TAX_KR = 0.154;      // 국내 배당소득세 (소득세 14% + 지방소득세 1.4%)
  var TAX_US = 0.15;       // 미국 원천징수 15%
  var ISA_TAX = 0.099;     // ISA 비과세 초과분 9.9%
  var PENSION_PAYOUT = 0.055; // 연금수령 70세 미만 5.5% (지방세 포함)
  var PENSION_ANNUAL_LIMIT = 9000000; // 연금저축+IRP 세액공제 한도
  var FIN_INCOME_LIMIT = 20000000;
  var HEALTH_LIMIT = 10000000;

  var CYCLES = {
    monthly: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    quarterly: [1, 4, 7, 10],
    semiannual: [1, 7],
    annual: [12]
  };
  var CYCLE_LABEL = { monthly: '매월', quarterly: '분기', semiannual: '반기', annual: '연 1회' };

  // 참고값: 2026-12-04 기준 언론·운용사 공시 분배율 (실제 값은 매달 변동)
  var PRESETS = [
    { name: 'TIGER 미국배당다우존스 (458730)', yield: 2.97, growth: 3.0, cycle: 'monthly', market: 'kr' },
    { name: 'KODEX CD금리액티브 (459580)', yield: 2.94, growth: 0.3, cycle: 'monthly', market: 'kr' },
    { name: 'SOL 코리아고배당', yield: 3.60, growth: 2.0, cycle: 'monthly', market: 'kr' },
    { name: 'PLUS 고배당주위클리고정커버드콜', yield: 19.42, growth: -4.0, cycle: 'monthly', market: 'kr' },
    { name: 'KODEX 200타겟위클리커버드콜 (498400)', yield: 22.17, growth: -5.0, cycle: 'monthly', market: 'kr' },
    { name: 'PLUS 고배당주위클리커버드콜', yield: 26.37, growth: -5.0, cycle: 'monthly', market: 'kr' },
    { name: 'KODEX 미국나스닥100데일리커버드콜OTM (494300)', yield: 26.59, growth: -6.0, cycle: 'monthly', market: 'kr' },
    { name: 'TIGER 배당커버드콜액티브 (472150)', yield: 31.87, growth: -7.0, cycle: 'monthly', market: 'kr' },
    { name: 'JEPQ (미국 나스닥 커버드콜)', yield: 12.93, growth: 2.0, cycle: 'monthly', market: 'us' },
    { name: 'QQQI (미국 나스닥100 커버드콜)', yield: 15.48, growth: 2.0, cycle: 'monthly', market: 'us' },
    { name: 'SCHD (미국 배당성장)', yield: 3.60, growth: 5.0, cycle: 'quarterly', market: 'us' },
    { name: 'QYLD (미국 나스닥100 커버드콜)', yield: 12.78, growth: -3.0, cycle: 'monthly', market: 'us' }
  ];

  // ── 상태 ─────────────────────────────────
  var uid = 1;
  var state = {
    account: 'general',
    principal: 10000000,
    monthly: 0,
    years: 20,
    reinvest: true,
    holdings: [
      makeHolding({ name: 'TIGER 미국배당다우존스 (458730)', yield: 2.97, growth: 3.0, cycle: 'monthly', market: 'kr', weight: 50 }),
      makeHolding({ name: 'SOL 코리아고배당', yield: 3.60, growth: 2.0, cycle: 'monthly', market: 'kr', weight: 30 }),
      makeHolding({ name: 'KODEX 200타겟위클리커버드콜 (498400)', yield: 22.17, growth: -5.0, cycle: 'monthly', market: 'kr', weight: 20 })
    ]
  };

  function makeHolding(o) {
    return {
      id: 'h' + (uid++),
      name: o.name || '새 종목',
      yield: num(o.yield, 5),
      growth: num(o.growth, 0),
      cycle: o.cycle || 'monthly',
      market: o.market || 'kr',
      weight: num(o.weight, 20)
    };
  }

  // ── 유틸 ─────────────────────────────────
  function num(v, d) {
    var n = parseFloat(String(v === undefined || v === null ? '' : v).replace(/,/g, '').trim());
    return isFinite(n) ? n : (d || 0);
  }
  function won(n) {
    if (!isFinite(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR');
  }
  function wonShort(n) {
    if (!isFinite(n)) return '—';
    var a = Math.abs(n);
    if (a >= 100000000) {
      var eok = n / 100000000;
      return (Math.abs(eok) >= 10 ? Math.round(eok) : Math.round(eok * 10) / 10) + '억';
    }
    if (a >= 10000) return Math.round(n / 10000).toLocaleString('ko-KR') + '만';
    return won(n);
  }
  function pct(n, d) {
    if (!isFinite(n)) return '—';
    return (Math.round(n * Math.pow(10, d === undefined ? 2 : d)) / Math.pow(10, d === undefined ? 2 : d)).toFixed(d === undefined ? 2 : d) + '%';
  }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

  // ── 세금 ─────────────────────────────────
  function taxRateOf(market) { return market === 'us' ? TAX_US : TAX_KR; }

  function blend(holdings) {
    var totalW = 0, wY = 0, wG = 0, wT = 0;
    holdings.forEach(function (h) { totalW += Math.max(0, h.weight); });
    if (totalW <= 0) return { yield: 0, growth: 0, tax: TAX_KR, weights: [] };
    var weights = holdings.map(function (h) { return Math.max(0, h.weight) / totalW; });
    holdings.forEach(function (h, i) {
      wY += Math.max(0, h.yield) / 100 * weights[i];
      wG += h.growth / 100 * weights[i];
      wT += taxRateOf(h.market) * weights[i];
    });
    return { yield: wY, growth: wG, tax: wT, weights: weights };
  }

  // 계좌별 연 세금
  function yearTax(account, grossDiv, blendedTax, exemptLeft) {
    if (account === 'general') return { tax: grossDiv * blendedTax, exemptLeft: exemptLeft };
    if (account === 'isa' || account === 'isa_seomin') {
      var taxable = Math.max(0, grossDiv - exemptLeft);
      var used = Math.min(exemptLeft, grossDiv);
      return { tax: taxable * ISA_TAX, exemptLeft: exemptLeft - used };
    }
    return { tax: 0, exemptLeft: exemptLeft }; // 연금: 과세이연
  }

  // ── 시뮬레이션 ───────────────────────────
  function simulate(opts) {
    var b = blend(opts.holdings);
    var principal = Math.max(0, opts.principal);
    var monthly = Math.max(0, opts.monthly);
    var years = Math.max(1, Math.round(opts.years));
    var account = opts.account;
    var reinvest = !!opts.reinvest;
    var exemptLeft = account === 'isa_seomin' ? 4000000 : 2000000;

    var value = principal;
    var cumDiv = 0, cumTax = 0, cumGrossDiv = 0;
    var rows = [];
    var annualAdd = monthly * 12;

    for (var y = 1; y <= years; y++) {
      var grossDiv = value * b.yield;
      var t = yearTax(account, grossDiv, b.tax, exemptLeft);
      exemptLeft = t.exemptLeft;
      var netDiv = grossDiv - t.tax;
      cumDiv += netDiv;
      cumTax += t.tax;
      cumGrossDiv += grossDiv;

      var next = value * (1 + b.growth) + annualAdd + (reinvest ? netDiv : 0);
      rows.push({ year: y, startValue: value, grossDiv: grossDiv, netDiv: netDiv, tax: t.tax, endValue: next, cumDiv: cumDiv });
      value = next;
    }

    var payoutTax = account === 'pension' ? value * PENSION_PAYOUT : 0;
    var finalNet = value - payoutTax;
    var invested = principal + annualAdd * years;
    var realized = finalNet + (reinvest ? 0 : cumDiv);
    var totalReturn = invested > 0 ? (realized - invested) / invested * 100 : 0;

    // 첫해 12개월 분포
    var months = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var totalW = 0;
    opts.holdings.forEach(function (h) { totalW += Math.max(0, h.weight); });
    if (totalW > 0) {
      opts.holdings.forEach(function (h) {
        var w = Math.max(0, h.weight) / totalW;
        var annualGross = principal * w * (Math.max(0, h.yield) / 100);
        var monthsOn = CYCLES[h.cycle] || CYCLES.monthly;
        var per = annualGross / monthsOn.length;
        monthsOn.forEach(function (m) { months[m - 1] += per; });
      });
    }
    var firstGross = months.reduce(function (a, c) { return a + c; }, 0);
    var scale = firstGross > 0 ? (rows[0] ? rows[0].netDiv / firstGross : 1) : 1;
    months = months.map(function (v) { return v * scale; });

    return {
      blended: b, rows: rows, months: months,
      finalValue: value, finalNet: finalNet, payoutTax: payoutTax,
      cumDiv: cumDiv, cumTax: cumTax, cumGrossDiv: cumGrossDiv,
      invested: invested, annualAdd: annualAdd, realized: realized,
      totalReturn: totalReturn,
      year1NetDiv: rows[0] ? rows[0].netDiv : 0,
      year1GrossDiv: rows[0] ? rows[0].grossDiv : 0
    };
  }

  // ── ① 현금흐름 화면 ──────────────────────
  function renderHoldings() {
    var box = $('holdings');
    box.innerHTML = '';
    var totalW = state.holdings.reduce(function (a, h) { return a + Math.max(0, h.weight); }, 0);

    state.holdings.forEach(function (h) {
      var wrap = el('div', 'holding');
      wrap.setAttribute('data-id', h.id);

      var head = el('div', 'holding-head');
      var sel = el('select', 'input preset-select');
      var opt0 = el('option', null, '— 프리셋 선택 (참고값) —');
      opt0.value = '';
      sel.appendChild(opt0);
      PRESETS.forEach(function (p, i) {
        var o = el('option', null, p.name + ' · ' + p.yield + '%');
        o.value = String(i);
        sel.appendChild(o);
      });
      var tag = el('span', 'weight-tag', Math.round(h.weight / (totalW || 1) * 100) + '%');
      var del = el('button', 'del', '×');
      del.type = 'button';
      del.setAttribute('aria-label', '종목 삭제');
      del.addEventListener('click', function () {
        if (state.holdings.length <= 1) return;
        state.holdings = state.holdings.filter(function (x) { return x.id !== h.id; });
        renderHoldings();
        recalcCash();
      });
      head.appendChild(sel);
      head.appendChild(tag);
      head.appendChild(del);
      wrap.appendChild(head);

      var grid = el('div', 'holding-grid');

      grid.appendChild(field('종목명', inputEl('text', h.name, function (v) { h.name = v; }), true));
      grid.appendChild(field('비중 (%)', inputEl('number', h.weight, function (v) { h.weight = num(v, 0); renderWeights(); recalcCash(); }, false, '0.1'), false));
      grid.appendChild(field('연 분배율 (%)', inputEl('number', h.yield, function (v) { h.yield = num(v, 0); recalcCash(); }, false, '0.01'), false));
      grid.appendChild(field('연 성장률 (%)', inputEl('number', h.growth, function (v) { h.growth = num(v, 0); recalcCash(); }, false, '0.1'), false));

      var cycleSel = el('select', 'input');
      ['monthly', 'quarterly', 'semiannual', 'annual'].forEach(function (c) {
        var o = el('option', null, CYCLE_LABEL[c]);
        o.value = c;
        if (h.cycle === c) o.selected = true;
        cycleSel.appendChild(o);
      });
      cycleSel.addEventListener('change', function () { h.cycle = cycleSel.value; recalcCash(); });

      var mktSel = el('select', 'input');
      [['kr', '국내 15.4%'], ['us', '미국 15%']].forEach(function (m) {
        var o = el('option', null, m[1]);
        o.value = m[0];
        if (h.market === m[0]) o.selected = true;
        mktSel.appendChild(o);
      });
      mktSel.addEventListener('change', function () { h.market = mktSel.value; recalcCash(); });

      grid.appendChild(field('지급 주기', cycleSel, false));
      grid.appendChild(field('시장(세율)', mktSel, false));

      wrap.appendChild(grid);

      sel.addEventListener('change', function () {
        if (sel.value === '') return;
        var p = PRESETS[parseInt(sel.value, 10)];
        h.name = p.name; h.yield = p.yield; h.growth = p.growth; h.cycle = p.cycle; h.market = p.market;
        renderHoldings();
        recalcCash();
      });

      box.appendChild(wrap);
    });
  }

  function inputEl(type, value, onChange, full, step) {
    var i = el('input', 'input');
    i.type = type;
    if (type === 'number') { i.inputMode = 'decimal'; i.step = step || '1'; }
    i.value = value;
    i.addEventListener('input', function () { onChange(i.value); });
    return i;
  }
  function field(labelText, node, full) {
    var d = el('div', full ? 'full' : '');
    d.appendChild(el('span', 'mini-label', labelText));
    d.appendChild(node);
    return d;
  }
  function renderWeights() {
    var box = $('holdings');
    var totalW = state.holdings.reduce(function (a, h) { return a + Math.max(0, h.weight); }, 0);
    state.holdings.forEach(function (h) {
      var node = box.querySelector('[data-id="' + h.id + '"] .weight-tag');
      if (node) node.textContent = Math.round(h.weight / (totalW || 1) * 100) + '%';
    });
  }

  function recalcCash() {
    var s = simulate({
      holdings: state.holdings, principal: state.principal, monthly: state.monthly,
      years: state.years, reinvest: state.reinvest, account: state.account
    });
    var sCash = simulate({
      holdings: state.holdings, principal: state.principal, monthly: state.monthly,
      years: state.years, reinvest: false, account: state.account
    });

    var monthlyNet = s.year1NetDiv / 12;
    var monthlyGross = s.year1GrossDiv / 12;

    $('r-monthly').textContent = won(monthlyNet);
    $('r-monthly-sub').textContent =
      '첫해 기준 · 연 세후 ' + won(s.year1NetDiv) + '원 · 배당수익률(세전) ' + pct(s.blended.yield * 100, 1);
    $('r-gross').textContent = won(monthlyGross) + '원';
    $('r-annual').textContent = wonShort(s.rows[s.rows.length - 1].netDiv) + '원';
    $('r-final').textContent = wonShort(s.finalValue) + '원';
    $('r-cumdiv').textContent = wonShort(s.cumDiv) + '원';
    $('r-invested').textContent = wonShort(s.invested) + '원';

    var trEl = $('r-totalret');
    trEl.textContent = (s.totalReturn >= 0 ? '+' : '') + pct(s.totalReturn, 1);
    trEl.className = 'value ' + (s.totalReturn >= 0 ? 'up' : 'down');

    $('result-sub').textContent = state.years + '년 · ' + (state.reinvest ? '재투자' : '현금 수령') +
      ' · ' + accountLabel(state.account) + ' 기준';

    drawBars(s.months);
    drawLine(s.rows, sCash.rows, s.invested);

    // 캘린더 설명
    var positive = s.months.filter(function (v) { return v > 0; });
    var maxM = Math.max.apply(null, positive.concat([0]));
    var minM = Math.min.apply(null, positive.concat([maxM]));
    var emptyIdx = [];
    s.months.forEach(function (v, i) { if (v <= 0) emptyIdx.push((i + 1) + '월'); });
    var calText;
    if (positive.length === 0) {
      calText = '배당이 0으로 계산됐습니다. 분배율을 확인해 주세요.';
    } else if (emptyIdx.length) {
      calText = (12 - emptyIdx.length) + '개월 입금 · 비는 달: ' + emptyIdx.join('·') + '. 지급 주기가 다른 종목을 섞으면 빈 달을 채울 수 있습니다.';
    } else if (maxM / (minM || maxM) < 1.3) {
      calText = '12개월 모두 입금 · 매달 약 ' + won(Math.round((maxM + minM) / 2)) + '원 수준으로 고르게 들어옵니다.';
    } else {
      var maxIdx = s.months.indexOf(maxM) + 1, minIdx = s.months.indexOf(minM) + 1;
      calText = '12개월 모두 입금 · ' + maxIdx + '월이 ' + wonShort(maxM) + '원으로 가장 많고 ' + minIdx + '월은 ' +
        wonShort(minM) + '원입니다 (약 ' + (Math.round(maxM / (minM || 1) * 10) / 10) + '배 차이).';
    }
    $('calendar-note').textContent = calText;

    // 경고
    var alerts = $('alerts');
    alerts.innerHTML = '';
    var annualDivNow = s.rows[s.rows.length - 1].grossDiv;
    if (s.blended.yield >= 0.15) {
      alerts.appendChild(alertEl('warn',
        '분배율이 연 ' + pct(s.blended.yield * 100, 1) + '로 매우 높습니다. 커버드콜·고분배 상품은 분배금의 일부가 원금에서 나올 수 있어, <b>총수익률</b>을 함께 봐야 합니다.'));
    }
    if (s.blended.growth < 0) {
      alerts.appendChild(alertEl('info',
        '성장률을 ' + pct(s.blended.growth * 100, 1) + '로 넣었습니다. 이 경우 받는 배당은 늘어도 평가액은 줄어 총수익이 마이너스가 될 수 있습니다.'));
    }
    if (state.account === 'general' && annualDivNow >= FIN_INCOME_LIMIT * 0.5) {
      alerts.appendChild(alertEl('warn',
        '마지막 해 연 배당소득(세전)이 ' + wonShort(annualDivNow) + '원으로 금융소득종합과세 기준(2,000만원)의 ' +
        Math.round(annualDivNow / FIN_INCOME_LIMIT * 100) + '% 수준입니다. ISA·연금계좌로 옮기면 이 합산에서 빠집니다.'));
    }

    $('calc-note').textContent =
      '연 분배율 ' + pct(s.blended.yield * 100, 2) + ' · 연 성장률 ' + pct(s.blended.growth * 100, 2) +
      ' · 세율 ' + pct(s.blended.tax * 100, 1) + ' 가정. 배당은 연 1회 계산 후 지급 주기대로 나눠 표시하며, ' +
      '납입금은 연말에 더했습니다.' +
      (state.account === 'pension' ? ' 연금계좌는 당장 원천징수하지 않아(과세이연) 세전과 같은 금액으로 보입니다. 받을 때 5.5%를 냅니다.' : '');
  }

  function accountLabel(a) {
    return { general: '일반계좌', isa: 'ISA', isa_seomin: 'ISA 서민형', pension: '연금저축·IRP' }[a] || a;
  }
  function alertEl(kind, html) {
    var d = el('div', 'alert ' + kind);
    d.innerHTML = html;
    return d;
  }

  function drawBars(months) {
    var box = $('bars');
    box.innerHTML = '';
    var max = Math.max.apply(null, months.concat([1]));
    months.forEach(function (v) {
      var col = el('div', 'col');
      var bar = el('div', 'bar' + (v <= 0 ? ' zero' : ''));
      var h = v <= 0 ? 2 : Math.max(3, Math.round(v / max * 100));
      bar.style.height = h + '%';
      bar.title = won(v) + '원';
      col.appendChild(bar);
      box.appendChild(col);
    });
  }

  function drawLine(rows, cashRows, invested) {
    var box = $('linechart');
    var W = 340, H = 170, P = 8;
    var n = rows.length;
    var maxV = Math.max.apply(null,
      rows.map(function (r) { return r.endValue; })
        .concat(cashRows.map(function (r) { return r.endValue + r.cumDiv; }))
        .concat([invested, 1]));
    var step = n > 1 ? (W - P * 2) / (n - 1) : 0;
    function toPts(list, getV) {
      return list.map(function (r, i) {
        var x = P + i * step;
        var y = H - P - (Math.max(0, getV(r)) / maxV) * (H - P * 2);
        return x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
    }
    var pts = toPts(rows, function (r) { return r.endValue; });
    var cashPts = toPts(cashRows, function (r) { return r.endValue + r.cumDiv; });

    var svg = '<svg class="linechart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="기간별 평가액과 누적 배당 추이">';
    svg += '<line x1="' + P + '" y1="' + (H - P) + '" x2="' + (W - P) + '" y2="' + (H - P) + '" stroke="#e2e7f1"/>';
    svg += '<polyline fill="none" stroke="#9fb0d6" stroke-width="2" points="' + cashPts + '"/>';
    svg += '<polyline fill="none" stroke="#1b4dff" stroke-width="2.6" points="' + pts + '"/>';
    svg += '</svg>';
    box.innerHTML = svg;
  }

  // ── ② 목표 역산 ──────────────────────────
  function recalcGoal() {
    var target = num($('g-target').value, 0);
    var y = num($('g-yield').value, 6) / 100;
    var g = num($('g-growth').value, 2) / 100;
    var account = $('g-account').value;
    var monthlyAdd = Math.max(0, num($('g-monthly').value, 0));
    var start = Math.max(0, num($('g-start').value, 0));

    if (!(target > 0)) {
      $('g-principal').textContent = '—';
      $('g-principal-sub').textContent = '목표 금액을 입력하면 필요한 원금이 나옵니다.';
      $('g-years').textContent = '—';
      $('g-needed-monthly').textContent = '—';
      $('g-chart').innerHTML = '';
      $('g-alerts').innerHTML = '';
      return;
    }

    var effTax = account === 'general' ? TAX_KR : (account === 'isa' ? ISA_TAX : PENSION_PAYOUT);
    var netYield = y * (1 - effTax);

    var needPrincipal = netYield > 0 ? target * 12 / netYield : Infinity;
    $('g-principal').textContent = isFinite(needPrincipal) ? won(needPrincipal) : '계산 불가';
    $('g-principal-sub').textContent = isFinite(needPrincipal)
      ? '세후 배당수익률 ' + pct(netYield * 100, 2) + ' 기준 · 대략 ' + wonShort(needPrincipal) + '원'
      : '분배율을 0보다 크게 넣어 주세요.';
    $('g-tax').textContent = pct(effTax * 100, 1);
    $('g-netyield').textContent = pct(netYield * 100, 2);

    // 현재 페이스 도달 연수
    var value = start, years = 0, path = [{ year: 0, income: value * netYield / 12 }];
    while (years < 60) {
      years++;
      var div = value * y * (1 - effTax);
      value = value * (1 + g) + monthlyAdd * 12 + div;
      var income = value * netYield / 12;
      path.push({ year: years, income: income });
      if (income >= target) break;
    }
    var reached = path[path.length - 1].income >= target;
    $('g-years').textContent = reached ? years + '년' : '60년+';
    $('g-years').textContent = reached ? String(years) + '년' : '60년 초과';

    // 10년 안에 도달하기 위한 월 납입
    function incomeAt(mAdd) {
      var v = start;
      for (var i = 0; i < 10; i++) {
        var d = v * y * (1 - effTax);
        v = v * (1 + g) + mAdd * 12 + d;
      }
      return v * netYield / 12;
    }
    var needed = 0;
    if (incomeAt(0) < target) {
      var lo = 0, hi = 100000000;
      for (var k = 0; k < 60; k++) {
        var mid = (lo + hi) / 2;
        if (incomeAt(mid) < target) lo = mid; else hi = mid;
      }
      needed = hi;
      if (needed >= 99999999) needed = Infinity;
    }
    $('g-needed-monthly').textContent = needed === Infinity ? '불가' : (needed === 0 ? '추가 납입 불필요' : won(needed) + '원');

    drawGoalChart(path, target);

    var alerts = $('g-alerts');
    alerts.innerHTML = '';
    if (g < 0) {
      alerts.appendChild(alertEl('warn',
        '성장률이 마이너스입니다. 이 경우 ' + (reached ? years + '년' : '오래') + ' 뒤 원금이 줄어들어 목표에 닿기 어려울 수 있습니다. 커버드콜 ETF는 분배율이 높아도 기준가가 내려가는 경우가 많습니다.'));
    }
    if (account === 'pension' && years > 0) {
      alerts.appendChild(alertEl('info', '연금계좌는 55세 전에 깨면 16.5%를 내야 합니다. 목표 시점이 55세 이전이라면 ISA나 일반계좌가 맞습니다.'));
    }
  }

  function drawGoalChart(path, target) {
    var box = $('g-chart');
    var W = 340, H = 150, P = 8;
    var maxY = Math.max(target, path[path.length - 1].income) * 1.1 || 1;
    var n = Math.max(2, path.length - 1);
    var step = (W - P * 2) / n;
    var pts = path.map(function (p, i) {
      var x = P + i * step;
      var y = H - P - (p.income / maxY) * (H - P * 2);
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    var ty = H - P - (target / maxY) * (H - P * 2);
    var svg = '<svg class="linechart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="목표까지 예상 월 배당금">';
    svg += '<line x1="' + P + '" y1="' + ty.toFixed(1) + '" x2="' + (W - P) + '" y2="' + ty.toFixed(1) + '" stroke="#c2410c" stroke-dasharray="4 3" stroke-width="1.4"/>';
    svg += '<polyline fill="none" stroke="#0d8f7c" stroke-width="2.6" points="' + pts.join(' ') + '"/>';
    svg += '</svg>';
    box.innerHTML = svg;
  }

  // ── ③ 계좌 비교 ──────────────────────────
  function recalcAccount() {
    var principal = Math.max(0, num($('a-principal').value, 0));
    var annual = Math.max(0, num($('a-annual').value, 0));
    var years = num($('a-years').value, 20);
    var y = num($('a-yield').value, 6);
    var g = num($('a-growth').value, 2);
    var salary = num($('a-salary').value, 0);
    var isaExempt = num($('a-isa').value, 2000000);

    var holdings = [{ name: 'blend', yield: y, growth: g, cycle: 'monthly', market: 'kr', weight: 100 }];
    var base = {
      holdings: holdings, principal: principal, monthly: annual / 12, years: years, reinvest: true
    };

    var rate = salary <= 55000000 ? 0.165 : 0.132;
    var pensionDepositPerYear = Math.min(annual, PENSION_ANNUAL_LIMIT);
    var refund = pensionDepositPerYear * rate * years;

    var rows = [
      { key: 'general', label: '일반계좌', s: simulate(Object.assign({}, base, { account: 'general' })), refund: 0 },
      { key: 'isa', label: isaExempt === 4000000 ? 'ISA 서민형' : 'ISA 일반형', s: simulate(Object.assign({}, base, { account: isaExempt === 4000000 ? 'isa_seomin' : 'isa' })), refund: 0 },
      { key: 'pension', label: '연금저축·IRP', s: simulate(Object.assign({}, base, { account: 'pension' })), refund: refund }
    ];

    var best = -Infinity, bestKey = '';
    rows.forEach(function (r) {
      // 세 시나리오 모두 재투자 가정이므로 누적 배당은 평가액에 포함되어 있음
      r.realized = r.s.finalNet + r.refund;
      if (r.realized > best) { best = r.realized; bestKey = r.key; }
    });

    var tbody = $('account-table').querySelector('tbody');
    tbody.innerHTML = '';
    rows.forEach(function (r) {
      var tr = el('tr', r.key === bestKey ? 'best' : '');
      var last = r.s.rows[r.s.rows.length - 1];
      tr.innerHTML =
        '<td>' + r.label + (r.key === bestKey ? ' ★' : '') + '</td>' +
        '<td class="num">' + wonShort(last.netDiv) + '원</td>' +
        '<td class="num">' + wonShort(r.s.finalValue) + '원</td>' +
        '<td class="num">' + (r.s.payoutTax > 0 ? '-' + wonShort(r.s.payoutTax) + '원' : '—') + '</td>' +
        '<td class="num">' + wonShort(r.s.finalNet) + '원</td>' +
        '<td class="num">' + (r.refund > 0 ? '+' + wonShort(r.refund) + '원' : '—') + '</td>';
      tbody.appendChild(tr);
    });

    var alerts = $('a-alerts');
    alerts.innerHTML = '';
    var diff = rows[1].realized - rows[0].realized;
    alerts.appendChild(alertEl('info',
      '같은 조건에서 ISA는 일반계좌보다 <b>' + wonShort(Math.abs(diff)) + '원</b> ' + (diff >= 0 ? '유리' : '불리') +
      '하게 계산됐습니다. 연금계좌는 세액공제 ' + wonShort(refund) + '원을 더하면 차이가 더 벌어지지만, 55세까지 묶이는 돈입니다.'));
    if (annual > PENSION_ANNUAL_LIMIT) {
      alerts.appendChild(alertEl('warn',
        '연 납입 ' + wonShort(annual) + '원 중 ' + wonShort(PENSION_ANNUAL_LIMIT) + '원까지만 세액공제 대상입니다(연금저축 600만 + IRP 300만). 넘는 금액은 ISA로 돌리는 편이 낫습니다.'));
    }
  }

  // ── ④ 세금 체크 ──────────────────────────
  function recalcTax() {
    var div = Math.max(0, num($('t-div').value, 0));
    var interest = Math.max(0, num($('t-int').value, 0));
    var total = div + interest;
    $('t-total').textContent = wonShort(total) + '원';
    var remain = FIN_INCOME_LIMIT - total;
    $('t-remain').textContent = remain >= 0 ? wonShort(remain) + '원' : '초과 ' + wonShort(-remain) + '원';
    $('t-health').textContent = total > HEALTH_LIMIT ? '부과 대상 가능' : '해당 없음';

    var alerts = $('t-alerts');
    alerts.innerHTML = '';
    if (total >= FIN_INCOME_LIMIT) {
      alerts.appendChild(alertEl('warn',
        '<b>금융소득종합과세 대상</b>입니다. 2,000만원을 넘는 금액이 근로·사업소득과 합산돼 6~45% 구간으로 다시 계산됩니다. 고배당기업 배당이 있다면 분리과세 신청으로 부담을 줄일 수 있습니다.'));
    } else if (total >= HEALTH_LIMIT) {
      alerts.appendChild(alertEl('info',
        '1,000만원을 넘어 건강보험료 부과 대상이 될 수 있습니다. 피부양자라면 연 소득 2,000만원 초과 시 자격이 상실될 수 있으니 국민건강보험공단에서 확인하세요.'));
    } else {
      alerts.appendChild(alertEl('info', '2,000만원까지 ' + wonShort(remain) + '원 여유가 있습니다. 이 범위에서는 15.4% 원천징수로 종결됩니다.'));
    }

    var hd = Math.max(0, num($('t-highdiv').value, 0));
    var bands = [
      { label: '2,000만원 이하', rate: 0.154, calc: function (x) { return x * 0.154; } },
      { label: '2,000만원 초과 ~ 3억원', rate: 0.22, calc: function (x) { return Math.min(x, 20000000) * 0.154 + Math.max(0, Math.min(x, 300000000) - 20000000) * 0.22; } },
      { label: '3억원 초과 ~ 50억원', rate: 0.275, calc: function (x) { return 2800000 * 1.1 + Math.max(0, Math.min(x, 5000000000) - 300000000) * 0.275; } },
      { label: '50억원 초과', rate: 0.33, calc: function (x) { return 58800000 * 1.1 + Math.max(0, x - 5000000000) * 0.33; } }
    ];
    var active = hd <= 0 ? -1 : (hd <= 20000000 ? 0 : hd <= 300000000 ? 1 : hd <= 5000000000 ? 2 : 3);
    var tb = $('highdiv-table').querySelector('tbody');
    tb.innerHTML = '';
    bands.forEach(function (b, i) {
      var tr = el('tr', i === active ? 'best' : '');
      tr.innerHTML = '<td>' + b.label + '</td><td class="num">' + pct(b.rate * 100, 1) + '</td>' +
        '<td class="num">' + (i === active ? won(b.calc(hd)) + '원' : '—') + '</td>';
      tb.appendChild(tr);
    });
    var ha = $('highdiv-alert');
    if (!hd) {
      ha.classList.add('hidden');
    } else {
      ha.classList.remove('hidden');
      ha.innerHTML = '적용 세율 <b>' + pct(bands[active].rate * 100, 1) + '</b>, 예상 세금 <b>' + won(bands[active].calc(hd)) +
        '원</b>. 종합소득세 신고 때 분리과세 신청서를 내야 적용되며, 2026년 지급분부터 2029년 지급분까지 한시 적용입니다.';
    }

    $('priority').innerHTML =
      '<ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.75">' +
      '<li><b>연금저축 600만원 → IRP 300만원</b> — 세액공제 16.5%(총급여 5,500만 이하) 또는 13.2%. 올해 낼 세금이 환급액보다 적으면 한도까지만.</li>' +
      '<li><b>ISA 3년</b> — 순이익 200만(서민형 400만)까지 비과세, 초과분 9.9%. 1~3년 안에 쓸 돈은 연금보다 ISA.</li>' +
      '<li><b>ISA 만기 → 연금 전환</b> — 60일 안에 옮기면 전환액 10%(최대 300만)만큼 공제 한도가 늘어납니다.</li>' +
      '<li><b>고배당 분리과세 신청</b> — 2026년 지급분부터. 2천만원 초과 구간이면 최대 30%까지 낮아집니다.</li>' +
      '<li><b>금융소득 2,000만원 관리</b> — 배당이 커지면 ISA·연금으로 옮겨 합산 대상에서 빼세요.</li>' +
      '</ol>';
  }

  // ── 이벤트 연결 ──────────────────────────
  function bindInput(id, fn) {
    var node = $(id);
    if (!node) return;
    node.addEventListener('input', fn);
    node.addEventListener('change', fn);
  }

  function bindChips() {
    document.querySelectorAll('.chips').forEach(function (box) {
      var targetId = box.getAttribute('data-target');
      box.querySelectorAll('.chip').forEach(function (c) {
        c.addEventListener('click', function () {
          var t = $(targetId);
          if (!t) return;
          t.value = c.getAttribute('data-val');
          t.dispatchEvent(new Event('input', { bubbles: true }));
        });
      });
    });
  }

  function bindMoneyInputs() {
    document.querySelectorAll('input[data-money]').forEach(function (inp) {
      inp.addEventListener('focus', function () {
        // 전체 선택: 그대로 타이핑하면 새 금액으로 바뀜
        setTimeout(function () { try { inp.select(); } catch (e) {} }, 0);
      });
      inp.addEventListener('blur', function () {
        var v = num(inp.value, 0);
        inp.value = v ? v.toLocaleString('ko-KR') : '0';
      });
    });
  }

  function initTabs() {
    var tabs = document.querySelectorAll('.tabs [role="tab"]');
    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        tabs.forEach(function (x) {
          x.setAttribute('aria-selected', 'false');
          var p = $(x.getAttribute('aria-controls'));
          if (p) p.classList.add('hidden');
        });
        t.setAttribute('aria-selected', 'true');
        var panel = $(t.getAttribute('aria-controls'));
        if (panel) panel.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  function init() {
    initTabs();
    bindChips();
    renderHoldings();
    bindMoneyInputs();

    bindInput('account', function () { state.account = $('account').value; recalcCash(); });
    bindInput('years', function () { state.years = num($('years').value, 20); recalcCash(); });
    bindInput('principal', function () { state.principal = Math.max(0, num($('principal').value, 0)); recalcCash(); });
    bindInput('monthly', function () { state.monthly = Math.max(0, num($('monthly').value, 0)); recalcCash(); });
    bindInput('reinvest', function () { state.reinvest = $('reinvest').checked; recalcCash(); });

    ['g-target', 'g-yield', 'g-growth', 'g-account', 'g-monthly', 'g-start'].forEach(function (id) {
      bindInput(id, recalcGoal);
    });
    ['a-principal', 'a-annual', 'a-years', 'a-yield', 'a-growth', 'a-salary', 'a-isa'].forEach(function (id) {
      bindInput(id, recalcAccount);
    });
    ['t-div', 't-int', 't-highdiv'].forEach(function (id) { bindInput(id, recalcTax); });

    $('add-holding').addEventListener('click', function () {
      if (state.holdings.length >= 8) return;
      state.holdings.push(makeHolding({ name: '직접 입력 종목', yield: 5, growth: 2, cycle: 'monthly', market: 'kr', weight: 10 }));
      renderHoldings();
      recalcCash();
    });

    recalcCash();
    recalcGoal();
    recalcAccount();
    recalcTax();

    document.querySelectorAll('input[data-money]').forEach(function (inp) {
      inp.value = num(inp.value, 0).toLocaleString('ko-KR');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
