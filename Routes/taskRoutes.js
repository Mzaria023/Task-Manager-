const express = require('express');
const router = express.Router();
const task = require("../Controllers/TaskController");
const { Router } = require('express');

router.get('/all_tasks', task.addTask);
router.post('/addTask', task.addTask);
router.post('/updateTask', task.updateTask);
router.post('/deleteTask', task.deleteTask);

module.exports = router;