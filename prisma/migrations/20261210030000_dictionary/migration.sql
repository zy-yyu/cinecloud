-- 数据字典：集中管理表单下拉选项
CREATE TABLE "dictionaries" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "dictionaries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "dictionaries_tenant_id_code_key" ON "dictionaries"("tenant_id", "code");

CREATE TABLE "dictionary_items" (
    "id" TEXT NOT NULL,
    "dictionary_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "dictionary_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "dictionary_items_dictionary_id_value_key" ON "dictionary_items"("dictionary_id", "value");
CREATE INDEX "dictionary_items_dictionary_id_sort_idx" ON "dictionary_items"("dictionary_id", "sort");

ALTER TABLE "dictionaries" ADD CONSTRAINT "dictionaries_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "dictionary_items" ADD CONSTRAINT "dictionary_items_dictionary_id_fkey"
  FOREIGN KEY ("dictionary_id") REFERENCES "dictionaries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
