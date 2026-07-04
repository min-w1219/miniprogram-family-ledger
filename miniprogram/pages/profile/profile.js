const app = getApp();
const { formatAmount } = require('../../utils/constants');

Page({
  data: {
    nickName: '昕倍',
    totalBills: 0,
    totalDays: 0,
    budgetInfo: {},
    menuItems: [
      { icon: '💰', title: '预算设置', desc: '设置月度预算，控制消费', url: '/pages/budget/budget', color: '#E87D8E' },
      { icon: '📂', title: '分类管理', desc: '自定义收支分类', url: '/pages/category/category', color: '#6C70FF' },
      { icon: '📤', title: '数据导出', desc: '导出账单为 CSV 文件', url: '/pages/export/export', color: '#4ECBAC' },
    ],
    showClearConfirm: false,
  },

  onShow() {
    const bills = app.globalData.bills || [];
    const dates = new Set(bills.map(b => b.date));
    const bi = app.getBudgetInfo();

    this.setData({
      totalBills: bills.length,
      totalDays: dates.size,
      budgetInfo: bi.enabled ? {
        enabled: true,
        spent: formatAmount(bi.spent),
        total: formatAmount(bi.total),
        percent: bi.percent,
        overBudget: bi.overBudget,
        remaining: formatAmount(bi.remaining),
      } : { enabled: false },
    });
  },

  goPage(e) {
    const url = e.currentTarget.dataset.url;
    if (url) wx.navigateTo({ url });
  },

  // 清除数据
  showClearConfirm() {
    wx.showModal({
      title: '⚠️ 清除所有数据',
      content: '将删除所有账单和预算数据，此操作不可恢复。确定继续？',
      confirmText: '确认清除',
      confirmColor: '#FF6B7B',
      success: (res) => {
        if (res.confirm) {
          app.globalData.bills = [];
          app.globalData.budget = 0;
          app.saveData();
          wx.showToast({ title: '数据已清除', icon: 'success' });
          this.onShow();
        }
      },
    });
  },

  // 关于
  showAbout() {
    wx.showModal({
      title: '关于极简家庭账本',
      content: '一款"永不跑路"、零广告的家庭记账小程序。\n\n支持语音记账、智能分类、预算管理、家庭共享。\n\n莫兰迪配色 · 极简交互 · 数据可控',
      showCancel: false,
      confirmText: '知道了',
    });
  },

  // 分享
  onShareAppMessage() {
    return {
      title: '极简家庭账本 · 和你一起管好每一笔钱',
      path: '/pages/index/index',
    };
  },
});
