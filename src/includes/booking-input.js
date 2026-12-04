import { getBookingOptions } from '../models/booking-options.js';

export class BookingInputError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export const bookingFields = ['scheduleId', 'ticketClass', 'selectedDay', 'passengers'];

export function validateBookingFields(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || !Object.keys(body).length || Object.keys(body).some((key) => !bookingFields.includes(key))
    || (!partial && bookingFields.some((key) => !Object.hasOwn(body, key)))) {
    throw new BookingInputError('Provide booking fields only: scheduleId, ticketClass, selectedDay, passengers.');
  }
}

export async function bookingInput(body) {
  const { scheduleId, ticketClass, selectedDay, passengers } = body;
  if (!['string', 'number'].includes(typeof scheduleId)
    || typeof ticketClass !== 'string' || typeof selectedDay !== 'string'
    || !Array.isArray(passengers)) {
    throw new BookingInputError('Invalid booking details');
  }
  if (passengers.some((passenger) => !passenger || typeof passenger !== 'object' || Array.isArray(passenger))) {
    throw new BookingInputError('Each passenger must be an object.');
  }
  const options = await getBookingOptions(scheduleId);
  if (!options) throw new BookingInputError('Schedule not found', 404);
  if (!options.schedule.daysOfWeek.includes(selectedDay)
    || !options.ticketOptions.some((ticket) => ticket.class === ticketClass)) {
    throw new BookingInputError('Invalid ticket class or travel day');
  }
  return { scheduleId: options.schedule.id, tripId: options.schedule.tripId, ticketClass, selectedDay, passengers };
}
