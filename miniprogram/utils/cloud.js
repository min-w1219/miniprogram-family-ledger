// 极简家庭账本 · 云函数调用封装（带离线兜底）

const db = wx.cloud?.database?.() || null;

/** 封装 callFunction，统一错误处理 + 离线兜底 */
async function callCloud(name, data = {}) {
  if (!db) {
    console.warn(`[cloud.${name}] 云开发不可用，返回空数据`);
    return getFallbackData(name, data);
  }
  try {
    const { result } = await wx.cloud.callFunction({ name, data });
    if (result && result.code === 0) {
      return result.data;
    }
    throw new Error(result?.msg || '请求失败');
  } catch (err) {
    console.warn(`[cloud.${name}] 调用失败，使用离线数据:`, err.message);
    return getFallbackData(name, data);
  }
}

/** 离线兜底数据 */
function getFallbackData(name, data) {
  switch (name) {
    case 'transaction':
      if (data.action === 'list') return { list: [], total: 0 };
      if (data.action === 'stats') return {
        byCategory: [], byDate: [],
        summary: { totalExpense: 0, totalIncome: 0, balance: 0 },
      };
      return null;
    case 'category':
      if (data.action === 'list') return [];
      return null;
    case 'family':
      if (data.action === 'info') return { hasFamily: false };
      return null;
    case 'export':
      return { downloadUrl: '', totalCount: 0 };
    default:
      return null;
  }
}

/** 获取集合引用 */
function collection(name) {
  return db?.collection(name) || null;
}

/** 聚合查询 */
function aggregate(name) {
  return db?.collection(name)?.aggregate() || null;
}

module.exports = { callCloud, collection, aggregate, db };
