import type { FoodItem, RecipeIdea } from '../types';
import { diffDays, todayISO } from './date';

interface RecipeRule {
  id: string;
  title: string;
  emoji: string;
  prepMinutes: number;
  matchAny: (item: FoodItem) => boolean;
  minMatches: number;
  tip: string;
}

const RECIPE_RULES: RecipeRule[] = [
  {
    id: 'tomato-egg',
    title: '番茄滑蛋捞饭 / 番茄蛋花汤',
    emoji: '🍅',
    prepMinutes: 10,
    matchAny: (i) =>
      /番茄|西红柿|圣女果|鸡蛋|土鸡蛋/.test(i.name) || i.category === 'egg_tofu',
    minMatches: 2,
    tip: '先把快熟透的番茄炒出沙，再淋入蛋液，10 分钟解决一顿高蛋白晚餐。',
  },
  {
    id: 'salad-bowl',
    title: '元气鲜蔬水果能量碗',
    emoji: '🥗',
    prepMinutes: 8,
    matchAny: (i) =>
      i.category === 'vegetable' ||
      i.category === 'fruit' ||
      /酸奶|鸡胸|沙拉/.test(i.name),
    minMatches: 2,
    tip: '叶菜与浆果优先在 48 小时内消耗，搭配酸奶或鸡胸肉营养均衡不浪费。',
  },
  {
    id: 'stir-fry-meat',
    title: '快手时蔬炒肉片 / 减脂煎排',
    emoji: '🍳',
    prepMinutes: 15,
    matchAny: (i) =>
      i.category === 'meat' ||
      i.category === 'seafood' ||
      i.category === 'vegetable',
    minMatches: 2,
    tip: '冷藏肉类或海鲜临期前先腌制下锅，搭配冰箱里的叶菜/菌菇大火快炒。',
  },
  {
    id: 'milk-smoothie',
    title: '鲜奶水果昔 / 隔夜燕麦杯',
    emoji: '🥛',
    prepMinutes: 5,
    matchAny: (i) => i.category === 'dairy' || i.category === 'fruit',
    minMatches: 2,
    tip: '已开封鲜奶或酸奶搭配蓝莓、草莓打成奶昔，早餐 5 分钟轻松喝完。',
  },
  {
    id: 'leftover-bento',
    title: '复热清仓一锅出',
    emoji: '🍱',
    prepMinutes: 6,
    matchAny: (i) => i.category === 'leftover' || Boolean(i.opened),
    minMatches: 1,
    tip: '剩菜与已开封食材建议彻底加热至沸腾后再食用，尽量当日清零。',
  },
  {
    id: 'freezer-rescue',
    title: '懒人速冻蒸煮夜宵',
    emoji: '🥟',
    prepMinutes: 12,
    matchAny: (i) => i.zone === 'freezer' || i.category === 'frozen',
    minMatches: 1,
    tip: '如果新鲜食材已清空，可直接取用冷冻室水饺/汤圆，省心不挨饿。',
  },
];

export function suggestRecipes(
  activeItems: FoodItem[],
  alertDays: number,
  baseISO: string = todayISO(),
): RecipeIdea[] {
  const validItems = activeItems.filter((item) => diffDays(item.expiryDate, baseISO) >= 0);
  if (validItems.length === 0) return [];

  // Prioritize items expiring soon or already opened
  const priorityItems = [...validItems].sort((a, b) => {
    const aDays = diffDays(a.expiryDate, baseISO);
    const bDays = diffDays(b.expiryDate, baseISO);
    if (aDays !== bDays) return aDays - bDays;
    return Number(Boolean(b.opened)) - Number(Boolean(a.opened));
  });

  const urgentOrOpened = priorityItems.filter(
    (item) => diffDays(item.expiryDate, baseISO) <= alertDays || item.opened,
  );
  const pool = urgentOrOpened.length > 0 ? priorityItems : validItems;

  const ideas: RecipeIdea[] = [];

  for (const rule of RECIPE_RULES) {
    const matched = pool.filter(rule.matchAny);
    const uniqueNames = Array.from(new Set(matched.map((m) => m.name)));
    if (uniqueNames.length < rule.minMatches) continue;

    const urgentHit = matched.some(
      (m) => diffDays(m.expiryDate, baseISO) <= alertDays || m.opened,
    );
    if (!urgentHit && ideas.length >= 2) continue;

    const firstFew = uniqueNames.slice(0, 3);
    const soonest = matched[0];
    const soonestDays = diffDays(soonest.expiryDate, baseISO);
    const reason =
      soonestDays === 0
        ? `「${soonest.name}」今天到期，建议优先消化`
        : soonestDays <= alertDays
          ? `「${soonest.name}」还有 ${soonestDays} 天到期`
          : soonest.opened
            ? `「${soonest.name}」已开封，趁新鲜搭配使用`
            : '根据当前库存智能搭配';

    ideas.push({
      id: rule.id,
      title: rule.title,
      emoji: rule.emoji,
      prepMinutes: rule.prepMinutes,
      matchedItems: firstFew,
      reason,
      tip: rule.tip,
    });

    if (ideas.length >= 3) break;
  }

  return ideas;
}
