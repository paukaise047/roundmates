import mongoose from 'mongoose';

// A Spot is a place where games happen (e.g. "Englischer Garten").
// One Spot can be reused by many GameSessions, so it lives in its own model.
const spotSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  address: { type: String, required: true, trim: true },
});

export default mongoose.model('Spot', spotSchema);
