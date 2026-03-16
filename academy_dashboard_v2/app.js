const PASSWORD = '1111';
const UNIT_DIVISOR = 1000000;
const UNIT_LABEL = '백만원';
const GROUPS = [
  { name: '대치본부', academies: ['대치'] },
  {
    name: '중점본부',
    children: [
      { name: '수능', academies: ['강남', '목동', '분당', '대구', '대전'] },
      { name: '기숙', academies: ['최상위권', '남학생', '여학생', '종합관'] },
    ],
  },
];
const METRICS = {
  revenue: '매출',
  cost: '비용',
  cogs: '매출원가',
  sga: '판매관리비',
  common_cost: '공통비',
  op_profit_after_common: '영업이익Ⅰ',
  adj_op_profit: '영업이익Ⅱ',
};
const SUMMARY_METRICS = {
  compact: ['revenue', 'cost', 'op_profit_after_common', 'adj_op_profit'],
  full: ['revenue', 'cogs', 'sga', 'common_cost', 'op_profit_after_common', 'adj_op_profit'],
};

const state = {
  summaryRange: 'recent3',
  raw: [],
  monthly: [],
  years: [],
  academies: [],
  summaryMetricMode: 'compact',
  academyYear: null,
  academyViewMode: 'all',
  selectedAcademy: null,
  currentTab: 'summary',
};

const el = {};

document.addEventListener('DOMContentLoaded', async () => {
  cacheElements();
  bindEvents();
  await loadData();
  initializeControls();
  renderAll();
  await loadAdmissionTable();
});

function cacheElements() {
  el.loginView = document.getElementById('loginView');
  el.dashboardView = document.getElementById('dashboardView');
  el.loginForm = document.getElementById('loginForm');
  el.passwordInput = document.getElementById('passwordInput');
  el.loginError = document.getElementById('loginError');
  el.logoutBtn = document.getElementById('logoutBtn');

  el.tabs = [...document.querySelectorAll('.tab')];
  el.tabPanels = {
    summary: document.getElementById('summaryTab'),
    academy: document.getElementById('academyTab'),
    admission: document.getElementById('admissionTab'),
  };

  el.summaryYearRange = document.getElementById('summaryYearRange');
  el.summaryMetricMode = document.getElementById('summaryMetricMode');
  el.summaryKpis = document.getElementById('summaryKpis');
  el.summaryTable = document.getElementById('summaryTable');
  el.admissionTableWrap = document.getElementById('admissionTableWrap');

  el.academyYearSelect = document.getElementById('academyYearSelect');
  el.academyViewMode = document.getElementById('academyViewMode');
  el.academySelect = document.getElementById('academySelect');
  el.academyKpis = document.getElementById('academyKpis');
  el.lineChart = document.getElementById('lineChart');
  el.barChart = document.getElementById('barChart');
  el.annualTable = document.getElementById('annualTable');
  el.monthlyTable = document.getElementById('monthlyTable');
  el.lineChartLabel = document.getElementById('lineChartLabel');
  el.barChartLabel = document.getElementById('barChartLabel');
  el.annualTableLabel = document.getElementById('annualTableLabel');
  el.monthlyTableLabel = document.getElementById('monthlyTableLabel');
}

function bindEvents() {
  el.loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (el.passwordInput.value === PASSWORD) {
      el.loginError.textContent = '';
      el.loginView.classList.add('hidden');
      el.dashboardView.classList.remove('hidden');
    } else {
      el.loginError.textContent = '비밀번호가 틀렸습니다.';
    }
  });

  el.logoutBtn.addEventListener('click', () => {
    el.passwordInput.value = '';
    el.loginView.classList.remove('hidden');
    el.dashboardView.classList.add('hidden');
  });

  el.tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      state.currentTab = tab.dataset.tab;
      el.tabs.forEach((btn) => btn.classList.toggle('active', btn === tab));
      Object.entries(el.tabPanels).forEach(([key, panel]) => panel.classList.toggle('active', key === state.currentTab));
    });
  });

  el.summaryYearRange.addEventListener('change', () => {
    state.summaryRange = el.summaryYearRange.value;
    renderSummaryTab();
  });
  el.summaryMetricMode.addEventListener('change', () => {
    state.summaryMetricMode = el.summaryMetricMode.value;
    renderSummaryTab();
  });

  el.academyYearSelect.addEventListener('change', () => {
    state.academyYear = Number(el.academyYearSelect.value);
    renderAcademyTab();
  });
  el.academyViewMode.addEventListener('change', () => {
    state.academyViewMode = el.academyViewMode.value;
    el.academySelect.disabled = state.academyViewMode !== 'single';
    renderAcademyTab();
  });
  el.academySelect.addEventListener('change', () => {
    state.selectedAcademy = el.academySelect.value;
    renderAcademyTab();
  });
}

