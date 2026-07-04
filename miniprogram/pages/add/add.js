const app = getApp();
const { today: getToday } = require('../../utils/constants');
const { startRecord, showVoiceInput } = require('../../utils/voice');

const EXPENSE_CATS = [
  { id: 'e1', icon: '🍳', name: '早餐' },
  { id: 'e2', icon: '🍱', name: '午餐' },
  { id: 'e3', icon: '🍲', name: '晚餐' },
  { id: 'e4', icon: '🚇', name: '交通' },
  { id: 'e5', icon: '🛒', name: '购物' },
  { id: 'e6', icon: '🏠', name: '居住' },
  { id: 'e7', icon: '🎮', name: '娱乐' },
  { id: 'e8', icon: '🧋', name: '饮品' },
  { id: 'e9', icon: '💊', name: '医疗' },
  { id: 'e10', icon: '🐱', name: '宠物' },
  { id: 'e11', icon: '👔', name: '服饰' },
  { id: 'e12', icon: '🎁', name: '人情' },
  { id: 'e13', icon: '📦', name: '其他' },
];
const INCOME_CATS = [
  { id: 'i1', icon: '💰', name: '工资' },
  { id: 'i2', icon: '💼', name: '兼职' },
  { id: 'i3', icon: '📈', name: '理财' },
  { id: 'i4', icon: '🧧', name: '红包' },
  { id: 'i5', icon: '↩️', name: '退款' },
  { id: 'i6', icon: '📦', name: '其他' },
];

Page({
  data: {
    type: 'expense', amount: '', displayAmount: '',
    categories: EXPENSE_CATS, selectedCat: null, date: getToday(),
    note: '', visibility: 'public',
    isRecording: false, voiceStatus: '', voiceMode: '',
    keyboardRows: [['1','2','3'],['4','5','6'],['7','8','9'],['.','0','backspace'],['done']],
  },

  onShow() {
    this.setData({ amount: '', displayAmount: '', voiceStatus: '', voiceMode: '' });
    const cats = this.data.type === 'expense' ? EXPENSE_CATS : INCOME_CATS;
    this.setData({ categories: cats, selectedCat: cats[0] });
  },

  switchType(e) {
    const type = e.currentTarget.dataset.type;
    const cats = type === 'expense' ? EXPENSE_CATS : INCOME_CATS;
    this.setData({ type, categories: cats, selectedCat: cats[0] });
  },

  selectCat(e) { this.setData({ selectedCat: e.currentTarget.dataset.item }); },

  onKeyPress(e) {
    const key = e.currentTarget.dataset.key;
    let { amount } = this.data;
    if (key === 'backspace') { amount = amount.slice(0, -1); }
    else if (key === 'done') { this.submit(); return; }
    else if (key === '.') { if (amount.includes('.') || amount === '') amount += '0.'; else amount += '.'; }
    else { if (amount.includes('.')) { if (amount.split('.')[1].length >= 2) return; } else if (amount.length >= 7) return; amount = (amount === '0' && key !== '.') ? key : amount + key; }
    this.setData({ amount, displayAmount: amount || '' });
    wx.vibrateShort({ type: 'light' });
  },

  onDateChange(e) { this.setData({ date: e.detail.value }); },
  onNoteInput(e) { this.setData({ note: e.detail.value }); },
  toggleVisibility() { this.setData({ visibility: this.data.visibility === 'public' ? 'private' : 'public' }); },

  submit() {
    const { amount, type, selectedCat, date, note, visibility } = this.data;
    const num = parseFloat(amount);
    if (!amount || isNaN(num) || num <= 0) { wx.showToast({ title: '请输入金额', icon: 'none' }); return; }
    if (!selectedCat) { wx.showToast({ title: '请选择分类', icon: 'none' }); return; }
    wx.vibrateShort({ type: 'medium' });
    app.addBill({ icon: selectedCat.icon, name: selectedCat.name, amount: Math.round(num * 100), type, date, note: note.trim(), visibility });
    wx.showToast({ title: `✅ ${selectedCat.icon} ${selectedCat.name} ¥${num.toFixed(2)}`, icon: 'success', duration: 1000 });
    this.setData({ amount: '', displayAmount: '', note: '', voiceStatus: '' });
  },

  // ====== 语音记账 v4 ======
  startVoice() {
    if (this.data.isRecording) return;
    this.setData({ isRecording: true, voiceStatus: '正在听...', voiceMode: '' });
    wx.vibrateShort({ type: 'medium' });

    const stopFn = startRecord((err, result) => {
      this.setData({ isRecording: false });
      this._voiceStop = null;

      if (err) {
        this._handleVoiceError(err);
        return;
      }

      if (result.mode === 'plugin' && result.parsed) {
        this.setData({ voiceMode: 'plugin', voiceStatus: '✅ 语音识别' });
        this.applyParsed(result.parsed);
        return;
      }

      if (result.mode === 'plugin' && !result.parsed) {
        this.setData({ voiceStatus: result.raw || '' });
        showVoiceInput((inputErr, parsed) => {
          this.setData({ voiceStatus: '' });
          if (inputErr) return;
          if (parsed) { this.setData({ voiceMode: 'plugin+type' }); this.applyParsed(parsed); }
          else { wx.showToast({ title: '未识别到金额，请手动输入', icon: 'none' }); }
        });
        return;
      }

      if (result.mode === 'manual' && result.needInput) {
        showVoiceInput((inputErr, parsed) => {
          this.setData({ voiceStatus: '' });
          if (inputErr) return;
          if (parsed) { this.setData({ voiceMode: 'type' }); this.applyParsed(parsed); }
          else { wx.showToast({ title: '未识别到金额，请手动输入', icon: 'none' }); }
        });
        return;
      }

      wx.showToast({ title: '没听清，请重试', icon: 'none' });
    });
    this._voiceStop = stopFn;
  },

  _handleVoiceError(err) {
    const msg = err.message || '';
    if (msg === 'too_short') { wx.showToast({ title: '说话时间太短，请重试', icon: 'none' }); }
    else if (msg === 'record_error') { wx.showToast({ title: '录音失败，请授权麦克风权限', icon: 'none' }); }
    else { wx.showToast({ title: '没听清，请重试', icon: 'none' }); }
    this.setData({ voiceMode: '', voiceStatus: '' });
  },

  stopVoice() {
    if (!this.data.isRecording) return;
    if (this._voiceStop) { this._voiceStop(); this._voiceStop = null; }
    if (this.data.isRecording) { this.setData({ isRecording: false, voiceStatus: '' }); }
  },

  applyParsed(parsed) {
    const { amount, type, icon, name, note } = parsed;
    const cats = type === 'expense' ? EXPENSE_CATS : INCOME_CATS;
    const matchedCat = cats.find(c => c.icon === icon) || cats[cats.length - 1];
    this.setData({
      type, categories: cats, selectedCat: matchedCat,
      amount: (amount / 100).toString(),
      displayAmount: (amount / 100).toFixed(2),
      note: note || '',
    });
  },
});
