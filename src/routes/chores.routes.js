const express = require("express");
const { 
    getAllChores, 
    getAllPayouts, 
    getPayoutByMember, 
    getChoresByMember, 
    balancePaid,
    createChore, 
    createMember, 
    updateChore, 
    deleteChore
} = require("../controllers/chores.controller");

const router = express.Router()

//Get all chores
router.get("/", getAllChores);

//Get all payouts
router.get("/pay", getAllPayouts);

//Get payout by member
router.get("/pay/:member", getPayoutByMember);

//Get chores by member
router.get("/:member", getChoresByMember);

//Pay member balance
router.post("/pay/:member/paid", balancePaid);

//Create chore
router.post("/", createChore);

//Create member
router.post("/member", createMember);

//Update chore
router.put("/:choreName", updateChore);

//Delete chore
router.delete("/:choreName", deleteChore);

module.exports = router;