async function loadData() {
  const res = await fetch('data/web_data.csv');
  const text = await res.text();
  const rows = parseCsv(text);
  const cleaned = rows
    .filter((row) => row.academy && Number(row.year) < 2026)
    .map((row) => {
      const revenue = toNumber(row.revenue);
      const cogs = toNumber(row.cogs);
      const sga = toNumber(row.sga);
      const common_cost = toNumber(row.common_cost);
      const op_profit_after_common = toNumber(row.op_profit_after_common);
      const adj_op_profit = toNumber(row.adj_op_profit);
      return {
        academy: row.academy,
        year: Number(row.year),
        month: Number(row.month),
        aggregate_type: row.aggregate_type,
        revenue,
        cogs,
        sga,
        common_cost,
        cost: cogs + sga + common_cost,
        op_profit_after_common,
        adj_op_profit,
      };
    });

  state.raw = cleaned;
  state.monthly = cleaned.filter((row) => row.aggregate_type === '월별');
  state.years = [...new Set(state.monthly.map((d) => d.year))].sort((a, b) => a - b);
  state.academies = [...new Set(state.monthly.map((d) => d.academy))].sort((a, b) => a.localeCompare(b, 'ko'));
}


async function loadAdmissionTable() {
  if (!el.admissionTableWrap) return;
  try {
    const res = await fetch('data/admissions_2026.html');
    const html = await res.text();
    el.admissionTableWrap.innerHTML = html;
  } catch (error) {
    el.admissionTableWrap.innerHTML = '<div style="padding:16px;">입결 표를 불러오지 못했습니다.</div>';
    console.error(error);
  }
}

function initializeControls() {
  const recentYears = state.years.filter((y) => y >= 2021);
  const latestYear = Math.max(...recentYears);
  state.academyYear = latestYear;
  state.selectedAcademy = state.academies[0];

  const summaryOptions = [
    { value: 'recent3', label: '최근 3개년' },
    { value: 'recent5', label: '최근 5개년' },
    { value: 'all', label: '전체 연도' },
  ];
  el.summaryYearRange.innerHTML = summaryOptions.map((opt) => `<option value="${opt.value}">${opt.label}</option>`).join('');
  el.summaryMetricMode.value = state.summaryMetricMode;

  el.academyYearSelect.innerHTML = recentYears.sort((a, b) => b - a).map((year) => `<option value="${year}">${year}년</option>`).join('');
  el.academyYearSelect.value = String(latestYear);

  el.academySelect.innerHTML = state.academies.map((academy) => `<option value="${academy}">${academy}</option>`).join('');
  el.academySelect.value = state.selectedAcademy;
}

function renderAll() {
  renderSummaryTab();
  renderAcademyTab();
}

function renderSummaryTab() {
  const years = getSummaryYears();
  const metrics = SUMMARY_METRICS[state.summaryMetricMode];
  const annualByAcademy = buildAnnualByAcademy();
  const latestYear = years[years.length - 1];
  const grandTotalLatest = sumMetrics(getRowsForAcademies(state.academies, [latestYear], annualByAcademy));

  const kpiItems = [
    { label: `${latestYear}년 총 매출`, value: grandTotalLatest.revenue },
    { label: `${latestYear}년 총 비용`, value: grandTotalLatest.cost },
    { label: `${latestYear}년 영업이익Ⅰ`, value: grandTotalLatest.op_profit_after_common },
    { label: `${latestYear}년 영업이익Ⅱ`, value: grandTotalLatest.adj_op_profit },
  ];
  el.summaryKpis.innerHTML = kpiItems.map(renderKpiCard).join('');
  renderSummaryTable(years, metrics, annualByAcademy);
}

