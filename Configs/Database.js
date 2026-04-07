const {Pool} = require('pg');

//Database connection using Pool
const connect = new Pool({
    database : process.env.DB_NAME,
    user : process.env.DB_USER,
    password : process.env.DB_PASSWORD,
    host : process.env.DB_HOST,
    port : process.env.DB_PORT
});
connect.on('error', err =>{
 console.log("Database Connection Failed", err);
});

module.exports= connect;