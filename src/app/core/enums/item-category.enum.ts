export enum ItemCategory {
  PowerTools = 'power_tools',
  Garden = 'garden',
  Cleaning = 'cleaning',
  Diy = 'diy',
  Other = 'other',
}

// Display names, shared by the search filter, the listing form and the item page.
export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  [ItemCategory.PowerTools]: 'Power tools',
  [ItemCategory.Garden]: 'Garden',
  [ItemCategory.Cleaning]: 'Cleaning',
  [ItemCategory.Diy]: 'DIY',
  [ItemCategory.Other]: 'Other',
};
