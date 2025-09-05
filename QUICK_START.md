# Click Engine 快速开始指南 🚀

## 5分钟快速体验

### Step 1: 访问系统 (30秒)
打开浏览器访问: **http://localhost:3000**

### Step 2: 查看基础数据 (1分钟)
在Dashboard页面，您会看到四个核心指标：
- 📊 **Total Campaigns: 9** - 营销活动总数
- ✅ **Active Campaigns: 5** - 活跃活动数量
- 💰 **Total Budget: $121,000** - 总预算金额
- 💵 **Total Spent: $77,269** - 已花费金额

点击 **"Refresh Charts"** 按钮，查看：
- 活动状态分布图
- 渠道预算分配图
- 最近活动时间线

### Step 3: 查看高级分析 (2分钟)
点击顶部导航 **"Analytics Reports"** 链接，或直接访问:
**http://localhost:3000/analytics.html**

在Analytics Dashboard标签页，您将看到高级指标：
- 💰 **ROI: 255%** - 投资回报率
- 👥 **Total Registrations: 4,483** - 30天总注册数
- 🎯 **Total Conversions: 2,098** - 总转化数
- 💵 **Average CAC: $41.56** - 平均获客成本

切换查看其他三个标签页:
1. **KPIs** - 各渠道效果对比和质量评分
2. **Alerts** - 15条智能告警（注意红色Critical告警）
3. **Recommendations** - 6条AI驱动的优化建议

### Step 4: 体验转化漏斗 (1分钟)
访问: **http://localhost:3000/funnel.html**
1. 从下拉菜单选择 **"电商购买流程"**
2. 点击 **"Load Funnel Data"**
3. 查看4步转化漏斗可视化（5%最终转化率）

### Step 5: 管理营销活动 (30秒)
回到主页，点击 **"Campaigns"** 标签
1. 点击 **"Load Campaigns"** 查看9个测试活动
2. 点击任意活动的 **"Edit"** 按钮体验编辑功能

---

## 测试数据亮点 ✨

### 最佳表现活动
**Email Marketing - 内容营销活动** *(在Analytics → KPIs中查看)*
- 💰 ROI: 320%
- 👤 CAC: $22.10
- 📈 转化率: 8.5%

### 需要关注的告警
**🔴 Critical: CAC超出目标30%** *(在Analytics → Alerts中查看)*
- 活动: Google Ads
- 当前CAC: $45.50 (目标: $35.00)
- 建议: 优化目标定位

### 最值得执行的优化
**高优先级: 重新分配预算到高转化时段** *(在Analytics → Recommendations中查看)*
- 预期ROI提升: +18%
- 实施难度: 低
- 预期节省: $500/周

---

## 核心功能路径 🗺️

```
首页 (Dashboard)
├── 📊 Campaigns (活动管理)
│   ├── 创建新活动
│   ├── 编辑现有活动
│   └── 查看活动列表
├── 📈 Analytics Reports (分析报告)
│   ├── Dashboard (整体指标)
│   ├── KPIs (关键绩效)
│   ├── Alerts (智能告警)
│   └── Recommendations (优化建议)
├── 🔄 Funnel Analysis (漏斗分析)
│   ├── 电商购买流程
│   ├── 用户注册流程
│   └── B2B销售漏斗
└── 🔗 GA4 Integration (GA4集成)
    └── 2000+模拟事件数据
```

---

## 下一步建议 📝

1. **深入探索**: 阅读 [详细使用说明](./CLICKENGINE_测试数据使用说明.md)
2. **快速查询**: 打印 [快速参考卡](./CLICKENGINE_快速参考卡.md)
3. **实战演练**: 
   - 创建一个新的测试活动
   - 处理一个Critical级别告警
   - 执行一个AI优化建议

---

## 需要帮助？

- 📖 查看完整文档: `CLICKENGINE_USER_GUIDE.md`
- 🔧 技术问题: 查看系统日志 `docker-compose logs`
- 💡 功能建议: 参考测试数据使用说明

---

**享受您的Click Engine之旅！** 🎉