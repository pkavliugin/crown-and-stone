import { it } from 'vitest';
import { match } from './ai-match';

it('ИИ развивается и воюет на огромной карте', () => match('lakes', 9, 'huge'), 600000);
