-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "biz_cinema" (
    "cinema_id" SERIAL NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "address" VARCHAR(200) NOT NULL,
    "geo_point" VARCHAR(64),
    "business_license" VARCHAR(64),
    "deposit_amount" DECIMAL(12,2) DEFAULT 0,
    "contact_phone" VARCHAR(20),
    "audit_status" INTEGER DEFAULT 0,
    "status" INTEGER DEFAULT 1,
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_cinema_pkey" PRIMARY KEY ("cinema_id")
);

-- CreateTable
CREATE TABLE "biz_hall" (
    "hall_id" SERIAL NOT NULL,
    "cinema_id" INTEGER NOT NULL,
    "hall_name" VARCHAR(32) NOT NULL,
    "hall_type" INTEGER DEFAULT 1,
    "row_count" INTEGER DEFAULT 8,
    "col_count" INTEGER DEFAULT 12,
    "facility_desc" VARCHAR(200),
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_hall_pkey" PRIMARY KEY ("hall_id")
);

-- CreateTable
CREATE TABLE "biz_seat" (
    "seat_id" SERIAL NOT NULL,
    "hall_id" INTEGER NOT NULL,
    "seat_no" VARCHAR(12) NOT NULL,
    "row_no" INTEGER NOT NULL,
    "col_no" INTEGER NOT NULL,
    "seat_type" INTEGER DEFAULT 1,
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_seat_pkey" PRIMARY KEY ("seat_id")
);

-- CreateTable
CREATE TABLE "biz_film" (
    "film_id" SERIAL NOT NULL,
    "title" VARCHAR(64) NOT NULL,
    "poster" VARCHAR(200),
    "category" VARCHAR(64),
    "duration" INTEGER,
    "score" DECIMAL(3,1),
    "director" VARCHAR(32),
    "actors" VARCHAR(200),
    "synopsis" VARCHAR(1000),
    "release_date" DATE,
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_film_pkey" PRIMARY KEY ("film_id")
);

-- CreateTable
CREATE TABLE "biz_film_version" (
    "version_id" SERIAL NOT NULL,
    "film_id" INTEGER NOT NULL,
    "version_name" VARCHAR(16),
    "language" VARCHAR(16),
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_film_version_pkey" PRIMARY KEY ("version_id")
);

-- CreateTable
CREATE TABLE "biz_screening" (
    "screening_id" SERIAL NOT NULL,
    "hall_id" INTEGER NOT NULL,
    "cinema_id" INTEGER NOT NULL,
    "film_id" INTEGER NOT NULL,
    "version_name" VARCHAR(16) DEFAULT '2D',
    "language" VARCHAR(16) DEFAULT '国语',
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3) NOT NULL,
    "base_price" DECIMAL(10,2) NOT NULL,
    "total_seat" INTEGER DEFAULT 0,
    "sold_count" INTEGER DEFAULT 0,
    "status" INTEGER DEFAULT 1,
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_screening_pkey" PRIMARY KEY ("screening_id")
);

-- CreateTable
CREATE TABLE "biz_screening_seat" (
    "id" SERIAL NOT NULL,
    "screening_id" INTEGER NOT NULL,
    "seat_id" INTEGER NOT NULL,
    "seat_no" VARCHAR(12),
    "seat_type" INTEGER DEFAULT 1,
    "price" DECIMAL(10,2) NOT NULL,
    "sale_status" INTEGER DEFAULT 0,
    "version" INTEGER DEFAULT 0,
    "order_id" INTEGER,

    CONSTRAINT "biz_screening_seat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "biz_seat_lock" (
    "id" SERIAL NOT NULL,
    "screening_id" INTEGER NOT NULL,
    "seat_id" INTEGER NOT NULL,
    "lock_token" VARCHAR(64) NOT NULL,
    "expire_time" TIMESTAMP(3) NOT NULL,
    "member_id" INTEGER,

    CONSTRAINT "biz_seat_lock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "biz_schedule_plan" (
    "plan_id" SERIAL NOT NULL,
    "cinema_id" INTEGER NOT NULL,
    "plan_date" DATE NOT NULL,
    "algorithm" VARCHAR(32),
    "confirm_status" INTEGER DEFAULT 0,
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_schedule_plan_pkey" PRIMARY KEY ("plan_id")
);

