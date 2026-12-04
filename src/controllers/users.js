import { authenticateUser, createUser } from "../models/users.js";

const processLoginForm = async (req,res) => {
    const {email, password} = req.body || {};
    try{
        if (typeof email !== 'string' || typeof password !== 'string' || Buffer.byteLength(password, 'utf8') > 72) {
            return res.redirect('/login');
        }
        const user = await authenticateUser(email, password);
        if(user){
            await new Promise((resolve, reject) => req.session.regenerate((error) => error ? reject(error) : resolve()));
            req.session.user = user;
            await new Promise((resolve, reject) => req.session.save((error) => error ? reject(error) : resolve()));
            return res.redirect('/');
        } else {
            return res.redirect('/login');
        }
    } catch (error) {
        console.error('Error during login:', error);
        return res.redirect('/login');
    }
};

const processUserRegistrationForm = async (req, res) => {
    const { displayName, username, email, password } = req.body || {};

    try {
        // Create the user in the database
        if (typeof username !== 'string' || typeof email !== 'string' || typeof password !== 'string'
            || !/^[a-zA-Z0-9._-]{3,32}$/.test(username.trim())
            || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
            || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72
            || (displayName !== undefined && typeof displayName !== 'string')) {
            return res.redirect('/register');
        }
        await createUser(displayName?.trim(), username.trim(), email.trim().toLowerCase(), password);

        // Redirect to the home page after successful registration
        return res.redirect('/login');
    } catch (error) {
        console.error('Error registering user:', error);
        return res.redirect('/register');
    }
};

const processLogout = async (req, res, next) => {
    try {
        await new Promise((resolve, reject) => req.session.destroy((error) => error ? reject(error) : resolve()));
        res.clearCookie('connect.sid', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });
        return res.redirect('/login');
    } catch (error) {
        return next(error);
    }
};

export {processLoginForm, processUserRegistrationForm, processLogout};
