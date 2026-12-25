const express = require('express');
const http = require('http');
const cors = require('cors');
const connectDB = require('./config/db');
const config = require('./config/config');
const errorHandler = require('./middleware/errorHandler');
const { initSocket } = require('./socket');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const listingRoutes = require('./routes/listings');
const domainRoutes = require('./routes/domains');
const tagRoutes = require('./routes/tags');
const requestRoutes = require('./routes/requests');
const reservationRoutes = require('./routes/reservations');
const notificationRoutes = require('./routes/notifications');
const conversationRoutes = require('./routes/conversations');
const ratingRoutes = require('./routes/ratings');
const reportRoutes = require('./routes/reports');
const ticketRoutes = require('./routes/tickets');
const adminRoutes = require('./routes/admin');
const { releaseExpiredReservations } = require('./controllers/reservationController');

const app = express();

connectDB();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'CampusCycle API is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/domains', domainRoutes);
app.use('/api/tags', tagRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/admin', adminRoutes);

app.use(errorHandler);

const server = http.createServer(app);
initSocket(server);

const PORT = config.PORT;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Sweep stale reservations every 5 minutes (plus on reservation reads).
const sweepExpiredReservations = () => {
  releaseExpiredReservations().catch((error) => {
    console.error('Reservation expiry sweep failed:', error.message);
  });
};
setTimeout(sweepExpiredReservations, 15000);
setInterval(sweepExpiredReservations, 5 * 60 * 1000);
