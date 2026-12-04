import { getDb } from '../../src/db/connect.js';
import { ObjectId } from 'mongodb';

export const bookingReference = (index) => `JR${(index + 1).toString(16).padStart(16, '0').toUpperCase()}`;

export async function insertBookingRecords(records, { userId, startIndex = 0 } = {}) {
  // Reuse the shared connection; resolve business references from starter data.
  const db = getDb();
  const trip = await db.collection('trips').findOne({ id: 'alpine-panorama' });
  const schedule = await db.collection('schedules').findOne({ tripId: trip?.id, status: true });
  const classes = new Set((await db.collection('ticketClasses').find({}).toArray()).map((ticket) => ticket.class));
  if (!trip || !schedule || !classes.size) throw new Error('Required starter booking data is missing.');

  const bookings = records.map((record, index) => {
    const ticketClass = record.ticketClass || 'premium';
    if (!classes.has(ticketClass)) throw new Error('Fixture ticket class is not in starter data.');
    const createdAt = new Date(record.createdAt);
    return {
      id: bookingReference(index + startIndex), tripId: trip.id, scheduleId: schedule.id,
      ...(userId ? { userId: new ObjectId(userId) } : {}),
      ticketClass, selectedDay: schedule.daysOfWeek[0],
      passengers: [{ firstName: 'Query', lastName: `Rider ${index + 1}`, email: `query${index + 1}@example.test`, phone: '+1 202-555-0101' }],
      createdAt, updatedAt: createdAt
    };
  });
  await db.collection('bookings').insertMany(bookings);
  return bookings;
}
