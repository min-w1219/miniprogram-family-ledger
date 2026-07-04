const app = getApp();
const { formatAmount, today } = require('../../utils/constants');

Page({
  data: {
    startDate: '',
    endDate: '',
    viewMode: 'personal',
    exportFormat: 'csv',
    billCount: 0,
    totalExpense: '0.00',
    totalIncome: '0.00',
    exporting: false,
  },

  onShow() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    this.setData({
      startDate: `${y}-${m}-01`,
      endDate: today(),
      viewMode: app.globalData.viewMode || 'personal',
    });
    this.updatePreview();
  },

  onStartDate(e) { this.setData({ startDate: e.detail.value }); this.updatePreview(); },
  onEndDate(e) { this.setData({ endDate: e.detail.value }); this.updatePreview(); },
  setViewMode(e) { this.setData({ viewMode: e.currentTarget.dataset.mode }); this.updatePreview(); },
  setFormat(e) { this.setData({ exportFormat: e.currentTarget.dataset.format }); },

  updatePreview() {
    const bills = this.getFilteredBills();
    const expense = bills.filter(b => b.type === 'expense').reduce((s, b) => s + b.amount, 0);
    const income = bills.filter(b => b.type === 'income').reduce((s, b) => s + b.amount, 0);
    this.setData({
      billCount: bills.length,
      totalExpense: formatAmount(expense),
      totalIncome: formatAmount(income),
    });
  },

  getFilteredBills() {
    return app.getBills(this.data.viewMode)
      .filter(b => b.date >= this.data.startDate && b.date <= this.data.endDate);
  },

  exportData() {
    const bills = this.getFilteredBills();
    if (!bills.length) {
      wx.showToast({ title: '该时间段无数据', icon: 'none' });
      return;
    }

    this.setData({ exporting: true });
    wx.vibrateShort({ type: 'medium' });

    const fmt = this.data.exportFormat;
    let content = '';

    if (fmt === 'csv') {
      content = '﻿日期,类型,分类,金额,备注\n';
      bills.forEach(b => {
        content += `${b.date},${b.type === 'expense' ? '支出' : '收入'},${b.name},${(b.type === 'expense' ? '-' : '')}${(b.amount / 100).toFixed(2)},${b.note || ''}\n`;
      });
    } else {
      // 纯文本格式，方便粘贴到微信/备忘录
      content = `📊 账单导出 (${this.data.startDate} ~ ${this.data.endDate})\n`;
      content += `━━━━━━━━━━━━━━━━\n`;
      bills.forEach(b => {
        const sign = b.type === 'expense' ? '-' : '+';
        content += `${b.icon} ${b.date} ${b.name}\n   ${sign}¥${(b.amount / 100).toFixed(2)} ${b.note ? '· ' + b.note : ''}\n`;
      });
      content += `━━━━━━━━━━━━━━━━\n`;
      content += `支出合计：-¥${this.data.totalExpense}\n`;
      content += `收入合计：+¥${this.data.totalIncome}\n`;
    }

    wx.setClipboardData({
      data: content,
      success: () => {
        wx.showToast({ title: `✅ 已复制 ${bills.length} 条记录`, icon: 'success', duration: 2000 });
        this.setData({ exporting: false });
      },
      fail: () => {
        wx.showToast({ title: '复制失败，请重试', icon: 'none' });
        this.setData({ exporting: false });
      },
    });
  },
});
