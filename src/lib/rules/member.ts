/** 会员等级与升级规则：按累计消费定档，只升不降 */
export const LEVEL_NAMES = ["普通卡", "储值卡", "金卡", "铂金卡"] as const;

/** 各档累计消费门槛（元），与等级表顺序一致 */
export const LEVEL_THRESHOLDS = [0, 1000, 3000, 8000] as const;

/** 根据累计消费算出应处的等级下标 */
export function levelIndexForSpend(totalSpend: number): number {
  let index = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i += 1) {
    if (totalSpend >= LEVEL_THRESHOLDS[i]) index = i;
  }
  return index;
}
