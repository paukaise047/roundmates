import mongoose from "mongoose";

const planSchema = new mongoose.Schema(
    {
        name : {
            type : String,
            required : true,
            unique : 1,
        }, 
        tier : {
            type : String,
            enum : ['Free', 'Premium'],
            required : true,
        },
        billingCycle : {
            type : String,
            enum : ['None', 'Monthly', 'Yearly'],
            requred : true,
        },
        price : {
            type : Number,
            required : true,
            min : 0,
        },
        currency : {
            type : String,
            required : true,
            default : 'EUR',
        },
        active : {
            type : Boolean,
            required : true,
            default : true,
        }, 
    }, {timestamps : true})

export default mongoose.model('Plan', planSchema);