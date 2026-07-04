// 云函数：分类管理（增删改查）
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { action } = event;

  switch (action) {
    case 'list':
      return listCategories(OPENID, event);
    case 'add':
      return addCategory(OPENID, event);
    case 'update':
      return updateCategory(OPENID, event);
    case 'delete':
      return deleteCategory(OPENID, event);
    default:
      return { code: -1, msg: '未知操作' };
  }
};

async function listCategories(openid, event) {
  const { type } = event; // 'expense' | 'income' | 空=全部
  let query = db.collection('categories').where({ openid });
  if (type) query = query.where({ type });
  const res = await query.orderBy('sort', 'asc').get();
  return { code: 0, data: res.data };
}

async function addCategory(openid, event) {
  const { name, icon, type } = event;
  // 获取当前最大 sort
  const max = await db
    .collection('categories')
    .where({ openid, type })
    .orderBy('sort', 'desc')
    .limit(1)
    .get();
  const sort = max.data.length ? max.data[0].sort + 1 : 1;

  const res = await db.collection('categories').add({
    data: { openid, name, icon, type, sort, isDefault: false, createdAt: db.serverDate() },
  });
  return { code: 0, data: { _id: res._id } };
}

async function updateCategory(openid, event) {
  const { id, name, icon, sort } = event;
  const data = {};
  if (name !== undefined) data.name = name;
  if (icon !== undefined) data.icon = icon;
  if (sort !== undefined) data.sort = sort;

  await db.collection('categories').doc(id).update({ data });
  return { code: 0, data: null };
}

async function deleteCategory(openid, event) {
  const { id } = event;
  const cat = await db.collection('categories').doc(id).get();
  if (cat.data.isDefault) {
    return { code: -1, msg: '预设分类不可删除' };
  }
  await db.collection('categories').doc(id).remove();
  return { code: 0, data: null };
}
