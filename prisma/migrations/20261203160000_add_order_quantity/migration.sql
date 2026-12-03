ALTER TABLE "Order"
ADD COLUMN "quantity" INTEGER NOT NULL DEFAULT 1;

UPDATE "Order"
SET "quantity" = CASE
  WHEN json_typeof("recipientsJson"::json) = 'array'
    THEN json_array_length("recipientsJson"::json)
  ELSE 1
END;
