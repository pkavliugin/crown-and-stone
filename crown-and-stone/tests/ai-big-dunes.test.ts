import { it } from 'vitest';
import { match } from './ai-match';

it('ИИ развивается и воюет на большой карте: dunes', () => match('dunes', 9, 'big'), 360000);
