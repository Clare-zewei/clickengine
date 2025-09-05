const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');

const logger = require('./utils/logger');
const db = require('./config/database');
const errorHandler = require('./middleware/errorHandler');
const auth = require('./middleware/auth');

const marketingChannelsRoutes = require('./routes/marketingChannels');
const campaignsRoutes = require('./routes/campaigns');
const userEventsRoutes = require('./routes/userEvents');
const conversionFunnelsRoutes = require('./routes/conversionFunnels');

// GA4 Integration routes
const ga4AccountsRoutes = require('./routes/ga4/ga4Accounts');
const ga4ConversionPathsRoutes = require('./routes/ga4/conversionPaths');
const ga4ConfigRoutes = require('./routes/ga4/ga4Config');

// Funnel Analysis routes
const funnelRoutes = require('./routes/v1/funnel');

// Analytics routes
const analyticsRoutes = require('./routes/v1/analytics');

// GA4 Services
const GA4SchedulerService = require('./services/ga4/schedulerService');

const app = express();
const PORT = process.env.PORT || 3001;

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});

// Middleware
app.use(helmet());
app.use(compression());
app.use(limiter);
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) } }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    service: 'clickengine-backend'
  });
});

// API routes
app.use('/api/v1/marketing-channels', marketingChannelsRoutes);
app.use('/api/v1/campaigns', campaignsRoutes);
app.use('/api/v1/user-events', userEventsRoutes);
app.use('/api/v1/conversion-funnels', conversionFunnelsRoutes);

// GA4 Integration routes
app.use('/api/v1/ga4/accounts', ga4AccountsRoutes);
app.use('/api/v1/ga4/conversion-paths', ga4ConversionPathsRoutes);
app.use('/api/v1/ga4/config', ga4ConfigRoutes);

// Funnel Analysis routes
app.use('/api/v1/funnels', funnelRoutes);

// Analytics routes
app.use('/api/v1/analytics', analyticsRoutes);

// Error handling middleware
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found'
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

app.listen(PORT, () => {
  logger.info(`Click Engine Backend API server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
  
  // Initialize GA4 Scheduler Service
  try {
    GA4SchedulerService.init();
    logger.info('GA4 Scheduler Service initialized');
  } catch (error) {
    logger.error('Failed to initialize GA4 Scheduler Service:', error);
  }
});