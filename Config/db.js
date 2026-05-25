const mongoose = require("mongoose")
require("dotenv").config();

mongoose.connect("mongodb://localhost:27017/FINAL_BOOKSWAP")
.then(() =>{
    console.log("DATABASE CONNECTED")
})
.catch((err) =>{
    console.log(err)
})