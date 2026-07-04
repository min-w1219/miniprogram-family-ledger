// 云函数：账单 CRUD + 统计聚合
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { action } = event;

  switch (action) {
    case 'add':
      return addTransaction(OPENID, event);
    case 'update':
      return updateTransaction(OPENID, event);
    case 'delete':
      return deleteTransaction(OPENID, event);
    case 'list':
      return listTransactions(OPENID, event);
    case 'stats':
      return getStats(OPENID, event);
    default:
      return { code: -1, msg: '未知操作: ' + action };
  }
};

// 新增账单
async function addTransaction(openid, event) {
  const { amount, type, categoryId, categoryName, categoryIcon, date, note, visibility } = event;
  const user = await db.collection('users').doc(openid).get();

  const res = await db.collection('transactions').add({
    data: {
      openid,
      familyId: user.data.familyId || null,
      type,
      amount: Math.round(amount), // 确保整数（分）
      categoryId,
      categoryName,
      categoryIcon,
      date,
      note: note || '',
      visibility: visibility || 'public',
      createdAt: db.serverDate(),
    },
  });
  return { code: 0, data: { _id: res._id } };
}

// 更新账单
async function updateTransaction(openid, event) {
  const { id, ...updates } = event;
  delete updates.action;
  // 只能修改自己的账单
  await db.collection('transactions').doc(id).update({ data: updates });
  return { code: 0, data: null };
}

// 删除账单
async function deleteTransaction(openid, event) {
  const { id } = event;
  await db.collection('transactions').where({ _id: id, openid }).remove();
  return { code: 0, data: null };
}

// 查询账单列表
async function listTransactions(openid, event) {
  const { viewMode, date, page = 1, pageSize = 20 } = event;
  const user = await db.collection('users').doc(openid).get();

  let query = db.collection('transactions').where({ openid });

  // 家庭视角：只看当前家庭的公开账单
  if (viewMode === 'family' && user.data.familyId) {
    query = db.collection('transactions').where({
      familyId: user.data.familyId,
      visibility: 'public',
    });
  }

  // 日期筛选
  if (date) {
    query = query.where({ date: _.gte(date.start).and(_.lte(date.end)) });
  }

  const total = await query.count();
  const list = await query
    .orderBy('createdAt', 'desc')
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .get();

  return {
    code: 0,
    data: {
      list: list.data,
      total: total.total,
      page,
      pageSize,
    },
  };
}

// 统计数据
async function getStats(openid, event) {
  const { viewMode, startDate, endDate } = event;
  const user = await db.collection('users').doc(openid).get();

  let match = { date: _.gte(startDate).and(_.lte(endDate)) };

  if (viewMode === 'family' && user.data.familyId) {
    match.familyId = user.data.familyId;
    match.visibility = 'public';
  } else {
    match.openid = openid;
  }

  // 按分类聚合
  const byCategory = await db
    .collection('transactions')
    .aggregate()
    .match(match)
    .group({
      _id: { categoryId: '$categoryId', categoryName: '$categoryName', categoryIcon: '$categoryIcon', type: '$type' },
      total: _.sum('$amount'),
      count: _.sum(1),
    })
    .sort({ total: -1 })
    .end();

  // 按日期聚合
  const byDate = await db
    .collection('transactions')
    .aggregate()
    .match(match)
    .group({
      _id: '$date',
      totalExpense: _.sum(
        _.cond({ if: _.eq(['$type', 'expense']), then: '$amount', else: 0 })
      ),
      totalIncome: _.sum(
        _.cond({ if: _.eq(['$type', 'income']), then: '$amount', else: 0 })
      ),
      count: _.sum(1),
    })
    .sort({ _id: 1 })
    .end();

  // 汇总
  const totalExpense = byCategory.list
    .filter((i) => i._id.type === 'expense')
    .reduce((s, i) => s + i.total, 0);
  const totalIncome = byCategory.list
    .filter((i) => i._id.type === 'income')
    .reduce((s, i) => s + i.total, 0);

  return {
    code: 0,
    data: {
      byCategory: byCategory.list,
      byDate: byDate.list,
      summary: { totalExpense, totalIncome, balance: totalIncome - totalExpense },
    },
  };
}
