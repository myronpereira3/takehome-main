const {
  createOnUpdateTrigger,
  dropOnUpdateTrigger,
  createUpdateAtTriggerFunction,
  dropUpdatedAtTriggerFunction,
} = require("../util/db-util");

exports.up = async function (knex) {
  if (!(await knex.schema.hasTable("short_urls"))) {
    await knex.schema.createTable("short_urls", (table) => {
      table.uuid("id", { primaryKey: true }).defaultTo(knex.fn.uuid());
      table.string("slug", 64).notNullable().unique();
      table.text("destination_url").notNullable();
      table.timestamp("expires_at", { useTz: true }).nullable();
      table.jsonb("utm_parameters").notNullable().defaultTo("{}");
      table.integer("click_count").notNullable().defaultTo(0);
      table.timestamp("last_clicked_at", { useTz: true }).nullable();
      table.timestamps(true, true, true);
    });
    await createUpdateAtTriggerFunction(knex);
    await createOnUpdateTrigger(knex, "short_urls");
  }
};

exports.down = async function (knex) {
  if (await knex.schema.hasTable("short_urls")) {
    await dropOnUpdateTrigger(knex, "short_urls");
    await knex.schema.dropTable("short_urls");
    await dropUpdatedAtTriggerFunction(knex);
  }
};
