const app = getApp();

// 生成随机6位邀请码
function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

Page({
  data: {
    hasFamily: false,
    isOwner: false,
    familyName: '',
    inviteCode: '',
    members: [],
    showNameInput: false,
  },

  onShow() {
    this.loadFamily();
  },

  loadFamily() {
    const fi = app.globalData.familyInfo;
    if (fi && fi.name) {
      this.setData({
        hasFamily: true,
        isOwner: fi.isOwner !== false,
        familyName: fi.name,
        inviteCode: fi.inviteCode || '',
        members: fi.members || [{ nickName: '我', isOwner: true }],
      });
    } else {
      this.setData({
        hasFamily: false, isOwner: false,
        familyName: '', inviteCode: '', members: [],
      });
    }
  },

  // ====== 创建家庭 ======
  showCreate() {
    wx.showModal({
      title: '🏠 创建家庭',
      content: '输入家庭名称，邀请伴侣一起记账',
      editable: true,
      placeholderText: '比如：昕倍的小家',
      confirmText: '创建',
      success: (res) => {
        if (res.confirm && res.content && res.content.trim()) {
          const name = res.content.trim();
          const code = genCode();
          const familyInfo = {
            name,
            inviteCode: code,
            isOwner: true,
            members: [{ nickName: '我', isOwner: true }],
            createdAt: Date.now(),
          };
          app.globalData.familyInfo = familyInfo;
          app.saveData();
          this.loadFamily();
          wx.showToast({ title: '家庭已创建！', icon: 'success' });
        }
      },
    });
  },

  // ====== 加入家庭 ======
  showJoin() {
    wx.showModal({
      title: '🔗 加入家庭',
      content: '输入伴侣分享的6位邀请码',
      editable: true,
      placeholderText: '输入邀请码',
      confirmText: '加入',
      success: (res) => {
        if (res.confirm && res.content && res.content.trim()) {
          const code = res.content.trim().toUpperCase();
          // Demo 模式：创建一个模拟家庭
          const familyInfo = {
            name: '伴侣的家庭',
            inviteCode: code,
            isOwner: false,
            members: [
              { nickName: '伴侣', isOwner: true },
              { nickName: '我', isOwner: false },
            ],
            createdAt: Date.now(),
          };
          app.globalData.familyInfo = familyInfo;
          app.saveData();
          this.loadFamily();
          wx.showToast({ title: '已加入家庭！', icon: 'success' });
        }
      },
    });
  },

  // ====== 复制邀请码 ======
  copyCode() {
    wx.setClipboardData({
      data: this.data.inviteCode,
      success: () => wx.showToast({ title: '📋 邀请码已复制', icon: 'success' }),
    });
  },

  // ====== 添加成员（Demo） ======
  addMember() {
    wx.showModal({
      title: '👤 添加成员',
      content: '输入成员昵称',
      editable: true,
      placeholderText: '比如：伴侣',
      confirmText: '添加',
      success: (res) => {
        if (res.confirm && res.content && res.content.trim()) {
          const fi = app.globalData.familyInfo;
          if (fi && fi.members) {
            fi.members.push({ nickName: res.content.trim(), isOwner: false });
            app.globalData.familyInfo = fi;
            app.saveData();
            this.loadFamily();
            wx.showToast({ title: '成员已添加', icon: 'success' });
          }
        }
      },
    });
  },

  // ====== 移除成员 ======
  removeMember(e) {
    const idx = e.currentTarget.dataset.index;
    const member = this.data.members[idx];
    if (member.isOwner) {
      wx.showToast({ title: '不能移除创建者', icon: 'none' });
      return;
    }
    wx.showModal({
      title: `移除「${member.nickName}」`,
      content: '确定将该成员移出家庭吗？',
      confirmColor: '#FF6B7B',
      success: (res) => {
        if (res.confirm) {
          const fi = app.globalData.familyInfo;
          fi.members.splice(idx, 1);
          app.globalData.familyInfo = fi;
          app.saveData();
          this.loadFamily();
          wx.showToast({ title: '已移除', icon: 'success' });
        }
      },
    });
  },

  // ====== 退出/解散 ======
  leaveFamily() {
    const { isOwner, members } = this.data;
    wx.showModal({
      title: isOwner ? '⚠️ 解散家庭' : '退出家庭',
      content: isOwner
        ? `确定解散「${this.data.familyName}」吗？所有成员将失去关联，此操作不可撤销。`
        : '确定退出当前家庭吗？',
      confirmText: isOwner ? '确认解散' : '确认退出',
      confirmColor: '#FF6B7B',
      success: (res) => {
        if (res.confirm) {
          app.globalData.familyInfo = null;
          app.globalData.viewMode = 'personal';
          app.saveData();
          this.loadFamily();
          wx.showToast({ title: isOwner ? '家庭已解散' : '已退出', icon: 'success' });
        }
      },
    });
  },
});
