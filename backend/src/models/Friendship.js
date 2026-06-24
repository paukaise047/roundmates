import mongoose from 'mongoose';

// A Friendship is one relationship between two users. We store a single
// document per pair (not a "friends" array on the User), so the same row also
// represents a pending request before it is accepted.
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

    // "pending" = request sent, not yet answered. "accepted" = they are friends.
    // Declining a request simply deletes the document, so there is no
    // "declined" state to store.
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
