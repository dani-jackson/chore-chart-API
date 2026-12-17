const express = require("express");
const { 
    getAllChores, 
    getPayoutByMember, 
    getChoresByMember, 
    createChore, 
    createMember, 
    getAllPayouts, 
    updateChore, 
    deleteChore, 
    balancePaid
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

//Pay a member's balance
router.post("/pay/:member/paid", balancePaid);

//Create a new chore
router.post("/", createChore);

//Create a new member
router.post("/member", createMember);

//Update a chore
router.put("/:choreName", updateChore);

//Delete a chore
router.delete("/:choreName", deleteChore);

module.exports = router;