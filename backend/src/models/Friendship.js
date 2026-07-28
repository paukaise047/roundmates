import mongoose from 'mongoose';

// A Friendship is one relationship between two users. 
const friendshipSchema = new mongoose.Schema(
  {
    // Who sent the request, and who received it. The direction matters: it lets
    // us show "Sent" to the requester and "Accept / Decline" to the recipient.
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // There is no declined status because the document is deleted when a request is declined. 
    // there is only two states.
    status: {
      type: String,
      enum: ['pending', 'accepted'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

// Stop the same person from sending the same request twice. The compound index
// is unique on the (requester, recipient) pair.
friendshipSchema.index({ requester: 1, recipient: 1 }, { unique: true });

export default mongoose.model('Friendship', friendshipSchema);
