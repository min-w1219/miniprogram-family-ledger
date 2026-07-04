const app = getApp();

// 预设分类（与 add.js 保持一致）
const DEFAULT_EXPENSE = [
  { id: 'e1', icon: '🍳', name: '早餐', isDefault: true },
  { id: 'e2', icon: '🍱', name: '午餐', isDefault: true },
  { id: 'e3', icon: '🍲', name: '晚餐', isDefault: true },
  { id: 'e4', icon: '🚇', name: '交通', isDefault: true },
  { id: 'e5', icon: '🛒', name: '购物', isDefault: true },
  { id: 'e6', icon: '🏠', name: '居住', isDefault: true },
  { id: 'e7', icon: '🎮', name: '娱乐', isDefault: true },
  { id: 'e8', icon: '🧋', name: '饮品', isDefault: true },
  { id: 'e9', icon: '💊', name: '医疗', isDefault: true },
  { id: 'e10', icon: '🐱', name: '宠物', isDefault: true },
  { id: 'e11', icon: '👔', name: '服饰', isDefault: true },
  { id: 'e12', icon: '🎁', name: '人情', isDefault: true },
  { id: 'e13', icon: '📦', name: '其他', isDefault: true },
];
const DEFAULT_INCOME = [
  { id: 'i1', icon: '💰', name: '工资', isDefault: true },
  { id: 'i2', icon: '💼', name: '兼职', isDefault: true },
  { id: 'i3', icon: '📈', name: '理财', isDefault: true },
  { id: 'i4', icon: '🧧', name: '红包', isDefault: true },
  { id: 'i5', icon: '↩️', name: '退款', isDefault: true },
  { id: 'i6', icon: '📦', name: '其他', isDefault: true },
];

const EMOJIS = ['🍳','🍱','🍲','🚇','🛒','🏠','🎮','🧋','💊','🐱','👔','🎁','📦','💰','💼','📈','🧧','↩️','☕','🍰','✈️','🎬','💄','🏥','📱','💻','🚗','⚽','📖','🛍️'];

Page({
  data: {
    tabType: 'expense',
    categories: [],
    incomeCats: [],
  },

  onShow() {
    this.loadCategories();
  },

  loadCategories() {
    // 从全局数据加载自定义分类，合并预设
    const savedExpense = app.globalData.customExpenseCats || [];
    const savedIncome = app.globalData.customIncomeCats || [];

    this.setData({
      categories: [...DEFAULT_EXPENSE, ...savedExpense],
      incomeCats: [...DEFAULT_INCOME, ...savedIncome],
    });
  },

  switchTab(e) {
    this.setData({ tabType: e.currentTarget.dataset.type });
  },

  showAdd() {
    wx.showModal({
      title: '添加分类',
      editable: true,
      placeholderText: '分类名称',
      confirmText: '下一步：选图标',
      success: (res) => {
        if (res.confirm && res.content) {
          const name = res.content.trim();
          if (!name) return;
          this.pickIcon(name);
        }
      },
    });
  },

  pickIcon(name) {
    wx.showActionSheet({
      itemList: EMOJIS,
      success: (r) => {
        const icon = EMOJIS[r.tapIndex];
        const newCat = { id: 'c' + Date.now(), icon, name, isDefault: false };

        if (this.data.tabType === 'expense') {
          const cats = [...this.data.categories, newCat];
          this.setData({ categories: cats });
          app.globalData.customExpenseCats = cats.filter(c => !c.isDefault);
        } else {
          const cats = [...this.data.incomeCats, newCat];
          this.setData({ incomeCats: cats });
          app.globalData.customIncomeCats = cats.filter(c => !c.isDefault);
        }
        app.saveData();
        wx.showToast({ title: `已添加 ${icon} ${name}`, icon: 'success' });
      },
    });
  },

  deleteCat(e) {
    const id = e.currentTarget.dataset.id;
    const cat = [...this.data.categories, ...this.data.incomeCats].find(c => c.id === id);
    if (!cat || cat.isDefault) return;

    wx.showModal({
      title: `删除「${cat.icon} ${cat.name}」`,
      content: '确定删除这个分类吗？',
      confirmColor: '#FF6B7B',
      success: (res) => {
        if (res.confirm) {
          if (this.data.tabType === 'expense') {
            const cats = this.data.categories.filter(c => c.id !== id);
            this.setData({ categories: cats });
            app.globalData.customExpenseCats = cats.filter(c => !c.isDefault);
          } else {
            const cats = this.data.incomeCats.filter(c => c.id !== id);
            this.setData({ incomeCats: cats });
            app.globalData.customIncomeCats = cats.filter(c => !c.isDefault);
          }
          app.saveData();
          wx.showToast({ title: '已删除', icon: 'success' });
        }
      },
    });
  },
});
