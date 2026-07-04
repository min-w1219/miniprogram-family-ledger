// 极简家庭账本 · 应用入口 + 全局共享数据
App({
  onLaunch() {
    // 初始化云开发（有环境 ID 才启用）
    if (wx.cloud && this.globalData.cloudEnvId) {
      wx.cloud.init({
        env: this.globalData.cloudEnvId,
        traceUser: true,
      });
      this.globalData.cloudReady = true;
      console.log('☁️ 云开发已就绪');
    } else {
      console.log('📱 离线模式运行');
    }

    // 从缓存恢复数据
    const saved = wx.getStorageSync('appData');
    if (saved) {
      this.globalData = { ...this.globalData, ...saved };
    }
    // 初始化演示数据（首次使用）
    if (!this.globalData.bills || !this.globalData.bills.length) {
      this.initDemoData();
    }
    this.saveData();
  },

  initDemoData() {
    const today = this.today();
    const yesterday = this.dateOffset(-1);
    const day2 = this.dateOffset(-2);
    this.globalData.bills = [
      { id: '1', icon: '🍱', name: '午餐', date: today, note: '公司楼下黄焖鸡', type: 'expense', amount: 2800, visibility: 'public' },
      { id: '2', icon: '🚇', name: '交通', date: today, note: '地铁通勤', type: 'expense', amount: 500, visibility: 'public' },
      { id: '3', icon: '🧋', name: '饮品', date: today, note: '瑞幸生椰拿铁', type: 'expense', amount: 950, visibility: 'private' },
      { id: '4', icon: '💰', name: '工资', date: today, note: '实习工资', type: 'income', amount: 300000, visibility: 'public' },
      { id: '5', icon: '🍳', name: '早餐', date: yesterday, note: '包子豆浆', type: 'expense', amount: 800, visibility: 'public' },
      { id: '6', icon: '🍲', name: '晚餐', date: yesterday, note: '请朋友吃饭', type: 'expense', amount: 12800, visibility: 'public' },
      { id: '7', icon: '🛒', name: '购物', date: yesterday, note: '超市周末采购', type: 'expense', amount: 15680, visibility: 'public' },
      { id: '8', icon: '🎮', name: '娱乐', date: day2, note: '游戏充值', type: 'expense', amount: 6800, visibility: 'private' },
      { id: '9', icon: '🍱', name: '午餐', date: day2, note: '外卖麻辣烫', type: 'expense', amount: 3200, visibility: 'public' },
    ];
    this.globalData.budget = 500000; // 月预算 5000 元（分）
  },

  // 添加账单
  addBill(bill) {
    bill.id = Date.now().toString();
    this.globalData.bills.unshift(bill);
    this.saveData();
  },

  // 删除账单
  deleteBill(id) {
    this.globalData.bills = this.globalData.bills.filter(b => b.id !== id);
    this.saveData();
  },

  // 获取当前视图的账单列表
  getBills(viewMode) {
    return this.globalData.bills.filter(b => {
      if (viewMode === 'family') return b.visibility === 'public';
      return true; // personal 看全部
    });
  },

  // 获取今日统计
  getTodayStats(viewMode) {
    const td = this.today();
    const bills = this.getBills(viewMode).filter(b => b.date === td);
    const expense = bills.filter(b => b.type === 'expense').reduce((s, b) => s + b.amount, 0);
    const income = bills.filter(b => b.type === 'income').reduce((s, b) => s + b.amount, 0);
    return { expense, income, count: bills.length };
  },

  // 获取预算信息
  getBudgetInfo() {
    const budget = this.globalData.budget;
    if (!budget) return { enabled: false };
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const spent = this.globalData.bills
      .filter(b => b.type === 'expense' && b.date.startsWith(ym))
      .reduce((s, b) => s + b.amount, 0);
    const remaining = budget - spent;
    return {
      enabled: true,
      spent,
      total: budget,
      remaining: Math.max(0, remaining),
      percent: Math.min(100, Math.round((spent / budget) * 100)),
      overBudget: remaining < 0,
    };
  },

  saveData() {
    try {
      wx.setStorageSync('appData', {
        bills: this.globalData.bills,
        budget: this.globalData.budget,
        customExpenseCats: this.globalData.customExpenseCats,
        customIncomeCats: this.globalData.customIncomeCats,
        familyInfo: this.globalData.familyInfo,
      });
    } catch (e) { /* storage full, ignore */ }
  },

  today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  },

  dateOffset(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  },

  globalData: {
    cloudEnvId: '',   // 云开发环境 ID，填了就启用云开发
    openid: '',
    isLogin: true,
    cloudReady: false,
    viewMode: 'personal',
    bills: [],
    budget: 0,
    customExpenseCats: [],
    customIncomeCats: [],
    familyInfo: null,
  },
});
