// LLM 大模型纠错层 · 第三引擎
// 当 NLP 规则引擎置信度不足时，调用大模型做语义理解兜底
//
// 设计原则：
// - 只处理 ~10% 的复杂 case（规则引擎覆盖 90% 日常场景）
// - 选 Flash/Lite 级别模型（成本低、延迟低）
// - 失败不影响主流程，静默降级

const parseText = require('./voice').parseText;

// ====== 配置 ======
const LLM_CONFIG = {
  // DeepSeek 是目前性价比最高的中文大模型（¥1/百万token）
  // 也可换 GLM-4-Flash（智谱免费额度）、Moonshot、通义千问等
  provider: 'deepseek',
  apiUrl: 'https://api.deepseek.com/v1/chat/completions',
  model: 'deepseek-chat',  // 便宜够用，不需要 reasoner
  // API Key 通过环境变量/云函数环境变量管理，不硬编码
  maxTokens: 150,
  temperature: 0.1,  // 低温度保证输出稳定
};

// ====== 判断是否需要 LLM 纠错 ======
function needsLLM(parsedResult) {
  if (!parsedResult) return true;  // 完全没解析出来
  if (parsedResult.name === '其他' || parsedResult.name === '其他收入') return true;  // 分类是兜底值
  return false;
}

// ====== 构建提示词 ======
function buildPrompt(text) {
  const categories = [
    '🍳早餐', '🍱午餐', '🍲晚餐', '🚇交通', '🛒购物',
    '🏠居住', '🎮娱乐', '🧋饮品', '💊医疗', '🐱宠物',
    '👔服饰', '🎁人情', '📦其他',
    '💰工资', '💼兼职', '📈理财', '🧧红包', '↩️退款',
  ].join('/');

  return `你是一个记账助手。解析用户说的消费内容，提取：金额(数字)、分类、备注。

可选分类：${categories}

规则：
1. 金额只返回数字，不要带单位。如果用户说了几块/几元，提取数字部分
2. 分类必须从上面的列表里选
3. 备注提取关键信息，不超过15个字
4. 如果是收入（工资/兼职/理财/红包/退款），type 为 income，其他为 expense

输出纯JSON，不要解释：
{"amount": 数字, "type": "expense或income", "category": "分类名(不带emoji)", "note": "备注"}

用户说："${text}"
JSON:`;  // 注意这里用的是中文引号，实际会是普通的" 但prompt中没关系
}

// ====== 解析大模型返回的 JSON ======
function parseLLMResponse(responseText) {
  if (!responseText) return null;
  try {
    // 尝试直接解析
    const json = JSON.parse(responseText.trim());
    if (json.amount && json.category) {
      // 从分类名映射到 icon
      const catMap = {
        '早餐': '🍳', '午餐': '🍱', '晚餐': '🍲', '交通': '🚇',
        '购物': '🛒', '居住': '🏠', '娱乐': '🎮', '饮品': '🧋',
        '医疗': '💊', '宠物': '🐱', '服饰': '👔', '人情': '🎁',
        '其他': '📦', '工资': '💰', '兼职': '💼', '理财': '📈',
        '红包': '🧧', '退款': '↩️',
      };
      return {
        amount: Math.round(json.amount * 100),
        type: json.type || 'expense',
        icon: catMap[json.category] || '📦',
        name: json.category || '其他',
        note: (json.note || '').slice(0, 30),
        llmCorrected: true,  // 标记来自 LLM 纠错
      };
    }
    return null;
  } catch (e) {
    // JSON 解析失败，尝试从文本中提取
    const amountMatch = responseText.match(/"amount"\s*:\s*(\d+)/);
    if (amountMatch) {
      return {
        amount: Math.round(parseFloat(amountMatch[1]) * 100),
        type: responseText.includes('income') ? 'income' : 'expense',
        icon: '📦', name: '其他', note: '',
        llmCorrected: true,
      };
    }
    return null;
  }
}

// ====== LLM 纠错入口 ======
async function llmCorrect(text) {
  // 先用本地方案解析一次，如果置信度够高就不调大模型
  const localResult = parseText(text);
  if (localResult && !needsLLM(localResult)) {
    return { ...localResult, llmChecked: true };
  }

  // 尝试调用大模型
  try {
    const response = await new Promise((resolve, reject) => {
      wx.request({
        url: LLM_CONFIG.apiUrl,
        method: 'POST',
        header: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getApiKey()}`,
        },
        data: {
          model: LLM_CONFIG.model,
          messages: [{ role: 'user', content: buildPrompt(text) }],
          max_tokens: LLM_CONFIG.maxTokens,
          temperature: LLM_CONFIG.temperature,
        },
        timeout: 5000,  // 5秒超时，记账场景不能等太久
        success: (res) => {
          if (res.statusCode === 200 && res.data?.choices?.[0]?.message?.content) {
            resolve(res.data.choices[0].message.content);
          } else {
            reject(new Error(`LLM API error: ${res.statusCode}`));
          }
        },
        fail: reject,
      });
    });

    const llmResult = parseLLMResponse(response);
    if (llmResult) {
      console.log('[LLM纠错] 成功:', text, '→', llmResult.name, llmResult.amount);
      return llmResult;
    }
  } catch (err) {
    console.warn('[LLM纠错] 调用失败，降级为本地结果:', err.message);
  }

  // LLM 失败 → 返回本地解析结果（如果有的话）
  if (localResult) return { ...localResult, llmFailed: true };
  return null;
}

// ====== API Key 管理（从全局配置读取，不硬编码） ======
function getApiKey() {
  // 优先级：云函数环境变量 > 小程序全局配置 > 空（LLM不可用）
  const app = getApp();
  return app?.globalData?.llmApiKey || '';
}

// ====== 检查 LLM 是否可用 ======
function isLLMAvailable() {
  return !!getApiKey();
}

module.exports = { llmCorrect, isLLMAvailable, needsLLM };
