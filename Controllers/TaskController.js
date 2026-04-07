const express = require('express');
const connect = require("../Configs/Database");


app.use(express.urlencoded({extended : true}));
//-----------------------------------TASKS ROUTES-----------------------------------------------------
exports.all_tasks = authenticateToken, async(req,res) =>{
    const {search,page = 1, limit = 10 } = req.query;
    
    try{
        let query = 'Select * from tasks where is_deleted = FALSE';
        let Values = [];
        let Conditions = [];

    if(search){
        Values.push(`%${search}%`);
        Conditions.push(`LOWER(title) LIKE LOWER($${Values.length})`)
    }
    if(Conditions.length > 0){
       query += " AND " + Conditions.join(" AND ")
    }

    //pagination
    const pageNum = Math.max(1,parseInt(page));
    const limitNum = Math.max(1,parseInt(limit));
    const offset = (pageNum - 1) * limitNum;
    Values.push(limitNum, offset);
    query += ` Order By id Desc LIMIT $${Values.length - 1} OFFSET $${Values.length}`
    const result =await connect.query(query, Values);

    //counting total number of tasks
    const countQuery = `Select Count (*) AS Total from tasks where is_deleted = FALSE
    ${Conditions.length > 0 ? " AND " + Conditions.join(" AND ") : ""}`;
    const countValues = Values.slice(0, Values.length - 2);
    const countResult = await connect.query(countQuery, countValues);

    const totalCount = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(totalCount/limitNum);
    res.render("all_tasks", {
        Tasks : result.rows,
        search : search || "",
        page,
        totalPages,
        totalCount,
        error : null
    });
    }catch(err){
        console.log(err);
        res.render('all_task',{
        Tasks : [],
        search : search || "",
        page,
        error : "Error Loading Tasks"
    });
    }
};

exports.addTask = authenticateToken, async(req,res) => {
    const {Title, Description, Status}= req.body;
    try{
        if(!Title || !Description || !Status){
        return res.render("addTask", {
            error : "Please make sure all fields are filled",
        });
    }
    await connect.query("Insert Into tasks(title, description,status) VALUES ($1, $2, $3)",
        [Title, Description, Status]
    );
    res.redirect("/all_tasks")
    }catch(err){
        console.log(err);
        res.render("all_tasks", {error: "Failed to add task, Please try again"})
    }
};

exports.updateTask = authenticateToken, async(req,res) =>{
   const {id, updateTitle, updateDescription, updateStatus} = req.body;
   try{
    await connect.query('Update tasks SET title = $1, description = $2, status = $3 where id = $4', 
    [updateTitle, updateDescription, updateStatus, id]
   );
   res.redirect("/all_tasks");
   }catch(err){
     console.log(err);
     res.render("all_tasks", {
        error: "Task failed to update, Try again later"
     });
   }
};
exports.deleteTask = authenticateToken, async (req, res) => {
    const { id } = req.body;
    try {
        await connect.query(
            "UPDATE tasks SET is_deleted = TRUE WHERE id = $1",
            [id]
        );
        res.redirect("/all_tasks");
    } catch (err) {
        console.log(err);
        res.render("all_tasks", {
            error: "Failed to delete task"
        });
    }
};