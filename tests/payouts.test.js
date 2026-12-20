const fs = require("fs");
const request = require("supertest");
const app = require("../src/app");

describe("payouts", () => {

    it("reopens completed chores after payout", async () => {

        const response = await request(app)
        .post("/chores/pay/Sam/paid");

        expect(response.status).toBe(200);
        expect(response.body.data.amountPaid).toBe(7);

        const data = JSON.parse(
            fs.readFileSync(process.env.DATA_FILE, "utf-8")
        );

        const downstairs = data.chores.find((ch) => ch.choreName === "vaccum downstairs");
        const laundry = data.chores.find((ch) => ch.choreName === "fold laundry");
        const lunches = data.chores.find((ch) => ch.choreName === "pack lunches");

        expect(downstairs.status).toBe("available");
        expect(downstairs.member).toBeNull();

        expect(laundry.status).toBe("available");
        expect(laundry.member).toBeNull();

        //Gabi's completed chore must remain unchanged
        expect(lunches.status).toBe("completed");
        expect(lunches.member).toBe("Gabi");
    });

    it("records payout history", async () => {

        await request(app).post("/chores/pay/Sam/paid");
        await request(app).post("/chores/pay/Gabi/paid");

        const data = JSON.parse(
            fs.readFileSync(process.env.DATA_FILE, "utf-8")
        );

        expect(data.payments).toHaveLength(2);
        expect(data.payments[0]).toMatchObject({
            memberName: "Sam",
            amountPaid: 7
        });
        expect(data.payments[1]).toMatchObject({
            memberName: "Gabi",
            amountPaid: 4
        });
        expect(data.payments[0].date).toBeDefined();
        expect(data.payments[1].date).toBeDefined();
    });
});