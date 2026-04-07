const jsonToken = require("jsonwebtoken");
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = '15mins';

//jwt helpers
function generateAccessToken(user) {
    jsonToken.sign({
        id : user.id ,email : user.email
    },
    JWT_SECRET,
    {expiresIn : JWT_EXPIRES_IN });
}
function refreshAccessToken(user){
    jsonToken.sign({
        id: user.id , email : user.email
    },
    JWT_SECRET,
    {expiresIn : "7d"});
}

module.exports = {generateAccessToken, refreshAccessToken}