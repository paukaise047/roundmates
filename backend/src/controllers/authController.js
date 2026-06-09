import bcrypt from "bcryptjs";
import jwt from 'jsonwebtoken'

import User  from '../models/User.js'
import { JWT_SECRET } from '../config.js'

export async function login(req, res) {
    try {
        const {email, password} = req.body

        if (!email || !password){
            return res.status(400).json({message: 'Email address or password was not provided.'})
        }

        const user = await User.findOne({email: email})

        if (!user) {
            return res.status(401).json({message: 'Email or password is incorrect.'})
        } else {
            const correctPassword = await bcrypt.compare(password, user.password)
            if(correctPassword) {
                const sessionToken  = jwt.sign({userId : user._id}, JWT_SECRET, {expiresIn: '7d'})
                return res.status(200).json({message: 'Login Successful!', sessionToken: sessionToken})
            } else {
                return res.status(401).json({message: 'Email or password is incorrect.'})
            }
        }
    } catch (error) {
        if(error.name === 'ValidationError'){
            return res.status(400).json({error : error.message})
        }

        res.status(500).json({error: error.message });
    }
}

export async function register(req, res) {
    try {
        const {firstName, lastName, email, password, phoneNr, profilePictureUrl} = req.body

        if(!firstName || !lastName || !email || !password || !phoneNr ){
            return res.status(400).json({message: 'Provided user information is incomplete.'})
        }

        const existingUser = await User.findOne({email: email})

        if(existingUser){
            return res.status(409).json({message: 'Email is already used.'})
        }

        const passwordHash = await bcrypt.hash(password, 10)

        const newUser = await User.create({
            firstName : firstName,
            lastName : lastName,
            email : email,
            password : passwordHash,
            phoneNr : phoneNr,
            profilePictureUrl : profilePictureUrl,
        })
        
        const sessionToken  = jwt.sign({userId : newUser._id}, JWT_SECRET, {expiresIn: '7d'})
        return res.status(201).json({message: 'User created successfully.', sessionToken: sessionToken})

    } catch(error){
        res.status(500).json({error: error.message})
    }
}