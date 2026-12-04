import bcrypt from 'bcrypt';
import request from 'supertest';
import app from '../../app.js';
import User from '../../src/models/schemas/users.js';
import Role from '../../src/models/schemas/roles.js';
import { getDb } from '../../src/db/connect.js';

const password = 'fictional-w06-booking-password';
// Test fixtures only. The production createUser function keeps bcrypt cost 12.
const passwordHash = await bcrypt.hash(password, 4);

export async function bookingClient(name, roleName = 'user') {
  const email = `w06-${name}@example.test`;
  const role = await Role.findOne({ name: roleName });
  if (!role) throw new Error('Required seeded role is missing.');
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({ displayName: `W06 ${name}`, username: `w06-${name}`, email, passwordHash, role: role._id });
  }
  const agent = request.agent(app);
  await agent.post('/login').send({ email, password }).expect(302);
  return { agent, userId: user._id.toString(), email };
}

export async function adminClient() {
  return (await bookingClient('admin', 'admin')).agent;
}

export async function seededBookingInput(ticketClass = 'premium') {
  const db = getDb();
  const trip = await db.collection('trips').findOne({ id: 'alpine-panorama' });
  const schedule = await db.collection('schedules').findOne({ tripId: trip?.id, status: true });
  const ticket = await db.collection('ticketClasses').findOne({ class: ticketClass });
  if (!trip || !schedule || !ticket) throw new Error('Required booking starter records are missing.');
  return {
    scheduleId: schedule.id, ticketClass: ticket.class, selectedDay: schedule.daysOfWeek[0],
    passengers: [{ firstName: 'W06', lastName: 'Rider', email: 'rider@example.test', phone: '+1 202-555-0101' }]
  };
}