-- CreateTable
CREATE TABLE "biz_pricing_rule" (
    "rule_id" SERIAL NOT NULL,
    "cinema_id" INTEGER NOT NULL,
    "rule_name" VARCHAR(64),
    "rule_type" VARCHAR(32),
    "coefficient" DECIMAL(6,4) DEFAULT 1.0,
    "time_range" VARCHAR(64),
    "priority" INTEGER DEFAULT 10,
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_pricing_rule_pkey" PRIMARY KEY ("rule_id")
);

-- CreateTable
CREATE TABLE "biz_order" (
    "order_id" SERIAL NOT NULL,
    "order_no" VARCHAR(32) NOT NULL,
    "member_id" INTEGER,
    "cinema_id" INTEGER,
    "screening_id" INTEGER,
    "channel_id" INTEGER,
    "ticket_count" INTEGER DEFAULT 1,
    "total_amount" DECIMAL(10,2) DEFAULT 0,
    "discount_amount" DECIMAL(10,2) DEFAULT 0,
    "payable_amount" DECIMAL(10,2) DEFAULT 0,
    "pay_channel" VARCHAR(16),
    "points_used" INTEGER DEFAULT 0,
    "coupon_id" INTEGER,
    "pay_status" INTEGER DEFAULT 0,
    "order_status" INTEGER DEFAULT 0,
    "lock_expire_time" TIMESTAMP(3),
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "pay_time" TIMESTAMP(3),

    CONSTRAINT "biz_order_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "biz_order_item" (
    "item_id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "seat_id" INTEGER,
    "seat_no" VARCHAR(12),
    "seat_type" INTEGER DEFAULT 1,
    "unit_price" DECIMAL(10,2),

    CONSTRAINT "biz_order_item_pkey" PRIMARY KEY ("item_id")
);

-- CreateTable
CREATE TABLE "biz_payment" (
    "payment_id" SERIAL NOT NULL,
    "order_no" VARCHAR(32) NOT NULL,
    "pay_channel" VARCHAR(16),
    "trade_no" VARCHAR(64),
    "amount" DECIMAL(10,2),
    "pay_status" INTEGER DEFAULT 0,
    "pay_time" TIMESTAMP(3),

    CONSTRAINT "biz_payment_pkey" PRIMARY KEY ("payment_id")
);

-- CreateTable
CREATE TABLE "biz_ticket" (
    "ticket_id" SERIAL NOT NULL,
    "ticket_no" VARCHAR(40) NOT NULL,
    "order_id" INTEGER NOT NULL,
    "order_no" VARCHAR(32),
    "screening_id" INTEGER,
    "seat_no" VARCHAR(12),
    "qr_uuid" VARCHAR(40),
    "md5_check" VARCHAR(32),
    "valid_from" TIMESTAMP(3),
    "valid_to" TIMESTAMP(3),
    "ticket_status" INTEGER DEFAULT 0,
    "checked_at" TIMESTAMP(3),
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_ticket_pkey" PRIMARY KEY ("ticket_id")
);

-- CreateTable
CREATE TABLE "biz_gate_device" (
    "gate_id" SERIAL NOT NULL,
    "cinema_id" INTEGER,
    "hall_id" INTEGER,
    "device_sn" VARCHAR(32),
    "ip_address" VARCHAR(32),
    "online_status" INTEGER DEFAULT 1,
    "rule_json" VARCHAR(500),
    "last_heartbeat" TIMESTAMP(3),

    CONSTRAINT "biz_gate_device_pkey" PRIMARY KEY ("gate_id")
);

-- CreateTable
CREATE TABLE "biz_gate_log" (
    "log_id" SERIAL NOT NULL,
    "gate_id" INTEGER,
    "screening_id" INTEGER,
    "ticket_no" VARCHAR(40),
    "verify_result" INTEGER DEFAULT 0,
    "fail_reason" VARCHAR(100),
    "verify_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_gate_log_pkey" PRIMARY KEY ("log_id")
);

-- CreateTable
CREATE TABLE "biz_refund" (
    "refund_id" SERIAL NOT NULL,
    "refund_no" VARCHAR(32) NOT NULL,
    "order_id" INTEGER NOT NULL,
    "order_no" VARCHAR(32),
    "hours_before" DECIMAL(6,2),
    "fee_rate" DECIMAL(5,4),
    "refund_fee" DECIMAL(10,2),
    "refund_amount" DECIMAL(10,2),
    "apply_reason" VARCHAR(200),
    "audit_status" INTEGER DEFAULT 0,
    "audit_user_id" INTEGER,
    "audit_time" TIMESTAMP(3),
    "apply_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_refund_pkey" PRIMARY KEY ("refund_id")
);

