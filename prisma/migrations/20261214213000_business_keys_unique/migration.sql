-- CreateIndex
CREATE UNIQUE INDEX "biz_member_phone_key" ON "biz_member"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "biz_order_order_no_key" ON "biz_order"("order_no");

-- CreateIndex
CREATE UNIQUE INDEX "biz_settlement_cinema_id_period_start_period_end_key" ON "biz_settlement"("cinema_id", "period_start", "period_end");

-- CreateIndex
CREATE UNIQUE INDEX "biz_ticket_ticket_no_key" ON "biz_ticket"("ticket_no");

-- CreateIndex
CREATE UNIQUE INDEX "sys_user_username_key" ON "sys_user"("username");

