import { migrate, seed } from "#postgres/knex.js";
import { fetchWBTariffsBox, saveWBTariffsToDb } from "./services/wb-api.js";
import { updateGoogleSheets } from "./services/google-sheets.js";
import cron from "node-cron";

const EVERY_HOUR = "0 * * * *";

async function run() {
    await migrate.latest();
    await seed.run();

    console.log("All migrations ok");

    await syncData();

    cron.schedule(EVERY_HOUR, async () => {
        await syncData();
    });

    console.log("Service started.");
}

async function syncData() {
    try {
        console.log("Fetching WB tariffs...");
        const tariffData = await fetchWBTariffsBox();

        if (tariffData) {
            console.log("Saving WB tariffs to DB...");
            await saveWBTariffsToDb(tariffData);
            console.log("Updating Google Sheets...");
            await updateGoogleSheets();
            console.log("Sync completed successfully.");
        } else {
            console.warn("No tariff data received from WB API.");
        }
    } catch (error) {
        console.error("Error during data synchronization:", error);
    }
}

await run();
