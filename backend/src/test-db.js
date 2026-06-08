import mongoose from 'mongoose';
import { MONGODB_URI } from './config.js';

mongoose.connect(MONGODB_URI)
    .then(() => console.log("Connection successful"))
    .catch(() => console.error("Connection failed"))
