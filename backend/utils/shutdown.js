/**
 * Graceful shutdown: stop accepting new connections, close Socket.IO, wait for
 * in-flight requests to finish, then disconnect MongoDB. Falls back to a hard
 * exit if the process has not drained within timeoutMs.
 */
const DEFAULT_TIMEOUT_MS = 10000;

const closeHttpServer = (server) => new Promise((resolve) => {
  if (!server || typeof server.close !== 'function') return resolve();
  try {
    server.close(() => resolve());
    if (typeof server.closeIdleConnections === 'function') server.closeIdleConnections();
  } catch (error) {
    resolve();
  }
});

const closeSocketServer = (io) => new Promise((resolve) => {
  if (!io || typeof io.close !== 'function') return resolve();
  try {
    io.close(() => resolve());
  } catch (error) {
    resolve();
  }
});

const createShutdownHandler = ({
  server,
  io,
  disconnectDb,
  clearTimers = () => {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
  logger = console,
  exit = (code) => process.exit(code),
} = {}) => {
  let shuttingDown = false;

  return (signal = 'SIGTERM') => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.log(`${signal} received, shutting down gracefully`);

    try {
      clearTimers();
    } catch (error) {
      logger.error('Failed to clear timers during shutdown:', error && error.message);
    }

    const forceExit = setTimeout(() => {
      logger.error(`Shutdown did not finish within ${timeoutMs}ms, forcing exit`);
      exit(1);
    }, timeoutMs);
    if (typeof forceExit.unref === 'function') forceExit.unref();

    Promise.all([closeSocketServer(io), closeHttpServer(server)])
      .then(() => (typeof disconnectDb === 'function' ? disconnectDb() : null))
      .catch((error) => {
        logger.error('Error during shutdown:', error && error.message);
      })
      .then(() => {
        clearTimeout(forceExit);
        logger.log('Shutdown complete');
      });
  };
};

module.exports = { createShutdownHandler };
