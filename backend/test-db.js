import mongoose from 'mongoose';

const MONGOOSE_URI = 'mongodb://localhost:27017/myapp';

mongoose.connect(MONGOOSE_URI)
    .then(() => console.log("Connection successful"))
    .catch(() => console.error("Connection failed"))