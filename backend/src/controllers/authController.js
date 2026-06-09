import bcrypt from "bcryptjs";

import User  from '../models/User.js'
import { MONGODB_URI, PORT } from '../config.js'

export async function login(req, res) {
    try {
        const {email, password} = req.body

        if (!email || !password){
            return res.status(400).json({message: 'Email address or password was not provided.'})
        }

        const users = await User.find({email: email})

        if (users.length === 0) {
            return res.status(401).json({message: 'Username or password is incorrect.'})
        } else {
            // const correctPassword = await bcrypt.compare(password, users[0].password)
            const correctPassword = password === users[0].password
            if(correctPassword) {
                return res.status(200).json({message: 'Login Successful!'})
            } else {
                return res.status(401).json({message: 'Username or password is incorrect.'})
            }
        }
    } catch (error) {
        res.status(500).json({error: error.message });
    }
}

export async function register(req, resp) {
    try {
        const {firstName, lastnName, email, password, phoneNr, profilePictureUrl} = req.body

        if(!firstName || !lastnName || !email || !password || !phoneNr || !profilePictureUrl){
            return res.status(400).json({message: 'Provided user information is incomplete.'})
        }

        if(User.find({email: email}.length !== 0)){
            return res.status(409).json({message: 'Email is already used.'})
        }



    } catch(error){
        res.status(500).json({error: error.message})
    }

}