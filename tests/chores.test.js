const request = require("supertest");
const app = require("../src/app");

describe("pay validation", () => {

    it.each([
        ["10"],
        ["ten"],
        [null],
        [-5],
        [-2.5]
    ])("rejects invalid pay value %s", async (pay) => {

        const response = await request(app)
        .post("/chores")
        .send({
            choreName: "Ironing",
            pay
        });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
    });

    it.each([
        [0],
        [1.25],
        [10]
    ])("accepts valid pay value %s", async (pay) => {

        const response = await request(app)
        .post("/chores")
        .send({
            choreName: "Ironing",
            pay
        });

        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.pay).toBe(pay);
    });

    it("rejects chore creation without pay", async () => {

        const response = await request(app)
        .post("/chores")
        .send({
            choreName: "Ironing"
        });

        expect(response.status).toBe(400);
    });
});

describe("chore state validation", () => {

    it("rejects available chores with assigned members", async () => {

        const response = await request(app)
        .post("/chores")
        .send({
            choreName: "organize closet",
            pay: 3,
            member: "Sam",
            status: "available"
        });

        expect(response.status).toBe(400);
    });

    it("rejects assigned chores without members", async () => {

        const response = await request(app)
        .post("/chores")
        .send({
            choreName: "clean backpack",
            pay: 2,
            status: "assigned"
        });

        expect(response.status).toBe(400);
    });

    it("accepts valid assigned chores", async () => {

        const response = await request(app)
        .post("/chores")
        .send({
            choreName: "wash car",
            pay: 5,
            member: "Gabi",
            status: "assigned"
        });

        expect(response.status).toBe(201);
        expect(response.body.data).toMatchObject({
            choreName: "wash car",
            pay: 5,
            member: "Gabi",
            status: "assigned"
        });
    });
});

describe("completed chore protection", () => {

    it("rejects updates to completed chores", async () => {

        const response = await request(app)
        .put("/chores/pack%20lunches")
        .send({
            member: "Emma"
        });

        expect(response.status).toBe(400);
    });

    it("allows updates to available chores", async () => {

        const fs = require("fs");

        const data = JSON.parse(fs.readFileSync(process.env.DATA_FILE, "utf-8"));

        const response = await request(app)
        .put("/chores/mop")
        .send({
            member: "Emma",
            status: "assigned"
        });

        const updated = data.chores.find((ch) => ch.choreName === "mop");

        expect(response.status).toBe(200);
        expect(updated.member).toBe("Emma");
        expect(updated.status).toBe("assigned");
    });

    it("rejects deletion of completed chores", async () => {

        const response = await request(app)
        .delete("/chores/fold%20laundry");

        expect(response.status).toBe(400);
    });

    it("allows deletion of available chores", async () => {
        
        const response = await request(app)
        .delete("/chores/windows");

        expect(response.status).toBe(204);
    });
});