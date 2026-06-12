import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
    {
        user : {
            type : mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        plan : {
            type : mongoose.Schema.Types.ObjectId,
            ref : 'Plan',
            required : true,
        },
        tier : {
            type : String,
            enum : ['Free', 'Premium'],
            required : true,
        },
        billingCycle : {
            type : String,
            enum : ['Monthly', 'Yearly'],
            required : true,
        },
        pricePaid : {
            type : Number,
            required : true,
            min : 0,
        },
        currency : {
            type : String,
            default : 'EUR'
        },
        status : {
            type : String,
            enum : ['active', 'cancelled', 'expired', 'past_due'],
            default : 'active',
            index : true,
        },
        currentPeriodStart : {
            type : Date,
            required : true,
        },
        currentPeriodEnd : {
            type : Date,
            required : true,
        },
        cancelAtPeriodEnd : {
            type : Boolean,
            default : false,
        },
        cancelledAt : {
            type : Date,
        },
    }, {timestamps : true})

export default mongoose.model("Subscription", subscriptionSchema);