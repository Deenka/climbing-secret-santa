import type { GiftIdea } from "@/lib/gifts/catalog";

/**
 * Climbing gyms that sell gift cards online, by city. Checked December 2026.
 * A city that isn't listed still gets a "gift card for a local gym" idea.
 */
interface Gym {
  key: string;
  name: string;
  where: string;
  url: string;
}

const LONDON: Gym[] = [
  {
    key: "gym-climbing-district",
    name: "Climbing District",
    where: "The Arch's centres across London, incl. Bermondsey",
    url: "https://climbingdistrict.uk/climbing-gift-cards-london/",
  },
  {
    key: "gym-london-climbing-centres",
    name: "London Climbing Centres",
    where: "VauxWest, Harrowall and their other London walls",
    url: "https://londonclimbingcentres.co.uk/gift-cards/",
  },
  {
    key: "gym-castle",
    name: "The Castle Climbing Centre",
    where: "Stoke Newington",
    url: "https://www.castle-climbing.co.uk/shop",
  },
];

const HANGAR: Gym = {
  key: "gym-climbing-hangar",
  name: "The Climbing Hangar",
  where: "Bristol, Exeter, Liverpool and Plymouth",
  url: "https://www.theclimbinghangar.com/gift-cards",
};

const DEPOT: Gym = {
  key: "gym-depot",
  name: "Depot Climbing",
  where: "Manchester, Sheffield, Leeds, Pudsey, Nottingham and Birmingham",
  url: "https://www.depotclimbing.co.uk/gift-cards",
};

const BY_CITY: Record<string, Gym[]> = {
  london: LONDON,
  bristol: [HANGAR],
  exeter: [HANGAR],
  liverpool: [HANGAR],
  plymouth: [HANGAR],
  manchester: [DEPOT],
  sheffield: [DEPOT],
  leeds: [DEPOT],
  pudsey: [DEPOT],
  nottingham: [DEPOT],
  birmingham: [DEPOT],
};

const ALIASES: Record<string, string> = {
  "greater london": "london",
  "city of london": "london",
  aldgate: "london",
  shoreditch: "london",
  hackney: "london",
  bermondsey: "london",
};

export function normalizeCity(city: string): string {
  const key = city.trim().toLowerCase().replace(/,.*$/, "").trim();
  return ALIASES[key] ?? key;
}

/** Gift card ideas for climbing gyms in the group's city. */
export function gymVoucherIdeas(city: string): GiftIdea[] {
  const name = city.trim();
  const gyms = BY_CITY[normalizeCity(city)];

  if (gyms) {
    const local = gyms.map((gym): GiftIdea => ({
      key: gym.key,
      title: `${gym.name} gift card`,
      blurb: `More sessions at their wall (${gym.where}).`,
      price: 25,
      styles: ["gym", "ropes"],
      keywords: ["gym", "session", "voucher", "gift card", "membership"],
      url: gym.url,
    }));
    // When every listed gym has gone to another Santa, their own gym still works.
    return [
      ...local,
      {
        key: "gym-their-own",
        title: "Gift card for their usual climbing gym",
        blurb: "Most walls sell gift cards at the front desk or online. Ask which wall they climb at most.",
        price: 25,
        styles: ["gym", "ropes"],
        keywords: ["gym", "session", "voucher", "gift card", "membership"],
      },
    ];
  }

  return [
    {
      key: "gym-local",
      title: name ? `Gift card for a climbing gym in ${name}` : "Gift card for their climbing gym",
      blurb: "Sessions at the wall they already climb at. Every climber uses it.",
      price: 25,
      styles: ["gym", "ropes"],
      keywords: ["gym", "session", "voucher", "gift card", "membership"],
      url: `https://www.google.com/maps/search/${encodeURIComponent(`climbing gym ${name}`.trim())}`,
    },
  ];
}
