const fs = require("fs");
const path = require("path");

function getDataFile() {
    return process.env.DATA_FILE ||
        path.join(__dirname, "../../data.json");
}

function readData() {
    const raw = fs.readFileSync(getDataFile(), "utf-8");
    return JSON.parse(raw);
}

function writeData(data) {
    fs.writeFileSync(
        getDataFile(),
        JSON.stringify(data, null, 2)
    );
}

module.exports = {
    readData,
    writeData
};