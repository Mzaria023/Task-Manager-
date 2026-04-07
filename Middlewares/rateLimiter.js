const rateLimiter = require("express-rate-limit");

const globalLimiter = rateLimiter({
    windowMS : 15 * 60 * 1000,
    max : 100
});

const loginLimiter = rateLimiter({
    windowMS : 13 * 60 * 1000,
    max : 5
});
app.use("login", loginLimiter);

module.exports = {globalLimiter,loginLimiter}