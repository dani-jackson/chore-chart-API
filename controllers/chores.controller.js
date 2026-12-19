const fs = require("fs");
const path = require("path");

const DATA_FILE = path.join(__dirname, "../data.json");

function readData() {
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    return JSON.parse(raw);
}

function writeData(data) {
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

    const validStatuses = ["available", "assigned", "completed"];

    if(!validStatuses.includes(status)) {
        return sendError(res, 400, "Status must be 'available', 'assigned', or 'completed'");
    } else {
        result = result.filter((chores) => chores.status === status);
    }

    if(sort === 'member'){
        result = result
        .slice()
        .sort((a,b) => (a.member ?? "").localeCompare(b.member ?? ""));
    }

    if(page !== undefined || limit !== undefined) {
        if(page === undefined || limit === undefined) {
            return sendError(res, 400, "Both page and limit must be provided");
        }
        const pageNum = Number(page);
        const limitNum = Number(limit);

        if(!Number.isInteger(pageNum) || pageNum <= 0) {
            return sendError(res, 400, "Page number must be positive integer");
        }
        if(!Number.isInteger(limitNum) || limitNum <= 0) {
            return sendError(res, 400, "Limit must be a positive integer");
        }

        const start = (pageNum - 1) * limitNum;
        result = result.slice(start, start + limitNum);
    }

    sendSuccess(res, 200, result);
}

exports.getChoresByMember = (req, res) => {
    const memberName = req.params.member;
    const data = readData();

    const member = data.members.find((m) => m.memberName === memberName);
    if(!member) {
        return sendError(res, 404, "Member not found");
    }

    const memberChores = data.chores.filter((ch) => ch.member === memberName);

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
    const memberName = req.params.member;
    const data = readData();

    const member = data.members.find((m) => m.memberName === memberName);
    if(!member) {
        return sendError(res, 404, "Member not found");
    }

    const memberChores = data.chores.filter((ch) => ch.member === memberName && ch.status === "completed");
    const payout = memberChores.reduce((sum, ch) => sum + ch.pay, 0);
    sendSuccess(res, 200, { memberName, balance: payout });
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
            chore.member = null;
        }
    });

    if(amountPaid === 0) {
        return sendError(res, 400, "Member has not completed chores to pay out");
    }

    const newPayment = {
        today: new Date().toISOString(),
        memberName,
        amountPaid
    };

    data.payments.push(newPayment);
    writeData(data);
    sendSuccess(res, 200, { memberName, amountPaid, balance: 0 });
};

exports.createChore = (req, res) => {
    const { choreName, member, pay, status } = req.body;

    if(typeof choreName !== "string" || !choreName.trim()) {
        return sendError(res, 400, "Chore name is required");
    }

    if(typeof pay !== "number" || !Number.isFinite(pay) || pay < 0) {
        return sendError(res, 400, "Pay must be a non-negative number");
    }

    const data = readData();
    const chores = data.chores;
    if(chores.some(ch => ch.choreName === choreName)) {
        return sendError(res, 400, `${choreName} already exists`);
    }

    const finalStatus = status ?? "available";
    const finalMember = member ?? null;

    const validStatuses = ["available", "assigned", "completed"];

    if(!validStatuses.includes(finalStatus)) {
        return sendError(res, 400, "Status must be 'available', 'assigned', or 'completed'");
    }
    if(finalStatus === "available" && finalMember !== null) {
        return sendError(res, 400, "Available chores cannot have assigned members");
    }
    if(finalStatus !== "available" && finalMember === null) {
        return sendError(res, 400, "Assigned and completed chores must have an assigned member");
    }
    if(finalMember !== null) {
        const memberExists = data.members.some((m) => m.memberName === finalMember);
        if(!memberExists){
            sendError(res, 404, "Member not found");
        }
    }
    
    const newChore = {
        choreName,
        pay,
        member: finalMember,
        status: finalStatus,
    };

    chores.push(newChore);
    writeData(data);
    sendSuccess(res, 201, newChore);
}

exports.createMember = (req, res) => {
    const { memberName } = req.body;

    if(typeof memberName !== "string" || !memberName.trim()) {
        return sendError(res, 400, "Member must have a name");
    }

    const data = readData();
    const members = data.members;

    if(members.some(m => m.memberName === memberName)) {
        return sendError(res, 400, `${memberName} already exists`);
    }

    const newMember = {
        memberName
    };

    members.push(newMember);
    writeData(data);

    sendSuccess(res, 201, newMember);
};

exports.updateChore = (req, res) => {
    const name = req.params.choreName;
    const data = readData();
    const chore = data.chores.find((ch) => ch.choreName === name);
    if(!chore) {
        return sendError(res, 404, "Chore not found");
    }
    if(chore.status === "completed"){
        return sendError(res, 400, "Completed chores must be paid out and re-opened before editing");
    }

    const { choreName, memberName, pay, status } = req.body;

    const updatedChore = {
        ...chore,
        choreName: choreName ?? chore.choreName,
        pay: pay ?? chore.pay,
        status: status ?? chore.status,
        member: memberName !== undefined ? memberName : chore.member
    };

    if(data.chores.some((ch) => ch.choreName === updatedChore.choreName && ch !== chore)) {
        return sendError(res, 400, `${choreName} already exists`);
    }


    if(typeof updatedChore.pay !== "number" || !Number.isFinite(updatedChore.pay) || updatedChore.pay < 0) {
        return sendError(res, 400, "Pay must be a non-negative number");
    }

    const validStatuses = ["available", "assigned", "completed"];

    if(!validStatuses.includes(updatedChore.status)) {
        return sendError(res, 400, "Status must be 'available', 'assigned', or 'completed'");
    }
    if(updatedChore.status === "available" && updatedChore.member !== null) {
        return sendError(res, 400, "Available chores cannot have assigned members");
    }
    if(updatedChore.status !== "available" && updatedChore.member === null) {
        return sendError(res, 400, "Assigned and completed chores must have an assigned member");
    }
    if(updatedChore.member !== null) {
        const memberExists = data.members.some((m) => m.memberName === updatedChore.member);
        if(!memberExists){
            sendError(res, 404, "Member not found");
        }
    }

    writeData(data);
    sendSuccess(res, 200, updatedChore);
}

exports.deleteChore = (req, res) => {
    const name = req.params.choreName;
    const data = readData();

    const index = data.chores.findIndex((ch) => ch.choreName === name);
    if(index === -1) {
        return sendError(res, 404, "Chore not found");
    }

    const chore = data.chores[index]
    if(chore.status === "completed") {
        return sendError(res, 400, "Completed chores must be paid out and re-opened before deleting");
    }

    data.chores.splice(index, 1);
    writeData(data);
    res.status(204).end();
}
