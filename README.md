# Debezium MSSQL2PG Change Data Capture

## Description
This setup captures changes from MSSQL using Debezium and Kafka, then prepares them to be synced to PostgreSQL.

### Step 1: Prepare Infrastructure
- Start all services (MSSQL, Postgres, Kafka, Zookeeper, Debezium)

```shell
docker-compose up -d
```

- Install packages
```shell
npm install
```

### Step 2: Prepare MSSQL (Source)
- Connect to MSSQL and run the following script to create DB, Enable CDC, and insert example data
```tsql
CREATE DATABASE EMDS
GO
USE EMDS
GO
EXEC sys.sp_cdc_enable_db;
GO
CREATE TABLE HOTEL (
                          ID INT PRIMARY KEY IDENTITY(1,1),
                          NAME NVARCHAR(100)
);
GO
EXEC sys.sp_cdc_enable_table
     @source_schema = N'dbo',
     @source_name   = N'HOTEL',
     @role_name     = NULL;
GO
INSERT INTO HOTEL (NAME) VALUES ('HOTEL A');
INSERT INTO HOTEL (NAME) VALUES ('HOTEL B');
INSERT INTO HOTEL (NAME) VALUES ('HOTEL C');
INSERT INTO HOTEL (NAME) VALUES ('HOTEL D');
INSERT INTO HOTEL (NAME) VALUES ('HOTEL E');
INSERT INTO HOTEL (NAME) VALUES ('HOTEL F');
GO
```

### Step 3: Prepare PostgreSQL (Destination)
- Connect to PostgreSQL and run the following SQL to create the destination table:

```postgresql
CREATE TABLE hotel (
id INT PRIMARY KEY,
name VARCHAR(100)
);
```

### Step 4: Create Debezium Connector
- Register the connector to start listening to MSSQL changes.

*(**table.include.list** should be dbo.HOTEL to match the schema)*

```
curl --location 'http://localhost:8083/connectors/' \
--header 'Accept: application/json' \
--header 'Content-Type: application/json' \
--header 'Cookie: idp_bs=s%3Ab4f2c8f6-d2e6-4148-97e7-5261d479358b.X4D2bt4tXJlcxNXO26eXzA%2FaMtBNa5IZAaX3zRjNPCI; idp_device=s%3Ab9e7667a-a3df-4e90-aa94-d2e4b846948b.pju1bnlmFzVtyOyOh%2FldhFoL9xU8W6IvsPiuDjf3QKk' \
--data '{
  "name": "inventory-connector",
  "config": {
    "connector.class": "io.debezium.connector.sqlserver.SqlServerConnector",

    "database.hostname": "mssql",
    "database.port": "1433",
    "database.user": "sa",
    "database.password": "Password123!",
    "database.names": "EMDS",
    "database.encrypt": "false",

    "topic.prefix": "fullfillment",
    "table.include.list": "dbo.HOTEL",
    "schema.history.internal.kafka.bootstrap.servers": "kafka:29092",
    "schema.history.internal.kafka.topic": "schema-changes.inventory"
  }
}'
```

### Step 5: Verify in Kafka UI
> Go to http://localhost:8080 and check the topic: fullfillment.EMDS.dbo.HOTEL
 

## Cleanup
```shell
docker-compose down --remove-orphans
```
