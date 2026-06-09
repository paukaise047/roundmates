import jwt from 'jsonwebtoken';

import { JWT_SECRET } from '../config';

export default function requireAuth(req, res, next) {
    const sessionToken = req.headers.authorization.split(" ")[1];

    if(!sessionToken) return res.status(401).json({error: 'No token sent'}) 

    try {
        req.userId = jwt.verify(sessionToken, JWT_SECRET).userId;
        next();
    } catch {
        return res.status(401).json({error: 'Invalid session token'})
    } 
}