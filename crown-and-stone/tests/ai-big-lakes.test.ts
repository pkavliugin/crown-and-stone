import { it } from 'vitest';
import { match } from './ai-match';

it('ИИ развивается и воюет на большой карте: lakes', () => match('lakes', 9, true), 360000);
