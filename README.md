# Click Engine - Marketing Analytics System

TeamTurbo营销分析系统，采用Docker Compose微服务架构。

## Phase 1 功能

✅ **已完成的核心功能：**
- Docker Compose环境配置（PostgreSQL + Redis + Node.js + React + Nginx）
- PostgreSQL数据库设计（营销渠道、活动、用户事件、转化漏斗表）
- RESTful API框架（Node.js + Express + JWT认证）
- React + TypeScript前端（路由配置、基础页面、UI组件库）
- 基础日志系统
- 营销活动管理API接口

## 快速开始

### 前提条件
- Docker & Docker Compose
- Node.js 18+ (用于本地开发)

### 一键启动
```bash
# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f
```

### 访问地址
- **前端应用**: http://localhost:3000
- **后端API**: http://localhost:3001/api/v1
- **API文档**: http://localhost:3001/health (健康检查)
- **Nginx代理**: http://localhost:80

### 数据库信息
- **Host**: localhost:5432
- **Database**: clickengine
- **User**: clickengine_user
- **Password**: clickengine_pass

## API接口

### 营销渠道 (Marketing Channels)
```bash
GET    /api/v1/marketing-channels     # 获取所有渠道
GET    /api/v1/marketing-channels/:id # 获取单个渠道
POST   /api/v1/marketing-channels     # 创建渠道
PUT    /api/v1/marketing-channels/:id # 更新渠道
DELETE /api/v1/marketing-channels/:id # 删除渠道
```

### 营销活动 (Campaigns)
```bash
GET    /api/v1/campaigns        # 获取所有活动
GET    /api/v1/campaigns/:id    # 获取单个活动
POST   /api/v1/campaigns        # 创建活动
PUT    /api/v1/campaigns/:id    # 更新活动
DELETE /api/v1/campaigns/:id    # 删除活动
GET    /api/v1/campaigns/stats  # 获取统计数据
```

## 项目结构

```
clickengine2/
├── docker-compose.yml      # Docker配置
├── database/
│   └── init/01_init.sql    # 数据库初始化脚本
├── backend/                # Node.js后端API
│   ├── src/
│   │   ├── controllers/    # 控制器
│   │   ├── models/         # 数据模型
│   │   ├── routes/         # 路由配置
│   │   ├── middleware/     # 中间件
│   │   ├── config/         # 配置文件
│   │   └── utils/          # 工具函数
│   └── package.json
├── frontend/               # React前端
│   ├── src/
│   │   ├── components/     # React组件
│   │   ├── pages/          # 页面组件
│   │   ├── services/       # API服务
│   │   ├── types/          # TypeScript类型
│   │   └── utils/          # 工具函数
│   └── package.json
└── nginx/
    └── nginx.conf          # Nginx配置
```

## 验收标准检查

### ✅ Phase 1 验收标准
- [x] Docker Compose环境一键启动成功
- [x] 数据库表结构创建成功，支持基础CRUD操作
- [x] 基础API接口可正常调用
- [x] 前端应用可访问，显示基础页面结构
- [x] 日志系统正常工作

## 开发模式

### 后端开发
```bash
cd backend
npm install
npm run dev
```

### 前端开发  
```bash
cd frontend
npm install
npm start
```

## 下一步 - Phase 2

🚧 **计划开发功能：**
- 营销活动创建和编辑表单
- 活动数据验证和过滤功能
- 渠道管理界面
- 基础数据分析图表
- 响应式设计优化

## 故障排除

### 常见问题

1. **端口冲突**
   ```bash
   # 检查端口占用
   lsof -i :3000 -i :3001 -i :5432
   
   # 修改docker-compose.yml中的端口映射
   ```

2. **数据库连接失败**
   ```bash
   # 重启数据库服务
   docker-compose restart database
   
   # 查看数据库日志
   docker-compose logs database
   ```

3. **前端无法连接后端**
   ```bash
   # 检查后端健康状态
   curl http://localhost:3001/health
   
   # 重启后端服务
   docker-compose restart backend
   ```