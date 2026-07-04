// 云函数：导出账单为 CSV
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { startDate, endDate, viewMode } = event;
  const user = await db.collection('users').doc(OPENID).get();

  let match = { date: _.gte(startDate).and(_.lte(endDate)) };

  if (viewMode === 'family' && user.data.familyId) {
    match.familyId = user.data.familyId;
    match.visibility = 'public';
  } else {
    match.openid = OPENID;
  }

  const res = await db
    .collection('transactions')
    .where(match)
    .orderBy('date', 'desc')
    .orderBy('createdAt', 'desc')
    .limit(5000) // 单次导出上限
    .get();

  // 生成 CSV
  const BOM = '﻿'; // Excel 兼容中文
  const header = '日期,类型,分类,金额(元),备注,可见范围\n';
  const rows = res.data
    .map((t) => {
      const typeLabel = t.type === 'expense' ? '支出' : '收入';
      const amount = t.type === 'expense' ? -(t.amount / 100) : t.amount / 100;
      const visibility = t.visibility === 'public' ? '家庭可见' : '仅自己';
      return `${t.date},${typeLabel},${t.categoryName},${amount.toFixed(2)},${t.note || ''},${visibility}`;
    })
    .join('\n');

  const csv = BOM + header + rows;

  // 上传到云存储，返回临时下载链接
  const fileId = await cloud.uploadFile({
    cloudPath: `exports/${OPENID}_${Date.now()}.csv`,
    fileContent: Buffer.from(csv, 'utf-8'),
  });

  const tempUrl = await cloud.getTempFileURL({ fileList: [fileId.fileID] });

  return {
    code: 0,
    data: {
      downloadUrl: tempUrl.fileList[0].tempFileURL,
      totalCount: res.data.length,
    },
  };
};
