DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'stock_nonneg') THEN
    ALTER TABLE "StockBalance" ADD CONSTRAINT stock_nonneg CHECK (qty >= 0);
  END IF;
END $$;
