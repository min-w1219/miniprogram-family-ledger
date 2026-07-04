// 极简家庭账本 · 常量配置

/** 预设支出分类 */
const DEFAULT_EXPENSE_CATEGORIES = [
  { name: '早餐', icon: '🍳', type: 'expense', sort: 1 },
  { name: '午餐', icon: '🍱', type: 'expense', sort: 2 },
  { name: '晚餐', icon: '🍲', type: 'expense', sort: 3 },
  { name: '交通', icon: '🚇', type: 'expense', sort: 4 },
  { name: '购物', icon: '🛒', type: 'expense', sort: 5 },
  { name: '居住', icon: '🏠', type: 'expense', sort: 6 },
  { name: '娱乐', icon: '🎮', type: 'expense', sort: 7 },
  { name: '饮品', icon: '🧋', type: 'expense', sort: 8 },
  { name: '医疗', icon: '💊', type: 'expense', sort: 9 },
  { name: '宠物', icon: '🐱', type: 'expense', sort: 10 },
  { name: '服饰', icon: '👔', type: 'expense', sort: 11 },
  { name: '人情', icon: '🎁', type: 'expense', sort: 12 },
  { name: '其他', icon: '📦', type: 'expense', sort: 13 },
];

/** 预设收入分类 */
const DEFAULT_INCOME_CATEGORIES = [
  { name: '工资', icon: '💰', type: 'income', sort: 1 },
  { name: '兼职', icon: '💼', type: 'income', sort: 2 },
  { name: '理财', icon: '📈', type: 'income', sort: 3 },
  { name: '红包', icon: '🧧', type: 'income', sort: 4 },
  { name: '退款', icon: '↩️', type: 'income', sort: 5 },
  { name: '其他', icon: '📦', type: 'income', sort: 6 },
];

/** 金额：分转元 */
function fenToYuan(fen) {
  if (fen == null) return '0.00';
  return (fen / 100).toFixed(2);
}

/** 金额：元转分 */
function yuanToFen(yuan) {
  return Math.round(parseFloat(yuan) * 100);
}

/** 格式化金额（分 → 字符串），去掉末尾多余的零 */
function formatAmount(fen, showSign = false) {
  if (fen == null || isNaN(fen)) return '0.00';
  const yuan = fen / 100;
  let str = yuan.toFixed(2);
  if (showSign && fen > 0) str = '+' + str;
  return str;
}

/** 日期格式化 */
function formatDate(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 获取今天的 YYYY-MM-DD */
function today() {
  return formatDate(new Date());
}

/** 获取当月 YYYY-MM */
function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

module.exports = {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  fenToYuan,
  yuanToFen,
  formatAmount,
  formatDate,
  today,
  currentMonth,
};
