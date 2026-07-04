const app = getApp();
const { formatAmount } = require('../../utils/constants');

Page({
  data: {
    period: 'month', year: 2026, month: 7,
    summary: { totalExpense: '0', totalIncome: '0', balance: 0, balanceDisplay: '0' },
    catStats: [], weekData: [],
  },

  onShow() { this.loadStats(); },

  prevMonth() {
    let { year, month } = this.data;
    if (month === 1) { year--; month = 12; } else { month--; }
    this.setData({ year, month });
    this.loadStats();
  },
  nextMonth() {
    let { year, month } = this.data;
    if (month === 12) { year++; month = 1; } else { month++; }
    // 不能超过当前月
    const now = new Date();
    if (year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth()+1)) return;
    this.setData({ year, month });
    this.loadStats();
  },

  switchPeriod(e) {
    const p = e.currentTarget.dataset.period;
    const now = new Date();
    this.setData({ period: p, year: now.getFullYear(), month: now.getMonth()+1 });
    this.loadStats();
  },

  loadStats() {
    const vm = app.globalData.viewMode;
    const { period, year, month } = this.data;
    const m = String(month).padStart(2,'0');
    let start, end;
    if (period === 'month') { start = `${year}-${m}-01`; end = `${year}-${m}-31`; }
    else if (period === 'year') { start = `${year}-01-01`; end = `${year}-12-31`; }
    else { start = end = `${year}-${m}-${String(new Date().getDate()).padStart(2,'0')}`; }

    const bills = app.getBills(vm).filter(b => b.date >= start && b.date <= end);
    const totalExpense = bills.filter(b => b.type === 'expense').reduce((s,b) => s+b.amount, 0);
    const totalIncome = bills.filter(b => b.type === 'income').reduce((s,b) => s+b.amount, 0);

    // 分类聚合
    const catMap = {};
    bills.forEach(b => {
      const k = `${b.icon}|${b.name}|${b.type}`;
      if (!catMap[k]) catMap[k] = { icon: b.icon, name: b.name, type: b.type, total: 0, count: 0 };
      catMap[k].total += b.amount; catMap[k].count++;
    });
    const totalAll = totalExpense + totalIncome || 1;
    const catStats = Object.values(catMap).sort((a,b) => b.total-a.total)
      .map(c => ({ ...c, amountYuan: formatAmount(c.total), percent: Math.round(c.total/totalAll*100) }));

    this.setData({
      summary: { totalExpense: formatAmount(totalExpense), totalIncome: formatAmount(totalIncome), balance: totalIncome-totalExpense, balanceDisplay: formatAmount(Math.abs(totalIncome-totalExpense)) },
      catStats,
    });

    // 延迟画折线图（等 DOM 渲染完）
    setTimeout(() => this.drawWeekChart(), 300);
  },

  drawWeekChart() {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      days.push({ label: `${d.getMonth()+1}/${d.getDate()}`, date: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`, expense: 0 });
    }
    const vm = app.globalData.viewMode;
    days.forEach(day => {
      day.expense = app.getBills(vm).filter(b => b.date === day.date && b.type === 'expense').reduce((s,b) => s+b.amount, 0);
    });
    const maxVal = Math.max(...days.map(d => d.expense), 100);

    const query = wx.createSelectorQuery();
    query.select('#weekChart').fields({ node: true, size: true }).exec((res) => {
      if (!res[0]?.node) { setTimeout(() => this.drawWeekChart(), 500); return; }
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getSystemInfoSync().pixelRatio;
      const w = res[0].width, h = res[0].height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const pad = { top: 24, right: 16, bottom: 40, left: 48 };
      const pw = w - pad.left - pad.right, ph = h - pad.top - pad.bottom;
      const stepX = pw / 6;
      const getX = (i) => pad.left + stepX * i;
      const getY = (v) => pad.top + ph - (v / maxVal) * ph;

      // 网格
      ctx.strokeStyle = '#F5F5F5'; ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const y = pad.top + (ph / 4) * i;
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();
        ctx.fillStyle = '#CCC'; ctx.font = '20rpx sans-serif'; ctx.textAlign = 'right';
        ctx.fillText(`¥${((maxVal/4)*(4-i)/100).toFixed(0)}`, pad.left - 8, y + 5);
      }
      // X 轴
      ctx.textAlign = 'center'; ctx.fillStyle = '#999';
      for (let i = 0; i < 7; i++) ctx.fillText(days[i].label, getX(i), h - pad.bottom + 28);

      // 渐变填充
      const grad = ctx.createLinearGradient(0, pad.top, 0, h - pad.bottom);
      grad.addColorStop(0, 'rgba(232,125,142,0.25)');
      grad.addColorStop(1, 'rgba(232,125,142,0.02)');
      ctx.beginPath(); ctx.moveTo(getX(0), h - pad.bottom);
      for (let i = 0; i < 7; i++) ctx.lineTo(getX(i), getY(days[i].expense));
      ctx.lineTo(getX(6), h - pad.bottom); ctx.closePath();
      ctx.fillStyle = grad; ctx.fill();

      // 折线
      ctx.beginPath(); ctx.strokeStyle = '#E87D8E'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) i === 0 ? ctx.moveTo(getX(i), getY(days[i].expense)) : ctx.lineTo(getX(i), getY(days[i].expense));
      ctx.stroke();

      // 数据点
      for (let i = 0; i < 7; i++) {
        const cx = getX(i), cy = getY(days[i].expense);
        ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#E87D8E'; ctx.lineWidth = 2; ctx.stroke();
        if (days[i].expense > 0) {
          ctx.fillStyle = '#E87D8E'; ctx.font = '18rpx sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(`¥${(days[i].expense/100).toFixed(0)}`, cx, cy - 12);
        }
      }
      this.setData({ weekData: days });
    });
  },
});
