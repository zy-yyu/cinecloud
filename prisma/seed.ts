import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const pad = (n: number) => String(n).padStart(2, "0");
const dayOffset = (days: number, hour = 0, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
};

async function main() {
  console.log("清空旧数据…");
  const tables = [
    "sysOperationLog", "sysParam", "sysVerifyCode", "sysUserRole", "sysRolePermission", "sysPermission", "sysRole", "sysUser",
    "payroll", "attendance", "shift", "employee", "workOrder",
    "settlementItem", "settlement", "channel", "review",
    "concessionItem", "concessionOrder", "stockLog", "concessionProduct",
    "coupon", "couponTemplate", "allianceMerchant", "wantWatch", "pointLog", "balanceLog", "message", "member", "memberLevel",
    "refund", "changeOrder", "gateLog", "gateDevice", "ticket", "seatLock", "payment", "orderItem", "ticketOrder",
    "priceLog", "screeningSeat", "screening", "schedulePlan", "pricingRule", "filmVersion", "film",
    "hallSeat", "cinemaHall", "cinema",
  ] as const;
  for (const model of tables) {
    // @ts-expect-error 动态遍历模型
    await prisma[model].deleteMany();
  }

  // ---------- 影城与影厅 ----------
  const cinema1 = await prisma.cinema.create({ data: { name: "智影国际影城 · 中心店", address: "杭州市西湖区文三路 199 号 5 层", geoPoint: "120.13,30.28", businessLicense: "BL-3301-0001", depositAmount: 200000, contactPhone: "0571-88880001", auditStatus: 1, status: 1, createTime: dayOffset(-90) } });
  const cinema2 = await prisma.cinema.create({ data: { name: "智影国际影城 · 滨江店", address: "杭州市滨江区江南大道 588 号", geoPoint: "120.21,30.20", businessLicense: "BL-3301-0002", depositAmount: 150000, contactPhone: "0571-88880002", auditStatus: 1, status: 1, createTime: dayOffset(-60) } });
  const pendingCinema = await prisma.cinema.create({ data: { name: "智影国际影城 · 城西店（待审）", address: "杭州市余杭区文一西路 1000 号", businessLicense: "BL-3301-0003", depositAmount: 100000, contactPhone: "0571-88880003", auditStatus: 0, status: 1, createTime: dayOffset(-3) } });

  const hallSpecs = [
    { cinemaId: cinema1.cinemaId, hallName: "1 号厅（IMAX）", hallType: 2, rows: 8, cols: 12, desc: "IMAX 激光厅 · 支持 3D" },
    { cinemaId: cinema1.cinemaId, hallName: "2 号厅", hallType: 1, rows: 7, cols: 10, desc: "标准厅" },
    { cinemaId: cinema1.cinemaId, hallName: "3 号厅（VIP）", hallType: 3, rows: 6, cols: 8, desc: "真皮座椅 · 含茶歇" },
    { cinemaId: cinema2.cinemaId, hallName: "A 厅", hallType: 1, rows: 7, cols: 11, desc: "标准厅" },
    { cinemaId: cinema2.cinemaId, hallName: "B 厅", hallType: 1, rows: 6, cols: 9, desc: "标准厅" },
  ];

  const halls = [] as { hallId: number; rowCount: number; colCount: number; cinemaId: number }[];
  for (const spec of hallSpecs) {
    const hall = await prisma.cinemaHall.create({ data: { cinemaId: spec.cinemaId, hallName: spec.hallName, hallType: spec.hallType, rowCount: spec.rows, colCount: spec.cols, facilityDesc: spec.desc, status: 1 } });
    halls.push({ hallId: hall.hallId, rowCount: spec.rows, colCount: spec.cols, cinemaId: spec.cinemaId });

    const seats = [];
    for (let r = 1; r <= spec.rows; r += 1) {
      for (let c = 1; c <= spec.cols; c += 1) {
        // 中间两排为黄金座，最后一排为 VIP 座
        const seatType = r === spec.rows ? 3 : r >= Math.ceil(spec.rows / 2) && r < Math.ceil(spec.rows / 2) + 2 ? 2 : 1;
        seats.push({ hallId: hall.hallId, seatNo: `${r}排${c}座`, rowNo: r, colNo: c, seatType, status: 1 });
      }
    }
    await prisma.hallSeat.createMany({ data: seats });
  }

  // ---------- 影片与版本 ----------
  const filmSpecs = [
    { title: "流浪地球 3", category: "科幻/冒险", duration: 148, score: 9.2, director: "郭帆", actors: "吴京 / 刘德华 / 李雪健", synopsis: "太阳危机迫近，人类以行星发动机推动地球寻找新家园。", poster: "/posters/film-1.svg" },
    { title: "长安三万里", category: "动画/历史", duration: 168, score: 9.0, director: "谢君伟", actors: "杨天翔 / 凌振赫", synopsis: "以高适视角回望大唐，与李白共赴一场诗与远方的旅途。", poster: "/posters/film-2.svg" },
    { title: "热辣滚烫", category: "剧情/喜剧", duration: 129, score: 8.6, director: "贾玲", actors: "贾玲 / 雷佳音", synopsis: "一个普通人用一年时间重新赢回自己。", poster: "/posters/film-3.svg" },
    { title: "深海", category: "动画/奇幻", duration: 112, score: 8.4, director: "田晓鹏", actors: "苏鑫 / 王亭文", synopsis: "在绚烂梦境里，女孩寻找母亲留下的答案。", poster: "/posters/film-4.svg" },
    { title: "无名之辈 2", category: "喜剧/犯罪", duration: 118, score: 8.1, director: "饶晓志", actors: "陈建斌 / 任素汐", synopsis: "小城故事继续上演，一群小人物决定不再沉默。", poster: "/posters/film-5.svg" },
    { title: "星际穿越（重映）", category: "科幻/经典", duration: 169, score: 9.5, director: "诺兰", actors: "马修 / 海瑟薇", synopsis: "穿越虫洞寻找人类的下一个家。", poster: "/posters/film-6.svg" },
  ];

  const films = [];
  for (const spec of filmSpecs) {
    const film = await prisma.film.create({ data: { ...spec, releaseDate: dayOffset(-30), status: 1 } });
    await prisma.filmVersion.createMany({ data: [
      { filmId: film.filmId, versionName: "2D", language: "国语", status: 1 },
      { filmId: film.filmId, versionName: "3D", language: "国语", status: 1 },
      { filmId: film.filmId, versionName: "IMAX 3D", language: "原声", status: 1 },
    ] });
    films.push(film);
  }

  // 两部落映影片：首页「即将上映」有内容
  for (const spec of [
    { title: "星海旅人", category: "科幻/剧情", duration: 132, score: 8.8, director: "林一", actors: "张译 / 周冬雨", synopsis: "一艘失联飞船上的两个人，决定把航线改回家。", poster: "/posters/film-7.svg", releaseDate: dayOffset(21) },
    { title: "长夜将尽", category: "悬疑/犯罪", duration: 126, score: 8.3, director: "曹保平", actors: "段奕宏 / 倪妮", synopsis: "一起旧案重启，所有人都说自己只是路过。", poster: "/posters/film-8.svg", releaseDate: dayOffset(42) },
  ]) {
    const film = await prisma.film.create({ data: { ...spec, status: 1 } });
    await prisma.filmVersion.createMany({ data: [{ filmId: film.filmId, versionName: "2D", language: "国语", status: 1 }] });
    films.push(film);
  }

  // ---------- 会员等级与会员 ----------
  const levels = [] as { levelId: number; discountRate: number; pointsRatio: number }[];
  const levelSpecs = [
    { levelName: "普通卡", discountRate: 0.95, pointsRatio: 1.0, benefits: "购票 95 折，积分 1 倍" },
    { levelName: "储值卡", discountRate: 0.9, pointsRatio: 1.2, benefits: "购票 9 折，积分 1.2 倍" },
    { levelName: "金卡", discountRate: 0.5, pointsRatio: 1.5, benefits: "购票 5 折，积分 1.5 倍" },
    { levelName: "铂金卡", discountRate: 0, pointsRatio: 2.0, benefits: "购票免费（每月限 4 张），积分 2 倍" },
  ];
  for (const spec of levelSpecs) {
    const level = await prisma.memberLevel.create({ data: spec });
    levels.push({ levelId: level.levelId, discountRate: Number(level.discountRate ?? 1), pointsRatio: Number(level.pointsRatio ?? 1) });
  }

  const member1 = await prisma.member.create({ data: { phone: "13800000001", nickname: "影迷小张", levelId: levels[1].levelId, points: 3200, balance: 500, totalSpend: 1880, status: 1 } });
  const member2 = await prisma.member.create({ data: { phone: "13800000002", nickname: "资深观众老李", levelId: levels[2].levelId, points: 1200, balance: 0, totalSpend: 6400, status: 1 } });

  // 想看：给落映影片造点热度
  for (const film of films.filter((row) => (row.releaseDate?.getTime() ?? 0) > Date.now())) {
    await prisma.wantWatch.createMany({ data: [{ filmId: film.filmId, memberId: member1.memberId }] });
  }

  await prisma.balanceLog.create({
    data: { memberId: member1.memberId, changeType: 1, amount: 500, bizNo: "OPEN-001", remark: "开卡充值" },
  });
  await prisma.message.createMany({
    data: [
      { memberId: member1.memberId, msgType: 4, title: "欢迎加入智影云", content: "储值卡已开通，购票享会员折扣，卖品到店可取。", readStatus: 1 },
      { memberId: member1.memberId, msgType: 3, title: "你有券即将到期", content: "满 50 减 10 的影票券将在 3 天后过期，记得使用。", readStatus: 0 },
    ],
  });

  // ---------- 定价规则与参数 ----------
  const pricingRules = [
    { ruleName: "基础票价", ruleType: "BASE", coefficient: 1.0, timeRange: "全天", priority: 100 },
    { ruleName: "晚间黄金档", ruleType: "TIME", coefficient: 1.15, timeRange: "19:00-21:00", priority: 10 },
    { ruleName: "黄金座", ruleType: "SEAT", coefficient: 1.1, timeRange: "—", priority: 20 },
    { ruleName: "VIP 座", ruleType: "SEAT", coefficient: 1.2, timeRange: "—", priority: 20 },
    { ruleName: "会员日", ruleType: "MEMBER", coefficient: 0.9, timeRange: "每周三", priority: 30 },
  ];
  for (const rule of pricingRules) {
    await prisma.pricingRule.create({ data: { cinemaId: cinema1.cinemaId, ...rule, status: 1 } });
  }

  const params = [
    ["refund.free.hours", "12", "退票免手续费时长（小时）"],
    ["refund.fee.rate", "0.60", "0.5~2 小时退票费率"],
    ["change.fee.rate", "0.10", "改签费率"],
    ["change.fee.min", "2", "改签费下限（元）"],
    ["seatlock.ttl.seconds", "180", "锁座时长（秒）"],
    ["max.contiguous.seats", "6", "单次最多连座"],
    ["special.fund.rate", "0.05", "专资计提比例"],
    ["tax.rate", "0.06", "税费计提比例"],
    ["cinema.share.rate", "0.44", "院线分账比例"],
    ["fixed.cost.default", "150000", "固定运营成本（元）"],
    ["abnormal.refund.times", "3", "1 小时内退改签次数阈值"],
    ["refund.audit.required", "0", "退票是否需要运营复核（1 需要 / 0 直接退）"],
    ["concession.pickup.expire.hours", "24", "卖品取货超时小时数（0 表示不自动退款）"],
  ];
  for (const [paramKey, paramValue, remark] of params) {
    await prisma.sysParam.create({ data: { paramKey, paramValue, remark } });
  }

  // ---------- 场次与场次座位 ----------
  // 只有已上映的影片才排片，落映影片仅展示在「即将上映」
  const screeningFilms = films.filter((film) => !film.releaseDate || film.releaseDate.getTime() <= Date.now());
  const screeningIds: { screeningId: number; startTime: Date; endTime: Date; basePrice: number; cinemaId: number; hallId: number; filmId: number }[] = [];

  for (let day = 0; day <= 3; day += 1) {
    for (const [hallIndex, hall] of halls.entries()) {
      const film = screeningFilms[(day + hallIndex) % screeningFilms.length];
      const startHour = [10, 13, 16, 19, 21][hallIndex % 5];
      const start = dayOffset(day, startHour, 0);
      const end = new Date(start.getTime() + ((film.duration ?? 120) + 15) * 60_000);
      const basePrice = hallIndex === 2 ? 68 : hallIndex === 0 ? 58 : 45;
      const totalSeat = hall.rowCount * hall.colCount;

      const screening = await prisma.screening.create({
        data: {
          hallId: hall.hallId,
          cinemaId: hall.cinemaId,
          filmId: film.filmId,
          versionName: hallIndex === 0 ? "IMAX 3D" : "2D",
          language: "国语",
          startTime: start,
          endTime: end,
          basePrice,
          totalSeat,
          soldCount: 0,
          status: 1,
        },
      });
      screeningIds.push({ screeningId: screening.screeningId, startTime: start, endTime: end, basePrice, cinemaId: hall.cinemaId, hallId: hall.hallId, filmId: film.filmId });

      const seats = await prisma.hallSeat.findMany({ where: { hallId: hall.hallId } });
      const seatRows = seats.map((seat) => {
        const coeff = seat.seatType === 3 ? 1.2 : seat.seatType === 2 ? 1.1 : 1;
        const late = start.getHours() >= 19 && start.getHours() < 21 ? 1.15 : 1;
        return {
          screeningId: screening.screeningId,
          seatId: seat.seatId,
          seatNo: seat.seatNo,
          seatType: seat.seatType ?? 1,
          price: Math.round(basePrice * coeff * late * 100) / 100,
          saleStatus: 0,
          version: 0,
        };
      });
      await prisma.screeningSeat.createMany({ data: seatRows });
    }
  }

  // 再加一场「正在放映」的场次：演示核验时票在有效窗口内
  {
    const hall = halls[0];
    const film = films[5];
    const start = new Date(Date.now() - 10 * 60_000);
    const end = new Date(start.getTime() + ((film.duration ?? 120) + 15) * 60_000);
    const screening = await prisma.screening.create({
      data: {
        hallId: hall.hallId,
        cinemaId: hall.cinemaId,
        filmId: film.filmId,
        versionName: "2D",
        language: "国语",
        startTime: start,
        endTime: end,
        basePrice: 45,
        totalSeat: hall.rowCount * hall.colCount,
        soldCount: 0,
        status: 1,
      },
    });
    screeningIds.push({ screeningId: screening.screeningId, startTime: start, endTime: end, basePrice: 45, cinemaId: hall.cinemaId, hallId: hall.hallId, filmId: film.filmId });

    const seats = await prisma.hallSeat.findMany({ where: { hallId: hall.hallId } });
    await prisma.screeningSeat.createMany({
      data: seats.map((seat) => ({
        screeningId: screening.screeningId,
        seatId: seat.seatId,
        seatNo: seat.seatNo,
        seatType: seat.seatType ?? 1,
        price: Math.round(45 * (seat.seatType === 3 ? 1.2 : seat.seatType === 2 ? 1.1 : 1) * 100) / 100,
        saleStatus: 0,
        version: 0,
      })),
    });
  }

  // 兜底：保证「今天」至少 2 场未开场，傍晚或晚上跑种子也能演示排片与看板
  {
    const now = new Date();
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);
    const futureToday = screeningIds.filter((row) => row.startTime > now && row.startTime <= endOfDay).length;
    const needed = Math.max(0, 2 - futureToday);

    for (let i = 0; i < needed; i += 1) {
      const start = new Date(now.getTime() + (i + 1) * 2 * 3600_000);
      if (start > endOfDay) break;

      const hall = halls[i % halls.length];
      const film = screeningFilms[i % screeningFilms.length];
      const basePrice = hall === halls[2] ? 68 : hall === halls[0] ? 58 : 45;
      const end = new Date(start.getTime() + ((film.duration ?? 120) + 15) * 60_000);

      const screening = await prisma.screening.create({
        data: {
          hallId: hall.hallId,
          cinemaId: hall.cinemaId,
          filmId: film.filmId,
          versionName: "2D",
          language: "国语",
          startTime: start,
          endTime: end,
          basePrice,
          totalSeat: hall.rowCount * hall.colCount,
          soldCount: 0,
          status: 1,
        },
      });
      screeningIds.push({ screeningId: screening.screeningId, startTime: start, endTime: end, basePrice, cinemaId: hall.cinemaId, hallId: hall.hallId, filmId: film.filmId });

      const seats = await prisma.hallSeat.findMany({ where: { hallId: hall.hallId } });
      await prisma.screeningSeat.createMany({
        data: seats.map((seat) => {
          const coeff = seat.seatType === 3 ? 1.2 : seat.seatType === 2 ? 1.1 : 1;
          return {
            screeningId: screening.screeningId,
            seatId: seat.seatId,
            seatNo: seat.seatNo,
            seatType: seat.seatType ?? 1,
            price: Math.round(basePrice * coeff * 100) / 100,
            saleStatus: 0,
            version: 0,
          };
        }),
      });
    }
  }

  // ---------- 历史订单（近 7 天，已支付） ----------
  const allSeats = await prisma.screeningSeat.findMany({ where: { saleStatus: 0 } });
  const byScreening = new Map<number, typeof allSeats>();
  for (const seat of allSeats) {
    const list = byScreening.get(seat.screeningId) ?? [];
    list.push(seat);
    byScreening.set(seat.screeningId, list);
  }

  let orderSeq = 0;
  for (let i = 0; i < 150; i += 1) {
    const screening = screeningIds[i % screeningIds.length];
    const pool = byScreening.get(screening.screeningId) ?? [];
    if (pool.length < 4) continue;
    const picks = pool.splice(0, (i % 3) + 1);
    if (picks.length === 0) continue;

    const member = i % 3 === 0 ? member2 : member1;
    const amount = picks.reduce((sum, s) => sum + Number(s.price), 0);
    const createdAt = new Date(Date.now() - (i * 47 + 13) * 60_000);
    const orderNo = `TK${createdAt.getFullYear()}${pad(createdAt.getMonth() + 1)}${pad(createdAt.getDate())}${pad(createdAt.getHours())}${pad(createdAt.getMinutes())}${String(10000 + i).slice(-5)}`;

    const order = await prisma.ticketOrder.create({
      data: {
        orderNo,
        memberId: member.memberId,
        cinemaId: screening.cinemaId,
        screeningId: screening.screeningId,
        ticketCount: picks.length,
        totalAmount: amount,
        discountAmount: 0,
        payableAmount: amount,
        payChannel: i % 4 === 0 ? "ALIPAY" : "WECHAT",
        payStatus: 1,
        orderStatus: 2,
        createTime: createdAt,
        payTime: createdAt,
      },
    });
    orderSeq += 1;

    await prisma.orderItem.createMany({ data: picks.map((s) => ({ orderId: order.orderId, seatId: s.seatId, seatNo: s.seatNo, seatType: s.seatType, unitPrice: s.price })) });
    await prisma.screening.update({ where: { screeningId: screening.screeningId }, data: { soldCount: { increment: picks.length } } });
    await prisma.payment.create({ data: { orderNo, payChannel: order.payChannel, tradeNo: `TRADE${100000 + i}`, amount: amount, payStatus: 1, payTime: createdAt } });

    for (const [idx, seat] of picks.entries()) {
      await prisma.screeningSeat.update({ where: { id: seat.id }, data: { saleStatus: 2, orderId: order.orderId, version: { increment: 1 } } });
      await prisma.ticket.create({
        data: {
          ticketNo: `T${orderNo}${String(idx + 1).padStart(2, "0")}`,
          orderId: order.orderId,
          orderNo,
          screeningId: screening.screeningId,
          seatNo: seat.seatNo,
          qrUuid: `${orderNo}${idx}`.padEnd(32, "0").slice(0, 32),
          md5Check: "seedmd5" + String(i).padStart(25, "0").slice(0, 25),
          validFrom: new Date(screening.startTime.getTime() - 15 * 60_000),
          validTo: new Date(screening.endTime.getTime() + 10 * 60_000),
          ticketStatus: 0,
          createTime: createdAt,
        },
      });
    }
  }

  // ---------- 优惠券 ----------
  const templates = [
    { name: "新人立减 10 元", faceValue: 10, minAmount: 40, couponType: 1 },
    { name: "观影满 80 减 20", faceValue: 20, minAmount: 80, couponType: 1 },
    { name: "黄金座升级券", faceValue: 15, minAmount: 60, couponType: 2 },
  ];
  for (const [idx, tpl] of templates.entries()) {
    const template = await prisma.couponTemplate.create({ data: { ...tpl, totalQty: 500, usedQty: idx * 10, status: 1 } });
    await prisma.coupon.create({
      data: {
        templateId: template.templateId,
        memberId: idx === 2 ? member2.memberId : member1.memberId,
        couponName: tpl.name,
        faceValue: tpl.faceValue,
        minAmount: tpl.minAmount,
        channelCode: "APP",
        effectiveFrom: dayOffset(-10),
        effectiveTo: dayOffset(20),
        useStatus: 0,
      },
    });
  }

  // 券包的已用 / 已过期样例，便于演示三种状态
  await prisma.coupon.createMany({
    data: [
      { couponName: "周末观影券 15 元", faceValue: 15, minAmount: 50, effectiveFrom: dayOffset(-30), effectiveTo: dayOffset(-3), useStatus: 1, memberId: member1.memberId, channelCode: "APP" },
      { couponName: "会员回馈券 8 元", faceValue: 8, minAmount: 30, effectiveFrom: dayOffset(-40), effectiveTo: dayOffset(-1), useStatus: 0, memberId: member1.memberId, channelCode: "APP" },
    ],
  });

  // ---------- 卖品 ----------
  const products = [
    { name: "小桶爆米花", category: "爆米花", price: 18, costPrice: 5, stock: 120, warnThreshold: 20 },
    { name: "中桶爆米花", category: "爆米花", price: 25, costPrice: 7, stock: 80, warnThreshold: 20 },
    { name: "大桶爆米花", category: "爆米花", price: 32, costPrice: 9, stock: 12, warnThreshold: 15 },
    { name: "可乐（中杯）", category: "饮料", price: 12, costPrice: 3, stock: 200, warnThreshold: 30 },
    { name: "双人套餐", category: "套餐", price: 59, costPrice: 20, stock: 8, warnThreshold: 10 },
    { name: "哈根达斯冰淇淋", category: "甜品", price: 28, costPrice: 12, stock: 40, warnThreshold: 10 },
  ];
  for (const product of products) {
    await prisma.concessionProduct.create({ data: { cinemaId: cinema1.cinemaId, ...product, status: 1 } });
  }

  // ---------- 分销渠道 ----------
  for (const channel of [
    { name: "猫眼电影", channelType: 1, shareRate: 0.06, balance: 12000, prepaidTickets: 200, status: 1 },
    { name: "淘票票", channelType: 1, shareRate: 0.05, balance: 8000, prepaidTickets: 150, status: 1 },
  ]) {
    await prisma.channel.create({ data: channel });
  }

  // ---------- 闸机 ----------
  for (const [idx, gate] of ["GATE-HD-01", "GATE-HD-02", "GATE-HD-03"].entries()) {
    await prisma.gateDevice.create({ data: { cinemaId: cinema1.cinemaId, hallId: halls[idx].hallId, deviceSn: gate, ipAddress: `192.168.1.${10 + idx}`, onlineStatus: 1, lastHeartbeat: dayOffset(0) } });
  }

  // 库存流水样例（历史补货 / 售出）
  const stockProducts = await prisma.concessionProduct.findMany({ where: { cinemaId: cinema1.cinemaId }, take: 2 });
  for (const product of stockProducts) {
    await prisma.stockLog.createMany({
      data: [
        { productId: product.productId, changeType: 1, quantity: 120, stockAfter: (product.stock ?? 0) + 15, bizNo: null, createTime: dayOffset(-7) },
        { productId: product.productId, changeType: 2, quantity: -15, stockAfter: product.stock ?? 0, bizNo: `CF${Date.now()}`, createTime: dayOffset(-1) },
      ],
    });
  }

  // ---------- 员工与工单 ----------
  const employees = [];
  for (const [idx, emp] of [
    { name: "王师傅", phone: "13900000001", jobPost: 2, baseSalary: 6000 },
    { name: "李保洁", phone: "13900000002", jobPost: 3, baseSalary: 4800 },
    { name: "赵放映", phone: "13900000003", jobPost: 1, baseSalary: 7000 },
    { name: "孙前台", phone: "13900000004", jobPost: 4, baseSalary: 5200 },
  ].entries()) {
    const created = await prisma.employee.create({ data: { cinemaId: cinema1.cinemaId, ...emp, status: 1 } });
    employees.push(created);
    await prisma.shift.create({ data: { empId: created.empId, workDate: dayOffset(-idx), shiftType: idx % 2 === 0 ? "早班" : "晚班", startTime: "09:00", endTime: "18:00", status: 1 } });
    await prisma.attendance.create({ data: { empId: created.empId, workDate: dayOffset(-idx), checkIn: "08:56", checkOut: "18:05", lateMinutes: 0, overtimeHours: 0.5 } });
    await prisma.payroll.create({ data: { empId: created.empId, payMonth: "2026-11", baseSalary: emp.baseSalary, performBonus: 500, overtimePay: 200, rewardAmount: 100, penaltyAmount: 0, socialTax: 800, netPay: emp.baseSalary + 500 + 200 + 100 - 800, payStatus: 1 } });
  }

  const woSpecs = [
    { title: "3 号厅座椅松动", orderType: 1, areaDesc: "3 号厅 D 排", woStatus: 0 },
    { title: "1 号厅空调异响", orderType: 1, areaDesc: "1 号厅", woStatus: 1 },
    { title: "前台爆米花机清洗", orderType: 2, areaDesc: "卖品区", woStatus: 2 },
    { title: "消防通道指示灯更换", orderType: 3, areaDesc: "2 号厅走廊", woStatus: 4 },
    { title: "卫生间漏水维修", orderType: 1, areaDesc: "一层卫生间", woStatus: 1 },
  ];
  for (const [idx, wo] of woSpecs.entries()) {
    // 未闭环的工单计划时间放在未来，避免一进系统就被判超时
    const open = wo.woStatus === 0 || wo.woStatus === 1;
    await prisma.workOrder.create({
      data: {
        cinemaId: cinema1.cinemaId,
        ...wo,
        assigneeId: employees[idx % employees.length].empId,
        creatorId: employees[0].empId,
        planTime: open ? new Date(Date.now() + (idx + 1) * 3_600_000) : dayOffset(idx - 2, 10),
        finishTime: wo.woStatus >= 2 ? new Date(dayOffset(-idx).getTime() + 5 * 3_600_000) : null,
        createTime: dayOffset(-idx),
      },
    });
  }

  // ---------- 系统账号与 RBAC ----------
  const bcrypt = await import("bcryptjs");
  const hash = (pwd: string) => bcrypt.hashSync(pwd, 10);

  const roles = [
    { roleCode: "AUDIENCE", roleName: "观众", dataScope: "SELF" },
    { roleCode: "MERCHANT", roleName: "影院运营", dataScope: "CINEMA" },
    { roleCode: "STAFF", roleName: "员工", dataScope: "SELF" },
    { roleCode: "MANAGER", roleName: "值班主管", dataScope: "CINEMA" },
    { roleCode: "ADMIN", roleName: "平台管理员", dataScope: "ALL" },
  ];
  const roleRows = [];
  for (const role of roles) roleRows.push(await prisma.sysRole.create({ data: role }));

  const perms = [
    ["audience", "ticket", "购票与会员"],
    ["merchant", "dashboard", "影院运营"],
    ["merchant", "schedule", "排片管理"],
    ["merchant", "aftersale", "退改签监控"],
    ["staff", "workorder", "工单处理"],
    ["staff", "payroll", "薪资查看"],
    ["admin", "analytics", "票房分析"],
    ["admin", "settlement", "分账结算"],
    ["admin", "cinema", "影城审核"],
    ["admin", "system", "系统设置"],
  ];
  for (const [module, action, permName] of perms) {
    await prisma.sysPermission.create({ data: { permCode: `${module}:${action}`, permName, module } });
  }

  // 角色与权限映射：权限表真正参与鉴权
  const permRows = await prisma.sysPermission.findMany();
  const permOf = new Map(permRows.map((row) => [row.permCode ?? "", row.permId]));
  const grant: Record<string, string[]> = {
    ADMIN: ["admin:analytics", "admin:settlement", "admin:cinema", "admin:system", "merchant:dashboard", "merchant:schedule", "merchant:aftersale", "staff:workorder", "staff:payroll", "audience:ticket"],
    MERCHANT: ["merchant:dashboard", "merchant:schedule", "merchant:aftersale", "staff:workorder"],
    STAFF: ["staff:workorder", "staff:payroll"],
    AUDIENCE: ["audience:ticket"],
    MANAGER: ["merchant:dashboard", "merchant:schedule", "merchant:aftersale", "staff:workorder"],
  };
  for (const [roleCode, codes] of Object.entries(grant)) {
    const role = roleRows.find((row) => row.roleCode === roleCode);
    if (!role) continue;
    for (const code of codes) {
      const permId = permOf.get(code);
      if (permId) await prisma.sysRolePermission.create({ data: { roleId: role.roleId, permId } });
    }
  }

  const users = [
    { username: "audience", password: "Audience@123", realName: "观众小张", phone: "13800000001", userType: 1, cinemaId: null },
    { username: "merchant", password: "Merchant@123", realName: "影院运营 · 张经理", phone: "13700000001", userType: 2, cinemaId: cinema1.cinemaId },
    { username: "staff", password: "Staff@123", realName: "员工 · 王师傅", phone: "13900000001", userType: 3, cinemaId: cinema1.cinemaId },
    { username: "admin", password: "Admin@123", realName: "平台管理员", phone: "13600000001", userType: 9, cinemaId: null },
  ];
  for (const user of users) {
    const created = await prisma.sysUser.create({ data: { ...user, password: hash(user.password), status: 1, createTime: dayOffset(-30) } });
    const roleCode = user.userType === 1 ? "AUDIENCE" : user.userType === 2 ? "MERCHANT" : user.userType === 3 ? "STAFF" : "ADMIN";
    const role = roleRows.find((r) => r.roleCode === roleCode);
    if (role) await prisma.sysUserRole.create({ data: { userId: created.userId, roleId: role.roleId } });
  }

  const merchantUser = await prisma.sysUser.findFirst({ where: { userType: 2 } });
  const merchantUserId = merchantUser?.userId ?? null;

  // 改价记录样例
  const futureScreenings = await prisma.screening.findMany({ where: { cinemaId: cinema1.cinemaId }, orderBy: { startTime: "asc" }, take: 2 });
  for (const [index, screening] of futureScreenings.entries()) {
    await prisma.priceLog.create({
      data: {
        screeningId: screening.screeningId,
        oldPrice: Number(screening.basePrice ?? 45) - 5,
        newPrice: Number(screening.basePrice ?? 45),
        operatorId: merchantUserId,
        createTime: dayOffset(-(index + 1), 18),
      },
    });
  }

  await prisma.sysOperationLog.create({ data: { userId: 1, userName: "系统", module: "system", action: "初始化演示数据", ip: "127.0.0.1", result: 1, createTime: dayOffset(0) } });

  // 卖品订单样例：待取货 + 已过期两种状态
  const demoProducts = await prisma.concessionProduct.findMany({ where: { cinemaId: cinema1.cinemaId }, take: 1 });
  if (demoProducts.length > 0) {
    const product = demoProducts[0];
    const pending = await prisma.concessionOrder.create({
      data: { orderNo: `CF${Date.now()}`, memberId: member1.memberId, cinemaId: cinema1.cinemaId, pickupCode: "123456", totalAmount: product.price ?? 0, payStatus: 1, pickupStatus: 0, createTime: dayOffset(0) },
    });
    await prisma.concessionItem.create({ data: { coId: pending.coId, productId: product.productId, productName: product.name ?? "", quantity: 1, unitPrice: product.price ?? 0 } });
    const expired = await prisma.concessionOrder.create({
      data: { orderNo: `CF${Date.now() + 1}`, memberId: member1.memberId, cinemaId: cinema1.cinemaId, pickupCode: "654321", totalAmount: product.price ?? 0, payStatus: 2, pickupStatus: 2, createTime: dayOffset(-2) },
    });
    await prisma.concessionItem.create({ data: { coId: expired.coId, productId: product.productId, productName: product.name ?? "", quantity: 1, unitPrice: product.price ?? 0 } });
    await prisma.stockLog.createMany({
      data: [
        { productId: product.productId, changeType: 2, quantity: -1, stockAfter: product.stock ?? 0, bizNo: pending.orderNo, createTime: dayOffset(0) },
      ],
    });
  }

  // 评价样例：给已出票订单补两条评价，影片详情页有内容可看
  const reviewOrders = await prisma.ticketOrder.findMany({
    where: { memberId: member1.memberId, orderStatus: 2 },
    include: { screening: true },
    orderBy: { createTime: "desc" },
    take: 2,
  });
  const reviewGate = await prisma.gateDevice.findFirst({ where: { cinemaId: cinema1.cinemaId } });
  for (const [index, order] of reviewOrders.entries()) {
    // 评价要求「订单已核验」，种子数据同步核验一张票并记一条闸机日志
    const ticket = await prisma.ticket.findFirst({ where: { orderId: order.orderId } });
    if (ticket) {
      await prisma.ticket.update({ where: { ticketId: ticket.ticketId }, data: { ticketStatus: 1 } });
      await prisma.gateLog.create({
        data: {
          gateId: reviewGate?.gateId ?? null,
          screeningId: order.screeningId,
          ticketNo: ticket.ticketNo,
          verifyResult: 1,
          verifyTime: new Date((order.screening?.startTime ?? order.createTime ?? new Date()).getTime() + 5 * 60_000),
        },
      });
    }

    await prisma.review.create({
      data: {
        memberId: member1.memberId,
        orderNo: order.orderNo,
        filmId: order.screening?.filmId ?? null,
        filmScore: index === 0 ? 5 : 4,
        serviceScore: index === 0 ? 5 : 4,
        content: index === 0 ? "画面很赞，座椅也舒服。" : "整体不错，散场指引还可以再清楚些。",
        auditStatus: 1,
        createTime: dayOffset(-index, 20),
      },
    });
  }

  const counts = {
    cinemas: await prisma.cinema.count(),
    halls: await prisma.cinemaHall.count(),
    seats: await prisma.hallSeat.count(),
    films: await prisma.film.count(),
    screenings: await prisma.screening.count(),
    screeningSeats: await prisma.screeningSeat.count(),
    orders: await prisma.ticketOrder.count(),
    tickets: await prisma.ticket.count(),
    members: await prisma.member.count(),
    users: await prisma.sysUser.count(),
  };
  console.log("演示数据完成：", counts);
  void pendingCinema;
  void orderSeq;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
