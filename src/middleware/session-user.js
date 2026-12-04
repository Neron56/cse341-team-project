import mongoose from 'mongoose';
import User from '../models/schemas/users.js';

export async function loadSessionUser(req, res, next) {
  req.user = null;
  if (!req.session?.user) return next();
  try {
    const id = req.session.user._id;
    const user = mongoose.isObjectIdOrHexString(id)
      ? await User.findById(id).select('displayName username email role').populate('role', 'name').lean()
      : null;
    if (!user?.role) {
      await new Promise((resolve, reject) => req.session.destroy((error) => error ? reject(error) : resolve()));
      res.clearCookie('connect.sid');
      return next();
    }
    req.user = { id: user._id.toString(), displayName: user.displayName, username: user.username, email: user.email, role: user.role.name };
    req.session.user = { _id: req.user.id, displayName: user.displayName, role: user.role.name };
    return next();
  } catch (error) {
    return next(error);
  }
}
