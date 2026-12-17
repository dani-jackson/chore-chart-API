const fs = require("fs");
const path = require("path");
const send = require("send");

const DATA_FILE = path.join(__dirname, "../data.json");

function readData() {
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    return JSON.parse(raw);
}

function writeData(chores) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function sendSuccess(res, status, data) {
    res.status(status).json({ success: true, data });
}

function sendError(res, status, message) {
    res.status(status).json({ success: false, error: message });
}

exports.getAllChores = (req, res) => {
    const { status, sort, page, limit } = req.query;
    const data = readData();
    let result = data.chores;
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
    const data = readData();
    const memberChores = data.chores.filter((ch) => ch.member === member);
    if(memberChores.length === 0) {
        return sendError(res, 404, `No chores found for ${member}`);
    }
    sendSuccess(res, 200, memberChores);
}

exports.getAllPayouts = (req, res) => {
    const data = readData();
    const payouts = data.members.map(member => {
        const balance = data.chores
            .filter((ch) => ch.member === member.memberName && ch.status === "completed")
            .reduce((sum, ch) => sum + ch.pay, 0);
        return {
            memberName: member.memberName,
            balance
        };
    });
    sendSuccess(res, 200, payouts);
}

exports.getPayoutByMember = (req, res) => {
    const member = req.params.member;
    const data = readData();
    const memberChores = data.chores.filter((ch) => ch.member === member && ch.status === "completed");
    const payout = memberChores.reduce((sum, ch) => sum + ch.pay, 0);
    sendSuccess(res, 200, payout);
}

exports.balancePaid = (req, res) => {
    const memberName = req.params.member;
    const data = readData();
    const member = data.members.find((m) => m.memberName === memberName);
    if(!member) {
        return sendError(res, 404, "Member not found");
    }
    let amountPaid = 0;
    data.chores.forEach(chore => {
        if(chore.member === memberName && chore.status === "completed") {
            amountPaid += chore.pay;
            chore.status = "available";
            chore.member = "not assigned";
        }
    });
    writeData(data);
    sendSuccess(res, 200, { memberName, amountPaid, balance: 0 });
};

exports.createChore = (req, res) => {
    const { choreName, member, pay, status } = req.body;
    if(!choreName || !pay) {
        return sendError(res, 400, "Chore name and pay are required");
    }
    const data = readData();
    const chores = data.chores;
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
    writeData(data);
    sendSuccess(res, 201, newChore);
}

exports.createMember = (req, res) => {
    const { memberName } = req.body;
    if(!memberName) {
        return sendError(res, 400, "Member must have a name");
    }
    const data = readData();
    const members = data.members;
    if(members.some(m => m.memberName === memberName)) {
        return sendError(res, 400, `${memberName} already exists`);
    }
    const newMember = memberName;
    members.push(newMember);
    writeData(data);
    sendSuccess(res, 201, newMember);
}

exports.updateChore = (req, res) => {
    const name = req.params.choreName;
    const data = readData();
    const chores = data.chores;
    const chore = chores.find((ch) => ch.choreName === name);
    if(!chore) {
        return sendError(res, 404, "Chore not found");
    }
    const { choreName, member, pay, status } = req.body;
    if(choreName !== undefined) chore.choreName = choreName;
    if(member !== undefined) chore.member = member;
    if(pay !== undefined) chore.pay = pay;
    if(status !== undefined) chore.status = status;
    writeData(data);
    sendSuccess(res, 200, chore);
}

exports.deleteChore = (req, res) => {
    const name = req.params.choreName;
    const data = readData();
    const chores = data.chores;
    const index = chores.findIndex((ch => ch.choreName === name));
    if(index === -1) {
        return sendError(res, 404, "Chore not found");
    }
    chores.splice(index, 1);
    writeData(data);
    res.status(204).end();
}