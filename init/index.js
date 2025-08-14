const mongoose = require('mongoose');
const initData=require("./data.js");
const Listing = require('../models/listing.js');

const MONGO_URL="mongodb://127.0.0.1:27017/wanderLust";

main().then(() =>{
    console.log("connected to MongoDB");
} )
.catch(err => {
    console.error("Error connecting to MongoDB", err);});


async function main(){
    //mongo_url not not be in inverted commasinmongoose.connect function
    await mongoose.connect(MONGO_URL);
     console.log("Connected to MongoDB");
        await initDB(); 
}

const initDB=async () => {
    
   await Listing.deleteMany({});
initData.data=initData.data.map((obj)=>({...obj,owner:'689b91165218c85201d841c4'}));
   await Listing.insertMany(initData.data);
   console.log("Database initialized with sample data");

};
