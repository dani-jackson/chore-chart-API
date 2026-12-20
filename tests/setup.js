const fs = require("fs");
const os = require("os");
const path = require("path");

const testDir = fs.mkdtempSync(path.join(os.tmpdir(), "chore-chart-test-"));
const testFile = path.join(testDir, "data.json");

process.env.DATA_FILE = testFile;

beforeEach(() => {
    const fixture = path.join(__dirname, "fixtures", "testData.json");
    fs.copyFileSync(fixture, testFile);
});

afterAll(() => {
    fs.rmSync(testDir, { recursive: true, force: true });
});