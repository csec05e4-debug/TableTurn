// Local restaurant dish image mapping for CONFIRMED R24 imported SKUs ONLY.
// Zero images are attached to the 22 unresolved workbook rows.
// Note: Generated source files are 1344x756 JPEG (16:9); NOT native 4K (3840x2160).
// 15 of 18 confirmed IMPORTED SKUs are mapped and committed (BO110 & DE133 held
// pending client Veg/Non-Veg confirmation; DE140 conditional because LIVE=N).

export interface DishImageAsset {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export const DISH_IMAGE_FALLBACK = "/tableturn.svg";

export const DISH_IMAGES_BY_SKU: Record<string, DishImageAsset> = {
  BO104: {
    src: "/images/dishes/chole-rice-bowl-bo104.jpg",
    alt: "Chole Rice Bowl — chickpea curry served with steamed basmati rice",
    width: 1344,
    height: 756,
  },
  BO106: {
    src: "/images/dishes/veg-biryani-bowl-bo106.jpg",
    alt: "Veg Biryani Bowl — fragrant basmati rice with mixed vegetables and mint",
    width: 1344,
    height: 756,
  },
  BO109: {
    src: "/images/dishes/schezwan-fried-rice-bowl-bo109.jpg",
    alt: "Schezwan Fried Rice Bowl — spicy red schezwan fried rice with diced vegetables and scallions",
    width: 1344,
    height: 756,
  },
  BO111: {
    src: "/images/dishes/dal-khichdi-bowl-bo111.jpg",
    alt: "Dal Khichdi Bowl — yellow moong dal and rice khichdi topped with ghee and cumin",
    width: 1344,
    height: 756,
  },
  BO112: {
    src: "/images/dishes/curd-rice-bowl-bo112.jpg",
    alt: "Curd Rice Bowl — South Indian tempered curd rice with mustard seeds, curry leaves, and pomegranate",
    width: 1344,
    height: 756,
  },
  BO115: {
    src: "/images/dishes/mushroom-pepper-bowl-bo115.jpg",
    alt: "Mushroom Pepper Bowl — sautéed black-pepper mushrooms with rice",
    width: 1344,
    height: 756,
  },
  DE130: {
    src: "/images/dishes/veg-deluxe-thali-de130.jpg",
    alt: "Veg Deluxe Thali — vegetarian thali with dal, sabzi, rice, roti, paneer makhani, and gulab jamun",
    width: 1344,
    height: 756,
  },
  DE131: {
    src: "/images/dishes/chicken-thali-de131.jpg",
    alt: "Chicken Thali — 5-compartment meal tray with spiced chicken curry, rice, flatbread, dal, and raita",
    width: 1344,
    height: 756,
  },
  DE138: {
    src: "/images/dishes/gulab-jamun-de138.jpg",
    alt: "Gulab Jamun (2) — two golden gulab jamun in saffron-cardamom syrup",
    width: 1344,
    height: 756,
  },
  DE139: {
    src: "/images/dishes/gajar-halwa-de139.jpg",
    alt: "Gajar Halwa — slow-cooked Indian carrot halwa garnished with almonds and pistachios",
    width: 1344,
    height: 756,
  },
  WR116: {
    src: "/images/dishes/butter-chicken-wrap-wr116.jpg",
    alt: "Butter Chicken Wrap — sliced flatbread wrap with creamy butter chicken",
    width: 1344,
    height: 756,
  },
  WR119: {
    src: "/images/dishes/chicken-sukka-wrap-wr119.jpg",
    alt: "Chicken Sukka Wrap — sliced wrap with dry-roasted spiced chicken sukka",
    width: 1344,
    height: 756,
  },
  WR120: {
    src: "/images/dishes/egg-bhurji-wrap-wr120.jpg",
    alt: "Egg Bhurji Wrap — sliced flatbread wrap filled with spiced scrambled egg",
    width: 1344,
    height: 756,
  },
  WR122: {
    src: "/images/dishes/falafel-wrap-wr122.jpg",
    alt: "Falafel Wrap — halved vegetarian flatbread wrap filled with golden falafel",
    width: 1344,
    height: 756,
  },
  WR124: {
    src: "/images/dishes/kadai-chicken-wrap-wr124.jpg",
    alt: "Kadai Chicken Wrap — sliced wrap with spiced kadai chicken and bell peppers",
    width: 1344,
    height: 756,
  },
};

export function dishImageForSku(sku: string): DishImageAsset {
  return DISH_IMAGES_BY_SKU[sku.toUpperCase()] ?? {
    src: DISH_IMAGE_FALLBACK,
    alt: "TableTurn dish placeholder",
    width: 64,
    height: 64,
  };
}
