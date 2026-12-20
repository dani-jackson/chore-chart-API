const { readData, writeData } = require("../utils/dataStore");

function sendSuccess(res, status, data) {
    res.status(status).json({ success: true, data });
}

function sendError(res, status, message) {
    res.status(status).json({ success: false, error: message });
}

function validatePay(pay) {
    return typeof pay === "number" && Number.isFinite(pay) && pay >= 0;
}

function validateChoreName(choreName, chores, currentChore = null) {
    if(typeof choreName !== "string" || !choreName.trim()) {
        return false;
    }
    const normalizedName = choreName.trim().toLowerCase();
    return !chores.some((ch) => ch !== currentChore && ch.choreName.trim().toLowerCase() === normalizedName);
}

function validateMember(memberName, members) {
    return members.some((m) => m.memberName === memberName);
}

function validateStatus(status) {
    const validStatuses = ["available", "assigned", "completed"];
    return validStatuses.includes(status);
}

function validateChoreState(status, member) {
    if(!validateStatus(status)) {
        return false;
    }
    return (status === "available" && member === null) || (status !== "available" && member !== null && member !== undefined);
}

exports.getAllChores = (req, res) => {
    const { status, sort, page, limit } = req.query;
    const data = readData();
    let result = data.chores;

    const validStatuses = ["available", "assigned", "completed"];

    if(status !== undefined) {
        if(!validStatuses(status)) {
            return sendError(res, 400, "Status must be 'available', 'assigned', or 'completed'");
        }
        result = result.filter((ch) => ch.status === status);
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
        date: new Date().toISOString(),
        memberName,
        amountPaid
    };

    data.payments.push(newPayment);
    writeData(data);
    sendSuccess(res, 200, { memberName, amountPaid, balance: 0 });
};

exports.createChore = (req, res) => {
    const { choreName, member, pay, status } = req.body;

    const data = readData();
  
    const finalStatus = status ?? "available";
    const finalMember = member ?? null;

    if(!validateChoreName(choreName, data.chores)) {
        return sendError(res, 400, "Invalid or duplicate name");
    }
    if(!validatePay(pay)) {
        return sendError(res, 400, "Pay must be a non-negative number");
    }
    if(!validateStatus(finalStatus)) {
        return sendError(res, 400, "Invalid chore status");
    }
    if(!validateChoreState(finalStatus, finalMember)) {
        return sendError(res, 400, "Invalid status and member combination");
    }
    if(finalMember !== null && !validateMember(finalMember, data.members)) {
        return sendError(res, 404, "Member not found");
    }
    
    const newChore = {
        choreName: choreName.trim(),
        pay,
        member: finalMember,
        status: finalStatus,
    };

    data.chores.push(newChore);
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

    const { choreName, member, pay, status } = req.body;

    const updatedChore = {
        ...chore,
        choreName: choreName ?? chore.choreName,
        pay: pay !== undefined ? pay : chore.pay,
        status: status !== undefined ? status : chore.status,
        member: member !== undefined ? member : chore.member
    };

    if(!validateChoreName(updatedChore.choreName, data.chores, chore)) {
        return sendError(res, 400, "Invalid or duplicate chore name");
    }
    if(!validatePay(updatedChore.pay)) {
        return sendError(res, 400, "Pay must be a non-negative number");
    }
    if(!validateStatus(updatedChore.status)) {
        return sendError(res, 400, "Invalid chore status");
    }
    if(!validateChoreState(updatedChore.status, updatedChore.member)) {
        return sendError(res, 400, "Invalid status and member combination");
    }
    if(updatedChore.member !== null && !validateMember(updatedChore.member, data.members)) {
        return sendError(res, 404, "Member not found");
    }
   
    Object.assign(chore, updatedChore);
    writeData(data);
    sendSuccess(res, 200, chore);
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
