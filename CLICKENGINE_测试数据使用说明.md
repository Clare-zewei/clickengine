# Click Engine 测试数据使用说明 📊

## 目录
1. [快速开始](#快速开始)
2. [核心指标解释](#核心指标解释)
3. [功能模块详解](#功能模块详解)
4. [测试数据场景](#测试数据场景)
5. [操作指南](#操作指南)
6. [常见问题](#常见问题)

---

## 快速开始

### 🚀 系统访问
```bash
# 1. 确保系统运行中
docker-compose ps

# 2. 访问地址
主系统: http://localhost:3000
API文档: http://localhost:3001/health
```

### 📊 测试账号数据概览
- **总预算**: $121,000
- **活动数量**: 9个
- **渠道数量**: 6个
- **历史数据**: 30天
- **用户事件**: 3,247条
- **转化漏斗**: 6个

---

## 核心指标解释

### 1. 营销效果指标

#### **ROI (Return on Investment) - 投资回报率**
- **公式**: `(收入 - 成本) / 成本 × 100%`
- **示例**: ROI = 255% 表示每投入$1获得$2.55的回报
- **良好水平**: > 200%
- **警戒水平**: < 100%

#### **CAC (Customer Acquisition Cost) - 客户获取成本**
- **公式**: `总营销支出 / 新客户数量`
- **示例**: CAC = $41.56 表示获取一个客户平均花费$41.56
- **良好水平**: < $50
- **警戒水平**: > $100

#### **Registration Rate - 注册率**
- **公式**: `注册用户数 / 总访问用户数 × 100%`
- **示例**: 4.47% 表示100个访问者中有4-5个完成注册
- **良好水平**: > 3%
- **行业平均**: 2-5%

#### **Payment Conversion Rate - 付费转化率**
- **公式**: `付费用户数 / 注册用户数 × 100%`
- **示例**: 25.04% 表示4个注册用户中有1个成为付费用户
- **良好水平**: > 20%
- **行业平均**: 10-30%

#### **Quality Score - 质量得分**
- **范围**: 1-10分
- **组成因素**:
  - 广告相关性 (40%)
  - 着陆页体验 (35%)
  - 预期点击率 (25%)
- **影响**: 得分越高，广告成本越低，展示位置越好

### 2. 流量指标

#### **Impressions - 展示次数**
- **定义**: 广告被展示的总次数
- **用途**: 衡量品牌曝光度

#### **Clicks - 点击次数**
- **定义**: 用户点击广告的次数
- **CTR计算**: `点击次数 / 展示次数 × 100%`

#### **Sessions - 会话数**
- **定义**: 用户在网站上的一次完整访问
- **超时**: 30分钟无活动视为新会话

### 3. 预算管理指标

#### **Daily Spend - 日花费**
- **定义**: 每日实际广告支出
- **监控**: 与日预算上限对比

#### **Budget Utilization - 预算使用率**
- **公式**: `实际支出 / 计划预算 × 100%`
- **理想范围**: 85-95%

#### **Actual Ad Spend - 实际广告支出**
- **定义**: 活动期间的总实际支出
- **对比**: 与Budget（计划预算）对比

---

## 功能模块详解

### 📈 Phase 1: Dashboard（仪表板）

**访问路径**: http://localhost:3000

**关键功能**:
1. **实时数据概览**
   - Total Campaigns: 活动总数
   - Active Campaigns: 活跃活动数
   - Total Budget: 总预算金额
   - Total Spent: 已花费金额

2. **基础图表分析**
   - Campaign Status Distribution（活动状态分布）
     - Active: 运行中
     - Paused: 暂停
     - Completed: 已完成
     - Draft: 草稿
   
   - Channel Budget Distribution（渠道预算分布）
     - 展示各渠道预算占比
     - 饼图形式呈现
   
   - Recent Campaign Activity（最近活动时间线）
     - 按时间顺序展示活动创建和更新

**操作步骤**:
1. 点击 "Refresh Charts" 加载最新数据
2. 点击 "Export Data" 导出图表数据

### 🎯 Phase 2: Campaigns（活动管理）

**访问路径**: Dashboard → Campaigns 标签

**测试数据活动列表**:
| 活动名称 | 渠道 | 预算 | 目标 |
|---------|------|------|------|
| 2024 Q1 搜索推广 | Google Ads | $15,000 | Conversion |
| 2024 春节特惠活动 | Email Marketing | $8,000 | Registration |
| LinkedIn B2B获客 | LinkedIn Ads | $20,000 | Lead Generation |
| Facebook品牌推广 | Facebook Ads | $12,000 | Awareness |
| Google Shopping广告 | Google Ads | $18,000 | Conversion |

**创建新活动参数说明**:
- **Campaign Name**: 活动名称（必填，最多200字符）
- **Marketing Channel**: 投放渠道（必填，下拉选择）
- **Budget**: 总预算（选填，美元）
- **Primary Goal**: 主要目标
  - `registration`: 用户注册
  - `conversion`: 销售转化
  - `awareness`: 品牌曝光
  - `engagement`: 用户互动
- **Start/End Date**: 活动时间范围
- **Status**: 活动状态
  - `draft`: 草稿（准备中）
  - `active`: 活跃（投放中）
  - `paused`: 暂停（临时停止）
  - `completed`: 完成（已结束）

**操作流程**:
1. 点击 "Toggle Form View" 显示创建表单
2. 填写活动信息
3. 点击 "Create Campaign" 保存
4. 点击 "Load Campaigns" 查看所有活动
5. 使用表格中的 Edit/Delete 管理活动

### 📊 Phase 3: Analytics Reports（分析报告）

**访问路径**: http://localhost:3000/analytics.html

**四大核心模块**:

#### 1. Dashboard（核心指标）
显示30天滚动数据:
- **Total Investment**: 总投资金额
- **Total Registrations**: 总注册用户数
- **Total Conversions**: 总转化数
- **Average CAC**: 平均获客成本
- **Average ROI**: 平均投资回报率

#### 2. KPIs（关键绩效指标）
**渠道对比分析**:
```
Google Ads:
  - ROI: 280%
  - CAC: $38.50
  - 质量得分: 8.2/10

Facebook Ads:
  - ROI: 215%
  - CAC: $42.30
  - 质量得分: 7.5/10

LinkedIn Ads:
  - ROI: 195%
  - CAC: $55.20
  - 质量得分: 7.8/10
```

#### 3. Alerts（智能告警）
**告警级别**:
- 🔴 **Critical（严重）**: 需立即处理
  - 示例: "CAC超出目标30%"
- 🟡 **Warning（警告）**: 需要关注
  - 示例: "日花费超预算26.7%"
- 🔵 **Info（信息）**: 供参考
  - 示例: "转化率下降20%"

**告警参数解释**:
- **Current Value**: 当前实际值
- **Threshold Value**: 阈值/目标值
- **Percentage Change**: 变化百分比
- **Estimated Impact**: 预估影响

#### 4. Recommendations（AI优化建议）
**建议优先级**:
- **High Priority（高优先级）**: 预期ROI提升 > 20%
- **Medium Priority（中优先级）**: 预期ROI提升 10-20%
- **Low Priority（低优先级）**: 预期ROI提升 < 10%

**建议类型**:
- `budget_optimization`: 预算优化
- `creative_optimization`: 创意优化
- `audience_targeting`: 受众定位
- `landing_page_optimization`: 着陆页优化
- `keyword_optimization`: 关键词优化
- `channel_mix_optimization`: 渠道组合优化

### 🔄 Phase 4: Funnel Analysis（漏斗分析）

**访问路径**: http://localhost:3000/funnel.html

**测试漏斗配置**:

#### 1. 电商购买流程（4步）
```
步骤1: 产品浏览 (page_view) → 100%基准
步骤2: 加入购物车 (add_to_cart) → 35%留存
步骤3: 开始结账 (begin_checkout) → 15%留存  
步骤4: 完成购买 (purchase) → 5%转化
```

#### 2. 用户注册流程（3步）
```
步骤1: 着陆页访问 (page_view) → 100%基准
步骤2: 页面互动 (user_engagement) → 25%留存
步骤3: 注册完成 (sign_up) → 12%转化
```

#### 3. B2B销售漏斗（5步）
```
步骤1: 解决方案浏览 → 100%基准
步骤2: 深度了解产品 → 35%留存
步骤3: 免费试用注册 → 18%留存
步骤4: 产品试用 → 8%留存
步骤5: 付费转化 → 3%转化
```

**漏斗分析指标**:
- **Drop-off Rate**: 流失率 = 100% - 留存率
- **Step Conversion Rate**: 步骤转化率 = 当前步骤人数 / 上一步骤人数
- **Overall Conversion Rate**: 总体转化率 = 最后步骤人数 / 第一步骤人数
- **Time to Conversion**: 转化时间 = 从第一步到最后一步的平均时长

**优化建议解读**:
- **高流失点识别**: 流失率 > 70%的步骤需重点优化
- **瓶颈分析**: 转化率最低的步骤是优化重点
- **时间分析**: 转化时间过长可能需要简化流程

### 🔗 Phase 5: GA4 Integration（GA4集成）

**访问路径**: http://localhost:3000/ga4.html

**测试数据模拟**:
- **GA4 Events**: 2,006条模拟事件
- **Event Types**: 8种事件类型
  - page_view（页面浏览）
  - user_engagement（用户互动）
  - sign_up（注册）
  - login（登录）
  - add_to_cart（加购）
  - begin_checkout（结账）
  - purchase（购买）
  - search（搜索）

**UTM参数说明**:
- **utm_source**: 流量来源（google, facebook, linkedin, email）
- **utm_medium**: 流量媒介（cpc, social, email, organic）
- **utm_campaign**: 活动名称（对应9个测试活动）
- **utm_content**: 广告内容标识
- **utm_term**: 搜索关键词

---

## 测试数据场景

### 场景1: 高ROI活动分析
**数据**: Google Ads - 2024 Q1 搜索推广
- ROI: 280%
- CAC: $38.50
- 转化率: 5.2%

**分析步骤**:
1. 访问Analytics → KPIs
2. 查看Google Ads渠道表现
3. 识别高效关键词和时段
4. 查看Recommendations中的优化建议

### 场景2: 预算超支告警处理
**告警**: "每日花费超出预算26.7%"
- 当前日花费: $380
- 预算上限: $300

**处理流程**:
1. 访问Analytics → Alerts
2. 查看具体超支活动
3. 点击"View Details"查看详情
4. 根据建议调整投放策略
5. 标记告警为"Acknowledged"

### 场景3: 转化漏斗优化
**问题**: 购物车放弃率65%

**优化步骤**:
1. 访问Funnel Analysis
2. 选择"电商购买流程"
3. 查看"加入购物车"到"开始结账"的流失
4. 分析流失原因（页面加载、价格显示等）
5. 实施A/B测试优化

### 场景4: 多渠道效果对比
**目标**: 找出最高效渠道

**对比维度**:
| 渠道 | ROI | CAC | 转化率 | 建议操作 |
|------|-----|-----|--------|----------|
| Google Ads | 280% | $38.50 | 5.2% | 增加预算 |
| Facebook | 215% | $42.30 | 4.1% | 保持现状 |
| LinkedIn | 195% | $55.20 | 3.8% | 优化定位 |
| Email | 320% | $22.10 | 8.5% | 扩大规模 |

---

## 操作指南

### 🔄 日常运营流程

#### 早晨检查（9:00）
1. **查看核心指标**
   ```
   Dashboard → 查看4个核心数值
   是否有异常波动？
   ```

2. **检查告警**
   ```
   Analytics → Alerts
   有无Critical级别告警？
   处理优先级: Critical > Warning > Info
   ```

3. **查看昨日表现**
   ```
   Analytics → KPIs
   对比昨日vs前日数据
   识别趋势变化
   ```

#### 午间优化（12:00）
1. **预算调整**
   ```
   Campaigns → 编辑活动
   根据上午表现调整预算分配
   暂停低效活动
   ```

2. **查看AI建议**
   ```
   Analytics → Recommendations
   选择1-2个高优先级建议执行
   记录执行时间和预期效果
   ```

#### 下午分析（15:00）
1. **漏斗分析**
   ```
   Funnel Analysis → 选择主要漏斗
   识别最大流失点
   制定优化方案
   ```

2. **渠道对比**
   ```
   Analytics → Channel Performance
   计算各渠道效率
   准备次日预算分配
   ```

### 📊 报告生成

#### 日报内容
- 核心KPI变化
- 预算执行情况
- 主要告警和处理
- 明日计划调整

#### 周报内容
- 周度ROI趋势
- 渠道效果排名
- 漏斗优化成果
- 下周策略建议

#### 月报内容
- 月度目标达成
- 预算效率分析
- 用户增长趋势
- 季度规划调整

### 🛠 高级功能

#### 自定义告警设置
```javascript
告警条件示例:
- CAC > $50: 触发Warning
- ROI < 100%: 触发Critical
- 日花费 > 预算130%: 触发Critical
- 转化率下降 > 30%: 触发Warning
```

#### A/B测试配置
```javascript
测试维度:
- 创意素材 (图片vs视频)
- 投放时段 (早晚高峰对比)
- 受众定位 (年龄段细分)
- 出价策略 (CPC vs CPM)
```

#### 数据导出选项
- **JSON格式**: API集成使用
- **CSV格式**: Excel分析使用
- **PDF报告**: 管理层汇报使用

---

## 常见问题

### Q1: 为什么某些数据显示为空？
**A**: 测试数据主要集中在最近30天，选择其他日期范围可能无数据。建议使用默认的30天范围。

### Q2: ROI为负数代表什么？
**A**: ROI为负表示亏损，计算公式为(收入-成本)/成本。负100%表示全部亏损，需要立即停止该活动。

### Q3: 如何判断CAC是否合理？
**A**: CAC应该低于客户生命周期价值(LTV)的1/3。例如LTV=$150，则CAC应控制在$50以内。

### Q4: Quality Score如何提升？
**A**: 
- 提高广告与关键词相关性
- 优化着陆页加载速度
- 改善着陆页内容质量
- 提高预期点击率

### Q5: 漏斗转化率多少算正常？
**A**: 行业基准:
- B2C电商: 2-3%
- B2B SaaS: 1-2%
- 内容订阅: 5-8%
- 免费试用: 10-15%

### Q6: 如何处理预算超支？
**A**: 
1. 立即暂停超支严重的活动
2. 调整日预算上限
3. 优化投放时段
4. 提高出价效率

### Q7: 测试数据可以修改吗？
**A**: 可以通过Campaigns和Channels页面编辑现有数据，也可以创建新的测试活动。

### Q8: 如何重置测试数据？
**A**: 
```bash
# 清空数据
docker-compose down -v
docker-compose up -d

# 重新运行数据生成脚本
```

---

## 数据字典

### campaigns表
| 字段 | 类型 | 说明 | 示例值 |
|-----|------|------|--------|
| id | integer | 活动ID | 9 |
| campaign_name | varchar | 活动名称 | "2024 Q1 搜索推广" |
| channel_id | integer | 渠道ID | 1 |
| budget | numeric | 预算金额 | 15000.00 |
| actual_ad_spend | numeric | 实际支出 | 12500.00 |
| primary_goal | varchar | 主要目标 | "conversion" |
| status | varchar | 活动状态 | "active" |
| start_date | date | 开始日期 | 2024-03-01 |
| end_date | date | 结束日期 | 2024-03-31 |

### daily_kpis表
| 字段 | 类型 | 说明 | 示例值 |
|-----|------|------|--------|
| analysis_date | date | 分析日期 | 2024-03-15 |
| campaign_id | integer | 活动ID | 9 |
| total_ad_spend | numeric | 日广告支出 | 450.00 |
| total_registrations | integer | 日注册数 | 25 |
| total_paid_conversions | integer | 日付费转化 | 8 |
| roi | numeric | 日ROI | 2.85 |
| quality_score | numeric | 质量得分 | 8.5 |

### user_events表
| 字段 | 类型 | 说明 | 示例值 |
|-----|------|------|--------|
| user_id | varchar | 用户ID | "user_1234" |
| session_id | varchar | 会话ID | "session_abc123" |
| event_name | varchar | 事件名称 | "page_view" |
| utm_source | varchar | 流量来源 | "google" |
| utm_medium | varchar | 流量媒介 | "cpc" |
| utm_campaign | varchar | 活动名称 | "2024 Q1 搜索推广" |
| timestamp | timestamp | 事件时间 | 2024-03-15 10:30:00 |

---

## 技术支持

### 日志查看
```bash
# 查看后端日志
docker-compose logs -f backend

# 查看数据库日志
docker-compose logs -f database

# 查看前端日志
docker-compose logs -f frontend
```

### 性能监控
```bash
# 检查API响应时间
curl -w "@curl-format.txt" -o /dev/null -s http://localhost:3001/api/v1/analytics/dashboard

# 查看数据库连接数
PGPASSWORD=clickengine_pass psql -U clickengine_user -h localhost -d clickengine -c "SELECT count(*) FROM pg_stat_activity;"
```

### 故障排查
1. **页面加载慢**: 检查Redis缓存是否正常
2. **数据不更新**: 检查后端API服务状态
3. **图表不显示**: 清除浏览器缓存并刷新

---

## 总结

Click Engine测试环境提供了完整的营销分析功能体验：

✅ **9个真实活动案例**：覆盖不同行业和目标
✅ **30天历史数据**：可分析趋势和模式
✅ **6种转化漏斗**：适合不同业务场景
✅ **智能告警系统**：15个预设告警帮助及时发现问题
✅ **AI优化建议**：6个可执行的优化方案

通过这些测试数据，您可以：
1. 熟悉系统操作流程
2. 理解各项指标含义
3. 练习数据分析技能
4. 规划实际营销策略

祝您使用愉快！如有任何问题，请参考本文档或联系技术支持。

---

*文档版本: v1.0*
*更新日期: 2025年9月5日*
*适用版本: Click Engine Phase 1-5 测试环境*