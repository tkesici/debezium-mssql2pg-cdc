const { Kafka } = require('kafkajs');
const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config();

const KAFKA_BROKER = process.env.KAFKA_BROKER;
const KAFKA_TOPIC = process.env.KAFKA_TOPIC;
const PG_CONNECTION = process.env.PG_CONNECTION;

async function startSync() {
    const kafka = new Kafka({ clientId: 'sync-service', brokers: [KAFKA_BROKER] });
    const consumer = kafka.consumer({ groupId: 'pg-sync-group' });
    const pgClient = new Client({ connectionString: PG_CONNECTION });

    await consumer.connect();
    await pgClient.connect();
    await consumer.subscribe({ topic: KAFKA_TOPIC, fromBeginning: true });

    console.log(" MSSQL -> Postgres...");

    await consumer.run({
        eachMessage: async ({ message }) => {
            const raw = message.value ? message.value.toString() : null;
            if (!raw) return;

            const payload = JSON.parse(raw).payload;
            if (!payload) return;

            const { op, before, after } = payload;

            try {
                if (op === 'c' || op === 'r') {
                    console.log(`[INSERT] ID: ${after.ID} -> ${after.NAME}`);
                    await pgClient.query(
                        'insert into hotel (id, name) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING',
                        [after.ID, after.NAME]
                    );
                }
                else if (op === 'u') {
                    console.log(`[UPDATE] ID: ${after.ID} -> ${after.NAME}`);
                    await pgClient.query(
                        'update hotel set name = $1 where id = $2',
                        [after.NAME, after.ID]
                    );
                }
                else if (op === 'd') {
                    console.log(`[DELETE] ID: ${before.ID}`);
                    await pgClient.query(
                        'delete from hotel where id = $1',
                        [before.ID]
                    );
                }
            } catch (err) {
                console.error("Postgres Error:", err.message);
            }
        },
    });
}

startSync().then(() => {
    console.log('Syncing...')
}).catch((error) => {
    console.error('An error occured:', error)
});