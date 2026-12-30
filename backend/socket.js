const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('./config/config');
const User = require('./models/User');

let io = null;

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: { origin: config.CORS_ORIGINS, credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Not authorized, no token'));
      }
      const decoded = jwt.verify(token, config.JWT_SECRET);
      const user = await User.findById(decoded.id).select('role');
      if (!user) {
        return next(new Error('Not authorized, user not found'));
      }
      socket.userId = decoded.id;
      socket.userRole = user.role;
      next();
    } catch (error) {
      next(new Error('Not authorized, token failed'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    if (['admin', 'moderator'].includes(socket.userRole)) {
      socket.join('staff');
    }
  });

  return io;
};

const emitToUser = (userId, event, payload) => {
  if (io && userId) {
    io.to(`user:${userId}`).emit(event, payload);
  }
};

const emitToStaff = (event, payload) => {
  if (io) {
    io.to('staff').emit(event, payload);
  }
};

module.exports = { initSocket, emitToUser, emitToStaff };
