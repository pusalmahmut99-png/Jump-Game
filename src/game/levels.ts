import type { Language } from './types';

export interface LevelMeta {
  id: number;
  image: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  fogColor: string;
  title: Record<Language, string>;
  subtitle: Record<Language, string>;
  difficulty: Record<Language, string>;
  goalX: number;
}

export const CAMPAIGN_LEVELS: LevelMeta[] = [
  {
    id: 1,
    image: '/images/menu-grass.png',
    skyTop: '#439FE0',
    skyMid: '#8FD0F5',
    skyBottom: '#E8F7FD',
    fogColor: '#B7E3FA',
    title: { tr: 'Yeşil Vadi', en: 'Green Valley' },
    subtitle: { tr: 'Temel zıplama, yaylar ve ilk kasalar', en: 'Basic jumps, springs, and wooden crates' },
    difficulty: { tr: 'Kolay', en: 'Easy' },
    goalX: 54,
  },
  {
    id: 2,
    image: '/images/menu-forest.png',
    skyTop: '#368F8B',
    skyMid: '#7CC6BA',
    skyBottom: '#DEF4EF',
    fogColor: '#BEEBE3',
    title: { tr: 'Orman Geçidi', en: 'Forest Canyon' },
    subtitle: { tr: 'Hareketli platformlar ve dönen testereler', en: 'Moving platforms and spinning saws' },
    difficulty: { tr: 'Orta', en: 'Medium' },
    goalX: 70,
  },
  {
    id: 3,
    image: '/images/menu-fall.png',
    skyTop: '#D97736',
    skyMid: '#F3B472',
    skyBottom: '#FDE8CC',
    fogColor: '#F7D2A8',
    title: { tr: 'Sonbahar Sırtı', en: 'Autumn Ridge' },
    subtitle: { tr: 'Zamanlı diken tuzakları ve yüksek yay yolları', en: 'Timed spike traps and high spring skyways' },
    difficulty: { tr: 'Zor', en: 'Hard' },
    goalX: 84,
  },
  {
    id: 4,
    image: '/images/menu-desert.png',
    skyTop: '#C95D3B',
    skyMid: '#F0A465',
    skyBottom: '#FCE5C5',
    fogColor: '#F6CCA0',
    title: { tr: 'Zirve Maratonu', en: 'Summit Marathon' },
    subtitle: { tr: 'Hava atılımı ve çift zıplama ustalığı', en: 'Master air dashes and precision jumps' },
    difficulty: { tr: 'Uzman', en: 'Expert' },
    goalX: 98,
  },
];
