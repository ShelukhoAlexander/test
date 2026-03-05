/**
 * @param {import("knex").Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
    return knex.schema.createTable("tariffs", (table) => {
        table.increments("id").primary();
        table.date("date").notNullable();
        table.string("warehouse_name").notNullable();
        table.string("box_delivery_and_storage_expr");
        table.string("box_delivery_base");
        table.string("box_delivery_liter");
        table.string("box_storage_base");
        table.string("box_storage_liter");
        table.float("coefficient");
        table.string("dt_next_box");
        table.string("dt_till_box");
        table.timestamp("last_updated").defaultTo(knex.fn.now());
        
        table.unique(["date", "warehouse_name"]);
        table.index(["date"]);
    });
}

/**
 * @param {import("knex").Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
    return knex.schema.dropTable("tariffs");
}