function renderSummaryTable(years, metrics, annualByAcademy) {
  const colSpan = metrics.length;
  let thead = '<thead>';
  thead += '<tr>';
  thead += '<th class="left group-col sticky-group" rowspan="2">본부</th>';
  thead += '<th class="left second academy-col sticky-category" rowspan="2">구분</th>';
  years.forEach((year) => { thead += `<th colspan="${colSpan}">${year}년</th>`; });
  thead += '</tr><tr>';
  years.forEach(() => { metrics.forEach((metric) => { thead += `<th class="metric-col">${METRICS[metric]}</th>`; }); });
  thead += '</tr></thead>';

  let tbody = '<tbody>';

  GROUPS.forEach((group) => {
    const groupAcademies = flattenAcademies(group);
    const academyRows = group.children ? group.children.flatMap((child) => child.academies) : group.academies;
    const rowSpan = academyRows.length + 1;

    academyRows.forEach((academy, index) => {
      tbody += '<tr>';
      if (index === 0) {
        tbody += `<th class="left group-col sticky-group" rowspan="${rowSpan}">${group.name}</th>`;
      }
      tbody += `<th class="left second academy-col sticky-category academy-name">${academy}</th>`;
      years.forEach((year) => {
        const item = annualByAcademy[academy]?.[year] || emptyMetricSet();
        metrics.forEach((metric) => {
          tbody += `<td class="${numberClass(item[metric] || 0)}">${formatSummaryMetric(metric, item)}</td>`;
        });
      });
      tbody += '</tr>';
    });

    tbody += '<tr class="subtotal-row">';
    tbody += `<th class="left second academy-col sticky-category">${group.name} 소계</th>`;
    years.forEach((year) => {
      const sumYear = sumMetrics(getRowsForAcademies(groupAcademies, [year], annualByAcademy));
      metrics.forEach((metric) => {
        tbody += `<td class="${numberClass(sumYear[metric] || 0)}">${formatSummaryMetric(metric, sumYear)}</td>`;
      });
    });
    tbody += '</tr>';
  });

  tbody += '<tr class="total-row">';
  tbody += '<th class="left group-col sticky-group">전체</th>';
  tbody += '<th class="left second academy-col sticky-category">전체 학원 합계</th>';
  years.forEach((year) => {
    const totalYear = sumMetrics(getRowsForAcademies(state.academies, [year], annualByAcademy));
    metrics.forEach((metric) => {
      tbody += `<td class="${numberClass(totalYear[metric] || 0)}">${formatSummaryMetric(metric, totalYear)}</td>`;
    });
  });
  tbody += '</tr>';
  tbody += '</tbody>';

  el.summaryTable.innerHTML = thead + tbody;
}

function renderAcademyTab() {
  const year = state.academyYear;
  const filteredMonthly = state.monthly.filter((row) => row.year === year);
  const rows = state.academyViewMode === 'all'
    ? filteredMonthly
    : filteredMonthly.filter((row) => row.academy === state.selectedAcademy);

  const annualSummary = summarizeByAcademy(rows);
  const total = sumMetrics(rows);
  const margin = total.revenue ? total.adj_op_profit / total.revenue : 0;

  const kpis = [
    { label: `${year}년 총 매출`, value: total.revenue },
    { label: `${year}년 총 매출원가`, value: total.cogs },
    { label: `${year}년 총 판매관리비`, value: total.sga },
    { label: `${year}년 총 공통비`, value: total.common_cost },
    { label: `${year}년 영업이익Ⅰ`, value: total.op_profit_after_common },
    { label: `${year}년 영업이익Ⅱ`, value: total.adj_op_profit, sub: `조정영업이익률 ${formatPercent(margin)}` },
  ];
  el.academyKpis.innerHTML = kpis.map(renderKpiCard).join('');

  const titleTarget = state.academyViewMode === 'all' ? '전체 학원 합계' : state.selectedAcademy;
  el.lineChartLabel.textContent = `${year}년 ${titleTarget} 월별 흐름입니다. 단위: ${UNIT_LABEL}`;
  el.barChartLabel.textContent = `${year}년 학원별 조정영업이익 비교입니다. 단위: ${UNIT_LABEL}`;
  el.annualTableLabel.textContent = `${year}년 ${titleTarget} 연간 요약입니다. 단위: ${UNIT_LABEL}`;
  el.monthlyTableLabel.textContent = `${year}년 ${titleTarget} 월별 상세입니다. 단위: ${UNIT_LABEL}`;

  renderLineChart(rows);
  renderBarChart(filteredMonthly);
  renderAnnualTable(annualSummary);
  renderMonthlyTable(rows);
}