-- CreateTable
CREATE TABLE "biz_change" (
    "change_id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "order_no" VARCHAR(32),
    "source_screening_id" INTEGER,
    "target_screening_id" INTEGER,
    "change_fee" DECIMAL(10,2),
    "price_diff" DECIMAL(10,2),
    "pay_amount" DECIMAL(10,2),
    "change_status" INTEGER DEFAULT 0,
    "apply_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_change_pkey" PRIMARY KEY ("change_id")
);

-- CreateTable
CREATE TABLE "biz_member_level" (
    "level_id" SERIAL NOT NULL,
    "level_name" VARCHAR(32) NOT NULL,
    "discount_rate" DECIMAL(5,4) DEFAULT 1.0,
    "points_ratio" DECIMAL(5,4) DEFAULT 1.0,
    "benefits" VARCHAR(300),

    CONSTRAINT "biz_member_level_pkey" PRIMARY KEY ("level_id")
);

-- CreateTable
CREATE TABLE "biz_member" (
    "member_id" SERIAL NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "nickname" VARCHAR(32),
    "avatar" VARCHAR(200),
    "level_id" INTEGER DEFAULT 1,
    "points" INTEGER DEFAULT 0,
    "balance" DECIMAL(10,2) DEFAULT 0,
    "total_spend" DECIMAL(10,2) DEFAULT 0,
    "register_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_member_pkey" PRIMARY KEY ("member_id")
);

-- CreateTable
CREATE TABLE "biz_point_log" (
    "log_id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "change_type" INTEGER DEFAULT 1,
    "points" INTEGER,
    "biz_no" VARCHAR(40),
    "remark" VARCHAR(100),
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_point_log_pkey" PRIMARY KEY ("log_id")
);

-- CreateTable
CREATE TABLE "biz_alliance_merchant" (
    "merchant_id" SERIAL NOT NULL,
    "name" VARCHAR(64),
    "category" VARCHAR(32),
    "contact" VARCHAR(32),
    "share_rate" DECIMAL(5,4) DEFAULT 0.05,
    "balance" DECIMAL(12,2) DEFAULT 0,
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_alliance_merchant_pkey" PRIMARY KEY ("merchant_id")
);

-- CreateTable
CREATE TABLE "biz_coupon_template" (
    "template_id" SERIAL NOT NULL,
    "merchant_id" INTEGER,
    "name" VARCHAR(64),
    "coupon_type" INTEGER DEFAULT 1,
    "face_value" DECIMAL(10,2),
    "min_amount" DECIMAL(10,2),
    "total_qty" INTEGER DEFAULT 0,
    "used_qty" INTEGER DEFAULT 0,
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_coupon_template_pkey" PRIMARY KEY ("template_id")
);

-- CreateTable
CREATE TABLE "biz_coupon" (
    "coupon_id" SERIAL NOT NULL,
    "template_id" INTEGER,
    "member_id" INTEGER,
    "coupon_name" VARCHAR(64),
    "face_value" DECIMAL(10,2),
    "min_amount" DECIMAL(10,2),
    "channel_code" VARCHAR(32),
    "effective_from" TIMESTAMP(3),
    "effective_to" TIMESTAMP(3),
    "use_status" INTEGER DEFAULT 0,

    CONSTRAINT "biz_coupon_pkey" PRIMARY KEY ("coupon_id")
);

-- CreateTable
CREATE TABLE "biz_review" (
    "review_id" SERIAL NOT NULL,
    "member_id" INTEGER,
    "order_no" VARCHAR(32),
    "film_id" INTEGER,
    "film_score" INTEGER,
    "service_score" INTEGER,
    "content" VARCHAR(500),
    "audit_status" INTEGER DEFAULT 0,
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_review_pkey" PRIMARY KEY ("review_id")
);

-- CreateTable
CREATE TABLE "biz_concession_product" (
    "product_id" SERIAL NOT NULL,
    "cinema_id" INTEGER,
    "name" VARCHAR(64),
    "category" VARCHAR(32),
    "price" DECIMAL(10,2),
    "cost_price" DECIMAL(10,2),
    "stock" INTEGER DEFAULT 0,
    "warn_threshold" INTEGER DEFAULT 10,
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_concession_product_pkey" PRIMARY KEY ("product_id")
);

