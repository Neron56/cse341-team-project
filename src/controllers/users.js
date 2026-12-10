import role from "../models/schemas/roles.js";
import { authenticateUser, createUser, deleteUserById, findUserById, getPaginatedUsers, getRoleByName, updateUserById } from "../models/users.js";
import mongoose from 'mongoose';

const processLoginForm = async (req,res) => {
    const {email, password} = req.body;
    try{
        const user = await authenticateUser(email, password);
        console.log(user)
        if(user){
            req.session.user = user;
            res.redirect('/');
        } else {
            res.redirect('/login');
        }
    } catch (error) {
        console.error('Error during login:', error);
        res.redirect('/login');
    }
};

const processUserRegistrationForm = async (req, res) => {
    const { displayName, username, email, password } = req.body;

    try {
        // Create the user in the database
        const userId = await createUser(displayName, username, email, password);

        // Redirect to the home page after successful registration
        res.redirect('/');
    } catch (error) {
        console.error('Error registering user:', error);
        res.redirect('/register');
    }
};

const processLogout = (req,res) => {
    if(req.session.user) {
        delete req.session.user;
    };
    return res.redirect('/login');
};

const normalizeRole = (role) => {
    if (typeof role !== "string") return '';
    return role.trim().toLowerCase();
}

const normalizeSearch = (search) => {
    if(typeof search !== "string") return '';
    return search.trim().toLowerCase();
}

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const allowedSortedFields = ['displayName', 'username', 'email'];
const allowedRoleFields = ['admin', 'user'];
const allowedOrderedFields = ['asc', 'desc'];
const forbiddenUpdateFields = ['role', 'password', 'passwordHash'];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const parsePositiveInteger = (value, defaultValue) => {
    if (value === undefined) {
        return defaultValue;
    }

    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) {
        return null;
    }

    return parsed;
};

const createUsersList = async (req, res, next) => {
    try{
        const page = parsePositiveInteger(req.query.page, 1);
        const requestedLimit = parsePositiveInteger(req.query.limit, 10);
        const role = normalizeRole(req.query.role);
        const search = normalizeSearch(req.query.search);

        if (!page || page == 0 || !requestedLimit || requestedLimit > 50) {
            return res.status(400).json({
                errors: [{field: 'pagination', message: 'page and limit must be valid positive numbers'}]
            });
        }

        const limit = requestedLimit;
        if (req.query.sort && !allowedSortedFields.includes(req.query.sort)) {
            return res.status(400).json({
                errors: [{field: 'sort', message: 'sort is not supported'}]
            });
        }
        if (role && !allowedRoleFields.includes(role)) {
            return res.status(400).json({
                errors: [{field: 'role', message: 'role not supported'}]
            })
        }
        if (search.length > 100){
            return res.status(400).json({
                errors: [{field: 'search', message: 'attempted search is too long'}]
            })
        }
        if (req.query.order && !allowedOrderedFields.includes(req.query.order)) {
            return res.status(400).json({
                errors: [{field: 'order', message: 'order of that type is not supported'}]
            });
        }
        const filter = {};
        

        if (role) {
            const roleDocument = await getRoleByName(role);

            if(!roleDocument) {
                throw new Error(`Role "${role}" was not found in the database. Run the seed script.`);
            }

            filter.role = roleDocument._id;
        }
        if (search) {
            const pattern = escapeRegex(search);
            filter.$or = [
                { displayName: { $regex: pattern, $options: 'i' } },
                { username: { $regex: pattern, $options: 'i' } },
                { email: { $regex: pattern, $options: 'i' } }
            ];
        }

        const sort = req.query.sort || 'username';
        const order = req.query.order === 'desc' ? -1 : 1;
        

        const { users, totalUsers } = await getPaginatedUsers({
            filter,
            page,
            limit,
            sort,
            order,
        });
        return res.status(200).json({
            data: users,
            pagination: {
                page,
                limit,
                totalUsers,
                totalPages: Math.ceil(totalUsers/limit),
                hasNextPage: page * limit < totalUsers,
                hasPreviousPage: page > 1
            }
        });
    } catch (error) {
        return next(error);
    }
};

const getUserById = async (req,res,next) => {
    try{
        const { id } = req.params;

        if(!mongoose.isValidObjectId(id)){
            return res.status(400).json({
                errors: [{field: 'id', message: 'id must be a valid user id' }]
            });
        }

        const foundUser = await findUserById(id);

        if (!foundUser) {
            return res.status(404).json({
                errors: [{field: 'id', message: 'user not found' }]
            });
        }

        return res.status(200).json({data: foundUser});
    } catch(error) {
        return next(error);
    }
}

const updateUser = async (req,res,next) => {
    try{
        const { id } = req.params;

        if(!mongoose.isValidObjectId(id)){
            return res.status(400).json({
                errors: [{field: 'id', message: 'id must be a valid user id' }]
            });
        }

        const body = req.body ?? {};
        const errors = [];

        forbiddenUpdateFields.forEach((field) => {
            if (field in body) {
                errors.push({ field, message: `${field} cannot be changed here` });
            }
        });

        const changes = {};

        if (body.displayName !== undefined) {
            const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
            if(!displayName || displayName.length > 50) {
                errors.push({field: 'displayName', message: 'display name must be 1 to 50 characters'})
            } else {
                changes.displayName = displayName;
            }
        }

        if (body.email !== undefined) {
            const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
            if (!emailPattern.test(email) || email.length > 254) {
                errors.push({ field: 'email', message: 'email must be a valid email address' });
            } else {
                changes.email = email;
            }
        }

        if (errors.length === 0 && Object.keys(changes).length === 0) {
            errors.push({ field: 'body', message: 'provide displayName or email to update' });
        }

        if (errors.length > 0) {
            return res.status(400).json({ errors });
        }

        const updatedUser = await updateUserById(id, changes);

        if (!updatedUser) {
            return res.status(404).json({
                errors: [{ field: 'id', message: 'user not found' }]
            });
        }

        const sessionUserId = String(req.session.user._id ?? req.session.user.id);
        if (sessionUserId === id && changes.displayName) {
            req.session.user.displayName = changes.displayName;
        }

        return res.status(200).json({ data: updatedUser });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                errors: [{ field: 'email', message: 'email is already in use' }]
            });
        }
        return next(error);
    }
}

const deleteUser = async (req,res,next) => {
    try{
        const { id } = req.params;
        if(!mongoose.isValidObjectId(id)){
            return res.status(400).json({
                errors: [{field: 'id', message: 'id must be a valid user id' }]
            });
        }

        const deletedUser = await deleteUserById(id);
        
        if(!deletedUser) {
            return res.status(404).json({
                errors: [{field: 'id', message: 'user not found'}]
            });
        }

        const sessionUserId = String(req.session.user._id ?? req.session.user.id);

        if (sessionUserId === id) {
            return req.session.destroy((error) => {
                if (error) {
                    return next(error);
                }

                res.clearCookie('connect.sid');
                return res.status(200).json({message: 'Your account was deleted'});
            });
        }

        return res.status(200).json({message: 'User deleted'});
    } catch (error) {
        return next(error);
    }
}
export {processLoginForm, processUserRegistrationForm, processLogout, createUsersList, getUserById, updateUser, deleteUser};