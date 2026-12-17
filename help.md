I think the chore status options should be: { available, assigned, completed }
Chores have { choreName, pay, member, status }
Right now, members contain only { memberName }, but I wonder if they should include a balance (defaulted to 0) which then could be used to track money earned from completed chores. I would need to add a balancePaid method to reset the member's balance and reset the completed chores' status to "available" and the chores' member to "not assigned" 


I think I have fixed most of the bugs, but I still need help fixing the file writing functions.

## app.js
const express = require("express");
const choresRouter = require("./routes/chores.routes");

const app = express();

app.use(express.json());

app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
});

app.get("/", (req, res) => {
    res.send("Welcome to the Chore Chart API");
});

app.use("/chores", choresRouter);

app.use((req, res) => {
    res.status(404).json({ success: false, error: "Route not found" });
});

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ success: false, error: "Internal server error" });
});

app.listen(3000, () => {
    console.log("Chore Chart API running on http://localhost:3000");
});

## chores.routes.js
const express = require("express");
const { 
    getAllChores, 
    getPayoutByMember, 
    getChoresByMember, 
    createChore, 
    createMember, 
    getAllPayouts, 
    updateChore, 
    deleteChore 
} = require("../controllers/chores.controller");

const router = express.Router()

//Get all chores 
router.get("/", getAllChores);

//Get all payouts
router.get("/pay", getAllPayouts);

//Get payout by member
router.get("/pay/:member", getPayoutByMember)

//Get chores by member
router.get("/:member", getChoresByMember);

//Create a new chore
router.post("/", createChore);

//Create a new member
router.post("/member", createMember);

//Update a chore
router.put("/:choreName", updateChore);

//Delete a chore
router.delete("/:choreName", deleteChore);

module.exports = router;

## chores.controller.js
const fs = require("fs");
const path = require("path");
const send = require("send");

const DATA_FILE = path.join(__dirname, "../data.json");

function readData() {
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    return JSON.parse(raw).chores;
}

function readMembers() {
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    return JSON.parse(raw).members;
}

function writeData(chores) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ chores }, null, 2));
}

function writeMember(member) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ members }, null, 2));
}

function sendSuccess(res, status, data) {
    res.status(status).json({ success: true, data });
}

function sendError(res, status, message) {
    res.status(status).json({ success: false, error: message });
}

exports.getAllChores = (req, res) => {
    const { status, sort, page, limit } = req.query;
    let result = readData();
    if(status){
        result = result.filter((chores) => chores.status === status);
    }
    if(sort === 'member'){
        result = result
        .slice()
        .sort((a,b) => a.member.localeCompare(b.member));
    }
    if(page && limit) {
        const pageNum = Number(page);
        const limitNum = Number(limit);
        const start = (pageNum - 1) * limitNum;
        result = result.slice(start, start + limitNum);
    }
    sendSuccess(res, 200, result);
}

exports.getChoresByMember = (req, res) => {
    const member = req.params.member;
    const memberChores = readData().filter((chores) => chores.member === member);
    if(memberChores.length === 0) {
        return sendError(res, 404, `No chores found for ${member}`);
    }
    sendSuccess(res, 200, memberChores);
}

exports.getAllPayouts = (req, res) => {
    const members = readMembers();
    const chores = readData();
    const payouts = members.map((member) => {
        return chores
        .filter((ch) => ch.member === member && ch.status === "completed")
        .reduce((sum, ch) => sum + ch.pay, 0)
    });
    sendSuccess(res, 200, payouts);
}

exports.getPayoutByMember = (req, res) => {
    const member = req.params.member;
    const memberChores = readData().filter((ch) => ch.member === member && ch.status === "completed");
    const payout = memberChores.reduce((sum, ch) => sum + ch.pay, 0);
    sendSuccess(res, 200, payout);
}

exports.createChore = (req, res) => {
    const { choreName, member, pay, status } = req.body;
    if(!choreName || !pay) {
        return sendError(res, 400, "Chore name and pay are required");
    }
    const chores = readData();
    if(chores.some(ch => ch.choreName === choreName)) {
        return sendError(res, 400, `${choreName} already exists`);
    }
    const newChore = {
        choreName,
        pay,
        member: member || "not assigned",
        status: status || "available",
    };
    chores.push(newChore);
    writeData(chores);
    sendSuccess(res, 201, newChore);
}

exports.createMember = (req, res) => {
    const { name: memberName } = req.body;
    if(!memberName) {
        return sendError(res, 400, "Member must have a name");
    }
    const members = readMembers();
    if(members.some(m => m.memberName === memberName)) {
        return sendError(res, 400, `${memberName} already exists`);
    }
    const newMember = memberName;
    members.push(newMember);
    writeMember(members);
    sendSuccess(res, 201, newMember);
}

exports.updateChore = (req, res) => {
    const name = req.params.choreName;
    const chores = readData();
    const chore = chores.find((ch) => ch.choreName === name);
    if(!chore) {
        return sendError(res, 404, "Chore not found");
    }
    const { choreName, member, pay, status } = req.body;
    if(choreName !== undefined) chore.choreName = choreName;
    if(member !== undefined) chore.member = member;
    if(pay !== undefined) chore.pay = pay;
    if(status !== undefined) chore.status = status;
    writeData(chores);
    sendSuccess(res, 200, chore);
}

exports.deleteChore = (req, res) => {
    const name = req.params.choreName;
    const chores = readData();
    const index = chores.findIndex((ch => ch.choreName === name));
    if(index === -1) {
        return sendError(res, 404, "Chore not found");
    }
    chores.splice(index, 1);
    writeData(chores);
    res.status(204).end();
}