-- CreateTable
CREATE TABLE "biz_concession_order" (
    "co_id" SERIAL NOT NULL,
    "order_no" VARCHAR(32),
    "member_id" INTEGER,
    "cinema_id" INTEGER,
    "pickup_code" VARCHAR(8),
    "total_amount" DECIMAL(10,2),
    "pay_status" INTEGER DEFAULT 0,
    "pickup_status" INTEGER DEFAULT 0,
    "pickup_time" TIMESTAMP(3),
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_concession_order_pkey" PRIMARY KEY ("co_id")
);

-- CreateTable
CREATE TABLE "biz_concession_item" (
    "item_id" SERIAL NOT NULL,
    "co_id" INTEGER NOT NULL,
    "product_id" INTEGER,
    "product_name" VARCHAR(64),
    "quantity" INTEGER,
    "unit_price" DECIMAL(10,2),

    CONSTRAINT "biz_concession_item_pkey" PRIMARY KEY ("item_id")
);

-- CreateTable
CREATE TABLE "biz_settlement" (
    "setl_id" SERIAL NOT NULL,
    "cinema_id" INTEGER,
    "period_start" DATE,
    "period_end" DATE,
    "box_office" DECIMAL(14,2),
    "special_fund" DECIMAL(14,2),
    "tax_amount" DECIMAL(14,2),
    "rate_share" DECIMAL(14,2),
    "fixed_cost" DECIMAL(14,2),
    "net_amount" DECIMAL(14,2),
    "audit_status" INTEGER DEFAULT 0,
    "pay_status" INTEGER DEFAULT 0,
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_settlement_pkey" PRIMARY KEY ("setl_id")
);

-- CreateTable
CREATE TABLE "biz_settlement_item" (
    "item_id" SERIAL NOT NULL,
    "setl_id" INTEGER NOT NULL,
    "item_name" VARCHAR(64),
    "formula" VARCHAR(120),
    "amount" DECIMAL(14,2),

    CONSTRAINT "biz_settlement_item_pkey" PRIMARY KEY ("item_id")
);

-- CreateTable
CREATE TABLE "biz_channel" (
    "channel_id" SERIAL NOT NULL,
    "name" VARCHAR(64),
    "channel_type" INTEGER DEFAULT 1,
    "share_rate" DECIMAL(5,4) DEFAULT 0.05,
    "balance" DECIMAL(12,2) DEFAULT 0,
    "prepaid_tickets" INTEGER DEFAULT 0,
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_channel_pkey" PRIMARY KEY ("channel_id")
);

-- CreateTable
CREATE TABLE "biz_employee" (
    "emp_id" SERIAL NOT NULL,
    "cinema_id" INTEGER,
    "name" VARCHAR(32),
    "phone" VARCHAR(20),
    "job_post" INTEGER DEFAULT 1,
    "base_salary" DECIMAL(10,2),
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_employee_pkey" PRIMARY KEY ("emp_id")
);

-- CreateTable
CREATE TABLE "biz_shift" (
    "shift_id" SERIAL NOT NULL,
    "emp_id" INTEGER,
    "work_date" DATE,
    "shift_type" VARCHAR(16),
    "start_time" VARCHAR(8),
    "end_time" VARCHAR(8),
    "status" INTEGER DEFAULT 1,

    CONSTRAINT "biz_shift_pkey" PRIMARY KEY ("shift_id")
);

-- CreateTable
CREATE TABLE "biz_attendance" (
    "att_id" SERIAL NOT NULL,
    "emp_id" INTEGER,
    "work_date" DATE,
    "check_in" VARCHAR(8),
    "check_out" VARCHAR(8),
    "late_minutes" INTEGER DEFAULT 0,
    "overtime_hours" DECIMAL(5,2) DEFAULT 0,

    CONSTRAINT "biz_attendance_pkey" PRIMARY KEY ("att_id")
);

-- CreateTable
CREATE TABLE "biz_work_order" (
    "wo_id" SERIAL NOT NULL,
    "cinema_id" INTEGER,
    "order_type" INTEGER,
    "title" VARCHAR(64),
    "area_desc" VARCHAR(64),
    "assignee_id" INTEGER,
    "creator_id" INTEGER,
    "plan_time" TIMESTAMP(3),
    "finish_time" TIMESTAMP(3),
    "wo_status" INTEGER DEFAULT 0,
    "score" INTEGER DEFAULT 0,
    "evidence" VARCHAR(500),
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_work_order_pkey" PRIMARY KEY ("wo_id")
);

