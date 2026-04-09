/**
 * Metro config wrapper.
 *
 * Usage:
 *   const { withLogDrop } = require('react-native-logdrop/metro');
 *
 *   module.exports = withLogDrop(mergeConfig(getDefaultConfig(__dirname), config));
 *
 *   // With options:
 *   module.exports = withLogDrop(config, {
 *     outputDir: 'tmp/my-logs',  // default: tmp/logdrop
 *   });
 */

const { createMiddleware } = require('./middleware');

const withLogDrop = (metroConfig, options = {}) => {
  const logDropMiddleware = createMiddleware(options);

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
          logDropMiddleware(req, res, () => base(req, res, next));
        };
      },
    },
  };
};

module.exports = { withLogDrop };
