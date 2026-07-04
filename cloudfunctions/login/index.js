// 云函数：静默登录 + 自动注册 + 初始化预设分类
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const DEFAULT_CATEGORIES = [
  // 支出分类
  { name: '餐饮', icon: '🍜', type: 'expense', sort: 1 },
  { name: '交通', icon: '🚇', type: 'expense', sort: 2 },
  { name: '购物', icon: '🛒', type: 'expense', sort: 3 },
  { name: '娱乐', icon: '🎮', type: 'expense', sort: 4 },
  { name: '居住', icon: '🏠', type: 'expense', sort: 5 },
  { name: '人情', icon: '🎁', type: 'expense', sort: 6 },
  { name: '宠物', icon: '🐱', type: 'expense', sort: 7 },
  { name: '医疗', icon: '💊', type: 'expense', sort: 8 },
  { name: '教育', icon: '📚', type: 'expense', sort: 9 },
  { name: '其他', icon: '📦', type: 'expense', sort: 10 },
  // 收入分类
  { name: '工资', icon: '💰', type: 'income', sort: 1 },
  { name: '兼职', icon: '💼', type: 'income', sort: 2 },
  { name: '理财', icon: '📈', type: 'income', sort: 3 },
  { name: '红包', icon: '🧧', type: 'income', sort: 4 },
  { name: '退款', icon: '↩️', type: 'income', sort: 5 },
  { name: '其他', icon: '📦', type: 'income', sort: 6 },
];

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  if (!OPENID) {
    return { code: -1, msg: '获取 OpenID 失败' };
  }

  const userRes = await db.collection('users').doc(OPENID).get().catch(() => null);

  if (!userRes || !userRes.data) {
    // 新用户注册
    await db.collection('users').add({
      data: {
        _id: OPENID,
        nickName: '',
        avatarUrl: '',
        familyId: null,
        monthlyBudget: 0,
        createdAt: db.serverDate(),
        updatedAt: db.serverDate(),
      },
    });

    // 批量写入预设分类
    for (const cat of DEFAULT_CATEGORIES) {
      await db.collection('categories').add({
        data: {
          ...cat,
          openid: OPENID,
          isDefault: true,
          createdAt: db.serverDate(),
        },
      });
    }
  } else {
    await db.collection('users').doc(OPENID).update({
      data: { updatedAt: db.serverDate() },
    });
  }

  return {
    code: 0,
    data: {
      openid: OPENID,
      isNew: !userRes || !userRes.data,
    },
  };
};
