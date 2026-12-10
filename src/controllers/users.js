import role from "../models/schemas/roles.js";
import { authenticateUser, createUser, findUserById, getPaginatedUsers, getRoleByName } from "../models/users.js";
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

export {processLoginForm, processUserRegistrationForm, processLogout, createUsersList, getUserById};