function renderAnnualTable(summaryRows) {
  const headers = ['구분', '매출', '매출원가', '판매관리비', '공통비', '영업이익Ⅰ', '영업이익Ⅱ'];
  let html = '<thead><tr>' + headers.map((h, i) => `<th class="${i===0?'left':''}">${h}</th>`).join('') + '</tr></thead><tbody>';
  summaryRows.forEach((row) => {
    html += '<tr>';
    html += `<td class="left">${row.label}</td>`;
    ['revenue', 'cogs', 'sga', 'common_cost', 'op_profit_after_common', 'adj_op_profit'].forEach((metric) => {
      html += `<td class="${numberClass(row[metric])}">${formatNumber(row[metric])}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody>';
  el.annualTable.innerHTML = html;
}

function renderMonthlyTable(rows) {
  const monthly = summarizeByMonth(rows);
  let html = '<thead><tr><th class="left">월</th><th>매출</th><th>매출원가</th><th>판매관리비</th><th>공통비</th><th>영업이익Ⅰ</th><th>영업이익Ⅱ</th></tr></thead><tbody>';
  monthly.forEach((row) => {
    html += `<tr><td class="left">${row.month}월</td>`;
    ['revenue', 'cogs', 'sga', 'common_cost', 'op_profit_after_common', 'adj_op_profit'].forEach((metric) => {
      html += `<td class="${numberClass(row[metric])}">${formatNumber(row[metric])}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody>';
  el.monthlyTable.innerHTML = html;
}

function renderLineChart(rows) {
  const monthly = summarizeByMonth(rows);
  const seriesA = monthly.map((row) => row.revenue / UNIT_DIVISOR);
  const seriesB = monthly.map((row) => row.adj_op_profit / UNIT_DIVISOR);
  const labels = monthly.map((row) => `${row.month}월`);
  el.lineChart.innerHTML = `
    <div class="legend">
      <span class="legend-item"><span class="legend-swatch line-a"></span>매출</span>
      <span class="legend-item"><span class="legend-swatch line-b"></span>조정영업이익</span>
    </div>
    ${buildLineSvg(labels, seriesA, seriesB)}
  `;
}

function renderBarChart(rows) {
  const annual = summarizeByAcademy(rows)
    .filter((row) => row.label !== '전체 합계')
    .map((row) => ({ label: row.label, value: row.adj_op_profit / UNIT_DIVISOR }))
    .sort((a, b) => b.value - a.value);
  el.barChart.innerHTML = buildBarSvg(annual);
}

function buildLineSvg(labels, seriesA, seriesB) {
  const width = 820;
  const height = 320;
  const margin = { top: 24, right: 30, bottom: 44, left: 72 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;
  const allValues = [...seriesA, ...seriesB];
  const max = Math.max(...allValues, 0);
  const min = Math.min(...allValues, 0);
  const range = max - min || 1;
  const y = (value) => margin.top + plotH - ((value - min) / range) * plotH;
  const x = (index) => margin.left + (plotW / Math.max(labels.length - 1, 1)) * index;
  const polyline = (series) => series.map((value, idx) => `${x(idx)},${y(value)}`).join(' ');
  const ticks = 5;

  let svg = `<svg class="chart-wrap" viewBox="0 0 ${width} ${height}" role="img" aria-label="월별 추이 차트">`;
  for (let i = 0; i <= ticks; i++) {
    const tickValue = min + (range / ticks) * i;
    const yy = y(tickValue);
    svg += `<line class="grid-line" x1="${margin.left}" y1="${yy}" x2="${width - margin.right}" y2="${yy}"></line>`;
    svg += `<text class="axis-label" x="${margin.left - 8}" y="${yy + 4}" text-anchor="end">${shortNumber(tickValue)}</text>`;
  }
  labels.forEach((label, idx) => {
    svg += `<text class="axis-label" x="${x(idx)}" y="${height - 14}" text-anchor="middle">${label}</text>`;
  });
  svg += `<polyline class="series-main" points="${polyline(seriesA)}"></polyline>`;
  svg += `<polyline class="series-sub" points="${polyline(seriesB)}"></polyline>`;
  seriesA.forEach((value, idx) => { svg += `<circle class="point-main" cx="${x(idx)}" cy="${y(value)}" r="4"></circle>`; });
  seriesB.forEach((value, idx) => { svg += `<circle class="point-sub" cx="${x(idx)}" cy="${y(value)}" r="4"></circle>`; });
  svg += '</svg>';
  return svg;
}

function buildBarSvg(items) {
  const width = 640;
  const rowH = 34;
  const height = 40 + items.length * rowH + 30;
  const left = 90;
  const right = 60;
  const max = Math.max(...items.map((d) => Math.abs(d.value)), 1);
  const plotW = width - left - right;
  let svg = `<svg class="chart-wrap" viewBox="0 0 ${width} ${height}" role="img" aria-label="학원별 조정영업이익 비교 차트">`;
  items.forEach((item, idx) => {
    const y = 30 + idx * rowH;
    const barW = (Math.abs(item.value) / max) * plotW;
    svg += `<text class="bar-label" x="${left - 12}" y="${y + 16}" text-anchor="end">${item.label}</text>`;
    svg += `<rect x="${left}" y="${y}" width="${barW}" height="16" rx="8" class="bar-rect" opacity="${item.value < 0 ? 0.45 : 1}"></rect>`;
    svg += `<text class="bar-label" x="${left + barW + 8}" y="${y + 13}">${formatScaled(item.value)}</text>`;
  });
  svg += '</svg>';
  return svg;
}

function summarizeByAcademy(rows) {
  const map = new Map();
  rows.forEach((row) => {
    const key = row.academy;
    if (!map.has(key)) map.set(key, { label: key, ...emptyMetricSet() });
    addMetrics(map.get(key), row);
  });
  const list = [...map.values()].sort((a, b) => a.label.localeCompare(b.label, 'ko'));
  list.push({ label: '전체 합계', ...sumMetrics(rows) });
  return list;
}

function summarizeByMonth(rows) {
  const map = new Map();
  for (let month = 1; month <= 12; month++) {
    map.set(month, { month, ...emptyMetricSet() });
  }
  rows.forEach((row) => addMetrics(map.get(row.month), row));
  return [...map.values()];
}

function buildAnnualByAcademy() {
  const result = {};
  state.monthly.forEach((row) => {
    if (!result[row.academy]) result[row.academy] = {};
    if (!result[row.academy][row.year]) result[row.academy][row.year] = emptyMetricSet();
    addMetrics(result[row.academy][row.year], row);
  });
  return result;
}

function getRowsForAcademies(academies, years, annualByAcademy) {
  const rows = [];
  academies.forEach((academy) => {
    years.forEach((year) => {
      rows.push(annualByAcademy[academy]?.[year] || emptyMetricSet());
    });
  });
  return rows;
}

function getSummaryYears() {
  if (state.summaryRange === 'all') return state.years;
  if (state.summaryRange === 'recent3') {
    const latest = Math.max(...state.years);
    return state.years.filter((year) => year >= latest - 2);
  }
  return state.years.filter((year) => year >= 2021);
}

function countGroupRows(group) {
  if (group.children) {
    return group.children.reduce((count, child) => count + child.academies.length, 0) + 1;
  }
  return group.academies.length + 1;
}

function flattenAcademies(group) {
  if (group.children) {
    return group.children.flatMap((child) => child.academies);
  }
  return group.academies;
}

function emptyMetricSet() {
  return {
    revenue: 0,
    cost: 0,
    cogs: 0,
    sga: 0,
    common_cost: 0,
    op_profit_after_common: 0,
    adj_op_profit: 0,
  };
}

function addMetrics(target, source) {
  ['revenue', 'cost', 'cogs', 'sga', 'common_cost', 'op_profit_after_common', 'adj_op_profit'].forEach((metric) => {
    target[metric] = (target[metric] || 0) + (source[metric] || 0);
  });
}

function sumMetrics(rows) {
  const total = emptyMetricSet();
  rows.forEach((row) => addMetrics(total, row));
  return total;
}


function formatSummaryMetric(metric, row) {
  const value = row[metric] || 0;
  if (metric === 'op_profit_after_common' || metric === 'adj_op_profit') {
    const margin = row.revenue ? (value / row.revenue) : 0;
    return `<div class="cell-main">${formatNumber(value)}</div><div class="cell-sub">(${formatPercent(margin)})</div>`;
  }
  return formatNumber(value);
}

function renderKpiCard(item) {
  const margin = item.sub ? `<span class="kpi-margin">${item.sub}</span>` : '';
  return `
    <div class="kpi-card">
      <div class="kpi-label">${item.label}</div>
      <div class="kpi-value-row">
        <span class="kpi-value ${numberClass(item.value)}">${formatNumber(item.value)}</span>
        ${margin}
      </div>
      ${!item.sub ? `<div class="kpi-sub">단위: ${UNIT_LABEL}</div>` : ''}
    </div>
  `;
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines.shift().split(',').map((h) => h.trim());
  return lines.map((line) => {
    const values = splitCsvLine(line);
    return headers.reduce((obj, header, idx) => {
      obj[header] = (values[idx] || '').replace(/^"|"$/g, '').trim();
      return obj;
    }, {});
  });
}

function splitCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
      current += char;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

function toNumber(value) {
  return Number(String(value || '0').replace(/,/g, '')) || 0;
}

function formatNumber(value) {
  const scaled = value / UNIT_DIVISOR;
  const rounded = Math.round(scaled);
  return rounded.toLocaleString('ko-KR');
}

function formatScaled(value) {
  return new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(value);
}

function shortNumber(value) {
  return formatScaled(value);
}

function formatPercent(value) {
  return `${(value * 100).toFixed(1)}%`;
}

function numberClass(value) {
  if (value < 0) return 'negative';
  if (value > 0) return 'positive';
  return '';
}
