const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const {globalLimiter} = require("./Middlewares/rateLimiter")
const authRoutes = require("./Routes/authRoutes");
const taskRoutes = require("./Routes/taskRoutes");

const app = express();
const port = process.env.SERVER_PORT || "3000";

//middleware
app.use(helmet());
app.use(express.json())
app.use(cookieParser());
app.use(globalLimiter);

app.use("/auth",authRoutes);
app.use("/tasks",taskRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    message: "Internal Server Error"
  });
});

app.listen(port, () =>{
   console.log(`Server running on port ${port}`)
});