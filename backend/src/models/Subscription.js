import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
    {
        user : {
            type : mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        startDate : {
            type : Date,
            default : Date.now,
        },
        endDate : {
            type : Date,
            default : Date.now, 
        },
        subscriptionType : {
            type : String,
            enum : ['Free', 'Premium'],
            default : 'Free',
        },
        billingCycle : {
            type : String,
            enum : ['Monthly', 'Yearly'],
            default : 'Monthly'
        },
        stripeID : {
            type : String,
            default : '',
        },
        
    }
)

export default mongoose.model("Subscription", subscriptionSchema);