const connect = require("../Configs/Database");
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const joi = require('joi');
const transporter = require("../Utils/email");
const {loginLimiter} = require("../Middlewares/rateLimiter");
const {generateAccessToken,refreshAccessToken} = require("../Utils/token");
require('dotenv').config();

const JWT_REFRESH = process.env.JWT_REFRESH;
const port = process.env.SERVER_PORT;
//Validation schemas for registration and login using JOI
const registerSchema = joi.object({
    username : joi.string().min(3).required(),
    email : joi.string().email().required(),
    password : joi.string().min(8).required()
});

const loginSchema = joi.object({
    email : joi.string().email().required(),
    password : joi.string().required()
});


//Registration Route
app.post("/register", async(req,res) =>{
    let {username, email, password} = req.body;

    try{
        //Normalize inputs
        username = username?.trim();
        email = email?.trim().toLowerCase();
        password = password?.trim();

        //using JOI to validate data
        const {error} = registerSchema.validate({username, email, password});
        if(error){
            return res.render("register", {error : error.details[0].message});
        }

        //checks if user exist in db
        const existingUser = await connect.query(
            "SELECT 1 FROM users WHERE email = $1",
            [email]
        );
        if (existingUser.rows.length > 0) {
            return res.render("register", {
                error: "Email already exists, Login"
            });
        }
        //hash password using bcryt
        const hashedPassword = await bcrypt.hash(password, 10);

        //get verification token
        const token = crypto.randomBytes(32).toString("hex");
        //saving data to user db
        await connect.query("Insert into users(username, email, password, verification_token) Values ($1, $2, $3, $4)",
            [username, email, hashedPassword, token]
        );
        //send an email for verification
        const link = `https://localhost:3000/verify/${token}`;
        await transporter.sendMail({
            to : email,
            subject : "Verify your account",
            html : `<h3>Click below to verify your account:</h3>
                   <a href="${link}">${link}</a>`
        })
        //if login successfully
        res.render("login", {
            message: "Registration successful! Check your email to verify your account."
        });
    }catch(err){
       console.log(err);
       return res.render("register", 
        {error :"Registration Failed, Try Again Later"})
    }
});

//Email Verification Route
app.get("/verify/:token", async(req,res) =>{
    //get token from parameter
    const {token} = req.params;
    try{
        //search the db
    const result = await connect.query("Select 1 from users where verification_token = $1",
        [token]
     );
     //checks if token exist
     if(result.rows.length === 0){
       res.send("Invalid or expired token");
     }
    //updates database
     await connect.query("Update users SET is_verified = TRUE, verification_token = NULL where verification_token = $1",
        [token]
     );
     res.send("Your email has been successfully verified, you can login now")
     }catch(err){
       console.log(err);
       res.status(401).json({message : "Verification failed"});
     }
});

//Login Route
exports.login = [loginLimiter, async(req,res) =>{
    let {email, password} = req.body;
    try{
      //normalize input
     email = email?.trim().toLowerCase();
     password = password?.trim();
     //validate data with JOI
     const {error} = loginSchema.validate({
        email , password
     });
     if(error){
        return res.render("/login", 
            {error : error.details[0].message});
     }
     const result = await connect.query("Select id, email, password, is_verified  from users where email = $1 AND where is_deleted = False", 
        [email]
     );
     //checks if user is found
     if(result.rows.length === 0){
       return res.render("/register", 
        {error : "Invalid email or password"});
     }
     const user = result.rows[0];
     //checks verification from db
     if(!user.is_verified){
      return res.render("login", 
        {error : "Please verify your email before logging in"});
     }

     //compare password
     const matchedPassword = await bcrypt.compare(password, user.password);
     if(!matchedPassword){
        return res.render("login", 
            {error : "Invalid email or password"});
     }

     //generate json token
     const accessToken = generateAccessToken(user);
     const refreshToken = refreshAccessToken(user);
    
     await connect.query('Insert Into refresh_token (user_id, token) VALUES ($1, $2)',
        [user.id, refreshToken]
     )
     res.cookie("refreshToken", refreshToken,{
        httpOnly : true,
        secure : false,
        sameSite : 'strict',
        maxAge : 7 * 24 * 60 * 60 * 1000
     });
     return res.redirect("all_tasks");
    }catch(err){
     console.log(err);
     res.render("login", {error : "Login Failed"});
    }
}];

//Refresh Token Route
exports.refresh = async(req, res) =>{
    const token = req.cookies.refreshToken;
    if(!token)return res.sendStatus(401);

    //check database
    const result = await connect.query("Select * from refresh_token where token = $1",
        [token]
    );
    if(result.rows.length === 0) 
        return res.sendStatus(403);
    jsonToken.verify(token, JWT_REFRESH, async(err,user) =>{
        if(err) return res.sendStatus(403);
        await connect.query('Delete from refresh_token where token = $1',
            [token]
        );
    const newAccessToken = generateAccessToken(user);
    const newrefreshToken = refreshAccessToken(user);

    res.cookie("refreshToken", newrefreshToken,{
        httpOnly:true,
        secure: false,
        sameSite: 'strict'
    });
    res.json({accessToken : newAccessToken});
    });  
};

//LogOut Route
exports.logout = async(req,res) =>{
    const token = req.cookies.refreshToken;
    await connect.query('Delete from refresh_token where token = $1',
        [token]
    );
    res.clearCookie('refreshToken');
    res.redirect("/login");
};

//Forget Password Route
exports.forget_password = async(req,res) =>{
    const {email} = req.body;
    try{
     const result = await connect.query("Select id, email from users where email = $1",
        [email]
     );
     const user = result.rows[0];
     if(!user) return res.render("/login", 
        {error : "Email cannot be found"});
        const resetToken = crypto.randomBytes(32).toString('hex');
        const expiresIn = new Date(Date.now() + 3600000);
        await connect.query('Update users SET reset_token = $1 , reset_expires = $2 where id = $3',
            [resetToken, expiresIn, user.id]
        );

        const link = `https://localhost:${port}/reset_password?token=${resetToken}`;
        await transporter.sendMail({
            from : process.env.EMAIL_USER,
            to : email,
            subject : "Reset Password",
            html : `<p>Click <a href = "${link}"> here</a> to reset password`});

            res.render("forget_password", 
                {error : null, success : "Password Reset was successfully"});
    }catch(err){
      console.log(err);
      return res.render("forget_password", 
        {error : "Error Occured, Please Try Later"});
    }
};

//Reset Password Route
exports.reset_password = async(req,res) =>{
    const {password, token} = req.body;
    const schema = joi.object({
        password : joi.string().min(8).require(),
        token : joi.string().required()
       });
       const {error} = schema.validate(password, token);
       if(error) return res.render("reset_password", {error : error.details[0].message});
    try{
       const result = await connect.query("Select * from users where reset_token = $1 AND reset_expires > NOW()",
        [token]
       );
       const user = result.rows[0];
       if(!user) return res.render("reset-password", {token, error : "Invalid or expired token"});
       const hashedPassword = await bcrypt.hash(password, 10);
       await connect.query("Update users SET password = $1, reset_token = Null, reset_expires = Null Where id = $2", 
        [hashedPassword, user.id]
       );
      res.render("login",
         { success: "Password reset successfully! Please login." });
    }catch(err){
        console.log(err);
        res.status(500)
        .render("reset-password", 
        { token, error: "Server error. Please try again later." });
    }
}