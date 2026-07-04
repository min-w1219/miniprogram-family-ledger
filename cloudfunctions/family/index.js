// 云函数：家庭管理（创建/加入/退出/信息）
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  const { action } = event;

  switch (action) {
    case 'create':
      return createFamily(OPENID, event);
    case 'join':
      return joinFamily(OPENID, event);
    case 'leave':
      return leaveFamily(OPENID, event);
    case 'info':
      return getFamilyInfo(OPENID);
    default:
      return { code: -1, msg: '未知操作' };
  }
};

// 生成6位随机邀请码
function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 去掉易混淆字符 I/O/0/1
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// 创建家庭
async function createFamily(openid, event) {
  const { name } = event;
  const user = await db.collection('users').doc(openid).get();

  if (user.data.familyId) {
    return { code: -1, msg: '你已在一个家庭中，请先退出' };
  }

  const inviteCode = generateInviteCode();
  const familyRes = await db.collection('families').add({
    data: {
      name,
      inviteCode,
      ownerId: openid,
      memberIds: [openid],
      createdAt: db.serverDate(),
    },
  });

  // 更新用户的 familyId
  await db.collection('users').doc(openid).update({
    data: { familyId: familyRes._id },
  });

  return { code: 0, data: { familyId: familyRes._id, inviteCode } };
}

// 加入家庭
async function joinFamily(openid, event) {
  const { inviteCode } = event;
  const user = await db.collection('users').doc(openid).get();

  if (user.data.familyId) {
    return { code: -1, msg: '你已在一个家庭中，请先退出' };
  }

  const familyRes = await db
    .collection('families')
    .where({ inviteCode: inviteCode.toUpperCase() })
    .get();

  if (!familyRes.data.length) {
    return { code: -1, msg: '邀请码无效，请检查后重试' };
  }

  const family = familyRes.data[0];
  if (family.memberIds.includes(openid)) {
    return { code: -1, msg: '你已在家庭中' };
  }

  // 原子更新：将用户加入成员列表
  await db.collection('families').doc(family._id).update({
    data: { memberIds: _.push(openid) },
  });
  await db.collection('users').doc(openid).update({
    data: { familyId: family._id },
  });

  return { code: 0, data: { familyId: family._id, familyName: family.name } };
}

// 退出家庭
async function leaveFamily(openid) {
  const user = await db.collection('users').doc(openid).get();
  if (!user.data.familyId) {
    return { code: -1, msg: '你不在任何家庭中' };
  }

  const familyId = user.data.familyId;
  const family = await db.collection('families').doc(familyId).get();

  // 创建者退出 → 解散家庭
  if (family.data.ownerId === openid) {
    // 移除所有成员的 familyId
    for (const mid of family.data.memberIds) {
      if (mid !== openid) {
        await db.collection('users').doc(mid).update({
          data: { familyId: null },
        });
      }
    }
    await db.collection('families').doc(familyId).remove();
  } else {
    // 普通成员退出
    await db.collection('families').doc(familyId).update({
      data: { memberIds: _.pull(openid) },
    });
  }

  await db.collection('users').doc(openid).update({
    data: { familyId: null },
  });

  return { code: 0, data: null };
}

// 获取家庭信息
async function getFamilyInfo(openid) {
  const user = await db.collection('users').doc(openid).get();
  if (!user.data.familyId) {
    return { code: 0, data: { hasFamily: false } };
  }

  const family = await db.collection('families').doc(user.data.familyId).get();

  // 获取成员信息
  const members = await db
    .collection('users')
    .where({ _id: _.in(family.data.memberIds) })
    .field({ _id: true, nickName: true, avatarUrl: true })
    .get();

  return {
    code: 0,
    data: {
      hasFamily: true,
      familyId: family.data._id,
      name: family.data.name,
      inviteCode: family.data.inviteCode,
      ownerId: family.data.ownerId,
      isOwner: family.data.ownerId === openid,
      members: members.data,
    },
  };
}
