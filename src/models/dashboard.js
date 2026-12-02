import mongoose from 'mongoose';
import User from './schemas/users.js';

export const findDashboardBookings = async (userId) => {
  if (!mongoose.isValidObjectId(userId)) return null;

  const user = await User.findById(userId).select('email').lean();
  if (!user || typeof user.email !== 'string' || !user.email.trim()) return null;

  const email = user.email.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return mongoose.connection.collection('bookings').find({
    'passengers.email': { $regex: `^\\s*${email}\\s*$`, $options: 'i' }
  }, {
    projection: {
      _id: 0, id: 1, scheduleId: 1, tripId: 1,
      ticketClass: 1, selectedDay: 1, createdAt: 1
    }
  }).sort({ createdAt: -1, _id: -1 }).toArray();
};
