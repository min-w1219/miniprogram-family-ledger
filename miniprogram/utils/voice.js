// 语音识别 + 智能账单解析引擎 v5
// 三引擎架构：WechatSI 插件 → NLP 规则引擎 → LLM 大模型纠错
// 基于真实日常消费语料库 + 中文数字 + 多模式匹配

// ====== 中文数字转换 ======
const CN_NUM = { '零':0,'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10,'百':100,'千':1000,'万':10000 };
function cnToNum(s) {
  if (!s) return 0;
  const arabic = parseFloat(s);
  if (!isNaN(arabic)) return arabic;
  let r = 0, cur = 0;
  for (const ch of s) {
    const v = CN_NUM[ch];
    if (v === undefined) continue;
    if (v >= 10) { cur = (cur || 1) * v; if (v >= 100) { r += cur; cur = 0; } }
    else cur = v;
  }
  return r + cur;
}

// ====== 完整日常消费词库 ======
const CATEGORIES = [
  // 三餐细分
  { name:'早餐', icon:'🍳', keys: ['早餐','早饭','早点','早','包子','豆浆','油条','豆腐脑','稀饭','馒头','鸡蛋灌饼','小笼包','生煎','烧麦','面包','牛奶','鸡蛋','三明治','饭团','手抓饼','馅饼'] },
  { name:'午餐', icon:'🍱', keys: ['午饭','午餐','中午','便当','盒饭','盖饭','炒饭','木桶饭','煲仔饭','食堂','外卖','黄焖鸡','麻辣烫','麻辣香锅','冒菜','米线','河粉','快餐','煎饼','肉夹馍','凉皮','饺子','馄饨','汉堡','炸鸡','薯条','披萨','沙拉','轻食','老乡鸡','真功夫','永和大王','味千','萨莉亚','费大厨'] },
  { name:'晚餐', icon:'🍲', keys: ['晚饭','晚餐','晚上','涮','锅','火锅','烧烤','烤鱼','烤肉','酸菜鱼','水煮鱼','小龙虾','大闸蟹','牛排','寿司','刺身','串串','关东煮','聚餐','请客','海底捞','西贝','太二','探鱼','蛙来哒','哥老官','大排档','路边摊','自助餐','馆子','饭店','餐厅'] },
  // 通用餐饮
  { name:'交通', icon:'🚇', keys: [
    '地铁','公交','巴士','打车','出租车','网约车','滴滴','顺风车','拼车','快车','专车','代驾',
    '高铁','动车','火车','火车票','机票','飞机','航班','轮船','船票','长途','客运',
    '加油','汽油','柴油','充电','充电桩','加气',
    '停车','停车费','过路费','高速费','ETC','通行费',
    '单车','共享单车','骑行','摩拜','哈啰','青桔','美团单车',
    '通勤','出行','交通卡','一卡通','公交卡','月票',
    '保养','维修','洗车','车险','车检','年检','车船税',
  ]},
  { name:'购物', icon:'🛒', keys: [
    '超市','商场','百货','便利店','小卖部','杂货店','菜市场','市场',
    '淘宝','京东','拼多多','天猫','唯品会','苏宁','国美','当当','得物','闲鱼','转转',
    '网购','下单','快递','包裹','到付','包邮',
    '衣服','裤子','鞋','帽子','围巾','手套','袜子','内衣','睡衣','正装','运动服','羽绒服','T恤','衬衫','裙子','外套','夹克','卫衣',
    '包','背包','钱包','手提包','行李箱','拉杆箱',
    '化妆品','护肤品','面膜','口红','香水','眼影','粉底','隔离','防晒','精华','面霜','乳液','卸妆','洗面奶',
    '手机','电脑','笔记本','平板','耳机','音箱','充电器','充电宝','数据线','手机壳','贴膜',
    '数码','相机','镜头','无人机','Switch','PS5','Xbox',
    '家电','冰箱','洗衣机','空调','电视','电风扇','吸尘器','扫地机','洗碗机','烤箱','微波炉','电饭煲','空气炸锅',
    '日用品','纸巾','洗衣液','洗发水','沐浴露','牙膏','牙刷','毛巾','拖把','垃圾袋','保鲜膜','洗洁精',
    '家居','家具','床','沙发','桌子','椅子','柜子','床垫','枕头','被子','窗帘','地毯','灯具',
  ]},
  { name:'饮品', icon:'🧋', keys: [
    '咖啡','星巴克','瑞幸','Costa','Manner','Tims','太平洋咖啡',
    '拿铁','美式','摩卡','卡布奇诺','冷萃','手冲','浓缩','澳白','馥芮白','生椰','Dirty','冰博客','挂耳','胶囊',
  ]},
  { name:'娱乐', icon:'🎮', keys: [
    '电影','影院','院线','IMAX','杜比','电影票','看电影','追剧',
    'KTV','唱歌','K歌','量贩','纯K','唱吧',
    '游戏','手游','网游','端游','Switch','PS','Xbox','Steam','王者','原神','吃鸡','LOL','DNF','CF','皮肤','点券','充值','氪金',
    '旅游','旅行','跟团','自由行','酒店','民宿','青旅','机票','火车票','景点','门票','游乐园','迪士尼','环球','欢乐谷','长隆','动物园','海洋馆','博物馆','展览','演出','演唱会','音乐节','话剧','脱口秀','相声','livehouse',
    '剧本杀','密室','桌游','棋牌','麻将','扑克','网吧','网咖','电竞','台球','保龄球','射箭','攀岩','蹦床','卡丁车',
    '健身','瑜伽','游泳','跑步','骑行','滑雪','潜水','冲浪','跳伞','蹦极',
    '按摩','足疗','SPA','洗浴','温泉','采耳',
  ]},
  { name:'居住', icon:'🏠', keys: [
    '房租','租金','房贷','月供','首付',
    '水电','水费','电费','燃气','煤气','天然气','暖气','供暖',
    '物业','物业费','管理费','停车费','车位',
    '宽带','网费','话费','固话','座机',
    '维修','修理','漏水','通下水道','空调清洗','家电维修','开锁','换锁',
    '保洁','清洁','打扫','钟点工','保姆','月嫂','育儿嫂',
    '搬家','装修','翻新','刷墙','贴砖','换地板','换门窗',
  ]},
  { name:'宠物', icon:'🐱', keys: [
    '猫','狗','宠物','仓鼠','兔子','鱼','鸟','乌龟',
    '猫粮','狗粮','罐头','零食','营养膏','化毛膏','猫薄荷','逗猫棒',
    '猫砂','尿垫','猫砂盆','狗笼','猫笼','猫爬架','牵引绳',
    '驱虫','疫苗','绝育','体检','看病','洗澡','美容','寄养',
  ]},
  { name:'医疗', icon:'💊', keys: [
    '药','药品','买药','开药','处方','中药','西药','感冒药','退烧药','止痛药','胃药','过敏药',
    '医院','看病','门诊','急诊','挂号','挂号费','检查','化验','体检','CT','B超','X光','核磁','心电图',
    '牙科','牙医','补牙','拔牙','洗牙','种牙','矫正','牙套',
    '眼科','验光','配眼镜','隐形眼镜','近视手术',
    '打针','输液','吊水','手术','住院','出院','医保','社保','自费','报销',
  ]},
  { name:'教育', icon:'📚', keys: [
    '学费','书本','教材','资料','文具','笔','纸','本子','书包',
    '培训','补习','家教','网课','课程','学习','上课',
    '考试','报名','考研','考公','雅思','托福','GRE','GMAT','CPA','法考','教资','驾照','驾校',
    '幼儿园','托管','托班','兴趣班','辅导班','夏令营','冬令营','研学',
  ]},
  { name:'服饰', icon:'👔', keys: [
    '衣服','裤','裙','鞋','帽','包','饰','首饰','项链','手链','耳环','戒指','手表','墨镜',
    '化妆','口红','香水','面膜','护肤','美容','美发','理发','剪发','烫发','染发','做头发',
    '美甲','美睫','纹眉','脱毛','医美','水光针','热玛吉','光子嫩肤',
    '优衣库','ZARA','HM','UR','MUJI','无印良品','名创优品','屈臣氏','丝芙兰','话梅',
  ]},
  { name:'人情', icon:'🎁', keys: [
    '红包','礼金','份子钱','随礼','压岁钱','见面礼','彩礼','嫁妆',
    '请客','聚餐','聚会','招待','宴请','喜酒','满月酒','升学宴',
    '送礼','礼物','鲜花','贺卡','看望','探望','慰问','慰问金',
  ]},
  { name:'工资', icon:'💰', keys: ['工资','薪水','薪资','底薪','提成','绩效','年终奖','十三薪','十四薪','奖金','津贴','补贴','加班费'] },
  { name:'兼职', icon:'💼', keys: ['兼职','副业','外快','私活','接单','零工','小时工','临时工','日结','周结'] },
  { name:'理财', icon:'📈', keys: ['理财','基金','股票','收益','分红','利息','A股','美股','港股','债券','黄金','期货','外汇','比特币','以太坊','USDT'] },
  { name:'红包', icon:'🧧', keys: ['红包','转账','收款','AA收款','群收款','退回','退款','报销','返现','返利','佣金','推广','提成'] },
];

// ====== 收入/支出信号词 ======
const INCOME_SIGNALS = ['收入','赚','工资','奖金','红包','退款','收','进账','兼职','理财','利息','报销','到账','转入','收款','提取','提现','分红','退税','返现','退'];
const EXPENSE_SIGNALS = ['花','买','付','消费','支出','用了','买了','花了','付了','交了','给了','转出','支付','付款','扣','缴','充值','续费','还款','还钱'];

// ====== 核心解析引擎 ======
function parseText(text) {
  if (!text || text.length < 2) return null;
  const t = text.trim();
  let amount = 0;

  // 1. 提取金额
  const au = t.match(/(\d+(?:\.\d{1,2})?)\s*(?:块|元|块钱|元钱|rmb|毛|角)/i);
  if (au) { amount = parseFloat(au[1]); if (/毛|角/.test(au[0])) amount *= 0.1; }

  if (!amount) {
    const cu = t.match(/([一二两三四五六七八九十百千万亿廿卅]+)\s*(?:块|元|块钱|元钱)/);
    if (cu) amount = cnToNum(cu[1]);
  }

  if (!amount) {
    const nums = t.match(/\d+/g);
    if (nums) for (const n of nums) { const v = parseInt(n); if (v >= 10 && v <= 99999) { amount = v; break; } }
  }

  if (!amount) {
    const co = t.match(/([一二两三四五六七八九十百千万]+)/);
    if (co) { const v = cnToNum(co[1]); if (v >= 3 && v <= 99999) amount = v; }
  }

  if (!amount || amount <= 0) return null;

  // 2. 收入/支出判断
  let type = 'expense';
  const incomePos = Math.min(...INCOME_SIGNALS.map(k => t.indexOf(k)).filter(i => i >= 0).concat(Infinity));
  const expensePos = Math.min(...EXPENSE_SIGNALS.map(k => t.indexOf(k)).filter(i => i >= 0).concat(Infinity));
  if (incomePos < Infinity && (incomePos < expensePos || expensePos === Infinity)) type = 'income';
  else if (expensePos < Infinity) type = 'expense';

  // 3. 分类匹配（长关键词优先，平方权重）
  let best = null, bestScore = 0;
  for (const cat of CATEGORIES) {
    let score = 0;
    for (const k of cat.keys) {
      if (t.includes(k)) score += k.length * k.length;
    }
    if (score > bestScore) { bestScore = score; best = cat; }
  }
  const icon = best?.icon || (type === 'expense' ? '📦' : '📦');
  const name = best?.name || (type === 'expense' ? '其他' : '其他收入');

  // 4. 备注清洗
  let note = t
    .replace(/[，,。.！!？?\s]+/g, ' ')
    .replace(/\d+(?:\.\d+)?\s*(?:块|元|块钱|元钱|rmb|毛|角)?/gi, '')
    .replace(/[一二两三四五六七八九十百千万亿廿卅]+\s*(?:块|元|块钱|元钱)?/g, '')
    .replace(/花了|买了|付了|用了|交了|给了|扣了|缴了/g, '')
    .trim();
  if (note.length > 30) note = note.slice(0, 30);
  if (!note || note.length < 2) note = `${icon} ${name}`;

  return { amount: Math.round(amount * 100), type, icon, name, note };
}

// ====== 路径 A：WechatSI 插件（免费，微信官方，真机首选） ======
function tryPluginRecognition() {
  try {
    const plugin = requirePlugin('WechatSI');
    if (!plugin || !plugin.getRecordRecognitionManager) return null;

    const mgr = plugin.getRecordRecognitionManager();

    return {
      start(callback) {
        mgr.onStop = async (res) => {
          const raw = res.result || '';
          let parsed = parseText(raw);

          // 如果规则引擎解析失败或置信度低，尝试 LLM 纠错
          if (!parsed || parsed.name === '其他') {
            try {
              const { llmCorrect, isLLMAvailable } = require('./llm');
              if (isLLMAvailable()) {
                const llmResult = await llmCorrect(raw);
                if (llmResult && !llmResult.llmFailed) {
                  parsed = llmResult;
                }
              }
            } catch (e) { /* LLM 不可用，保持原结果 */ }
          }

          callback(null, { raw, parsed, mode: 'plugin' });
        };
        mgr.onError = (err) => {
          callback(new Error(err.msg || 'plugin_error'), null);
        };
        mgr.start({ lang: 'zh_CN', duration: 10000 });
      },
      stop() { mgr.stop(); },
    };
  } catch (e) {
    return null;
  }
}

// ====== 路径 B：手动输入 + NLP 解析（永远可用，免费） ======
function tryManualRecognition() {
  const rm = wx.getRecorderManager();
  let callback = null;

  rm.onStop((res) => {
    if (!res.duration || res.duration < 500) {
      if (callback) callback(new Error('too_short'), null);
      return;
    }
    // 录音完成 → 弹出输入框，用户打字后 NLP 自动解析
    if (callback) callback(null, { raw: '', parsed: null, mode: 'manual', needInput: true });
  });

  rm.onError((err) => {
    if (callback) callback(new Error('record_error'), null);
  });

  return {
    start(cb) {
      callback = cb;
      rm.start({
        duration: 10000,
        sampleRate: 16000,
        numberOfChannels: 1,
        encodeBitRate: 48000,
        format: 'mp3',
      });
    },
    stop() { rm.stop(); },
  };
}

// ====== 统一入口 ======
function startRecord(callback) {
  // A：WechatSI 插件（免费，真机可用）
  const plugin = tryPluginRecognition();
  if (plugin) {
    plugin.start(callback);
    return () => plugin.stop();
  }

  // B：手动输入（NLP 解析，永远能用）
  const manual = tryManualRecognition();
  manual.start(callback);
  return () => manual.stop();
}

// ====== 手动输入弹窗（NLP解析 + LLM纠错） ======
function showVoiceInput(callback) {
  wx.showModal({
    title: '🎤 说了什么？',
    content: '直接打字复述你的话，\n自动识别金额和分类。\n\n例如：中午吃的黄焖鸡28块',
    editable: true,
    placeholderText: '中午吃的黄焖鸡米饭花了28',
    confirmText: '智能识别',
    success: async (r) => {
      if (r.confirm && r.content) {
        let parsed = parseText(r.content);

        // NLP 解析失败或置信度低 → LLM 兜底
        if (!parsed || parsed.name === '其他') {
          try {
            const { llmCorrect, isLLMAvailable } = require('./llm');
            if (isLLMAvailable()) {
              const llmResult = await llmCorrect(r.content);
              if (llmResult && !llmResult.llmFailed) {
                parsed = llmResult;
              }
            }
          } catch (e) { /* LLM 不可用 */ }
        }

        callback(null, parsed, r.content);
      } else {
        callback(new Error('cancelled'), null, '');
      }
    },
  });
}

module.exports = { startRecord, parseText, showVoiceInput };
