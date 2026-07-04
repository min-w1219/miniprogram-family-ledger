const app = getApp();
const { formatAmount } = require('../../utils/constants');
const { startRecord, showVoiceInput } = require('../../utils/voice');

Page({
  data: {
    viewMode: 'personal',
    greetingEmoji: '🌙',
    greetingText: '晚上好',
    todayText: '',
    budgetInfo: {},
    todayStats: { expense: '0.00', income: '0.00', count: 0 },
    quickEntries: [],
    recentBills: [],
    isRecording: false,
  },

  onShow() {
    this.setData({ viewMode: app.globalData.viewMode });
    this.setGreeting();
    this.refreshAll();
  },

  setGreeting() {
    const hour = new Date().getHours();
    let emoji, text;
    if (hour >= 5 && hour < 12) { emoji = '🌅'; text = '早上好'; }
    else if (hour >= 12 && hour < 14) { emoji = '☀️'; text = '中午好'; }
    else if (hour >= 14 && hour < 18) { emoji = '🌤️'; text = '下午好'; }
    else { emoji = '🌙'; text = '晚上好'; }

    const days = ['日','一','二','三','四','五','六'];
    const d = new Date();
    this.setData({
      greetingEmoji: emoji,
      greetingText: text,
      todayText: `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 星期${days[d.getDay()]}`,
    });
  },

  refreshAll() {
    const vm = this.data.viewMode;
    const bi = app.getBudgetInfo();
    this.setData({
      budgetInfo: bi.enabled ? {
        enabled: true, spent: formatAmount(bi.spent), total: formatAmount(bi.total),
        remaining: formatAmount(bi.remaining), percent: bi.percent, overBudget: bi.overBudget,
      } : { enabled: false },
      todayStats: (() => { const ts = app.getTodayStats(vm); return { expense: formatAmount(ts.expense), income: formatAmount(ts.income), count: ts.count }; })(),
      recentBills: app.getBills(vm).slice(0, 20).map(b => ({ ...b, amountYuan: formatAmount(b.amount) })),
      quickEntries: this.buildQuickEntries(),
    });
  },

  buildQuickEntries() {
    const freq = {};
    app.globalData.bills.forEach(b => {
      const key = `${b.icon}|${b.name}|${b.amount}|${b.type}`;
      freq[key] = (freq[key] || 0) + 1;
    });
    return Object.entries(freq).sort((a,b) => b[1]-a[1]).slice(0,5).map(([key]) => {
      const [icon, name, amount, type] = key.split('|');
      return { icon, name, amount: parseInt(amount), type, label: `${name}${formatAmount(parseInt(amount))}元` };
    });
  },

  toggleView() {
    const next = this.data.viewMode === 'personal' ? 'family' : 'personal';
    app.globalData.viewMode = next;
    this.setData({ viewMode: next });
    this.refreshAll();
  },

  quickAdd(e) {
    const { icon, name, amount, type } = e.currentTarget.dataset.item;
    wx.vibrateShort({ type: 'light' });
    app.addBill({ icon, name, amount, type, date: app.today(), note: '', visibility: 'public' });
    wx.showToast({ title: `✅ ${name} ¥${formatAmount(amount)}`, icon: 'success', duration: 800 });
    this.refreshAll();
  },

  deleteBill(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除账单', content: '确定删除吗？', confirmColor: '#FF6B7B',
      success: (res) => { if (res.confirm) { app.deleteBill(id); wx.showToast({ title: '已删除', icon: 'success' }); this.refreshAll(); } },
    });
  },

  // ====== 语音录入 ======
  startVoice() {
    if (this.data.isRecording) return;
    this.setData({ isRecording: true });
    wx.vibrateShort({ type: 'medium' });

    const stopFn = startRecord((err, result) => {
      this.setData({ isRecording: false });
      if (err) { wx.showToast({ title: '没听清，请重试', icon: 'none' }); return; }
      if (result.pluginMode && result.parsed) {
        this.createVoiceBill(result.parsed);
        return;
      }
      showVoiceInput((inputErr, parsed) => {
        if (inputErr) return;
        if (parsed) { this.createVoiceBill(parsed); }
        else { wx.showToast({ title: '未识别到金额，请重试', icon: 'none' }); }
      });
    });
    this._voiceStop = stopFn;
  },

  createVoiceBill(parsed) {
    const { amount, type, icon, name, note } = parsed;
    app.addBill({ icon, name, amount, type, date: app.today(), note, visibility: 'public' });
    wx.showToast({ title: `✅ ${icon} ${name} ¥${(amount/100).toFixed(2)}`, icon: 'success', duration: 1500 });
    this.refreshAll();
  },

  stopVoice() {
    if (!this.data.isRecording) return;
    if (this._voiceStop) { this._voiceStop(); this._voiceStop = null; }
  },

  onPullDownRefresh() {
    this.refreshAll();
    wx.stopPullDownRefresh();
    wx.showToast({ title: '已刷新', icon: 'success', duration: 600 });
  },
});
