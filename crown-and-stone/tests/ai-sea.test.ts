import { it } from 'vitest';
import { match } from './ai-match';

it('ИИ развивается и воюет на море: sea', () => match('sea', 9, 'big'), 360000);
