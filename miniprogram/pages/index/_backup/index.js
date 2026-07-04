// 首页：快捷录入 + 今日概览 + 最近账单
const app = getApp();
const { callCloud, collection } = require('../../utils/cloud');
const { formatAmount, today } = require('../../utils/constants');

Page({
  data: {
    viewMode: 'personal', // 'personal' | 'family'
    greeting: '',
    todayText: '',
    budgetInfo: { enabled: false, spent: '0.00', total: '0.00', remaining: '0.00', percent: 0, overBudget: false },
    todayStats: { expense: '0.00', income: '0.00', count: 0 },
    quickEntries: [],
    recentBills: [],
  },

  onShow() {
    this.setData({ viewMode: app.globalData.viewMode });
    this.setGreeting();
    this.loadBudget();
    this.loadTodayStats();
    this.loadQuickEntries();
    this.loadRecentBills();
  },

  setGreeting() {
    const hour = new Date().getHours();
    let g = '早上好';
    if (hour >= 12 && hour < 18) g = '下午好';
    else if (hour >= 18) g = '晚上好';
    const days = ['日', '一', '二', '三', '四', '五', '六'];
    const d = new Date();
    const todayText = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 星期${days[d.getDay()]}`;
    this.setData({ greeting: g, todayText });
  },

  toggleView() {
    const next = this.data.viewMode === 'personal' ? 'family' : 'personal';
    app.globalData.viewMode = next;
    this.setData({ viewMode: next });
    this.loadTodayStats();
    this.loadRecentBills();
  },

  // 加载预算信息
  async loadBudget() {
    try {
      const openid = app.globalData.openid;
      if (!openid) return;
      const user = await collection('users').doc(openid).get();
      const budget = user.data.monthlyBudget || 0;
      if (!budget) {
        this.setData({ 'budgetInfo.enabled': false });
        return;
      }
      // 查当月支出
      const now = new Date();
      const startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      const endDate = today();
      const res = await callCloud('transaction', {
        action: 'stats',
        viewMode: 'personal',
        startDate,
        endDate,
      });
      const spent = res.summary.totalExpense;
      const remaining = budget - spent;
      const percent = Math.min(100, Math.round((spent / budget) * 100));
      this.setData({
        budgetInfo: {
          enabled: true,
          spent: formatAmount(spent),
          total: formatAmount(budget),
          remaining: formatAmount(Math.max(0, remaining)),
          percent,
          overBudget: remaining < 0,
        },
      });
    } catch (err) {
      console.error('预算加载失败:', err);
    }
  },

  // 今日统计
  async loadTodayStats() {
    try {
      const td = today();
      const res = await callCloud('transaction', {
        action: 'stats',
        viewMode: this.data.viewMode,
        startDate: td,
        endDate: td,
      });
      this.setData({
        todayStats: {
          expense: formatAmount(res.summary.totalExpense),
          income: formatAmount(res.summary.totalIncome),
          count: res.byDate.length ? res.byDate[0].count : 0,
        },
      });
    } catch (err) {
      console.error('今日统计失败:', err);
    }
  },

  // 快捷录入模板
  async loadQuickEntries() {
    try {
      const res = await collection('quickEntries')
        .where({ openid: app.globalData.openid })
        .orderBy('sort', 'asc')
        .limit(10)
        .get();
      this.setData({ quickEntries: res.data });
    } catch (err) {
      console.error('快捷模板加载失败:', err);
    }
  },

  // 最近账单
  async loadRecentBills() {
    try {
      const res = await callCloud('transaction', {
        action: 'list',
        viewMode: this.data.viewMode,
        page: 1,
        pageSize: 20,
      });
      const list = res.list.map((t) => ({
        ...t,
        amountYuan: formatAmount(t.amount),
      }));
      this.setData({ recentBills: list });
    } catch (err) {
      console.error('账单加载失败:', err);
    }
  },

  // 一键快捷录入
  async quickAdd(e) {
    const item = e.currentTarget.dataset.item;
    wx.vibrateShort({ type: 'light' });
    try {
      await callCloud('transaction', {
        action: 'add',
        amount: item.amount,
        type: item.type,
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        categoryIcon: item.categoryIcon,
        date: today(),
        note: '',
        visibility: 'public',
      });
      wx.showToast({ title: '已记录', icon: 'success', duration: 800 });
      this.loadTodayStats();
      this.loadRecentBills();
    } catch (err) {
      wx.showToast({ title: '记录失败', icon: 'error' });
    }
  },

  // 长按删除账单
  deleteBill(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除账单',
      content: '确定要删除这条账单吗？',
      confirmColor: '#FF6B7B',
      success: async (res) => {
        if (res.confirm) {
          try {
            await callCloud('transaction', { action: 'delete', id });
            wx.showToast({ title: '已删除', icon: 'success' });
            this.loadTodayStats();
            this.loadRecentBills();
          } catch (err) {
            wx.showToast({ title: '删除失败', icon: 'error' });
          }
        }
      },
    });
  },
});
