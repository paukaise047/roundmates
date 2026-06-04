import mongoose from 'mongoose';

const MONGOOSE_URI = 'mongodb+srv://<DB_USER>:<DB_PASSWORD>@<CLUSTER>.mongodb.net/roundmates';

mongoose.connect(MONGOOSE_URI)
    .then(() => console.log("Connection successful"))
    .catch(() => console.error("Connection failed"))