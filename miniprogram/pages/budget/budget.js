const app = getApp();
const { formatAmount } = require('../../utils/constants');

Page({
  data: {
    budgetYuan: '',
    spentYuan: '0.00',
    remainingYuan: '0.00',
    totalYuan: '0.00',
    percent: 0,
    overBudget: false,
    hasBudget: false,
    dayOfMonth: 0,
    daysInMonth: 0,
    dailyAvg: '0.00',
    dailyBudget: '0.00',
    tipText: '',
  },

  onShow() {
    const bi = app.getBudgetInfo();
    const now = new Date();
    const dayOfMonth = now.getDate();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

    if (bi.enabled) {
      const remaining = bi.remaining;
      const spent = bi.spent;
      const total = bi.total;
      const percent = Math.min(100, Math.round((spent / total) * 100));
      const daysLeft = daysInMonth - dayOfMonth;
      const dailyBudget = daysLeft > 0 ? (remaining / daysLeft) : remaining;

      // 智能提示
      let tipText = '';
      if (percent >= 100) {
        tipText = '⚠️ 本月预算已用完，注意控制支出！';
      } else if (percent >= 80) {
        tipText = `📢 已用 ${percent}%，剩余 ${daysLeft} 天，日均可用 ¥${formatAmount(Math.round(dailyBudget))}`;
      } else if (percent >= 50) {
        const expected = Math.round((total / daysInMonth) * dayOfMonth);
        if (spent > expected) {
          tipText = `⚡ 花得比预期快，建议控制节奏，日均还可用 ¥${formatAmount(Math.round(dailyBudget))}`;
        } else {
          tipText = `✅ 预算节奏正常，剩余 ¥${formatAmount(remaining)}`;
        }
      } else {
        tipText = `🌱 预算充裕，保持良好的消费习惯~`;
      }

      this.setData({
        budgetYuan: (total / 100).toFixed(2),
        spentYuan: formatAmount(spent),
        remainingYuan: formatAmount(remaining),
        totalYuan: formatAmount(total),
        percent,
        overBudget: bi.overBudget,
        hasBudget: true,
        dayOfMonth,
        daysInMonth,
        dailyAvg: formatAmount(Math.round(spent / dayOfMonth)),
        dailyBudget: formatAmount(Math.round(Math.max(0, dailyBudget))),
        tipText,
      });
    } else {
      this.setData({ hasBudget: false, budgetYuan: '' });
    }

    // 画环形图
    setTimeout(() => this.drawRing(), 300);
  },

  drawRing() {
    const { percent, overBudget } = this.data;
    const query = wx.createSelectorQuery();
    query.select('#budgetRing').fields({ node: true, size: true }).exec((res) => {
      if (!res[0]?.node) { setTimeout(() => this.drawRing(), 200); return; }
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getSystemInfoSync().pixelRatio;
      const w = res[0].width, h = res[0].height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.scale(dpr, dpr);

      const cx = w / 2, cy = h / 2;
      const radius = Math.min(w, h) / 2 - 12;
      const lineWidth = 16;

      // 底色环
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#F0F0F5';
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();

      // 进度环
      if (percent > 0) {
        const startAngle = -Math.PI / 2;
        const endAngle = startAngle + (Math.PI * 2 * Math.min(percent, 100)) / 100;
        const grad = ctx.createLinearGradient(w * 0.1, h * 0.1, w * 0.9, h * 0.9);
        if (overBudget) {
          grad.addColorStop(0, '#FF6B7B');
          grad.addColorStop(1, '#FF8E9B');
        } else {
          grad.addColorStop(0, '#4ECBAC');
          grad.addColorStop(0.7, '#6ED8BE');
        }
        ctx.beginPath();
        ctx.arc(cx, cy, radius, startAngle, endAngle);
        ctx.strokeStyle = grad;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    });
  },

  onBudgetInput(e) { this.setData({ budgetYuan: e.detail.value }); },

  saveBudget() {
    const yuan = parseFloat(this.data.budgetYuan);
    if (isNaN(yuan) || yuan <= 0) { wx.showToast({ title: '请输入有效金额', icon: 'none' }); return; }
    if (yuan > 999999) { wx.showToast({ title: '金额不能超过 999,999', icon: 'none' }); return; }
    app.globalData.budget = Math.round(yuan * 100);
    app.saveData();
    wx.vibrateShort({ type: 'medium' });
    wx.showToast({ title: '预算已保存 ✅', icon: 'success' });
    this.onShow();
  },

  clearBudget() {
    wx.showModal({
      title: '取消预算',
      content: '确定取消月度预算设置吗？',
      confirmColor: '#FF6B7B',
      success: (res) => {
        if (res.confirm) {
          app.globalData.budget = 0;
          app.saveData();
          wx.showToast({ title: '已取消预算', icon: 'success' });
          this.onShow();
        }
      },
    });
  },
});
