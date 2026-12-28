import { it } from 'vitest';
import { match } from './ai-match';

it('ИИ развивается и воюет на море: isles', () => match('isles', 9, 'big'), 360000);
