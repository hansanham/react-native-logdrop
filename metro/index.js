/**
 * Metro config wrapper.
 *
 * Usage:
 *   const { withDevMetrics } = require('react-native-dev-metrics/metro');
 *
 *   module.exports = withDevMetrics(mergeConfig(getDefaultConfig(__dirname), config));
 *
 *   // With options:
 *   module.exports = withDevMetrics(config, {
 *     outputDir: 'tmp/my-metrics',  // default: tmp/dev-metrics
 *   });
 */

const { createMiddleware } = require('./middleware');

const withDevMetrics = (metroConfig, options = {}) => {
  const devMetricsMiddleware = createMiddleware(options);

  const existingEnhance = metroConfig.server?.enhanceMiddleware;

  return {
    ...metroConfig,
    server: {
      ...metroConfig.server,
      enhanceMiddleware: (middleware, server) => {
        const base = existingEnhance
          ? existingEnhance(middleware, server)
          : middleware;

        return (req, res, next) => {
          devMetricsMiddleware(req, res, () => base(req, res, next));
        };
      },
    },
  };
};

module.exports = { withDevMetrics };
