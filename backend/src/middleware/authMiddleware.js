import { parse } from 'cookie';
import jwt from 'jsonwebtoken';

import { JWT_SECRET } from '../config.js';

export default function requireAuth(req, res, next) {

    const cookies = parse(req.headers.cookie || '')
    const sessionToken = cookies.sessionToken;
    if(!sessionToken) return res.status(401).json({error: 'No token sent'}) 

    try {
        req.userId = jwt.verify(sessionToken, JWT_SECRET).userId;
        next();
    } catch {
        return res.status(401).json({error: 'Invalid session token'})
    } 
}