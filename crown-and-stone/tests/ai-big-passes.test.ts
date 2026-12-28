import { it } from 'vitest';
import { match } from './ai-match';

it('ИИ развивается и воюет на большой карте: passes', () => match('passes', 9, 'big'), 360000);