-- CreateTable
CREATE TABLE "biz_payroll" (
    "pay_id" SERIAL NOT NULL,
    "emp_id" INTEGER,
    "pay_month" VARCHAR(7),
    "base_salary" DECIMAL(10,2),
    "perform_bonus" DECIMAL(10,2),
    "overtime_pay" DECIMAL(10,2),
    "reward_amount" DECIMAL(10,2),
    "penalty_amount" DECIMAL(10,2),
    "social_tax" DECIMAL(10,2),
    "net_pay" DECIMAL(10,2),
    "pay_status" INTEGER DEFAULT 0,

    CONSTRAINT "biz_payroll_pkey" PRIMARY KEY ("pay_id")
);

-- CreateTable
CREATE TABLE "sys_user" (
    "user_id" SERIAL NOT NULL,
    "username" VARCHAR(32) NOT NULL,
    "password" VARCHAR(64) NOT NULL,
    "real_name" VARCHAR(32),
    "phone" VARCHAR(20),
    "user_type" INTEGER DEFAULT 1,
    "cinema_id" INTEGER,
    "avatar" VARCHAR(200),
    "status" INTEGER DEFAULT 1,
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sys_user_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "sys_role" (
    "role_id" SERIAL NOT NULL,
    "role_code" VARCHAR(32),
    "role_name" VARCHAR(32),
    "data_scope" VARCHAR(16) DEFAULT 'ALL',

    CONSTRAINT "sys_role_pkey" PRIMARY KEY ("role_id")
);

-- CreateTable
CREATE TABLE "sys_permission" (
    "perm_id" SERIAL NOT NULL,
    "perm_code" VARCHAR(64),
    "perm_name" VARCHAR(64),
    "module" VARCHAR(32),

    CONSTRAINT "sys_permission_pkey" PRIMARY KEY ("perm_id")
);

-- CreateTable
CREATE TABLE "sys_user_role" (
    "user_id" INTEGER NOT NULL,
    "role_id" INTEGER NOT NULL,

    CONSTRAINT "sys_user_role_pkey" PRIMARY KEY ("user_id","role_id")
);

-- CreateTable
CREATE TABLE "sys_role_permission" (
    "role_id" INTEGER NOT NULL,
    "perm_id" INTEGER NOT NULL,

    CONSTRAINT "sys_role_permission_pkey" PRIMARY KEY ("role_id","perm_id")
);

-- CreateTable
CREATE TABLE "sys_operation_log" (
    "log_id" SERIAL NOT NULL,
    "user_id" INTEGER,
    "user_name" VARCHAR(32),
    "module" VARCHAR(32),
    "action" VARCHAR(64),
    "params" VARCHAR(500),
    "ip" VARCHAR(32),
    "result" INTEGER DEFAULT 1,
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sys_operation_log_pkey" PRIMARY KEY ("log_id")
);

-- CreateTable
CREATE TABLE "sys_param" (
    "param_id" SERIAL NOT NULL,
    "param_key" VARCHAR(64),
    "param_value" VARCHAR(200),
    "remark" VARCHAR(200),

    CONSTRAINT "sys_param_pkey" PRIMARY KEY ("param_id")
);

-- CreateTable
CREATE TABLE "biz_balance_log" (
    "log_id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "change_type" INTEGER NOT NULL DEFAULT 1,
    "amount" DECIMAL(10,2) NOT NULL,
    "biz_no" VARCHAR(40),
    "remark" VARCHAR(100),
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_balance_log_pkey" PRIMARY KEY ("log_id")
);

-- CreateTable
CREATE TABLE "sys_verify_code" (
    "id" SERIAL NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "code" VARCHAR(8) NOT NULL,
    "expire_time" TIMESTAMP(3) NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0,
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sys_verify_code_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "biz_message" (
    "message_id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "msg_type" INTEGER NOT NULL DEFAULT 4,
    "title" VARCHAR(100) NOT NULL,
    "content" VARCHAR(300),
    "read_status" INTEGER NOT NULL DEFAULT 0,
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_message_pkey" PRIMARY KEY ("message_id")
);

-- CreateTable
CREATE TABLE "biz_stock_log" (
    "log_id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "change_type" INTEGER NOT NULL DEFAULT 1,
    "quantity" INTEGER NOT NULL,
    "stock_after" INTEGER NOT NULL,
    "biz_no" VARCHAR(40),
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_stock_log_pkey" PRIMARY KEY ("log_id")
);

-- CreateTable
CREATE TABLE "biz_price_log" (
    "log_id" SERIAL NOT NULL,
    "screening_id" INTEGER NOT NULL,
    "old_price" DECIMAL(10,2) NOT NULL,
    "new_price" DECIMAL(10,2) NOT NULL,
    "operator_id" INTEGER,
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_price_log_pkey" PRIMARY KEY ("log_id")
);

-- CreateTable
CREATE TABLE "biz_want_watch" (
    "id" SERIAL NOT NULL,
    "film_id" INTEGER NOT NULL,
    "member_id" INTEGER NOT NULL,
    "create_time" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biz_want_watch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "biz_review_order_no_member_id_key" ON "biz_review"("order_no", "member_id");

-- CreateIndex
CREATE INDEX "biz_balance_log_member_id_idx" ON "biz_balance_log"("member_id");

-- CreateIndex
CREATE INDEX "sys_verify_code_phone_idx" ON "sys_verify_code"("phone");

-- CreateIndex
CREATE INDEX "biz_message_member_id_idx" ON "biz_message"("member_id");

-- CreateIndex
CREATE INDEX "biz_stock_log_product_id_idx" ON "biz_stock_log"("product_id");

-- CreateIndex
CREATE INDEX "biz_price_log_screening_id_idx" ON "biz_price_log"("screening_id");

-- CreateIndex
CREATE UNIQUE INDEX "biz_want_watch_film_id_member_id_key" ON "biz_want_watch"("film_id", "member_id");

-- AddForeignKey
ALTER TABLE "biz_hall" ADD CONSTRAINT "biz_hall_cinema_id_fkey" FOREIGN KEY ("cinema_id") REFERENCES "biz_cinema"("cinema_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_seat" ADD CONSTRAINT "biz_seat_hall_id_fkey" FOREIGN KEY ("hall_id") REFERENCES "biz_hall"("hall_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_film_version" ADD CONSTRAINT "biz_film_version_film_id_fkey" FOREIGN KEY ("film_id") REFERENCES "biz_film"("film_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_screening" ADD CONSTRAINT "biz_screening_film_id_fkey" FOREIGN KEY ("film_id") REFERENCES "biz_film"("film_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_screening" ADD CONSTRAINT "biz_screening_hall_id_fkey" FOREIGN KEY ("hall_id") REFERENCES "biz_hall"("hall_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_screening" ADD CONSTRAINT "biz_screening_cinema_id_fkey" FOREIGN KEY ("cinema_id") REFERENCES "biz_cinema"("cinema_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_screening_seat" ADD CONSTRAINT "biz_screening_seat_screening_id_fkey" FOREIGN KEY ("screening_id") REFERENCES "biz_screening"("screening_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_order" ADD CONSTRAINT "biz_order_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "biz_member"("member_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_order" ADD CONSTRAINT "biz_order_screening_id_fkey" FOREIGN KEY ("screening_id") REFERENCES "biz_screening"("screening_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_order" ADD CONSTRAINT "biz_order_cinema_id_fkey" FOREIGN KEY ("cinema_id") REFERENCES "biz_cinema"("cinema_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_order_item" ADD CONSTRAINT "biz_order_item_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "biz_order"("order_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_ticket" ADD CONSTRAINT "biz_ticket_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "biz_order"("order_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_refund" ADD CONSTRAINT "biz_refund_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "biz_order"("order_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_change" ADD CONSTRAINT "biz_change_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "biz_order"("order_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_member" ADD CONSTRAINT "biz_member_level_id_fkey" FOREIGN KEY ("level_id") REFERENCES "biz_member_level"("level_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_coupon" ADD CONSTRAINT "biz_coupon_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "biz_member"("member_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_concession_item" ADD CONSTRAINT "biz_concession_item_co_id_fkey" FOREIGN KEY ("co_id") REFERENCES "biz_concession_order"("co_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biz_settlement_item" ADD CONSTRAINT "biz_settlement_item_setl_id_fkey" FOREIGN KEY ("setl_id") REFERENCES "biz_settlement"("setl_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_user_role" ADD CONSTRAINT "sys_user_role_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "sys_user"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_user_role" ADD CONSTRAINT "sys_user_role_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "sys_role"("role_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_role_permission" ADD CONSTRAINT "sys_role_permission_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "sys_role"("role_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sys_role_permission" ADD CONSTRAINT "sys_role_permission_perm_id_fkey" FOREIGN KEY ("perm_id") REFERENCES "sys_permission"("perm_id") ON DELETE RESTRICT ON UPDATE CASCADE;

